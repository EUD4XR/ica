import {retrieveRelevantObjects} from "../retrieve-objects";
import {env} from "../env";
import {getAutomations, getExpressions, listObjectsInfo} from "../tools/hass-getters";
import {SystemMessage} from "@langchain/core/messages";

function prepareMessagesForRouting(messages: any[], includeTools: boolean = false) {
    return messages
        .filter(m => {
            const type = m._getType ? m._getType() : null;
            if (!includeTools && type === "tool") return false;
            return true;
        })
        .map(m => {
            const type = m._getType ? m._getType() : null;
            let role = "assistant";

            if (type === "human") role = "user";
            if (type === "system") role = "system";
            if (type === "ai") role = "assistant";
            if (type === "tool") role = "assistant";
            return {
                role,
                content:
                    typeof m.content === "string"
                        ? minifyString(m.content)
                        : m.content
            };
        });
}

function getLastKMessages(state: any, numMessages: number = -1) {
    const filteredMessages = state?.values?.messages || state?.messages
        .filter((m: any) => {
            const type = m._getType();
            return type === "human" || type === "ai";
        });

    const lastKMessages = (numMessages === -1 ? filteredMessages : filteredMessages.slice(-numMessages))
        .map((m: any) => m.content as string)
        .join(" ");

    return lastKMessages;
}

async function retrieveLastKTopObjects(state: any, numMessages: number = -1) {
    const lastKMessages = getLastKMessages(state, numMessages);
    const objects = await retrieveRelevantObjects([lastKMessages], env.K_TOP_DEVICES, env.RETRIEVE_MIN_SCORE);
    return objects;
}

function minifyString(str: string) {
    return str.replace(/\s+/g, " ").trim();
}

async function confirmNode(proposed: string, agents: any){
    const readline = await import("readline");
    const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout
    });

    const askWithTimeout = (question: string, timeoutMs: number): Promise<string> => {
        return new Promise(resolve => {
            let resolved = false;

            const timer = setTimeout(() => {
                if (!resolved) {
                    resolved = true;
                    console.log(`\nNessuna risposta entro ${timeoutMs / 1000} secondi. Procedo con "y".`);
                    resolve("y");
                }
            }, timeoutMs);

            rl.question(question, answer => {
                if (!resolved) {
                    resolved = true;
                    clearTimeout(timer);
                    resolve(answer.trim().toLowerCase());
                }
            });
        });
    };

    const answer = await askWithTimeout(
        `Nodo proposto: ${proposed}. Confermi? (y/n) [timeout 10s]: `,
        10000
    );
    rl.close();
    if (answer === "y" || answer === "") {
        return proposed;
    }

    console.log("\nLista agenti disponibili:");
    agents.forEach((ag: any, idx: any) => {
        console.log(`${idx + 1}) ${ag}`);
    });
    const readline2 = await import("readline");
    const rl2 = readline2.createInterface({
        input: process.stdin,
        output: process.stdout
    });
    const ask2 = (q: string) => new Promise<string>(resolve => rl2.question(q, resolve));

    let chosenNode: string | null = null;
    while (chosenNode === null) {
        const numInput = (await ask2(`\nSeleziona il numero del nodo desiderato: `)).trim();
        const index = parseInt(numInput, 10) - 1;

        if (!isNaN(index) && index >= 0 && index < agents.length) {
            chosenNode = agents[index];
            console.log(`Hai selezionato: ${chosenNode}`);
        } else {
            console.log(`Input non valido! Riprova.`);
            console.log(`Inserisci un numero tra 1 e ${agents.length}.`);
        }
    }
    rl2.close();
    proposed = chosenNode;
    return proposed;
}

const MAX_NUM_CALLING = 2
function loopDetected(state: any): boolean {
    let lastHumanIndex = -1;
    for (let i = state.messages.length - 1; i >= 0; i--) {
        if (state.messages[i]._getType() === "human") {
            lastHumanIndex = i;
            break;
        }
    }
    if (lastHumanIndex === -1) return false;
    const recentMessages = state.messages.slice(lastHumanIndex + 1);
    const muteToolCalls = recentMessages.filter((m: any) =>
        m._getType() === "ai" &&
        (!m.content || (typeof m.content === "string" && m.content.trim() === "")) &&
        Array.isArray((m as any).tool_calls) &&
        (m as any).tool_calls.length === 1
    );
    if (muteToolCalls.length < MAX_NUM_CALLING) return false;
    const toolName =
        (muteToolCalls[muteToolCalls.length - 1] as any).tool_calls[0].name;
    return muteToolCalls
        .slice(-MAX_NUM_CALLING)
        .every((m: any) => (m as any).tool_calls[0].name === toolName);
}

async function forcedToolCalls(graph: any, sessionId: any, node: string){
    const automations = await getAutomations();
    const expressions = await getExpressions();
    const objects = await listObjectsInfo();
    const systemMessage = new SystemMessage({
        content: `<PRELOADED_DATA>
Dati aggiornati dal sistema (non richiamare i tool per questi dati, sono già forniti):

<AUTOMATIONS>
${JSON.stringify(automations, null, 2)}
</AUTOMATIONS>

<EXPRESSIONS>
${JSON.stringify(expressions, null, 2)}
</EXPRESSIONS>

<OBJECTS>
${JSON.stringify(objects, null, 2)}
</OBJECTS>
</PRELOADED_DATA>`
    });
    await graph.updateState(
        {configurable: {thread_id: sessionId}},
        {messages: [systemMessage]},
        node
    )
}

export {
    prepareMessagesForRouting,
    getLastKMessages,
    retrieveLastKTopObjects,

    forcedToolCalls,

    minifyString,
    confirmNode,
    loopDetected
}