import express, {Request, Response, NextFunction} from 'express';
import session from 'express-session';
import crypto from 'crypto';
import cookieParser from 'cookie-parser';
import path from 'path';
import fs from 'fs';
import {ToolNode} from "@langchain/langgraph/prebuilt";
import {Annotation, MessagesAnnotation, StateSnapshot} from "@langchain/langgraph";
import {StateGraph} from "@langchain/langgraph";
import {MemorySaver} from "@langchain/langgraph";
import {AIMessage, SystemMessage} from '@langchain/core/messages';
import {CustomSessionData} from './types';
import {secrets} from './secrets';
import {P} from "./prompts/tell-xr";
import {llm_utils} from "./utils/llm_utils";
import {audioUtils} from "./utils/audio-utils";
import {
    getFramedPointedGrabbedObjectsTool, getAvailableObjectsTool, getAutomationsTool,
    findCloseObjectsTool, getExpressionsTool, listObjectsTool, getObjectDetailsTool
} from "./tools/tools-xr";
import {generateJSONAutomation} from "./tools/hass-automations";
import {generateJSONProcedure} from "./tools/hass-taskModelling";
import {extractPlan, updatePlan} from "./tools/extract-plan";
import {ResponseRouterSchema} from "./output-structures/router-structure";
import {logger} from "./utils/logger";
import {RunnableConfig} from "@langchain/core/runnables";
import {PromptRoutingGetNextNodeXR} from "./prompts/routing";
import JConsole from './utils/JLogger';
import {getAutomations, getExpressions} from "./tools/hass-getters";
import {
    prepareMessagesForRouting,
    confirmNode,
    retrieveLastKTopObjects,
    minifyString,
    loopDetected,
    forcedToolCalls
} from "./utils/utils";
import { killPort } from "./kill-port";
import {readConfig, writeConfig} from "./read-write-config";
import {env} from "./env";
import { updateVectorStoreFromAPI } from './build-vector-store';

const API_KEY = secrets.settings.OPENAI.API_KEY;
process.env.CHATBOT_API_KEY = API_KEY;
process.env.OPENAI_API_KEY = API_KEY;


let nextNode = "rootAgent";
let currNode = "rootAgent";

interface StreamEvent {
    currNode?: string;
    messages?: any;

    [agentName: string]: any;
}

interface AbstractPlan {
    plan: {
        expression: string,
        existingAutomations?: {
            description: string,
        }[] | undefined,
        newAutomations?: {
            description: string,
        }[] | undefined
    } | null,
}

//region Server Setup and Middleware Configuration
const app = express();
const port = 3000;

// kill zombie process
killPort(port);

// Middleware per gestire JSON
app.set('trust proxy', true);
app.use(express.json());
app.use(express.static('public'));
app.use(cookieParser());
app.use(session({
    secret: process.env.CHATBOT_SECRET_KEY || 'defaultSecretKey',
    resave: false,
    saveUninitialized: true,
    cookie: {httpOnly: true, maxAge: 30 * 60 * 100000} // 3000 minuti
}));

const generateSessionId = (): string => {
    return crypto.randomBytes(16).toString('hex'); // genera un ID univoco
};

// Middleware per verificare se l'utente è loggato
function isAuthenticated(req: Request, res: Response, next: NextFunction) {
    const session = req.session as CustomSessionData
    if (session.username !== undefined && session.sessionId !== undefined) {
        next(); // Utente loggato, continua
    } else {
        const apiKey = req.headers['x-api-key'];
        if (apiKey !== undefined && apiKey === API_KEY) {
            next();
        } else {
            if (req.body.isArApp == true) {
                logger.error('Forbidden: Invalid API Key');
                res.status(403).json({error: 'Forbidden: Invalid API Key'});
            } else {
                logger.error("NOT LOGGED! [DEBUG] Curr Session", session);
                res.redirect('/login'); // Utente non loggato, reindirizza al login
            }
        }
    }
}

// Endpoint to reset hasIntroduced to false
app.post('/api/resetIntroduction', async (req: Request, res: Response): Promise<void> => {
    res.status(200).json({success: true, message: 'Introduction flag reset successfully'});
});

app.post('/api/forwarding-hass-to-unity', async (req: Request, res: Response): Promise<void> => {

    console.log('start Forwarding hass-to-unity:');
    const url = `${secrets.settings.UNITY.DEVICE_URL}${req.body["url"]}`;
    //const url = "http://127.0.0.1:8080/api/external_updates/" // localhost
    // const url = "http://192.168.1.123:8080/api/external_updates/" // ip
    // const url = "http://100.124.231.40:8080/api/external_updates/" // tailscale
    const data = req.body["data"];
    const method = req.body["method"] || "POST";
    try {
        console.log(`${url}\n${JSON.stringify(data)}`)
        const result = await fetch(url, {
            method: method,
            headers: {'Content-Type': 'application/json',},
            body: JSON.stringify(data),
        });
    } catch (error) {
        console.error('Error on forwarding hass-to-unity:', error);
    }
    console.log('sent message hass-to-unity:');
    res.status(200).json({success: true, message: 'forwarding hass-to-unity'});
});

