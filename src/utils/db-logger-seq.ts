import axios from "axios";
import {env} from "../env";
import {secrets} from "../secrets";

async function logOnSeq(
    sessionId: string,
    msgType: "user" | "agent" | "routing" | "summary" | "system",
    message: string,
    currNode: string,
    ruleJson?: string
) {
    try {
        const payload = {
            Events: [
                {
                    Timestamp: new Date().toISOString(),
                    Level: "Information",
                    MessageTemplate: "{msgType} - {message}",
                    Properties: {
                        sessionId,
                        msgType,
                        message,
                        currNode,
                        ruleJson,
                    },
                },
            ],
        };

        const url = secrets.settings.SEQ.url+"/api/events/raw"
        await axios.post(url, payload, {
            headers: {
                "Content-Type": "application/json",
                ...(secrets.settings.SEQ.apiKey ? { "X-Seq-ApiKey": secrets.settings.SEQ.apiKey } : {}),
            },
        });
    } catch (err) {
        console.error("Error logging to Seq:", err);
    }
}

export {
    logOnSeq,
};