import {logger} from "../utils/logger";
import {env} from "../env";
import {secrets} from "../secrets";
import {getAutomations, makeHttpRequest, getExpressions} from "./hass-getters";
import {exportTaskModellingTemplate, PromptConvertNameToJSON, PromptConverterStructureToJSON, exportTaskModellingJsonTemplate} from "../prompts/export-expression";
import {llm_utils} from "../utils/llm_utils";
import {ExpressionNameSchema, ExpressionSchema, ExpressionsSchema} from "../output-structures/expression-structure";
import {minifyString} from "../utils/utils";

async function generateJSONProcedure(state: any, plan: any = null){
    // llm
    const model = llm_utils.loadSecondaryLLM();

    // generate expression's json format
    logger.debug("********** start generateAndSaveExpressions *********")

    const registered_automations = await getAutomations();
    const registered_expressions = await getExpressions();

    // extract dialogue
    //const dialogue = {...state}
    const filteredMessages = state.messages.filter(
        (m:any) =>
            (m.getType() === "human" || m.getType() === "ai") &&
            typeof m.content === "string" &&
            m.content.trim() !== "" && m.content.trim() !== "force tools call"
    );

    logger.debug(`
       registered_automations: ${registered_automations}
       registered_expressions: ${registered_expressions}
       dialogue: ${filteredMessages}    
    `)

    // extract expresssions
    const promptGetExpressions = await exportTaskModellingTemplate.format(
        {
            template: minifyString(PromptConvertNameToJSON),
            registered_automations: registered_automations,
            registered_expressions: registered_expressions,
            dialogue: filteredMessages,
            //dialogue: state.messages,
            plan: plan
        }
    );
    const modelExpressions = model.withStructuredOutput(ExpressionsSchema);
    const expressions = await modelExpressions.invoke(promptGetExpressions);

    let definedExpressions = []
    for (const expression of expressions?.expressions) {
        // extract name
        let name;
        if (expression.isUpdate) {
            name = {
                name: plan?.plan?.existingExpressionName
            };
        } else {
            const promptName = await exportTaskModellingJsonTemplate.format(
                {
                    template: minifyString(PromptConvertNameToJSON),
                    registered_automations: registered_automations,
                    registered_expressions: registered_expressions,
                    expression: expression,
                    dialogue: filteredMessages,
                    //dialogue: state.messages,
                }
            );
            const modelName = model.withStructuredOutput(ExpressionNameSchema);
            name = await modelName.invoke(promptName);
        }

        // extract structure
        const promptStructure = await exportTaskModellingJsonTemplate.format(
            {
                template: minifyString(PromptConverterStructureToJSON),
                registered_automations: registered_automations,
                registered_expressions: registered_expressions,
                expression: expression,
                dialogue: filteredMessages,
                //dialogue: state.messages,
            }
        );
        const modelStructure = model.withStructuredOutput(ExpressionSchema);
        const structure = await modelStructure.invoke(promptStructure);
        definedExpressions.push(
            {
                ...structure,
                name: name.name.replace(" ", "_"),
            }
        )
    }

    logger.info(`Espressione IN FORMATO IN JSON: `, definedExpressions)

    // send generate expression to hass
    const url = secrets.settings.HASS.url + env.HASS_ENDPOINTS.expressions
    const token = secrets.settings.HASS.token
    try {
        for (const expr of definedExpressions) {
            const r = await makeHttpRequest(
                url,
                token,
                "POST",
                JSON.stringify(expr),
                false
            );
        }

    }
    catch (e) {
        logger.error(`Error when saving expressions: ${e}\n`);
    }

    logger.debug("********** end generateAndSaveExpressions *********")
    return JSON.stringify(definedExpressions)
}

export {
    generateJSONProcedure
}
