import {minifyString, retrieveLastKTopObjects} from "../utils/utils";

const levenshtein = require('js-levenshtein');
import {env} from "../env";
import {logger} from "../utils/logger";
import {secrets} from "../secrets";
import {
    PromptConverterRuleToStructuredJSONVR,
    exportAutomationTemplateVR,
    PromptAutomationDescription,
    PromptConvertIDToJSON,
    PromptConvertECAEventToJSON,
    PromptConvertEventToJSON,
    PromptConvertConditionsToJSON,
    PromptConvertActionToJSON,
    PromptConvertAliasToJSON,
    TemplateConvertAutomation,
    TemplateConvertAutomationWithService,
    PromptConvertECAActionToJSON,
    TemplateConvertAutomationWithServiceErrors,
    TemplateConvertAutomationWithConditions,
    TemplateConvertAutomationWithConditionsErrors
} from "../prompts/export-automation";
import {
    getAutomations,
    getVirtualCapabilities,
    makeHttpRequest,
    getRealVirtualDevicesInfo,
    getAvailableECAScripts
} from "./hass-getters";
import {
    AutomationSchemaID,
    AutomationSchemaTriggerVirtual,
    AutomationSchemaTriggerReal,
    AutomationSchemaConditions,
    AutomationSchemaActionVirtual,
    AutomationSchemaActionReal,
    AutomationSchemaDescriptionAlias,
    AutomationSchemaDescriptionAliasUpdate,
} from "../output-structures/eca-rule-structure";
import {
    AutomationsSchema,
} from "../output-structures/automation-structure";
import {llm_utils} from "../utils/llm_utils";

class AutomationJSON {
    id: string;
    trigger: any;
    conditions: any;
    actions: any;
    description: string;
    alias: string;

    constructor() {
        this.id = "";
        this.trigger = null;
        this.conditions = null;
        this.actions = null;
        this.description = "";
        this.alias = "";
    }
}

async function sendAutomationToHASS(jsonAutomation: Array<any>){
    const url = secrets.settings.HASS.url + env.HASS_ENDPOINTS.automations
    const token = secrets.settings.HASS.token
    try {
        const r = await makeHttpRequest(
            url,
            token,
            "POST",
            JSON.stringify(jsonAutomation),
            false
        );
    }
    catch (e) {
        logger.error(`Error when saving automations: ${e}\n`);
    }
}


const MaxNumAttempts = 2;

