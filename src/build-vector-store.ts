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
const OUTPUT_FILE = path.resolve("./src/vector-store.json");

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

/*
buildVectorStore().catch((err) => {
    console.error("Error building vector store:", err);
});*/

async function updateVectorStoreFromAPI(objectsArray: any[]): Promise<void>{
    const vectorStore: VectorDocument[] = [];

    for (const obj of objectsArray){
        const proprietiesString = JSON.stringify(obj); //scrive nel vector tutto quello che c'è nel json
            /*.map((prop: any) => { // //scrive nel vector solo le properties con name e current value
                const name = prop["name"];
                const value = prop["current value"];

                var formattedValue = null;
                if(typeof value === "object") //se siamo nel campo scale/rotation/position formattiamo bene la stringa
                    formattedValue = `x:${value.x} y:${value.y} z:${value.z}`
                else
                    formattedValue = value

                return `${name}: ${formattedValue}`
            })*/;

        const contentToEmbed = `Oggetto: ${obj.name}. Stato attuale: ${proprietiesString}.`;

        const embedding = await embed(contentToEmbed);

        vectorStore.push({
            id: obj.name,
            filename: `${obj.name}.json`,
            content: contentToEmbed,
            embedding: embedding
        })

        fs.writeFileSync(OUTPUT_FILE, JSON.stringify(vectorStore, null, 2));
    }
}

export{
    updateVectorStoreFromAPI
}
