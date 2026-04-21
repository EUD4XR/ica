import fs from "fs";
import path from "path";
import OpenAI from "openai";
import {secrets} from "./secrets";
import {AzureChatOpenAI, ChatOpenAI, AzureOpenAIEmbeddings} from "@langchain/openai";
import { logger } from "./utils/logger";

type VectorDocument = {
    id: string;
    filename: string;
    content: string;
    embedding: number[];
};

const VECTOR_STORE_PATH = "src/vector-store.json";

function cosineSimilarity(a: number[], b: number[]): number {
    let dot = 0;
    let normA = 0;
    let normB = 0;

    for (let i = 0; i < a.length; i++) {
        dot += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }
    const p = (Math.sqrt(normA) * Math.sqrt(normB));
    if (p > 0) {
        return dot / (Math.sqrt(normA) * Math.sqrt(normB))
    }
    else{
        return 0
    }
}

async function embed(text: string): Promise<number[]> {
    // azure
    if(secrets.settings.AZURE.apiKey !== undefined) {
        const embeddings = new AzureOpenAIEmbeddings({
            azureOpenAIApiKey: secrets.settings.AZURE.apiKey,
            azureOpenAIApiInstanceName: secrets.settings.AZURE.OpenAIApiInstanceName,
            azureOpenAIApiDeploymentName: "text-embedding-3-small", // your embedding deployment name
            azureOpenAIApiVersion: secrets.settings.AZURE.OpenAIApiVersion
        }); 
        const embedding = await embeddings.embedQuery(text);
        return embedding;
    } else {    
        const openai = new OpenAI({
            apiKey: secrets.settings.OPENAI.API_KEY
        });
        const response = await openai.embeddings.create({
            model: "text-embedding-3-small",
            input: text,
        });

        return response.data[0].embedding;
    }
}

export async function retrieveRelevantObjects(
    userMessages: string[],
    topK: number = 10,
    threshold: number = 0.75
): Promise<string[]> {
    let rawData = "";
    try {
        if (fs.existsSync(VECTOR_STORE_PATH)) {
            rawData = fs.readFileSync(VECTOR_STORE_PATH, "utf-8");
        }
    } catch (e) {
        logger.warn("Impossibile leggere il vector-store, procedo senza contesto.");
    }

    var vectorStore: VectorDocument[] = [];
    if(rawData)
        vectorStore = JSON.parse(rawData);

    const queryText = userMessages.join("\n");

    const queryEmbedding = await embed(queryText);

    const scored = vectorStore.map((doc) => ({
        doc,
        score: cosineSimilarity(queryEmbedding, doc.embedding),
    }));

    const filtered = scored
        .filter((item) => item.score >= threshold)
        .sort((a, b) => b.score - a.score)
        .slice(0, topK)
        .map((item) => item.doc);

    return filtered.map(doc => doc.content);
}