async function processSingleAutomation(
    a: any,
    devices: any,
    availableECAScripts: any,

    generateTemplate: any,
    generateTemplateForService: any,
    generateTemplateForConditions: any
) {
    const automationJson = new AutomationJSON();
    const model2 = llm_utils.loadSecondaryLLM();
    const automationDescription = a.description;

    // id
    if (a.isUpdate) {
        const prompt = await generateTemplate(PromptConvertIDToJSON, {}, automationDescription);
        automationJson.id = (await model2.withStructuredOutput(AutomationSchemaID).invoke(prompt)).id;
        logger.debug(`[GenerateJSONAutomation] - Retrieve ID`);
    }

    // region event
    let checkEvent = {valid: true, errors: []};
    let numAttemptsEvent = 0
    const eventDescr = a?.event
    const eventIsReal = eventDescr?.objects.every((o:any) => {
        return o.isReal;
    })
    logger.debug(`[GenerateJSONAutomation - extract event] event description: ${JSON.stringify(eventDescr)}`)
    do{
        let prt = eventIsReal ? PromptConvertEventToJSON : PromptConvertECAEventToJSON;
        const prompt = await generateTemplateForService(prt, automationJson, eventDescr, automationDescription, checkEvent);
        let str = eventIsReal ? AutomationSchemaTriggerReal : AutomationSchemaTriggerVirtual;
        const res = await model2.withStructuredOutput(str).invoke(prompt);
        logger.debug(`[GenerateJSONAutomation - extract event] - Generated event attempt num.${numAttemptsEvent}${JSON.stringify(res, null, 2)}`);
        if (str===AutomationSchemaTriggerVirtual){
            // @ts-ignore
            checkEvent = validateAction(devices, (res).trigger, availableECAScripts);
            logger.debug(`[GenerateJSONAutomation - extract event] check event:\n${JSON.stringify(checkEvent, null, 2)}`);
        }
        numAttemptsEvent+=1
        // set trigger?
        if(checkEvent.valid){
            automationJson.trigger = (res).trigger
        }else if(numAttemptsEvent>MaxNumAttempts){
            automationJson.actions.push(setAction(eventDescr, devices));
        }
    }while(!checkEvent.valid && numAttemptsEvent<=MaxNumAttempts);
    logger.debug(`[Automation] Trigger estratto`);
    //endregion

    //region conditions, actions and alias/description
    const conditionsPromise = (async () => {
        let numAttemptsEvent = 0
        const conditionsDescr = a?.conditions;
        if (conditionsDescr) {
            let checkConditions = {valid: true, errors: []};
            let numAttemptsConditions = 0
            do {
                const prompt = await generateTemplateForConditions(
                    PromptConvertConditionsToJSON, automationJson, conditionsDescr, automationDescription,
                    checkConditions
                );
                const res = (await model2.withStructuredOutput(AutomationSchemaConditions).invoke(prompt)).conditions;
                logger.debug(`[GenerateJSONAutomation - extract conditions] - Generated conditions attempt num.${numAttemptsConditions}:${JSON.stringify(res, null, 2)}`);
                // @ts-ignore
                checkConditions = validateConditions(res);
                logger.debug(`[GenerateJSONAutomation - extract conditions] check conditions:\n${JSON.stringify(checkConditions, null, 2)}`);
                numAttemptsConditions += 1
                // set conditions?
                if(checkConditions.valid){
                    automationJson.conditions = res
                }else if(numAttemptsEvent>MaxNumAttempts){
                    automationJson.conditions.push(setConditions(conditionsDescr, devices));
                }
            }while (!checkConditions.valid && numAttemptsConditions <= MaxNumAttempts);
        }
    })();

    const actionsPromise = (async () => {
        automationJson.actions = [];
        const promises = a.actions.map(async (actionDescr: any) => {
            const actionIsReal = actionDescr?.objects.every((o:any) => {
                return o.isReal;
            })
            logger.debug(`[GenerateJSONAutomation - extract action] action description: ${JSON.stringify(actionDescr)}`)
            let numAttemptsAction = 0
            let checkAction = {valid: true, errors: []};
            do {
                let prt = actionIsReal ? PromptConvertActionToJSON : PromptConvertECAActionToJSON;
                const prompt = await generateTemplateForService(prt, automationJson, actionDescr, automationDescription, checkAction);
                let str = actionIsReal ? AutomationSchemaActionReal : AutomationSchemaActionVirtual;
                const res = await model2.withStructuredOutput(str).invoke(prompt);
                logger.debug(`[GenerateJSONAutomation - extract action] - Generated action attempt num.${numAttemptsAction}${JSON.stringify(res, null, 2)}`);
                if (str===AutomationSchemaActionVirtual){
                    if(eventIsReal){
                        // @ts-ignore
                        checkAction = validateAction(devices, (res).action, availableECAScripts);
                    }else{
                        // @ts-ignore
                        checkAction = validateAction(devices, (res).action, availableECAScripts, automationJson.trigger);
                    }
                    logger.debug(`[GenerateJSONAutomation - extract action] check action: ${JSON.stringify(checkAction, null, 2)}`);
                }
                numAttemptsAction+=1;
                // add action?
                if(checkAction.valid){
                    automationJson.actions.push((res).action);
                }else if(numAttemptsAction>MaxNumAttempts){
                    automationJson.actions.push(setAction(actionDescr, devices));
                }
            }while(!checkAction.valid && numAttemptsAction<=MaxNumAttempts)
        });

        await Promise.all(promises);
    })();

    const aliasPromise = (async () => {
        const prompt = await generateTemplate(PromptConvertAliasToJSON, automationJson, automationDescription);
        let zodStructure = a.description.isUpdate ? AutomationSchemaDescriptionAliasUpdate : AutomationSchemaDescriptionAlias;
        let res = await model2.withStructuredOutput(zodStructure).invoke(prompt);
        automationJson.description = res.description;
        automationJson.alias = res.alias;
    })();
    // endregion

    await Promise.all([conditionsPromise, actionsPromise, aliasPromise]);
    return automationJson;
}


