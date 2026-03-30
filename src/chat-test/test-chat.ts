import request from "supertest";
import { app } from "../server-xr";
import {AIMessage, BaseMessage, HumanMessage, ToolMessage} from "@langchain/core/messages";
import {getAutomations, getRealVirtualDevicesInfo, getExpressions} from "../tools/hass-getters";
import path from "path";
import fs from "fs";


const toolMap = {
    "getAutomations": getAutomations,
    "getExpressions": getExpressions,
    "getAvailableObjects": getRealVirtualDevicesInfo,
};


async function loadDialogue(fileName: string) {
    const filePath = path.join(__dirname, "testMessages", fileName);
    const jsonData = JSON.parse(fs.readFileSync(filePath, "utf-8"));

    const messages: BaseMessage[] = await Promise.all(jsonData?.messages.map(async (m: any, i:any) => {
        if (!m.role || !("content" in m)) {
            throw new Error(`Messaggio ${i} non valido: manca 'role' o 'content'.`);
        }

        switch (m.role) {
            case "user":
                return new HumanMessage({ content: m.content });

            case "ai":
                const message = new AIMessage({
                    content: m.content,
                    tool_calls: m.tool_calls || [],
                });
                let toolMessages = []
                if(m.content === "force tools call"){
                    for(const t of m.tool_calls as any[]) {
                        // @ts-ignore
                        const prc = await (toolMap[t.name]())
                        toolMessages.push(
                            new ToolMessage({
                                name: t.name,
                                tool_call_id: t.id,
                                content: prc,
                            })
                        );
                    }
                }
                return [message, ...toolMessages];
            case "tool":
                if (!m.name || !m.tool_call_id) {
                    throw new Error(`Messaggio tool #${i} mancante di name o tool_call_id.`);
                }
                return new ToolMessage({
                    name: m.name,
                    tool_call_id: m.tool_call_id,
                    content: m.content,
                });

            default:
                throw new Error(`Ruolo sconosciuto '${m.role}' nel messaggio ${i}.`);
        }
    }))

    return {
        "messages": messages.flat(),
        "currNode": jsonData?.currNode || "rootAgent"
    };
}

async function sendRequest(filename: string){
    // generate dialogue
    const initialMessages = await loadDialogue(filename);
    // create session
    const agent = request.agent(app);
    await agent.get("/force-login-admin").expect(200);

    // send message
    const res = await agent
        .post("/api/message")
        .send({
            message: "Sì",
            initialMessages: initialMessages,
        })
    return
}


if (require.main === module) {
    //sendRequest("test-extract-plan.json")
    sendRequest("test-generate-json-automation2.json");
}

export {
    loadDialogue,
}