// todo rewrite messages by userId and download log
// app.get('/api/messages/:userId', async (req: Request<{ userId: string }>, res: Response) => {
//     const userId = req.params.userId;
//
//     try {
//         await connectToDatabase();
//         // Query per recuperare i messaggi che non siano di tipo "routing"
//         const messages = await LogEntry.find({
//             userId: userId,
//             msgType: {$ne: 'routing'}
//         }).sort({timestamp: 1});
//
//         if (messages.length === 0) {
//             res.status(404).json({error: 'No messages found for this user'});
//         } else {
//             res.status(200).json(messages);
//         }
//     } catch (error) {
//         console.error('Error fetching messages:', error);
//         res.status(500).json({error: 'Failed to fetch messages'});
//     }
// });
// app.get('/api/download-logs/:userId', async (req, res) => {
//     const userId = req.params.userId;
//
//     try {
//         await connectToDatabase();
//         const query = {userId: userId, msgType: {$ne: 'routing'}};
//         const messages = await LogEntry.find(query).sort({timestamp: 1});
//
//         if (messages.length === 0) {
//             const msg = `No messages found for this user`;
//             res.status(404).json({error: msg});
//             return;
//         }
//
//         // @ts-ignore
//         const formattedMessages = messages.map(message => ({
//             ...message,
//             ruleJson: message.ruleJson ? JSON.stringify(message.ruleJson) : '',
//             timestamp: message.timestamp //format(new Date(message.timestamp), 'yyyy-MM-dd HH:mm:ss')
//         }));
//
//         const csvWriter = createObjectCsvWriter({
//             path: `logs_user_${userId}.csv`,
//             header: [
//                 {id: 'userId', title: 'UserId'},
//                 {id: 'sessionId', title: 'SessionId'},
//                 {id: 'timestamp', title: 'Timestamp'},
//                 {id: 'msgType', title: 'Message Type'},
//                 {id: 'message', title: 'Message'},
//                 {id: 'currNode', title: 'CurrNode'},
//                 {id: 'ruleJson', title: 'JSON Automation'}
//             ]
//         });
//
//         await csvWriter.writeRecords(formattedMessages);
//
//         res.download(`logs_user_${userId}.csv`, `logs_user_${userId}.csv`, (err) => {
//             if (err) {
//                 console.error('Error downloading the file:', err);
//                 res.status(500).json({error: 'Failed to download the file'});
//             }
//         });
//     } catch (error) {
//         console.error('Error fetching messages:', error);
//         res.status(500).json({error: 'Failed to fetch messages'});
//     }
// });