async function generateJSONAutomation(state: any) {
    logger.debug("*********************** START generateJSONAutomation ***********************");

    // get base info
    let devices = await getRealVirtualDevicesInfo(false);
    //const devicesString = JSON.stringify(devices, null, 2);
    const availableECAScripts = await getAvailableECAScripts();
    const kTopObjects = JSON.stringify(await retrieveLastKTopObjects(state, env.RETRIEVE_NUM_LAST_MESSAGES), null, 2);
    const registeredAutomations = await getAutomations();

    const generateTemplate = async function (template: string, structuredOutput: any,
                                             currDescr: string) {
        return await TemplateConvertAutomation.format(
            {
                //template: template,
                template: minifyString(template),
                //devices: devicesString,
                devices: kTopObjects,
                registeredAutomations: registeredAutomations,
                dialogue: filteredMessages,
                structuredOutput: structuredOutput,
                currDescr: currDescr
            }
        );
    }
    const generateTemplateForService = async function (
        template: string, structuredOutput: any, objects: any, currDescr: string, errors: any = null
    ) {
        let res;
        const parameters = {
            //template: template,
            template: minifyString(template),
            //devices: devicesString,
            devices: kTopObjects,
            registeredAutomations: registeredAutomations,
            dialogue: filteredMessages,
            structuredOutput: structuredOutput,
            objects: JSON.stringify(objects),
            currDescr: currDescr,
        }
        if (errors.valid) {
            res = await TemplateConvertAutomationWithService.format(
                {
                    ...parameters
                }
            );
        } else {
            res = await TemplateConvertAutomationWithServiceErrors.format(
                {
                    ...parameters,
                    errors: JSON.stringify(errors)
                }
            );
        }
        return res;
    }
    const generateTemplateForConditions = async function (
        template: string, structuredOutput: any, conditions: any, currDescr: string, errors: any = null
    ) {
        let res;
        const parameters = {
            template: template,
            //devices: devicesString,
            devices: kTopObjects,
            registeredAutomations: registeredAutomations,
            dialogue: filteredMessages,
            structuredOutput: structuredOutput,
            conditions: JSON.stringify(conditions),
            currDescr: currDescr,
        }
        if (errors.valid) {
            res = await TemplateConvertAutomationWithConditions.format({
                    ...parameters
                }
            );
        } else {
            res = await TemplateConvertAutomationWithConditionsErrors.format(
                {
                    ...parameters,
                    errors: JSON.stringify(errors)
                }
            );
        }
        return res;
    }
    //logger.debug("dialogo: "+{...state});

    // extract elements
    const model1 = llm_utils.loadSecondaryLLM().withStructuredOutput(AutomationsSchema);
    const filteredMessages = state.messages.filter(
        (m: any) =>
            (m.getType() === "human" || m.getType() === "ai") &&
            typeof m.content === "string" &&
            m.content.trim() !== "" && m.content.trim() !== "force tools call"
    );
    const automationsDescription = await model1.invoke([
        {role: "system", content: PromptAutomationDescription},
        ...filteredMessages,
        {role: "system", content: kTopObjects}
    ]);

    logger.info(`[GenerateJSONAutomation] - Confirmed automations:\n${JSON.stringify(automationsDescription, null, 2)}`);

    /* generate automation's json format */
    const automationsJson = await Promise.all(
        automationsDescription.automations.map((a: any) =>
            processSingleAutomation(
                a,
                devices,
                availableECAScripts,

                generateTemplate,
                generateTemplateForService,
                generateTemplateForConditions
            )
        )
    );
    logger.info(`Generated JSON Automations: ${JSON.stringify(automationsJson, null, 2)}`);
    // send automations to HASS
    await sendAutomationToHASS(automationsJson);
    return JSON.stringify(automationsJson);
}

