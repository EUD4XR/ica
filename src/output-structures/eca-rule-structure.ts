import { z } from "zod";

// ECA Schema
const ActionV1Schema = z.object({
    subject: z.string().describe("The virtual object performing the action"),
    verb: z.string().describe("The action to perform in natural language"),
    variable: z.any().describe("The object or value supporting the action"),
    modifier: z.string().describe("A decorative string between obj and value (e.g., 'to')"),
    value: z.any().describe("A value to assign, add, or subtract"),
});

const ActionV2Schema = z.object({
    subject: z.string().describe("The virtual object performing the action"),
    verb: z.string().describe("The action to perform in natural language"),
    obj: z.any().describe("The object or value involved in the action"),
});

const ActionV3Schema = z.object({
     subject: z.string().describe("The virtual object performing the action"),
     verb: z.string().describe("The action to perform in natural language"),
});

const SimpleConditionSchema = z.object({
    component: z.string().describe("The virtual object to check"),
    property: z.string().describe("The property of the object to check"),
    symbol: z.string().describe("The comparison operator (==, !=, >, <)"),
    compareWith: z.any().describe("The value to compare against"),
});

const CompositeConditionSchema = z.object({
    operator: z.string().describe("Logical operator (and, or)"),
    conditions: z.array(SimpleConditionSchema).describe("List of simple conditions to evaluate"),
});

const ConditionSchema = z.union([
    SimpleConditionSchema,
    CompositeConditionSchema.refine(
        (val) => Array.isArray(val.conditions) && val.conditions.length > 0,
        { message: "CompositeCondition must contain at least two SimpleCondition objects." }
    ),
]);

/* Partial schemas */
// id
const AutomationSchemaID = z.object({
    id: z.string().nullable().optional().describe("An unique identifier of the Automation"),
});

// trigger
const AutomationSchemaTriggerVirtual = z.object({
    trigger: z.union([ActionV1Schema, ActionV2Schema, ActionV3Schema]).describe("The trigger of the automation."),
});

const AutomationSchemaTriggerReal = z.object({
    trigger: z.any().describe("The trigger of the automation, expressed in JSON format, that is fine for Home Assistant platform (only one trigger)."),
});

// conditions
const AutomationSchemaConditions = z.object({
    conditions: z
        .union([
            ConditionSchema,
            z.array(ConditionSchema)
        ])
        .optional()
        .nullable()
        .describe("Array of condition objects."),
});

// actions
const AutomationSchemaActionVirtual = z.object({
    action: z.union([ActionV1Schema, ActionV2Schema, ActionV3Schema]).describe("The action to execute when the automation is triggered"),
});

const AutomationSchemaActionReal = z.object({
    action: z.any().describe("The action to execute when the automation is triggered. The action must be expressed in JSON format that is fine for Home Assistant platform."),
});

// description or alias
const AutomationSchemaDescriptionAlias = z.object({
    alias: z.string().describe("Alias for the automation."),
    description: z.string().describe("Description of the automation"),
});

const AutomationSchemaDescriptionAliasUpdate = z.object({
    alias: z.string().describe("The alias of the automation that the user is changing, without any change."),
    description: z.string().describe("Description of the automation"),
});

// const RuleSchema = z.object({
//     trigger: z.union([ActionV1Schema, ActionV2Schema, ActionV3Schema]).describe("The trigger for the Automation"),
//     //trigger: CombinedTriggerSchema.describe("The trigger for the Automation"),
//     conditions: z.union([ConditionSchema, z.array(ConditionSchema), z.object({})]).optional().nullable().describe("List of conditions to evaluate"),
//     actions: z.array(z.union([ActionV1Schema, ActionV2Schema, ActionV3Schema])).describe("List of actions to execute, either a ActionV1Schema or ActionV2Schema"),
//     //actions: z.array(CombinedActionSchema).describe("List of actions to execute"),
//     alias: z.string().describe("Alias for the Automation"),
//     description: z.string().describe("Description of the Automation"),
//     id: z.string().nullable().optional().describe("An unique identifier of the Automation"),
// });
//
// const RulesSchema = z.object({
//     Automations: z.array(RuleSchema).describe("List of Automations to export"),
// })

export {
    AutomationSchemaID,
    AutomationSchemaTriggerVirtual,
    AutomationSchemaTriggerReal,
    AutomationSchemaConditions,
    AutomationSchemaActionVirtual,
    AutomationSchemaActionReal,
    AutomationSchemaDescriptionAlias,
    AutomationSchemaDescriptionAliasUpdate,

    SimpleConditionSchema
};