// Servizio REST per ricevere il messaggio dell'utente e restituire una risposta simulata
app.post('/api/message', isAuthenticated, async (req: Request, res: Response) => {
    logger.debug("************************ START api/message ************************")
    const startPerf = performance.now();

    try{
        const userMessage = req.body.message;
        const session = req.session as CustomSessionData

        let sessionId = session.sessionId || "";

        // [injecting state]
        const initialMessages = req.body.initialMessages || null;
        if (initialMessages && Array.isArray(initialMessages?.messages) && initialMessages?.messages.length > 0) {
            logger.debug("[/api/message] Applying initialMessages to graph state");
            await graph.updateState(
                { configurable: { thread_id: sessionId } },
                {
                    messages: initialMessages.messages,
                    currNode: initialMessages.currNode,
                }
            );
            currNode = initialMessages.currNode || "rootAgent";
            nextNode = initialMessages.currNode || "rootAgent";
            session.isFirstMsg = false;
        }

        // init bot response
        let response = {
            currNode: "",
            text: "",
        };

        logger.debug(`[/api/message] nextNode: ${nextNode} - currNode: ${currNode}`);

        if (session.isFirstMsg) {
            session.isFirstMsg = false;
            // Star running the stream with the first message
            const stream = await graph.stream(
                { messages: [{role: "user", content: userMessage}]},
                { configurable: { thread_id: sessionId }}
            );
            await forcedToolCalls(graph, sessionId, "rootAgent");
            for await (const value of stream as AsyncIterable<StreamEvent>) {
                if (value["rootAgent"] !== undefined) {
                    logger.debug("[/api/message] Initial agent response:", value.rootAgent.messages.content);
                    response.text = value.rootAgent.messages.content;
                    response.currNode = value.rootAgent.currNode;
                }
            }
        }
        else {
            logger.debug("[/api/message] received a message")
            let currentState = await graph.getState({
                configurable: {
                    thread_id: sessionId
                }
            })

            // read plan and other options from json file
            let jsonConfig = await readConfig();
            if (jsonConfig.abstractPlan && JSON.stringify(jsonConfig.abstractPlan) !== JSON.stringify(currentState?.values?.abstractPlan))
            {
                logger.debug("[/api/message] overriding currentState's abstractPlan")
                await graph.updateState(
                    {configurable: {thread_id: sessionId}},
                    {abstractPlan: jsonConfig.abstractPlan},
                    nextNode
                );
                currentState = await graph.getState({
                    configurable: {
                        thread_id: sessionId
                    }
                })
                logger.debug("[/api/message] override currentState's abstractPlan")
            }
            //

            if ((nextNode === "rootAgent" || currNode==="resetAgent" || nextNode.includes("TaskModelling")) && !currentState?.values?.abstractPlan) {
                logger.debug("[/api/message - nextNode=rootAgent and it's not the first message] search for an abstract plan")
                const abstractPlan = await checkIfUserIsPlanning(userMessage, currentState);
                if (abstractPlan) {
                    const currentStateAbstractPlan = abstractPlan.abstractPlan;
                    writeConfig(currentStateAbstractPlan);
                    await graph.updateState(
                        {configurable: {thread_id: sessionId}},
                        abstractPlan,
                        "rootAgent"
                    );
                    currentState = await graph.getState({
                        configurable: {
                            thread_id: sessionId
                        }
                    })
                }
                logger.debug(`[/api/message - nextNode=rootAgent and it's not the first message] abstract plan check completed: ${abstractPlan}`)
            }

            logger.debug("[/api/message - answer to user message] 2) Update state")
            await graph.updateState(
                { configurable: { thread_id: sessionId } },
                { messages: [{role: "user", content: userMessage}]},
                currentState.values.currNode || initialMessages.currNode
            );

            logger.debug("[/api/message - answer to user message] 3) Generate tell-xr response")
            const nextState = await graph.invoke(
                null,
                { configurable: { thread_id: sessionId, resetEvent: false } }
            );
            logger.debug("[/api/message - answer to user message] 4) Get response content")
            response.text += nextState.messages[nextState.messages.length - 1].content;
            response.currNode = nextState.currNode;

            logger.debug("[/api/message - answer to user message] 5) Check resetEvent status")
            if(nextState.resetEvent){
                await resetMemory(nextState);
                await forcedToolCalls(graph, sessionId, "resetAgent");
            }
        }

        let dataResponse = {
            message: response.text,
            currNode: response.currNode,
            sessionId: sessionId
        };
        // if answer is empty
        if (!response.text) {
            res.json({
                message: "Non ho capito, puoi ripetere?",
                currNode: response.currNode,
                sessionId: sessionId
            });
            return;
        }
        logger.debug(`[/api/message] Returning ${JSON.stringify(dataResponse)}`);

        (async () => {
            const startThreadUpdate = performance.now()
            try{
                logger.info("[BACKGROUND] Recupero status oggetti tramtite /api/objects collegamento a HomeAssistant");
                
                const HA_URL = "http://localhost:8123/api/eud4xr/objects"
                const HA_TOKEN = secrets.settings.HASS.token

                //chiamata all'api
                const objResponse = await fetch(HA_URL, {
                    method: "GET",
                    headers: {
                        "Authorization": `Bearer ${HA_TOKEN}`,
                        "Content-Type": "application/json"
                    }
                })
                if(!objResponse.ok) throw new Error("Impossibile contattare api/eud4xr/objects");

                const objectsData = await objResponse.json();

                //aggiornamento vs
                if(objectsData && objectsData.virtual_objects){
                    logger.info("[BACKGROUND] Dati ricevuti, rigenerazione del vector-store")
                    await updateVectorStoreFromAPI(objectsData.virtual_objects);
                    logger.info("[BACKGROUND] Aggiornamento completato")
                    const endThreadUpdate = performance.now()
                    console.log(`[BACKGROUND] Tempo impiegato: ${(Number)((endThreadUpdate - startThreadUpdate)/1000).toFixed(3)}s`);
                } else{
                    logger.info("[BACKGROUND] errore generazioen dati")
                }
            } catch (bgError: any){
                logger.error("[BACKGROUND] Errore aggiornamento asincrono: " + bgError.message);
            }
        })();

        // save config and return answer
        res.json(dataResponse);
    }catch (error: any){
    let errorMessage = "Errore: prova a riformulare il tuo messaggio.";

    if (error?.message && typeof error.message === "string" && error.message.toLowerCase().includes("policy")) {
        errorMessage = "La richiesta è stata bloccata dal filtro contenuti di Azure OpenAI. Prova a riformulare il tuo messaggio utilizzando altre parole.";
    }

    const detailedError = {
        name: error?.name || "UnknownError",
        message: error?.message || "Nessun messaggio disponibile",
        stack: error?.stack || "Nessuno stack disponibile",
        file: error?.stack?.match(/\((.*):\d+:\d+\)/)?.[1] || "File non individuato",
        line: error?.stack?.match(/:(\d+):\d+\)/)?.[1] || "Linea non individuata",
        time: new Date().toISOString(),
    };

    logger.error("[/api/message] Errore in /api/message:\n" + JSON.stringify(detailedError, null, 2));

    res.json({
        message: errorMessage,
        currNode: currNode,
        sessionId: (req.session as CustomSessionData)?.sessionId || "",
    });
}

    const endPerf = performance.now();
    console.log(`[api/message] Tempo impiegato: ${(Number)((endPerf - startPerf)/1000).toFixed(3)}s`);
    //salvaLog((Number)((endPerf - startPerf)/1000), ddd)

    logger.debug("************************ END api/message ************************")
});

function salvaLog(tempo: number, data: any) {
    const log = {
        tempo: `${tempo.toFixed(3)}s`,
        ...data,
        timestamp: new Date().toISOString()
    };
    fs.appendFileSync('with-vector+retriever.log', JSON.stringify(log) + '\n');
}