type Devices = {
    real_objects: Record<string, any>;
    virtual_objects: {
        name: string;
        components: string[];
        services: {
            verb: string;
            arg_type?: string;
            format: Record<string, any>;
        }[];
    }[];
};

function validateAction(
    devices: Devices,
    action: { subject: string; verb: string; obj?: string },
    availableECAScripts: string[],
    trigger: { subject: string; verb: string; obj?: string } | null = null
) {
    const errors: any[] = [];

    // trigger e action must differs
    if (trigger && areActionsEqual(trigger, action)) {
        errors.push(
            {
                "errore": "Trigger e Action non possono essere identici.",
                "how_to_fix": "Non usare più l'azione attuale. Ricerca un'altra possibile azione da svolgere all'interno della richiesta dell'utente."
            }
        );
    }

    // check subject
    const subject = devices?.virtual_objects?.find(
        (v) => v.name.toLowerCase() === action.subject.toLowerCase()
    );
    if (!subject) {
        errors.push(
            {
                "errore": `Oggetto '${action.subject}' non trovato tra gli oggetti virtuali.`,
                "how_to_fix": ""
            }
        );
    }

    // check verb
    let verbService = subject?.services.find(
        (s) => s.verb.toLowerCase() === action.verb.toLowerCase()
    );
    if (!verbService && action.obj) {
        const objCandidate = devices.virtual_objects.find(
            (v) => v.name.toLowerCase() === action.obj!.toLowerCase()
        );
        verbService = objCandidate?.services.find(
            (s) => s.verb.toLowerCase() === action.verb.toLowerCase() && subject?.components.includes(s?.arg_type || "")
        );
        if (verbService) {
            console.log(
                `Nota: verbo '${action.verb}' trovato come servizio passivo di '${action.obj}'.`
            );
        }
    }
    if (!verbService) {
        errors.push(
            {
                "errore": `Il servizio '${action.verb}' non è supportato né da '${action.subject}' né da '${action.obj ?? "(nessun oggetto)"}'.`,
                "how_to_fix": ""
            }
        );
    }

    // check obj
    const format = verbService?.format ?? {};
    const formatRequiresObj = "obj" in format;

    if (formatRequiresObj && !action.obj) {
        errors.push(
            {
                "errore": `Il servizio '${action.verb}' richiede un parametro 'obj' (letteralmente ${format.obj}), ma non è stato fornito.`,
                "how_to_fix": "Riformula l'azione includendo il campo 'obj'."
            }
        );
    }
    if (!formatRequiresObj && action.obj) {
        errors.push(
            {
                "errore": `Il servizio '${action.verb}' non prevede un parametro 'obj', ma è stato specificato '${action.obj}'.`,
                "how_to_fix": "Riformula l'azione rimuovendo l'oggetto."
            }
        );
    }

    const obj = action.obj;
    if (typeof obj === "string") {
        const objTarget = devices.virtual_objects.find(
            (v) => v.name.toLowerCase() === obj.toLowerCase()
        );

        if (!objTarget) {
            errors.push({
                errore: `Oggetto '${obj}' non trovato tra gli oggetti virtuali disponibili.`,
                how_to_fix: ""
            });
        }
    }
    // if (action.obj) {
    //     const objTarget = devices.virtual_objects.find(
    //         (v) => v.name.toLowerCase() === action.obj!.toLowerCase()
    //     );
    //     if (!objTarget) {
    //         errors.push(
    //             {
    //                 "errore": `Oggetto '${action.obj}' non trovato tra gli oggetti virtuali disponibili.`,
    //                 "how_to_fix": ""
    //             }
    //         );
    //     }
    // }

    // check subject/obj type
    if (verbService?.format && verbService?.arg_type && availableECAScripts.includes(verbService.arg_type)) {

        if (verbService.format.subject.includes(verbService.arg_type)) {
            const hasComponent = subject?.components.includes(verbService.arg_type);
            if (!hasComponent) {
                errors.push(
                    {
                        "errore": `'${action.subject}' non ha la componente richiesta '${verbService.arg_type}'.`,
                        "how_to_fix": "È possibile che soggetto e oggetto siano invertiti."
                    }
                );
            }
        }
        else if (verbService.format?.obj && verbService.format.obj.includes(verbService.arg_type) && action.obj) {
            const objTarget = devices.virtual_objects.find(
                (v) => v.name.toLowerCase() === action?.obj!.toLowerCase()
            );
            const hasComponent = objTarget?.components.includes(verbService.arg_type);
            if (!hasComponent) {
                errors.push(
                    {
                        "errore": `'${action.obj}' non ha la componente richiesta '${verbService.arg_type}' per il servizio '${action.verb}'.`,
                        "how_to_fix": "Il soggetto dell'azione potrebbe essere un altro elemento della richiesta dell'utente."
                    }
                );
            }
        }
    }

    return {
        valid: errors.length === 0,
        errors: errors,
        lastOutput: action
    };
}
function validateConditions(conditions: any){
    let errors: any[] = [];

    if (conditions == null || (Array.isArray(conditions) && conditions.length === 0) ||
        (Array.isArray(conditions) && conditions.length === 1 && "component" in conditions[0])
    ) {
        return { valid: true, errors: [] };
    }

    // normalize conditions object
    const list = Array.isArray(conditions) ? conditions : [conditions];

    // composite condition with at least 2 conditions
    if (list.length === 1 && "operator" in list[0] && "conditions" in list[0]) {
        const inner = list[0].conditions;
        if (inner.length === 0){
            errors.push(
                {
                    "errore": "La CompositeCondition deve contenere almeno due SimpleCondition.",
                    "how_to_fix": "Aggiungi due SimpleCondition nel campo 'conditions' oppure non generare nessuna condizione."
                }
            )
        }
        else if (inner.length === 1) {
            errors.push(
                {
                    "errore": "La CompositeCondition deve contenere almeno due SimpleCondition.",
                    "how_to_fix": "Aggiungi un'altra SimpleCondition nel campo 'conditions' oppure usa un unico SimpleCondition."
                }
            )
        }
        return { valid: errors.length === 0, errors };
    }

    // more simpleconditions
    const allSimple = list.every(obj => "component" in obj);
    if (allSimple) {
        errors.push({
            errore: "Hai generato un array di SimpleCondition, devi metterle all'interno di una CompositeCondition.",
            how_to_fix: "Specifica il campo 'operator' e assegna la lista delle condizioni semplici al campo 'conditions'."
        });
    }

    // Caso: array misto o oggetti incompleti
    const allComposite = list.every(obj => "operator" in obj && "conditions" in obj);
    if (!allSimple && !allComposite) {
        errors.push(
            "Formato non valido: array misto o oggetti incompleti. Usa una singola SimpleCondition o un oggetto CompositeCondition { operator, conditions }."
        );
    }

    return {
        valid: errors.length === 0,
        errors: errors,
        lastOutput: conditions
    }
}
function areActionsEqual(a: any, b: any): boolean {
    const sameSubject = a.subject.toLowerCase() === b.subject.toLowerCase();
    const sameVerb = a.verb.toLowerCase() === b.verb.toLowerCase();

    const sameObj =
        "obj" in a && "obj" in b
            ? typeof a.obj === typeof b.obj &&
            (typeof a.obj === "string"
                ? a.obj.toLowerCase() === b.obj.toLowerCase()
                : JSON.stringify(a.obj) === JSON.stringify(b.obj))
            : false;
    const sameVar =
        "variable" in a && "variable" in b
            ? (a.variable ?? "").toLowerCase() === (b.variable ?? "").toLowerCase()
            : false;
    const sameVal =
        "value" in a && "value" in b
            ? typeof a.obj === typeof b.obj &&
            (typeof a.obj === "string"
                ? a.obj.toLowerCase() === b.obj.toLowerCase()
                : JSON.stringify(a.obj) === JSON.stringify(b.obj))
            : false;

    return sameSubject && sameVerb && (sameObj || sameVar || sameVal);
}

