import fs from "fs";
import path from "path";
import OpenAI from "openai";
import {secrets} from "./secrets";

type VectorDocument = {
    id: string;
    filename: string;
    content: string;
    embedding: number[];
};

const OBJECTS_DIR = path.resolve("./objects");
const OUTPUT_FILE = path.resolve("./vector-store.json");

const openai = new OpenAI({
    apiKey: secrets.settings.OPENAI.API_KEY
});

async function embed(text: string): Promise<number[]> {
    const response = await openai.embeddings.create({
        model: "text-embedding-3-small",
        input: text,
    });

    return response.data[0].embedding;
}

async function buildVectorStore(): Promise<void> {
    if (!fs.existsSync(OBJECTS_DIR)) {
        throw new Error(`Objects directory not found: ${OBJECTS_DIR}`);
    }

    const files = fs
        .readdirSync(OBJECTS_DIR)
        .filter((file) => file.endsWith(".txt") || file.endsWith(".md"));

    if (files.length === 0) {
        throw new Error("No .txt or .md files found in objects directory");
    }

    const vectorStore: VectorDocument[] = [];

    for (const file of files) {
        const filePath = path.join(OBJECTS_DIR, file);
        const content = fs.readFileSync(filePath, "utf-8").trim();

        if (!content) {
            console.warn(`Skipping empty file: ${file}`);
            continue;
        }

        console.log(`Embedding: ${file}`);

        const embedding = await embed(content);

        vectorStore.push({
            id: file.replace(/\.(txt|md)$/, ""),
            filename: file,
            content,
            embedding,
        });
    }

    fs.writeFileSync(OUTPUT_FILE, JSON.stringify(vectorStore, null, 2));

    console.log(`Vector store created: ${OUTPUT_FILE}`);
}

buildVectorStore().catch((err) => {
    console.error("Error building vector store:", err);
});
