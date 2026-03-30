import { z } from "zod";
import {DynamicStructuredTool} from "@langchain/core/tools";
import {
    getFramedPointedGrabbedObjects,
    getAutomations,
    getMultimediaFiles,
    findCloseObjects,
    getExpressions,
    getRealVirtualDevicesInfo,
    listObjectsInfo
} from "./hass-getters";
import {logger} from "../utils/logger";

//////// TOOLS ////////
// #1 getAvailableObjects - restituisce la lista degli oggetti attualmente registrati su home assistant
const getAvailableObjectsTool = new DynamicStructuredTool({
    name: "getAvailableObjects",
    description:
        "Questo tool restituisce la lista di tutti gli oggetti disponibili. "
        + "\nUsa questo tool se l'utente chiede quali sono gli oggetti a disposizione, quando chiede se un certo oggetto è"
        + " presente, e per ottenere le proprietà e i servizi di questi oggetti.",
    schema: z.object({
        //objectNames: z.array(z.string()).describe("Eventuale lista dei nomi degli oggetti nominati dall'utente."),
    }),
    func:async ({}) => {
        logger.debug("^^^^^^^^^^^^^^^^Start Call getAvailableObjects tool^^^^^^^^^^^^^^^^");
        let devices = await getRealVirtualDevicesInfo()

        // logger.debug("AVAILABLE DEVICES: ")
        // logger.debug(devices);
        // logger.debug("\n")

        logger.debug("^^^^^^^^^^^^^^^^End Call getAvailableObjects tool^^^^^^^^^^^^^^^^");
        return JSON.stringify(devices);
    }
});

// #2 getFramedPointedGrabbedObjectsTool restituisce la lista dei dispositivi inquadrati e puntati. (Lato VR: Inquadrati dalla camera virtuale)
const getFramedPointedGrabbedObjectsTool = new DynamicStructuredTool({
    name: "getFramedPointedGrabbedObjects",
    description:
        "Questo tool restituisce la lista degli ultimi 15 oggetti inquadrati e degli ultimi 15 oggetti puntati. "
        + "\nSe l'utente fa riferimento a un oggetto senza specificarlo o usa articoli dimostrativi come 'questo', "
        + "'è quello', 'è questo', 'quello là', ecc. " +
        + "allora usa questo tool per comprendere a quale oggetto si riferisce.",
    schema: z.object({}),
    func:async ({}) => {
        logger.debug("^^^^^^^^^^^^^^^^Start Call framed devices tool^^^^^^^^^^^^^^^^");
        let framedDevices: any = await getFramedPointedGrabbedObjects();

        // logger.debug("GET FRAMED DEVICES")
        // logger.debug(JSON.stringify(framedDevices));
        // logger.debug("\n")

        logger.debug("^^^^^^^^^^^^^^^^End Call framed devices tool^^^^^^^^^^^^^^^^");
        return JSON.stringify(framedDevices);
    }
});

// #3 getMultimediaFiles - restituisce la lista dei file multimediali disponibili su Unity
const getMultimediaFilesTool = new DynamicStructuredTool({
    name: "getMultimediaFiles",
    description:
        "Questo tool restituisce la lista delle multimediali attualmente registrate nell'applicazione. "
        + "\nUsa questo tool per recuperare la lista dei file multimediali utilizzabili.",
    schema: z.object({
    }),
    func:async ({}) => {
        logger.debug("^^^^^^^^^^^^^^^^Start Call getMultimediaFiles tool^^^^^^^^^^^^^^^^");
        let multimediaFiles = await getMultimediaFiles()

        // logger.debug("FILE MULTIMEDIALI: ")
        // logger.debug(multimediaFiles);
        // logger.debug("\n")

        logger.debug("^^^^^^^^^^^^^^^^End Call getMultimediaFiles tool^^^^^^^^^^^^^^^^");
        return multimediaFiles;
    }
});

// #4 findCloseObjects - dato un certo oggetto, restituisce la distanza degli oggetti inquadrati e/o più vicini
const findCloseObjectsTool = new DynamicStructuredTool({
    name: "findCloseObjects",
    description:
        "Questo tool restituisce, dato il nome di un certo oggetto, la distanza e la direzione tra l'oggetto dato e "
        + "ogni oggetto inquadrato, puntato o molto vicino rispetto alla loro posizione nella scena XR."
        + "\nUsa questo tool per determinare quali sono gli oggetti più vicini a un certo oggetto e rispetto a quale direzione si trovano.",
    schema: z.object({
        objectName: z.string().describe("Il nome dell'oggetto di cui vuoi ottenere la lista degli oggetti più vicini"),
    }),
    func:async ({objectName}) => {
        logger.debug("^^^^^^^^^^^^^^^^Start Call findCloseObjects tool^^^^^^^^^^^^^^^^");
        let distances = await findCloseObjects(objectName)

        // logger.debug("OGGETTI VICINI E DIREZIONI: ")
        // logger.debug(distances);
        // logger.debug("\n")

        logger.debug("^^^^^^^^^^^^^^^^End Call findCloseObjects tool^^^^^^^^^^^^^^^^");
        return distances;
    }
});