app.post('/api/unity-append-log', isAuthenticated, async (req: Request, res: Response) => {
    const logFilePath = path.join(__dirname, 'api-store-files/logs-unity.txt');

    const {message} = req.body;

    if (!message || typeof message !== 'string') {
        res.status(400).json({error: 'Invalid message'});
        return;
    }

    const logEntry = `[${new Date().toISOString()}] ${message}\n`;

    fs.appendFile(logFilePath, logEntry, (err) => {
        if (err) {
            console.error('Error writing to log file:', err);
            return res.status(500).json({error: 'Failed to save log'});
        }
        res.json({success: true});
    });
});

app.get('/api/get-all-settings', async (req: Request, res: Response) => {
    const reqIp = req.ip;
    logger.debug("reqIP:", reqIp);
    const ips_allowed = secrets.settings.UNITY.IPs_ALLOWED;
    if (reqIp === undefined || !ips_allowed.includes(reqIp)) {
        res.status(400).json({error: `Invalid ip address: ${reqIp}`});
        return;
    }

    res.json({
        hass: secrets.settings.HASS,
        seq: secrets.settings.SEQ,
        markers: secrets.settings.MARKER_JSON_FILEPATH
    })
});


app.post('/api/login', async (req: Request, res: Response) => {
    const {username, password} = req.body;
    const credentials = {username, password};
    logger.debug("Credentials received:", credentials);

    if (JSON.stringify(secrets.settings.credentials) === JSON.stringify(credentials)) {
        const sessionId = generateSessionId();
        const session = req.session as CustomSessionData;
        session.username = username;
        session.sessionId = sessionId;
        session.isFirstMsg = true;

        logger.info({
            sessionId: session.sessionId,
            msgType: "system",
            message: `Session ${session.sessionId} initialized`,
            currNode: currNode
        });

        writeConfig(null)
        res.json({
            success: true,
            sessionId,
            initialMessage: "Ciao sono Rulebot",
            currNode: currNode
        });
    } else {
        res.cookie('loggedIn', 'false', {httpOnly: true});
        res.json({success: false});
    }
});
app.get("/force-login-admin", async (req: Request, res: Response) => {
    // Do a POST request to the login endpoint with the admin credentials
    const username = secrets.settings.credentials.username;
    const credentials = secrets.settings.credentials;
    if (JSON.stringify(secrets.settings.credentials) === JSON.stringify(credentials)) {
        const sessionId = generateSessionId();
        // Memorizza i dati nella sessione
        const session = req.session as CustomSessionData
        session.username = username;
        session.sessionId = sessionId;
        session.isFirstMsg = true;

        logger.info(
            {
                sessionId: session.sessionId,
                msgType: "system",
                message: `login success ${session.sessionId}`,
                currNode: currNode
            }
        );
        writeConfig(null)
        res.json({success: true});
    } else {
        res.cookie('loggedIn', 'false', {httpOnly: true});
        res.json({success: false});
    }
});

// Route per visualizzare la pagina di login
app.get('/', isAuthenticated, (req: Request, res: Response) => {
    res.redirect('chat');
});

// Route per visualizzare la pagina di login
app.get('/login', (req: Request, res: Response) => {
    res.sendFile(__dirname + '/public/login.html');
});

// Route per la chat, protetta da autenticazione
app.get('/chat', isAuthenticated, (req: Request, res: Response) => {
    res.sendFile(__dirname + '/public/chat.html');
});

// Logout
app.post('/api/logout', (req: Request, res: Response) => {
    const sessionId = (req.session as CustomSessionData).sessionId
    req.session.destroy((err) => {
        if (err) {
            res.status(500).json({success: false, message: 'Errore durante il logout'});
        }
        logger.info(
            {
                sessionId: sessionId,
                msgType: "system",
                message: `logout success ${sessionId}`,
                currNode: "unknown"
            }
        );
        currNode = "rootAgent"
        res.clearCookie('connect.sid');
        res.json({success: true});
    });
});

// TTS Endpoint
app.post('/api/generate-speech', async (req: Request, res: Response): Promise<void> => {
    const {message} = req.body;
    const filePath = path.join(__dirname, 'api-store-files/generated_audio.mp3');

    if (!message) {
        res.status(400).json({success: false, message: 'No message provided'});
        return;
    }
    logger.debug("Message:", message);

    try {
        // Step 1: generate audio
       const response: any = await audioUtils.generateAudio(message);

        // Step 2: Save the audio file locally using filePath
        //fs.writeFileSync(filePath, response.data);
        //logger.debug('Audio file saved successfully.');

        // Step 3: Send the audio data back to Unity as a response
        res.setHeader('Content-Type', 'audio/mp3');
        res.setHeader('Content-Disposition', 'attachment; filename="generated_audio.mp3"');
        res.status(200).send(response.data);  // Send the raw binary audio data back to Unity
    } catch (err: any) {
        logger.error('Error generating speech:', err);
        if (err?.response?.status === 400 && err?.response?.data?.error?.message?.includes("policy")) {
            res.status(400).json({
                success: false,
                message: "La richiesta è stata bloccata dal filtro contenuti di Azure OpenAI. Prova a riformulare il tuo messaggio utilizzando altre parole."
            });
        } else {
            res.status(500).json({ success: false, message: 'Error generating speech' });
        }
    }
});

