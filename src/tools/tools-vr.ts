import { z } from "zod";
import {DynamicStructuredTool} from "@langchain/core/tools";
import {
    getVirtualCapabilities,
    getVirtualDevicesInfo,
    getFramedPointedGrabbedObjects,
    getAutomations,
    getMultimediaFiles,
    findCloseObjects, getExpressions
} from "./hass-getters";
import {logger} from "../utils/logger";

//////// TOOLS ////////
// #1 deviceTool restituisce la lista dei dispositivi e simili. Ogni dispositivo ha un nome, un tipo, la stanza in cui appartiene (solo se fisico?), e l'home_assistant_entity_id
const deviceTool = new DynamicStructuredTool({
    name: "getDevicesTool",
    description:
        "Questo tool restituisce la lista degli oggetti virtuali registrati. Di questa lista concentrati su due elementi: \n" +
        "1. gli oggetti virtuali sono rappresentati dai singoli gruppi\n" +
        "2. le caratteristiche di ogni oggetto sono date, invece, dall'insieme delle componenti.\n" +
        "\nUsa questo tool per aiutare l'utente a raggiungere i suoi obiettivi oppure quando non sai quali sono i " +
        "sensori disponibili con cui può creare delle automazioni",
    schema: z.object({
        objectNames: z.array(z.string()).describe("Nome degli oggetti virtuali da ricercare nella scena."),
    }),
    func: async ({objectNames}) => {
        logger.debug(`^^^^^^^^^^^^^^^^Call deviceTool tool with query=${objectNames}^^^^^^^^^^^^^^^^`);
        let devices = await getVirtualDevicesInfo(false, objectNames)

        logger.debug("GET DEVICES")
        //logger.debug(JSON.stringify(devices));
        logger.debug("\n")

        return JSON.stringify(devices);
    }
});

// #2 getVirtualCapabilities - restituisce lista delle capabilities di tutti i sensori registrati su home assistant
const capabilitiesTool = new DynamicStructuredTool({
    name: "getCapabilitiesTool",
    description: `Questo tool fornisce una lista delle classi a cui possono appartenere gli oggetti della scena virtuale.

Per ciascuna classe sono inclusi:

- Lista dei servizi disponibili: i metodi che gli oggetti di quella classe possono eseguire, utilizzabili in automazioni sia come trigger che come azioni.
- Lista delle proprietà: gli attributi degli oggetti che possono essere utilizzati nelle automazioni, ad esempio come condizioni.

Usalo per identificare i servizi e le proprietà disponibili quando non li conosci, o per facilitare la creazione di automazioni.
È particolarmente utile quando l'utente desidera creare un nuovo oggetto virtuale all'interno della scena, aiutandolo a scegliere la classe e le funzionalità più adatte per i suoi obiettivi.`,
    schema: z.object({
        //objectNames: z.array(z.string()).describe("Nomi degli oggetti virtuali considerati dall'utente."),
    }),
    func:async ({}) => {
        logger.debug(`^^^^^^^^^^^^^^^^Call capabilities tool with objectNames^^^^^^^^^^^^^^^^`);
        let capabilities: any = await getVirtualCapabilities();

        logger.debug("GET CAPABILITIES")
        logger.debug(JSON.stringify(capabilities));
        logger.debug("\n")

        return JSON.stringify(capabilities);
    }
});

// #3 getVirtualContext restituisce la lista dei dispositivi inquadrati e puntati. (Lato VR: Inquadrati dalla camera virtuale)
const getFramedPointedGrabbedObjectsTool = new DynamicStructuredTool({
    name: "getFramedPointedGrabbedObjects",
    description:
        "Questo tool restituisce la lista degli ultimi 15 oggetti virtuali inquadrati e degli ultimi 15 oggetti virtuali puntati. " +
        "Se l'utente fa riferimento a un oggetto senza specificarlo o usa articoli dimostrativi come 'questo', 'è quello', 'è questo', 'quello là', ecc. " +
        "allora usa questo tool per comprendere a quale oggetto si riferisce.",
    schema: z.object({}),
    func:async ({}) => {
        logger.debug("^^^^^^^^^^^^^^^^Call framed devices tool^^^^^^^^^^^^^^^^");
        let framedDevices: any = await getFramedPointedGrabbedObjects();

        logger.debug("GET FRAMED DEVICES")
        logger.debug(JSON.stringify(framedDevices));
        logger.debug("\n")

        return JSON.stringify(framedDevices);
    }
});

