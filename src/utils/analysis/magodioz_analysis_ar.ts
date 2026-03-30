// @ts-ignore

import * as fs from 'fs';
import * as path from 'path';
import * as mammoth from 'mammoth';
import {PromptTemplate} from "@langchain/core/prompts";
import {ChatOpenAI} from "@langchain/openai";
import {z} from "zod";
import {logger} from "../logger";
import {secrets} from "../../secrets";

const folderPath = 'C:\\Users\\sandr\\Documents\\eud4xr-test\\mago di oz\\ar\\subs';
const taskPattern = /(TASK\s*[2-4])/gi;
const speakerPattern = /^(Utente\d*|Editor):|^(Moderatore):/;
const endTask4Pattern = /^File\s*2/;

const StateQuantityMagodiozSchema = z.object({
    name: z.string().describe("Il nome dello stato (define, explore, refine, confirm, export)."),
    num: z.number().describe("Quante volte lo ha raggiunto."),
})

const TransitionsMagodiozSchema = z.object({
    statePrevious: z.string().describe("Stato precedente (define, explore, refine, confirm, export)."),
    stateCurrent: z.string().describe("Stato corrente (define, explore, refine, confirm, export)."),
    //reason: z.string().describe("Perché?"),
    message: z.string().describe("Frase utente, o editor")
})

const MagodiozAnalysisSchema = z.object({
    states: z.array(z.string()).describe("Quali fasi ha raggiunto (define, explore, refine, confirm, export)."),
    transitions: z.array(TransitionsMagodiozSchema).describe("Lista d. "),
    recap: z.array(StateQuantityMagodiozSchema).describe("Riepilogo quantificativo degli stati raggiunti. IL NUMERO DI TRANSIZIONI DEVE CORRISPONDERE ALLA SOMMA DEGLI STATI RAGGIUNTI")
});

const modelDialog = new ChatOpenAI({
    model: "gpt-4o-mini",
    temperature: 0,
    openAIApiKey: secrets.settings.OPENAI.API_KEY
})

const modelAnalyzer = new ChatOpenAI({
    model: "gpt-4o",
    temperature: 0,
    openAIApiKey: secrets.settings.OPENAI.API_KEY
}).withStructuredOutput(MagodiozAnalysisSchema);

type DialogEntry = {
    agent: 'utente' | 'ai';
    content: string;
};

type TaskDialogs = {
    [key: string]: DialogEntry[];
};

type OverallRecap = {
    transitions: Record<string, number>;
    states: Record<string, number>;
};