//STT endpoint
app.use('/api/audio', express.raw({type: 'application/octet-stream', limit: '10mb'}));
app.post('/api/audio', async (req: Request, res: Response): Promise<void> => {
    const audioBytes = req.body;

    // Ensure the request body is not empty
    if (!audioBytes || !audioBytes.length) {
        res.status(400).json({success: false, message: 'No audio bytes received'});
        return
    }
    // Define the file path where the audio will be saved
    const filePath = path.join(__dirname, 'api-store-files/received_audio.wav');

    // Write the audio bytes to a .wav file
    try {
        fs.writeFileSync(filePath, audioBytes);
        let transcription = "";
        try {
            transcription = await audioUtils.transcribeAudio(filePath, sttModel)
        }catch(err: any) {
            logger.error("Error from STT:", err);
            if (err?.response?.status === 400 && err?.response?.data?.error?.message?.includes("content management policy")) {
                res.status(400).json({
                    success: false,
                    message: "La richiesta è stata bloccata dal filtro contenuti di Azure OpenAI. Prova a riformulare il tuo messaggio."
                });
                return;
            } else {
                res.status(500).json({ success: false, message: 'Error processing audio file', error: err?.message || err?.response?.data?.error?.message || 'Unknown error' });
                return;
            }
        }
        logger.debug("Transcription:", transcription);
        res.status(200).json({success: true, transcription});
    } catch (error) {
        logger.error("Error handling audio file:", error);
        // Check if the error is an instance of Error
        if (error instanceof Error) {
            res.status(500).json({success: false, message: 'Error processing audio file', error: error.message});
        } else {
            res.status(500).json({success: false, message: 'Unknown error occurred'});
        }
    } finally {
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
    }
});

// Fake answer endpoint
app.post('/api/fake-answer', async (req: Request, res: Response): Promise<void> => {
    const {message} = req.body;
    const fakeAnswer = "Questa e' una risposta finta al messaggio: " + message;
    res.status(200).json({success: true, message: fakeAnswer});
});

// Avvio del server
app.listen(port, "0.0.0.0", () => {
    logger.debug(`Server TypeScript attivo su http://localhost:${port}`);
    JConsole.log(`Server TypeScript attivo su http://localhost:${port}`);
});

app.get('/usermessages', isAuthenticated, (req: Request, res: Response) => {
    res.sendFile(__dirname + '/public/usermessages.html');
});

//endregion

// Merging tools into a tool node
const tools = [
    getFramedPointedGrabbedObjectsTool,
    //getAvailableObjectsTool,
    getAutomationsTool,
    //getMultimediaFilesTool,
    findCloseObjectsTool,
    getExpressionsTool,

    listObjectsTool,
    //getObjectDetailsTool,
];
const toolNode = new ToolNode(tools);
//endregion

const model = (llm_utils.loadChatLLM() as any).bindTools(tools, {parallel_tool_calls: true});
const modelToolsNone = llm_utils.loadChatLLM().withConfig({
    configurable: {tool_choice: "none"}
});
const sttModel = llm_utils.loadOpenAIBaseModel();
const agents = [
    //"startAgent",
    "rootAgent",
    //"defineAgent", "exploreAgent", "refineAgent", "askConfirmationAgent", "exportAgent",
    "exploreAgent", "refineAgent", "askConfirmationAgent", "exportAgent",
    //"taskModellingAgent", "taskModellingExploreAgent", "taskModellingConfirmationAgent", "taskModellingExportAgent"
    "taskModellingExploreAgent", "taskModellingConfirmationAgent", "taskModellingExportAgent",
    "resetAgent"
];

const StateAnnotation = Annotation.Root({
    ...MessagesAnnotation.spec,
    currNode: Annotation<string>,
    threadId: Annotation<string>,

    resetEvent: Annotation<boolean>,

    abstractPlan: Annotation<AbstractPlan>,
});

