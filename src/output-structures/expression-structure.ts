import { z } from "zod";

// Expression
const ExpressionNameSchema =  z.object({
    name: z.string().describe("Titolo dell'espressione confermata dall'utente (se si tratta di una modifica di una espressione, allora usa il nome dell'espressione che l'utente vuole modificare).")
});


const AutomationRef = z.string().describe(
    "Reference to an existing automation"
);

const ExpressionSchema: z.ZodType<any> = z
    .object({
        name: z
            .string()
            .describe(
                "MANDATORY. Unique name of the expression or sub-expression. " +
                "Every expression and sub-expression MUST have this field."
            ),
        sequence: z
            .array(
                z.union([
                    AutomationRef,
                    z.lazy(() => ExpressionSchema)
                ])
            )
            .optional()
            .describe(
                "Sequential execution of automations or sub-expressions. " +
                "Each object inside this array MUST be a named sub-expression."
            ),

        order: z
            .array(
                z.union([
                    AutomationRef,
                    z.lazy(() => ExpressionSchema)
                ])
            )
            .optional()
            .describe(
                "Ordered execution of automations or sub-expressions. " +
                "Each object inside this array MUST be a named sub-expression."
            ),

        choice: z
            .array(
                z.union([
                    AutomationRef,
                    z.lazy(() => ExpressionSchema)
                ])
            )
            .optional()
            .describe(
                "Conditional choice between automations or sub-expressions. " +
                "Each object inside this array MUST be a named sub-expression."
            )
    })
    .strict()
    .describe(
        "Expression node. Operators like sequence, order, or choice MUST NEVER appear alone. " +
        "They must always be wrapped inside an object with a mandatory name field."
    );

// Expressions and simple description
const ExpressionDescriptionSchema = z.object({
   description: z.string().describe("Descrizione in linguaggio naturale dell'espressione confermata dall'utente" +
       " che comprende le automazioni e le sotto espressioni che la contengono."),
   isUpdate: z.boolean()
       .describe("Specifica se si tratta dell'aggiornamento di una espressione già esistente oppure no.")
       .default(false),
});

const ExpressionsSchema = z.object({
    //expressions: z.array(ExpressionSchema).describe("Lista delle espressioni confermate dall'utente, anche annidate.")
    expressions: z.array(ExpressionDescriptionSchema)
        .describe("Descrizione semplice delle espressioni confermate dall'utente, comprendendo anche le espressioni annidate.")
});

export {
    ExpressionNameSchema,
    ExpressionSchema,
    ExpressionsSchema
};