// @ts-ignore
async function processFilesInFolder(folderPath: string): Promise<OverallRecap> {
    const allDialogs: TaskDialogs = {
        TASK_2: [],
        TASK_3: [],
        TASK_4: []
    };
    const overallRecap: OverallRecap = {
        transitions: {},
        states: {
            'start': 0,
            'define': 0,
            'explore': 0,
            'refine': 0,
            'confirm': 0,
            'export': 0
        }
    };

    const files = fs.readdirSync(folderPath).filter(file => file.endsWith('.txt'));

    for (const file of files) {
        logger.debug(`File in esame: ${file}`);

        // get dialogues
        const filePath = path.join(folderPath, file);
        const res = fs.readFileSync(filePath, 'utf-8');

        const template_extraction = `Il tuo compito è leggere il file di testo in input, renderlo più coerente e suddividilerlo in un dialogo tra utente e moderatore in base al tuo giudizio.\n<Context>Un test utente in cui all'utente è richiesto di creare 5 automazioni domotiche nel formato ECA, Event(s)-Condition(s)-Action(s) + una modifica. Il test è ambientato in una smart home</Context>\n<Instructions>Voglio una riga per ogni interazione. Ogni riga deve iniziare con Utente: o Moderatore: a seconda della persona che ha pronunciato quella frase.</Instructions>\n\n<Text>${res}</Text>`

        console.log("sto lavorando sul file")

        const dialog = await modelDialog.invoke(template_extraction);

        console.log(dialog.content)

        const template = "<ROLE>Devi valutare le fasi che segue un utente quando crea, con l'aiuto di un agente intelligente, delle automazioni.</ROLE>" +
            "\n\n" +
            "<CONTEXT>" +
            "\nUn'automazione è composta da:\n- un evento, o trigger, (obbligatorio);\n- una o più azioni (è obbligatorio avere almeno un'azione);\n- una o più condizioni (la presenza di una condizione è opzionale). " +
            "\n\nNello specifico, andrai a esaminare il dialogo tra utente e agente intelligente nel corso di un test utente." +
            "\n\nIn questo test, all'utente è stato richiesto di completare 3 task: " +
            "\n- Task 2: creare due automazioni semplici;" +
            "\n- Task 3: creare due automazioni complesse;" +
            "\n- Task 4: modificare una qualsiasi delle automazioni create in precedenza." +
            "\n\nRappresentiamo il flusso mentale dell'utente, nella creazione di un'automazione con l'aiuto di un'AI, in 4 fasi o stati:" +
            "\n-Define, where users, or editors, declare the automation objectives they want to reach, often using high-level, ambiguous terms. This could imply specifying the final outcome that users, or editors, want to achieve, or the automation \"intent\", i.e., \\enquote{\\textit{I don't want to feel cold when I return home}} or \\enquote{\\textit{I want the virtual door to become invisible}}. If users, or editors, can express their automation in terms of specific sensors and devices from the beginning, this phase can be skipped and users, or editors, can go directly to the next one (Explore)." +
            "\n-Explore, where the user, or editor, explores and determines which objects and capabilities will be involved to realise the desired automation concretely. Thus, while the previous phase answers to \"what\" should be achieved, this phase aims to understand \"how\" to realise the intent defined before. Here, the intelligent agent, leveraging the description of the environment and its content, supports the user, or editor, in identifying the objects, virtual or physical, to utilise to achieve the intention specified in the previous stage. For instance, it may suggest using the heat pump to warm the house. The output of this stage is still an incomplete automation, where the user, or editor, has typically selected the objects and their capabilities that will form the basis of the automation." +
            "\n-Refine, where the chatbot and the user, or editor, refine the automation to finally meet the desired goal. In this stage, the agent may ask the user, or editor, to specify any necessary parameters, such as the time or the minimum temperature threshold for activating the heat pump or the distance from home, which may trigger the event \\enquote{\\textit{when I return home}}, exploiting the smartphone GPS to understand when the user, or editor, returns home. It may also request to disambiguate a \"reverse\" scenario, such as what to do when the house temperature becomes too high, or suggest adding conditions, i.e., to switch off the heat pump once a certain temperature is reached. The output of this step is a valid automation within the environment." +
            "\n-Confirm, where the end-user, or editor, confirms and saves the automation generated with the help of the intelligent agent, or chooses to discard it.\n" +
            "\n-Export, quando il moderatore conferma che l'automazione è stata salvata." +
            "</CONTEXT>" +
            "\n\n"+
            "<TASKS>" +
            "\nPer ogni frase pronunciata dall'utente devi definire in quale dei 5 stati ci troviamo." +
            "\nPer ogni frase pronunciata dall'utente devi indicare lo stato di partenza (dalla frase precedente) e lo stato di arrivo (quella corrente)." +
            //"\nRiporta la frase pronunciata dal moderatore solo quando si raggiunge la Export." +
            // "\n-fase di partenza, se ha già raggiunto una delle 4 fasi che abbiamo elencato prima altrimenti va bene start, e fase di arrivo;" +
            // "\n-per ogni fase, quante volte lo ha raggiunto."+
            "</TASKS>";

        const promptTemplate = new PromptTemplate(
            {
                template:
                    {template}+
                    "\n\nDialogo da analizzare:\n{dialog}",
                inputVariables: ["dialog"],
            }
        );

        const prompt = await promptTemplate.format(
            {
                dialog: dialog.content
            }
        );

        let response = null;
        while(response === null){
            try {
                response = await modelAnalyzer.invoke(prompt);
            }
            catch(e) {
                console.error(`ERROR with ${filePath}`);
                response = null;
            }
        }

        console.log(response)

        logger.debug(`\tstates: ${response.states}`);
        logger.debug(`\ttransitions: ${JSON.stringify(response.transitions, null, 2)}`);
        logger.debug(`\trecap: ${JSON.stringify(response.recap, null, 2)}`);

        response.recap.forEach((item) => {
            overallRecap.states[item.name] += item.num;
        });
        response.transitions.forEach((transition) => {
            const transitionKey = `${transition.statePrevious}->${transition.stateCurrent}`;
            if(transitionKey in overallRecap.transitions) {
                overallRecap.transitions[transitionKey] += 1;
            }else{
                overallRecap.transitions[transitionKey] = 1;
            }
        });
    }

    return overallRecap;
}

processFilesInFolder(folderPath).then(overallRecap => {
    logger.debug("\n\nOverall Recap:");
    logger.debug(JSON.stringify(overallRecap, null, 2));
});