// Helper function to avoid duplication in agent functions
const invokeWithSystemTemplate = async (
    prompt: string,
    state: typeof StateAnnotation.State,
    runnable: RunnableConfig,
    newCurrentNode: string,
    withTools: boolean = true
) => {
    logger.debug("************** start invokeWithSystemTemplate **************")
    logger.debug("GENERANDO LA RISPOSTA DEL NODO: " + newCurrentNode);

    /* append mentioned objects' description */
    const kTopObjects = await retrieveLastKTopObjects(state, env.RETRIEVE_NUM_LAST_MESSAGES);
    const objectDetailsMsg =
        kTopObjects.length > 0
            ? {
                role: "system" as const,
                content: `<OBJECT_DETAILS>\n${JSON.stringify(kTopObjects, null, 2)}\n</OBJECT_DETAILS>`,
            }
            : null;

    // change prompt if there is a plan
    const threadId = runnable?.configurable?.thread_id;
    const abstractPlan = state?.abstractPlan;
    logger.debug("PIANO DISPONIBILE: " + JSON.stringify(abstractPlan, null, 2))

    const llmToUse = withTools ? model : modelToolsNone;
    let finalPrompt = prompt;
    if(abstractPlan){
        finalPrompt = await P.tellXRTemplate.format(
            {
                template: prompt,
                plan: abstractPlan,
            }
        );
    }

    const startPerf = performance.now();
    finalPrompt = minifyString(finalPrompt);

    if (loopDetected(state)) {
        logger.debug("The system detected a loop, now it's forcing the model to generate an answer.")
        state.messages.push(
            new SystemMessage(
                "SYSTEM RECOVERY MODE:\n" +
                "You MUST produce a non-empty textual response to the user.\n" +
                "You are FORBIDDEN from calling tools.\n" +
                "Use ONLY the information already available.\n" +
                "If something is missing, ask ONE clarification question.\n" +
                "Do NOT stay silent."
            )
        );
    }

    const response = await llmToUse.invoke(
        [
            {role: "system", content: finalPrompt},
            ...(objectDetailsMsg ? [objectDetailsMsg] : []),
            //...state.messages,
            ...prepareMessagesForRouting(state.messages, true)
        ]
    );

    const endPerf = performance.now();
    console.log(`[invokeWithSystemTemplate] Tempo impiegato: ${(Number)((endPerf - startPerf)/1000).toFixed(3)}s`);

    logger.debug(`tell-xr response: ${JSON.stringify(response.usage_metadata)}`)

    currNode = newCurrentNode;

    logger.info(
        {
            sessionId: threadId,
            msgType: "agent",
            message: response.content.toString(),
            currNode: currNode
        }
    );
    logger.debug("************** end invokeWithSystemTemplate **************")

    return {
        ...state,
        currNode: newCurrentNode,
        messages: response,
        threadId: runnable?.configurable?.thread_id,
    }
};

//region Agent Functions
const rootAgent = async (state: typeof StateAnnotation.State, runnable: RunnableConfig) =>
    invokeWithSystemTemplate(P.xr2_0.rootAgent(), state, runnable, "rootAgent")
const askHuman = async (state: typeof StateAnnotation.State, runnable: RunnableConfig) => {
    return state;
}
// automation workflow agents
// const defineAgent = async (state: typeof StateAnnotation.State, runnable: RunnableConfig) =>
//     invokeWithSystemTemplate(P.xr.defineAgent(), state, runnable, "defineAgent");
const exploreAgent = async (state: typeof StateAnnotation.State, runnable: RunnableConfig) =>
    invokeWithSystemTemplate(P.xr2_0.exploreAgent(), state, runnable, "exploreAgent");
const refineAgent = async (state: typeof StateAnnotation.State, runnable: RunnableConfig) =>
    invokeWithSystemTemplate(P.xr2_0.refineAgent(), state, runnable, "refineAgent");
const askConfirmationAgent = async (state: typeof StateAnnotation.State, runnable: RunnableConfig) =>
    invokeWithSystemTemplate(P.xr2_0.askConfirmationAgent(), state, runnable, "askConfirmationAgent", false);
const exportAgent = async (state: typeof StateAnnotation.State, runnable: RunnableConfig) => {
    // create/modify expression(s)
    await generateJSONAutomation(state)
    return {
        ...state,
        currNode: "exportAgent"
    };
}
// expression workflow agents
//const taskModellingAgent = async (state: typeof StateAnnotation.State, runnable: RunnableConfig)=>
// invokeWithSystemTemplate(P.xr.taskModellingAgent(), state, runnable, "taskModellingAgent");
const taskModellingExploreAgent = async (state: typeof StateAnnotation.State, runnable: RunnableConfig) =>
    invokeWithSystemTemplate(P.xr2_0.taskModellingExploreAgent(), state, runnable, "taskModellingExploreAgent");
const taskModellingConfirmationAgent = async (state: typeof StateAnnotation.State, runnable: RunnableConfig) =>
    invokeWithSystemTemplate(P.xr2_0.taskModellingConfirmationAgent(), state, runnable, "taskModellingConfirmationAgent", false);
const taskModellingExportAgent = async (state: typeof StateAnnotation.State, runnable: RunnableConfig) => {
    // create/modify automation(s)
    await generateJSONProcedure(state, state?.abstractPlan)
    if (state.abstractPlan) {
        // @ts-ignore
        state.abstractPlan = null;
        writeConfig(null);
    }
    return {
        ...state,
        currNode: "taskModellingExportAgent"
    };
}

const resetAgent = async (state: typeof StateAnnotation.State, runnable: RunnableConfig) => {
    logger.debug("^^^^^^^ start resetAgent ^^^^^^^^^^")

    // @ts-ignore
    const prompt = state.currNode === "taskModellingExportAgent" ?
        P.xr2_0.taskModellingExportAgent() :
        P.xr2_0.exportAgent(!!state?.abstractPlan?.plan, state?.abstractPlan?.plan?.newAutomations?.[0]?.description);

    // update plan
    if (state.abstractPlan) {
        state.abstractPlan = await updatePlan(state.abstractPlan);
    }
    logger.debug("[resetAgent] ho controllato se aggiornare il piano")

    // generate response
    const nextState = await invokeWithSystemTemplate(
        prompt,
        state,
        runnable,
        "resetAgent",
        false
    );
    logger.debug("[resetAgent] ho generato la risposta")

    // clean marker
    nextState.resetEvent = true;
    nextState.currNode = "resetAgent";
    currNode = "resetAgent";

    logger.debug("^^^^^^^ end resetAgent ^^^^^^^^^^")
    return nextState;
};