// #5 getAutomations - restituisce la lista delle automazioni attualmente registrate su home assistant
const getAutomationsTool = new DynamicStructuredTool({
    name: "getAutomations",
    description:
        "Questo tool restituisce la lista delle automazioni attualmente registrate su home assistant. " +
        "Usa questo tool per recuperare la lista delle automazioni disponibili.",
    schema: z.object({
        // query: z.string().describe("The query to use in your search."),
    }),
    func:async ({}) => {
        logger.debug("^^^^^^^^^^^^^^^^Start Call getAutomations tool^^^^^^^^^^^^^^^^");
        let automations = await getAutomations()

        // logger.debug("Registered automations: ")
        // logger.debug(automations);
        // logger.debug("\n")

        logger.debug("^^^^^^^^^^^^^^^^End Call getAutomations tool^^^^^^^^^^^^^^^^");
        return automations;
    }
});

// #6 getExpressions - restituisce la lista delle espressioni attualmente registrate su home assistant
const getExpressionsTool = new DynamicStructuredTool({
    name: "getExpressions",
    description:
        "Questo tool restituisce la lista delle procedure o piani, attualmente registrate su home assistant. " +
        "Usa questo tool per recuperare la lista delle procedure disponibili.",
    schema: z.object({
    }),
    func:async ({}) => {
        logger.debug("^^^^^^^^^^^^^^^^Start Call getExpressions tool^^^^^^^^^^^^^^^^");
        let expressions = await getExpressions()

        // logger.debug("Registered Expressions: ")
        // logger.debug(expressions);
        // logger.debug("\n")

        logger.debug("^^^^^^^^^^^^^^^^End Call getExpressions tool^^^^^^^^^^^^^^^^");
        return expressions;
    }
});


// #7 listObjects - restituisce solo il nome di tutti gli oggetti disponibili
const listObjectsTool = new DynamicStructuredTool({
    name: "listObjects",
    description:
        "Questo tool restituisce solo il nome di tutti gli oggetti disponibili."
        + " Usa questo tool per recuperare quali sono gli oggetti a disposizione nello scenario.",
    schema: z.object({}),
    func:async ({}) => {
        logger.debug("^^^^^^^^^^^^^^^^Start Call listObjects tool^^^^^^^^^^^^^^^^");
        let objects = await listObjectsInfo();
        logger.debug("^^^^^^^^^^^^^^^^End Call getAvailableObjects tool^^^^^^^^^^^^^^^^");
        return JSON.stringify(objects);
    }
});

// #8 getObjectDetails - restituisce capabilities di oggetti specifici
const getObjectDetailsTool = new DynamicStructuredTool({
    name: "getObjectDetails",
    description:
        "OBBLIGATORIO: Usa questo tool OGNI VOLTA che si menziona un oggetto per la prima volta nella conversazione."
        + "\nQuesto tool restituisce le capabilities dettagliate (proprietà e servizi) di uno o più oggetti specifici. "
        + "\nEsempi di quando usarlo:"
        + "\n- L'utente dice 'vorrei fare una regola con lo straccio': chiama getObjectDetails con ['straccio']"
        + "\n- L'utente dice 'quando si sporca il tavolo, puliscilo': chiama getObjectDetails con ['tavolo']"
        + "\n- Stai creando un'automazione e devi sapere quali azioni/proprietà ha un oggetto: usa questo tool",
    schema: z.object({
        objectNames: z.array(z.string()).describe(
            "Lista dei nomi degli oggetti di cui vuoi recuperare i dettagli. "
            + "Usa i nomi esatti ottenuti dal tool listObjects."
        ),
    }),
    func: async ({objectNames}) => {
        logger.debug(`^^^^^^^^^^^^^^^^Start Call getObjectDetails for: ${objectNames.join(', ')}^^^^^^^^^^^^^^^^`);
        let allDevices = await getRealVirtualDevicesInfo(false);
        let filteredDevices: any = {};
        for (const name of objectNames) {
            if (allDevices.real_objects?.[name]) {
                filteredDevices[name] = {
                    type: "real",
                    ...allDevices.real_objects[name]
                };
                continue;
            }
            if (Array.isArray(allDevices.virtual_objects)) {
                const virtualMatch = allDevices.virtual_objects.find(
                    (v: any) => v.name?.toLowerCase() === name.toLowerCase()
                );
                if (virtualMatch) {
                    filteredDevices[name] = {
                        type: "virtual",
                        ...virtualMatch
                    };
                }
            }
        }
        logger.debug("^^^^^^^^^^^^^^^^End Call getObjectDetails tool^^^^^^^^^^^^^^^^");
        return JSON.stringify(filteredDevices);
    }
});

export {
    getAvailableObjectsTool,

    getFramedPointedGrabbedObjectsTool,
    getMultimediaFilesTool,
    findCloseObjectsTool,
    getAutomationsTool,
    getExpressionsTool,

    listObjectsTool,
    getObjectDetailsTool
}