// #4 getAvailableObjects - restituisce solo la lista degli oggetti attualmente registrati su home assistant
const getAvailableObjectsTool = new DynamicStructuredTool({
    name: "getAvailableObjects",
    description:
        "Questo tool restituisce la lista di tutti gli oggetti virtuali disponibili. " +
        "Usa questo tool se l'utente chiede quali sono gli oggetti a disposizione, quando chiede se un certo oggetto è presente o per dedurre a quale oggetto si riferisce l'utente.",
    schema: z.object({
        // query: z.string().describe("The query to use in your search."),
    }),
    func:async ({}) => {
        logger.debug("^^^^^^^^^^^^^^^^Call getAvailableObjects tool^^^^^^^^^^^^^^^^");
        let devices = await getVirtualDevicesInfo(true)

        logger.debug("AVAILABLE DEVICES: ")
        logger.debug(devices);
        logger.debug("\n")

        return JSON.stringify(devices);
    }
});

// #5 getMultimediaFiles - restituisce la lista dei file multimediali disponibili su Unity
const getMultimediaFilesTool = new DynamicStructuredTool({
    name: "getMultimediaFiles",
    description:
        "Questo tool restituisce la lista delle multimediali attualmente registrate nell'applicazione. " +
        "Usa questo tool per recuperare la lista dei file multimediali utilizzabili.",
    schema: z.object({
    }),
    func:async ({}) => {
        logger.debug("^^^^^^^^^^^^^^^^Call getMultimediaFiles tool^^^^^^^^^^^^^^^^");
        let multimediaFiles = await getMultimediaFiles()

        logger.debug("FILE MULTIMEDIALI: ")
        logger.debug(multimediaFiles);
        logger.debug("\n")

        return multimediaFiles;
    }
});

// #6 findCloseObjects - dato un certo oggetto, restituisce la distanza degli oggetti inquadrati e/o più vicini
const findCloseObjectsTool = new DynamicStructuredTool({
    name: "findCloseObjects",
    description:
        "Questo tool restituisce, dato il nome di un certo oggetto, la distanza e la direzione tra l'oggetto dato e " +
        "ogni oggetto inquadrato, puntato o molto vicino rispetto alla loro posizione nella scena virtuale." +
        "Usa questo tool per determinare quali sono gli oggetti più vicini a un certo oggetto e rispetto a quale direzione si trovano.",
    schema: z.object({
        objectName: z.string().describe("Il nome dell'oggetto di cui vuoi ottenere la lista degli oggetti più vicini"),
    }),
    func:async ({objectName}) => {
        logger.debug("^^^^^^^^^^^^^^^^Call findCloseObjects tool^^^^^^^^^^^^^^^^");
        let distances = await findCloseObjects(objectName)

        logger.debug("OGGETTI VICINI E DIREZIONI: ")
        logger.debug(distances);
        logger.debug("\n")

        return distances;
    }
});

// #7 getAutomations - restituisce la lista delle automazioni attualmente registrate su home assistant
const getAutomationsTool = new DynamicStructuredTool({
    name: "getAutomations",
    description:
        "Questo tool restituisce la lista delle automazioni attualmente registrate su home assistant. " +
        "Usa questo tool per recuperare la lista delle automazioni disponibili.",
    schema: z.object({
        // query: z.string().describe("The query to use in your search."),
    }),
    func:async ({}) => {
        logger.debug("^^^^^^^^^^^^^^^^Call getAutomations tool^^^^^^^^^^^^^^^^");
        let automations = await getAutomations()

        logger.debug("Registered automations: ")
        logger.debug(automations);
        logger.debug("\n")

        return automations;
    }
});

// #8 getExpressions - restituisce la lista delle espressioni attualmente registrate su home assistant
const getExpressionsTool = new DynamicStructuredTool({
    name: "getExpressions",
    description:
        "Questo tool restituisce la lista delle espressioni, task complessi, attualmente registrate su home assistant. " +
        "Usa questo tool per recuperare la lista delle espressioni disponibili.",
    schema: z.object({
    }),
    func:async ({}) => {
        logger.debug("^^^^^^^^^^^^^^^^Call getExpressions tool^^^^^^^^^^^^^^^^");
        let expressions = await getExpressions()

        logger.debug("Registered Expressions: ")
        logger.debug(expressions);
        logger.debug("\n")

        return expressions;
    }
});

export {
    deviceTool as deviceVRTool,
    capabilitiesTool as capabilitiesVRTool,
    getFramedPointedGrabbedObjectsTool,
    getAvailableObjectsTool,
    getAutomationsTool,
    getMultimediaFilesTool,
    findCloseObjectsTool,
    getExpressionsTool
}
