import {z} from "zod";

const ResponseRouterSchema = z.object({
    reasoning: z.string().describe("Spiegazione in dettaglio il tuo ragionamento basandoti sulle regole sopra."),
    node: z.string().describe("Nodo successivo.")
});

export {
    ResponseRouterSchema
}