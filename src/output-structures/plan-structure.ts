import {z} from "zod";

const ExistingAutomationSchema = z.object({
    description: z.string().describe("Descrizione dell'automazione."),
    intention: z.string().describe("La frase con cui l'ha descritta l'utente."),
//    id: z.string().describe("Id dell'automazione esistente; non duplicare lo stesso id.")
});


const notExistingAutomations = z.object({
    description: z.string().describe("Intenzione non ancora disponibile; se riconosciuta, va spostata in existingAutomations e rimossa da qui.")
});

const PlanSchema = z.object({
    expression: z.string().describe("Procedura desiderata dell’utente in linguaggio naturale."),
    existingAutomations: z.array(ExistingAutomationSchema)
        .default([])
        .describe("Lista delle automazioni ATTUALMENTE sono disponibili e che vanno usate per creare le procedure."),
    newAutomations: z.array(notExistingAutomations)
        .default([])
        .describe("Lista delle automazioni che mancano e che vanno ancora create."),
    isUpdated: z.boolean().default(false).describe("Si tratta della modifica di una procedura esistente oppure di una esistente?"),
    existingExpressionName: z.string().nullable().default(null)
        .describe(
            "OBBLIGATORIO se isUpdated è true. " +
            "Il campo 'name' ESATTO della procedura esistente che l'utente vuole modificare, " +
            "recuperato dalla lista delle procedure disponibili. " +
            "Deve essere copiato carattere per carattere, senza alterazioni. " +
            "Se isUpdated è false, lascia null."
        ),
})

const ExtractPlanSchema = z.object({
    plan: PlanSchema.describe("Usa null solo se tutte le automazioni esistono e l’procedura è già realizzata."),
    explanation: z.string().trim().min(1, "Spiegazione obbligatoria e non vuota.")
});

const UpdatePlanSchema = z.object({
    existingAutomations: z.array(ExistingAutomationSchema)
        .default([])
        .describe("Lista delle automazioni ATTUALMENTE sono disponibili e che vanno usate per creare l'procedura."),
    newAutomations: z.array(notExistingAutomations)
        .default([])
        .describe("Lista delle automazioni che mancano e che vanno ancora create."),
    explanation: z.string().trim().min(1, "Spiegazione obbligatoria e non vuota.")
});

const DetermineApproachSchema = z.object({
    approach: z.enum(["TOP-DOWN", "BOTTOM-UP", "NO-APPROACH"]),
    explanation: z.string().describe("Spiegazione del tuo ragionamento."),
})

export {
    DetermineApproachSchema,
    ExtractPlanSchema,
    UpdatePlanSchema
}