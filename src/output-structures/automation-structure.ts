import { z } from "zod";

const ObjectDescription = z.object({
    name: z.string().describe("Only the name of one involved object."),
    isReal: z.boolean().describe("True if the object is a real Home Assistant device, false if it is a virtual XR object."),
});

const ActionDescription = z.object({
    objects: z.array(ObjectDescription).describe("The list of objects involved in the action or in the trigger."),
    verb: z.string().describe("The verb representing the action to be executed.")
})

const ConditionDescription = z.object({
    object: z.array(ObjectDescription).describe("The object involved in the condition."),
    property: z.string().describe("The property of the object to check"),
    symbol: z.string().describe("The comparison operator (==, !=, >, <)"),
    compareWith: z.any().describe("The value to compare against"),
})

const AutomationSchema = z.object({
    event: ActionDescription.describe("The triggering event of the automation."),
    conditions: z
        .array(ConditionDescription)
        .optional()
        .nullable()
        .describe("List of conditions that must be met before executing the actions."),
    actions: z
        .array(ActionDescription.describe("An action performed when the automation is triggered."))
        .describe("List of actions to execute when the event occurs and conditions are satisfied."),
    isUpdate: z
        .boolean()
        .describe("True if the user is updating an existing automation, false if creating a new one."),
    description: z
        .string()
        .describe(
            "Natural language summary of the automation rule. It must clearly describe the triggering event, all conditions, and the resulting actions in a single coherent sentence or short paragraph."
        )
});

const AutomationsSchema = z.object({
    automations: z
        .array(AutomationSchema)
        .describe("Collection of automations defined by the user."),
});

export {
    ActionDescription,
    ConditionDescription,
    AutomationsSchema
};
