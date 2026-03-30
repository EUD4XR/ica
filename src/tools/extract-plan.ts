import {logger} from "../utils/logger";
import {getAutomations, getExpressions, getRealVirtualDevicesInfo} from "./hass-getters";
import {
    extractPlanTemplate,
    determineApproachTemplate,
    PromptDetermineApproach,
    PromptExtractPlan,
    PromptUpdatePlanTemplate,
    updatePlanTemplate
} from "../prompts/prompts-plan";
import {llm_utils} from "../utils/llm_utils";
import {DetermineApproachSchema, ExtractPlanSchema, UpdatePlanSchema} from "../output-structures/plan-structure";
import {prepareMessagesForRouting, minifyString, getLastKMessages, retrieveLastKTopObjects} from "../utils/utils"
import {writeConfig} from "../read-write-config";
import {env} from "../env";
import {retrieveRelevantObjects} from "../retrieve-objects";


async function determineApproach(lastMessage: string, state: any, preparedDialogue: any){
    // determine approach type (bottom-up vs top-down vs no-approach)
    const promptApproach = await determineApproachTemplate.format(
        {
            //template: PromptDetermineApproach,
            template: minifyString(PromptDetermineApproach),
            lastMessage: lastMessage,
            messages: preparedDialogue,
        }
    );
    const modelExtractApproach =
        llm_utils.loadReasoningLLM().withStructuredOutput(DetermineApproachSchema);
    const approachOutput = await modelExtractApproach.invoke(promptApproach);

    logger.info("EXTRACT PLAN APPROACH TYPE: ", approachOutput);
    console.log(approachOutput);
    return approachOutput;
}

async function extractPlan(lastMessage: string, state: any, registered_automations:any = null, registered_procedures:any = null, objects:any = null){
    logger.debug("********** start handlePlan *********")

    let result = null;

    const preparedDialogue = prepareMessagesForRouting(state.values.messages);

    // get automations and expressions + init prompt template
    if (registered_automations === null) {
        registered_automations = await getAutomations();
    }
    if (registered_procedures === null) {
        registered_procedures = await getExpressions();
    }
    if (objects === null) {
        //objects = await getRealVirtualDevicesInfo(false);
        objects = await retrieveLastKTopObjects(state);
    }

    const startPerf = performance.now();

    const approachOutput = await determineApproach(
        lastMessage, state, preparedDialogue
    );
    // extrapolate plan if type === top-down
    try {
        if (approachOutput.approach === "TOP-DOWN") {
            const promptPlan = await extractPlanTemplate.format(
                {
                    //template: PromptExtractPlan,
                    template: minifyString(PromptExtractPlan),
                    lastMessage: lastMessage,
                    messages: preparedDialogue,
                    automations: registered_automations,
                    procedures: registered_procedures,
                    objects: JSON.stringify(objects, null, 2), //minifyString(JSON.stringify(objects))
                }
            );

            const modelExtractPlan =
                llm_utils.loadReasoningLLM().withStructuredOutput(ExtractPlanSchema);
            const planOutput = await modelExtractPlan.invoke(promptPlan);

            result = planOutput.plan;

            logger.info("DEFINED PLAN: ", planOutput);

            if (result.existingAutomations.length === 0 && result.newAutomations.length === 1) {
                result = null;
                logger.warn("Extracted a plan that contains only one automation.")
            }
        }
    }catch(err){
        logger.debug("Error on Extracting Plan. Error: "+err)
    }
    const endPerf = performance.now();
    console.log(`[extractPlan] Tempo impiegato: ${endPerf - startPerf}ms`);

    logger.debug("********** end handlePlan *********")
    return result
}

async function updatePlan(plan: any, registered_automations:any = null, registered_procedures:any = null){
    logger.debug("********** start updatePlan *********")

    // get automations and expressions + init prompt template
    if (registered_automations === null) {
        registered_automations = await getAutomations();
    }
    if (registered_procedures === null) {
        registered_procedures = await getExpressions();
    }

    const prompt = await updatePlanTemplate.format(
        {
            //template: PromptUpdatePlanTemplate,
            template: minifyString(PromptUpdatePlanTemplate),
            expression: plan.plan.expression,
            automations: registered_automations,
            procedures: registered_procedures,
        }
    );

    logger.debug("Prompt update plan: ", prompt);

    const modelUpdateApproach =
        llm_utils.loadReasoningLLM().withStructuredOutput(UpdatePlanSchema);
    const updatedPlan = await modelUpdateApproach.invoke(prompt);

    logger.info("UPDATED PLAN: ", updatedPlan);
    logger.debug("********** end updatePlan *********")

    plan.plan.existingAutomations = updatedPlan.existingAutomations;
    plan.plan.newAutomations = updatedPlan.newAutomations;
    writeConfig(plan)
    return plan;
}

export {
    extractPlan,
    updatePlan,
    determineApproach
}