async function resetMemory(state: any){
    let lastSnapshot: StateSnapshot | undefined;
    const config = {
        "configurable": {
            "thread_id": state.threadId,
        }
    }
    for await (const snap of graph.getStateHistory(config)) {
        lastSnapshot = snap;
    }

    if (lastSnapshot !== undefined) {
        const currentState = await graph.getState(config);

        const msgs = state.messages ?? [];
        const nonEmpty = (m: any) => {
            const c = m?.content;
            if (typeof c === "string") return c.trim().length > 0;
            if (Array.isArray(c)) return c.some(p => (typeof p === "string" ? p.trim().length > 0 : (p?.text ?? "").trim().length > 0));
            return !!c;
        };
        const lastAI = [...msgs].reverse().find(m => m?._getType?.() === "ai" && nonEmpty(m));
        const lastHuman = [...msgs].reverse().find(m => m?._getType?.() === "human");
        const abstractPlan = currentState.values.abstractPlan;

        // update graph's state
        const newValues = {
            ...lastSnapshot.values,
            messages: [lastAI, lastHuman],
            abstractPlan: abstractPlan,
            currNode: "resetAgent"
        };
        await graph.updateState(lastSnapshot.config, newValues);
    }
}

// async function forcedToolCalls(sessionId: any, node: string){
//     const forcedAiMessage = new AIMessage({
//         content: "force tools call",
//         tool_calls: [
//             { id: `force_getAutomations`, name: "getAutomations", args: {} },
//             { id: `force_getExpressions`, name: "getExpressions", args: {} },
//             //{ id: `force_getAvailableObjects`, name: "getAvailableObjects", args: {} },
//             { id: `force_listObjects`, name: "listObjects", args: {} },
//         ],
//     });
//     const result = await toolNode.invoke({"messages": [forcedAiMessage]});
//     await graph.updateState(
//         {configurable: {thread_id: sessionId}},
//         {messages: [forcedAiMessage, ...result.messages]},
//         node
//     )
// }

async function checkIfUserIsPlanning(lastMessage: string, state: any) {
    // extract plan
    let plan = null;
    if (state) {
        plan = await extractPlan(lastMessage, state);
    }

    if (plan) {
        return {
            abstractPlan: {
                plan: plan
            }
        }
    }
}