function findServiceByObject(object: any, verb: string){
    return object.services.find(
        (s:any) => s.verb.toLowerCase() === verb.toLowerCase()
    );
}
function setAction(description:any, devices:any){
    const objects = devices.virtual_objects.filter((d:any) => {
        return (description.objects.some((o:any) => {
            if (o.isReal)
                return false
            return d.name.toLowerCase() === o.name.toLowerCase()
        }))
    });
    const verbLower = description.verb.toLowerCase();

    // find service by objects
    let service: any
    for(const object of objects){
        service = findServiceByObject(object, verbLower);
        if(service){
            break;
        }
    }
    if (!service){
        service = objects[0]?.services[0] || devices?.virtual_objects[0] || "no_object_found"
    }

    /* define action */
    let action: any = {
        verb: service.verb,
        ...(objects.some((o:any) => o.name === service.format?.subject) && {subject: service.format.subject}),
        ...(objects.some((o:any) => o.name === service.format?.obj) && {obj: service.format.obj})
    }
    // if subject, or obj, is null -> infer the correct object by using the param argType
    if(!action.subject || (service.obj && !action.obj)){
        const argTypeObjects = devices.virtual_objects.filter((o:any) => {
            return o.components.includes(service.arg_type)
        })
        let name;
        if(argTypeObjects.length === 1){
            name = argTypeObjects[0].name;
        }else if(argTypeObjects.length > 1){
            const descriptionObjects = description.objects.filter((o:any) => {
                const nLower = o.name.toLowerCase()
                return (nLower !== service.format.subject.toLowerCase() &&
                    nLower !== service.format?.obj.toLowerCase())
            })
            // try levenshtein distance or get the first
            let minLevenshteinObject;
            if(descriptionObjects.length > 1) {
                minLevenshteinObject = descriptionObjects.map((o: any) => ({
                    name: o.name,
                    distance: Math.min(...argTypeObjects.map((a: any) => {
                        return levenshtein(o.name, a.name)
                    }))
                })).reduce(
                    (min: any, curr: any) => {
                        return (!min && curr.distance < 5) || (min && curr.distance < min.distance) ? curr : min
                    }, undefined);
            }
            name = minLevenshteinObject !== undefined ? minLevenshteinObject.name : argTypeObjects[0].name
        }else{
            name = devices.virtual_objects[0].name
        }
        action[!action.subject ? "subject" : "obj"] = name;
    }
    return action
}
function setConditions(description:any, devices:any){
    let conditions: any = {};
    for(const c of description){
        let object
        if (c.object.isReal){
            break
            // object = devices.real_objects.find((o:any) => {
            //     return o.name.toLowerCase() === c.name.toLowerCase() && o.properties.find((p:any)=>{
            //         return p.name.toLowerCase() === c.property.toLowerCase()
            //     })
            // })
        }
        else{
            object = devices.virtual_objects.find((o:any) => {
                return o.name.toLowerCase() === c.name.toLowerCase() && o.properties.find((p:any)=>{
                    return p.name.toLowerCase() === c.property.toLowerCase()
                })
            })
        }
        conditions.push({
            object: object.name,
            property: c.property,
            symbol: c.symbol,
            compareWith: c.compareWith
        })
    }
    if(conditions.length > 1){
        conditions = {
            operator: "and",
            conditions: conditions
        }
    }
    return conditions;
}

export {
    generateJSONAutomation,

    validateAction,
    validateConditions,
    setAction
}
