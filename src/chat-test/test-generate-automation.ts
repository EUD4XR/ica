import {generateJSONAutomation, setAction, validateAction, validateConditions} from "../tools/hass-automations";
import {getAutomations, getAvailableECAScripts, getRealVirtualDevicesInfo} from "../tools/hass-getters";
import {llm_utils} from "../utils/llm_utils";
import {AutomationsSchema} from "../output-structures/automation-structure";
import {PromptAutomationDescription} from "../prompts/export-automation";
import {loadDialogue} from "./test-chat";

async function testValidateAction(){
    const action = {
        subject: "mocio",
        verb: "removes-stain",
        obj: "pavimentomacchie"
    }
    const devices = await getRealVirtualDevicesInfo(false);
    const availableECAScripts: string[] = await getAvailableECAScripts();

    const check = validateAction(devices, action, availableECAScripts)
    console.log(check)
}

async function testValidateConditions(){
    let testConditions = []
    testConditions.push([{
        "operator": "and",
        "conditions": [
            {
                "component": "straccio",
                "property": "hasWater",
                "symbol": "==",
                "compareWith": "yes"
            },
            {
                "component": "straccio",
                "property": "hasDegreaser",
                "symbol": "==",
                "compareWith": "yes"
            }
        ]
    }])
    testConditions.push({
        "operator": "and",
        "conditions": [
            {
                "component": "straccio",
                "property": "hasWater",
                "symbol": "==",
                "compareWith": "yes"
            },
            {
                "component": "straccio",
                "property": "hasDegreaser",
                "symbol": "==",
                "compareWith": "yes"
            }
        ]
    })
    testConditions.push([{
        "operator": "and",
        "conditions": []
    }])
    testConditions.push({
        "operator": "and",
        "conditions": []
    })
    testConditions.push([
        {
            "component": "straccio",
            "property": "hasWater",
            "symbol": "==",
            "compareWith": "yes"
        }
    ])
    testConditions.push([
        {
            "operator": "and",
            "conditions": [
                {
                    "component": "straccio",
                    "property": "hasDegreaser",
                    "symbol": "==",
                    "compareWith": "yes"
                }
            ]
        }
    ])
    testConditions.push({
        "operator": "and",
        "conditions": [
            {
                "component": "straccio",
                "property": "hasDegreaser",
                "symbol": "==",
                "compareWith": "yes"
            }
        ]
    })
    testConditions.push(
        [{"component":"straccio","property":"hasWater","symbol":"==","compareWith":"yes"},{"component":"straccio","property":"hasDegreaser","symbol":"==","compareWith":"yes"}]
    )
    for(const condition of testConditions){
        console.log(JSON.stringify(condition));
        const check = validateConditions(condition)
        console.log(check)
        console.log("\n")
    }
}

async function testValidateExtractAutomationComponents(){
    let devices = await getRealVirtualDevicesInfo();

    const oldMessages = await loadDialogue(
        "test-generate-json-automation_regola1+2.json"
    )
    const filteredMessages = oldMessages.messages.filter(
        m =>
            (m.getType() === "human" || m.getType() === "ai") &&
            typeof m.content === "string" &&
            m.content.trim() !== "" && m.content.trim() !== "force tools call"
    );

    const model1 = llm_utils.loadSecondaryLLM().withStructuredOutput(AutomationsSchema);
    const a = [
        {role: "system", content: PromptAutomationDescription},
        ...filteredMessages,
        {role: "system", content: JSON.stringify(devices)}
    ]
    const automationsDescription = await model1.invoke(a);

    console.log(JSON.stringify(automationsDescription, null, 2));
}

async function testGenerateActionWithoutLLM(){
    const description = {
        "event": {
            "objects": [
                {
                    "name": "straccio",
                    "isReal": false
                },
                {
                    "name": "tavolo",
                    "isReal": false
                }
            ],
            "verb": "washes"
        },
        "conditions": [
            {
                "object": "straccio",
                "property": "hasWater"
            }
        ],
        "actions": [
            {
                "objects": [
                    {
                        "name": "tavolo",
                        "isReal": false
                    },
                    {
                        "name": "test",
                        "isReal": false
                    }
                ],
                "verb": "removes-stain"
            }
        ],
        "isUpdate": false
    }

    const devices = await getRealVirtualDevicesInfo(false);
    const newAction = setAction(description["actions"][0], devices);
    console.log(newAction)
}

async function testGenerateAutomation() {
    const fileNames = [
        "test-generate-json-automation_regola1",
        "test-generate-json-automation_regola2",
        "test-generate-json-automation_regola1+2"
    ];

    for (const fileName of fileNames) {
        console.log(`\n=== Processing ${fileName} ===\n`);

        const oldMessages = await loadDialogue(`${fileName}.json`);

        const filteredMessages = oldMessages.messages.filter(
            m =>
                (m.getType() === "human" || m.getType() === "ai") &&
                typeof m.content === "string" &&
                m.content.trim() !== "" &&
                m.content.trim() !== "force tools call"
        );

        const automations = await generateJSONAutomation(oldMessages);

        console.log(`Risultato FINALE per il file ${fileName}:\n` + automations + "\n\n");
    }
}

if (require.main === module){
    //testValidateAction()
    //testValidateConditions();
    //testGenerateActionWithoutLLM()
    //testValidateExtractAutomationComponents();
    testGenerateAutomation();
}