async function getNextNode(state: typeof StateAnnotation.State) {
    const threadId = state.threadId;

    logger.debug("-----------------start GetNextNode-----------------");

    let lastMessage = state.messages[state.messages.length - 1];
    let lastMessageContent = lastMessage?.content;
    //type can be human || ai || tool
    let msgType = lastMessage._getType();

    logger.debug("Curr Node:", state.currNode, "Msg Type:", msgType);

    /* Handle message types */
    if (msgType === "ai") {
        let lastMessageAI = lastMessage as AIMessage;
        if (Array.isArray(lastMessageAI.tool_calls) && lastMessageAI.tool_calls.length > 0) {
            logger.debug("tool_call");
            logger.debug("-----------------end GetNextNode-----------------");
            return "tools";
        } else {
            logger.debug("ai msg goto askHuman");
            logger.debug("-----------------end GetNextNode-----------------");
            return "askHuman";
        }
    } else if (msgType === "system") {
        logger.debug("system force tools call")
        logger.debug("-----------------end GetNextNode-----------------");
        return "askHuman";
    } else {
        //human msg the model will decide which will be the next node
        logger.debug("Human msg", lastMessageContent);

        logger.info(
            {
                sessionId: threadId,
                msgType: "user",
                message: lastMessageContent.toString(),
                currNode: ""
            }
        );
    }

    /* Find next node */
    const CATEGORIZATION_HUMAN_TEMPLATE = lastMessageContent;
    let CATEGORIZATION_SYSTEM_TEMPLATE = state.currNode === "resetAgent" ?
        PromptRoutingGetNextNodeXR["rootAgent"] : PromptRoutingGetNextNodeXR[state.currNode];


    /*logger.debug(`${JSON.stringify(state?.abstractPlan)} - ${JSON.stringify(state?.abstractPlan?.plan?.newAutomations)} - ${state.currNode === "rootAgent" || state.currNode === "resetAgent"} -
    ${state?.abstractPlan && state?.abstractPlan?.plan?.newAutomations &&
    state.abstractPlan.plan.newAutomations.length > 0 &&
    (state.currNode === "rootAgent" || state.currNode === "resetAgent")}
    `)*/
    if (
        state?.abstractPlan && state?.abstractPlan?.plan?.newAutomations &&
        state.abstractPlan.plan.newAutomations.length > 0 &&
        (state.currNode === "rootAgent" || state.currNode === "resetAgent")
    )
    {
        logger.debug("È presente un piano e il numero di automazioni è maggiore di 0 uso il prompt di automationsToCreateRootAgent.")
        CATEGORIZATION_SYSTEM_TEMPLATE = PromptRoutingGetNextNodeXR["automationsToCreateRootAgent"]
    }
    //CATEGORIZATION_SYSTEM_TEMPLATE = minifyString(CATEGORIZATION_SYSTEM_TEMPLATE)

    logger.debug("Sto usando il prompt di routing del nodo: " + state.currNode)

    let categorizationResponse: any = {node: '', judge: ''};
    const model_routing = llm_utils
        //.loadRoutingLLM()
        .loadReasoningLLM()
        .withStructuredOutput(ResponseRouterSchema, { method: "json_schema" });

    const startPerf = performance.now();
    while (!agents.includes(categorizationResponse.node)) {
        if (categorizationResponse.node !== '') {
            CATEGORIZATION_SYSTEM_TEMPLATE += `\n-ATTENZIONE, il nodo ${categorizationResponse.node} non esiste. Riprova.`;
        }
        //logger.debug("JUDGE ROUTING - STO USANDO QUESTO DIALOGO:\n" + JSON.stringify(state.messages, null, 2));
        categorizationResponse = await model_routing.invoke([
            {role: "system", content: CATEGORIZATION_SYSTEM_TEMPLATE},
            //...state.messages,
            ...prepareMessagesForRouting(state.messages, true),
            {role: "human", content: CATEGORIZATION_HUMAN_TEMPLATE},
        ]);

    }
    const endPerf = performance.now();
    console.log(`[getNextNode] Tempo impiegato: ${(Number)((endPerf - startPerf)/1000).toFixed(3)}s`);


    // read config and confirm next node
    let jsonConfig = await readConfig();
    nextNode = state.currNode;
    if (categorizationResponse.node !== undefined) {
        if(jsonConfig.flagAskConfirmNode){
            nextNode = await confirmNode(categorizationResponse.node, agents)
        }else{
            nextNode = categorizationResponse.node;
        }
        //nextNode = categorizationResponse.node;
    } else {
        throw new Error("Failed to extract next node from categorization response:\n" + categorizationResponse);
    }

    logger.debug(`\nJudge response:\n${categorizationResponse.reasoning}\nNEXT NODE EXTRACTED: ${nextNode}`);

    logger.debug("-----------------end GetNextNode-----------------\n");
    logger.info(
        {
            sessionId: threadId,
            msgType: "routing",
            message: nextNode,
            currNode: state.currNode
        }
    );
    return nextNode;
}

//endregion

let builder = new StateGraph(StateAnnotation)
    //.addNode("startAgent", startAgent)
    .addNode("rootAgent", rootAgent)

    .addNode("askHuman", askHuman)

    // privacy + general info
    //.addNode("introductionAgent", introductionAgent)

    // automation workflows
    //.addNode("defineAgent", defineAgent)
    .addNode("exploreAgent", exploreAgent)
    .addNode("refineAgent", refineAgent)
    .addNode("askConfirmationAgent", askConfirmationAgent)
    .addNode("exportAgent", exportAgent)

    // task modelling workflows
    //.addNode("taskModellingAgent", taskModellingAgent)
    .addNode("taskModellingExploreAgent", taskModellingExploreAgent)
    .addNode("taskModellingConfirmationAgent", taskModellingConfirmationAgent)
    .addNode("taskModellingExportAgent", taskModellingExportAgent)

    .addNode("resetAgent", resetAgent)
    // tools
    .addNode("tools", toolNode);

builder = builder
    .addEdge("__start__", "rootAgent")
    .addConditionalEdges("rootAgent", getNextNode)

    .addConditionalEdges("askHuman", getNextNode)
    //.addConditionalEdges("tools", getNextNode)
    .addConditionalEdges("tools", (state) => {
        logger.debug("After tools, returning to:", state.currNode);
        return state.currNode;
    })

    //.addConditionalEdges("defineAgent", getNextNode)
    .addConditionalEdges("exploreAgent", getNextNode)
    .addConditionalEdges("refineAgent", getNextNode)
    .addConditionalEdges("askConfirmationAgent", getNextNode)
    //.addConditionalEdges("exportAgent", getNextNode)
    //.addEdge("exportAgent", "rootAgent")

    //.addConditionalEdges("taskModellingAgent", getNextNode)
    .addConditionalEdges("taskModellingExploreAgent", getNextNode)
    .addConditionalEdges("taskModellingConfirmationAgent", getNextNode)
    //.addConditionalEdges("taskModellingExportAgent", getNextNode)
    //.addEdge("taskModellingExportAgent", "rootAgent")

    .addEdge("exportAgent", "resetAgent")
    .addEdge("taskModellingExportAgent", "resetAgent")
    .addConditionalEdges("resetAgent", getNextNode);

logger.debug("Added edges!");

const messagesMemory = new MemorySaver();

const graph = builder.compile({
    checkpointer: messagesMemory,
    interruptBefore: ["askHuman"],
    //interruptAfter: ["exportAgent", "taskModellingExportAgent"]
    //interruptAfter: ["tools"]
});

export {
    app,
    graph,
}

