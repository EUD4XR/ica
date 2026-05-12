import fs from "fs";
import path from "path";
import OpenAI from "openai";
import {secrets} from "./secrets";
import {AzureChatOpenAI, ChatOpenAI, AzureOpenAIEmbeddings} from "@langchain/openai";
import { logger } from "./utils/logger";
import {RetrievalMethod} from "./env"
import { performance } from 'perf_hooks';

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

function dotProduct(a: number[], b:number[]): number {
    let sum = 0;

    for(let i = 0; i < a.length; i++)
        sum += a[i] * b[i];

    return sum;
}

function euclideanDistance(a: number[], b:number[]): number {
    let sum = 0;

    for(let i = 0; i < a.length; i++){
        const diff = a[i] - b[i];
        sum += diff * diff;
    }

    return Math.sqrt(sum);
}

function manhattan(a: number[], b: number[]): number{
    let sum = 0;

    for(let i = 0; i < a.length; i++)
        sum += Math.abs(a[i]-b[i])

    return sum;
}

function hammingDistance(a: number[], b: number[]): number{
    let differences = 0;

    for(let i = 0; i < a.length; i++)
       if(a[i] != b[i])
            differences++;

    return differences;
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

    const startTime = performance.now(); //inizio cronometro

    const queryEmbedding = await embed(queryText);

    let selectedMethod: (a: number[], b: number[]) => number;

    switch (RetrievalMethod){
        case "cosine_similarity": selectedMethod = cosineSimilarity
            break;
        case "dot_product": selectedMethod = dotProduct 
            break;
        case "euclidean_distance": selectedMethod = euclideanDistance
            break;
        case "manhattan": selectedMethod = manhattan
            break;
        case "hamming_distance": selectedMethod = hammingDistance
            break;
        default:
            selectedMethod = cosineSimilarity; 
        break;
    }

    const scored = vectorStore.map((doc) => {
        const raw = selectedMethod(queryEmbedding, doc.embedding);
        
        //conversione delle distanze in "punteggi di similarità" perchè hamming, euclidean e manhattan lavorano al contrario
        const isDistance = ["euclidean_distance", "manhattan", "hamming_distance"].includes(RetrievalMethod);
        const score = isDistance ? 1 / (1 + raw) : raw;

        return { doc, score }
    });

    const sorted = scored.sort((a, b) => b.score - a.score);
    const endTime = performance.now(); //fine cronometro

    const duration = (endTime - startTime).toFixed(4); //tempo in millisecondi

    //stampe per testing
    console.log(`METODO USATO: ${RetrievalMethod}`);
    console.log(`QUERY UTENTE: "${queryText}"`);
    console.log(`TEMPO DI RISPOSTA: ${duration} ms`);

     if (sorted.length > 0) {
        const best = sorted[0];
        console.log(`PUNTEGGI TROVATI: ${sorted.length}`);
        console.log(`CONFIDENZA (SCORE): ${best.score.toFixed(6)}`);

        //calcoliamo il GAP dal secondo classificato
        if (sorted.length > 1) {
            const gap = (best.score - sorted[1].score).toFixed(6);
            console.log(`GAP DI CONFIDENZA: ${gap}`);
        }

        console.log(`SOGLIA SUPERATA: ${best.score >= threshold ? "SI" : "NO"}`);
        console.log(`OGGETTO VINCITORE: ${best.doc.content.substring(0, 80)}...`);
    } else {
        console.log("NESSUN MATCH TROVATO");
    }

    const filtered = scored
        .filter((item) => item.score >= threshold)
        .sort((a, b) => b.score - a.score)
        .slice(0, topK)
        .map((item) => item.doc);

    return filtered.map(doc => doc.content);
}
