const SAVE_ON_SEQ = false;

// retrieval
const RETRIEVE_NUM_LAST_MESSAGES = 4;
const K_TOP_DEVICES = 6;
const RETRIEVE_MIN_SCORE = 0.299

// HASS
const HASS_ENDPOINTS = {
    "get_virtual_capabilities": "/api/eud4xr/list_eca_capabilities",
    //"get_virtual_devices": HASS_URL+"/api/states",
    "get_devices": "/api/eud4xr/objects",
    "get_framed_pointed_interacted_objects": "/api/eud4xr/context_objects",
    "get_multimedia_files": "/api/eud4xr/multimedia_files",
    "find_close_objects": "/api/eud4xr/find_close_objects",

    "automations": "/api/eud4xr/automations",
    "expressions": "/api/eud4xr/expressions",
    "list_objects": "/api/eud4xr/list_objects",
    "objects": "/api/eud4xr/objects",

    "available_eca_scripts": "/api/eud4xr/available_eca_scripts",
}

//region Model Settings
export enum ALLOWED_APIs {
    OPENAI,
    AZURE_OPENAI,
    OLLAMA
}
enum ALLOWED_MODEL_NAMES {
    GPT_4o = "gpt-4o",
    GPT_4 = "gpt-4",
    GPT_4o_mini = "gpt-4o-mini",
    GPT_41_mini = "gpt-4.1-mini-2025-04-14",
    GPT_o3_mini = "gpt-03-mini",
    GPT_o4_mini = "o4-mini-2025-04-16",
    GPT_4_1 = "gpt-4.1",
    GPT_5_1 = "gpt-5.1",
    LLAMA_3DOT2_1B = "llama3.2:1b"
}

// general models
const READY2USE_GPT4_Settings = {
    "model_api": ALLOWED_APIs.OPENAI,
    "model_name": ALLOWED_MODEL_NAMES.GPT_4
}
const READY2USE_GPT4o_Settings = {
    "model_api": ALLOWED_APIs.OPENAI,
    "model_name": ALLOWED_MODEL_NAMES.GPT_4o
}
const READY2USE_GPT4o_mini_Settings = {
    "model_api": ALLOWED_APIs.OPENAI,
    "model_name": ALLOWED_MODEL_NAMES.GPT_4o_mini
}
const READY2USE_GPT41_mini_Settings = {
    "model_api": ALLOWED_APIs.OPENAI,
    "model_name": ALLOWED_MODEL_NAMES.GPT_41_mini
}
const READY2USE_GPT41_GPT_Settings = {
    "model_api": ALLOWED_APIs.OPENAI,
    "model_name": ALLOWED_MODEL_NAMES.GPT_4_1
}
const READY2USE_GPT41_Settings = {
    "model_api": ALLOWED_APIs.AZURE_OPENAI,
    "model_name": ALLOWED_MODEL_NAMES.GPT_4_1
}
const READY2USE_GPT51_GPT_Settings = {
    "model_api": ALLOWED_APIs.OPENAI,
    "model_name": ALLOWED_MODEL_NAMES.GPT_5_1
}
const READY2USE_GPT51_Settings = {
    "model_api": ALLOWED_APIs.AZURE_OPENAI,
    "model_name": ALLOWED_MODEL_NAMES.GPT_5_1
}
// reasoning models
const READY2USE_GPT3o_mini_Settings = {
    "model_api": ALLOWED_APIs.OPENAI,
    "model_name": ALLOWED_MODEL_NAMES.GPT_o3_mini
}
const READY2USE_GPTo4_mini_Settings = {
    "model_api": ALLOWED_APIs.OPENAI,
    "model_name": ALLOWED_MODEL_NAMES.GPT_o4_mini
}
// internal models
const READY2USE_LLAMA = {
    "model_api": ALLOWED_APIs.OLLAMA,
    "model_name": ALLOWED_MODEL_NAMES.LLAMA_3DOT2_1B
}
//endregion

// changes this with the model you want to use
const retrieveObjectsLLM = READY2USE_GPT4o_mini_Settings
const chatLLM = READY2USE_GPT4o_Settings
const exportLLM = READY2USE_GPT4o_Settings
const routingLLM = READY2USE_GPT4o_mini_Settings
const planLLM = READY2USE_GPT4o_Settings

const LLM = READY2USE_GPT41_GPT_Settings
const SecondaryLLM = READY2USE_GPT41_GPT_Settings
const ReasoningLLM = READY2USE_GPT41_GPT_Settings
//

export const RetrievalMethod: string = "dot_product"

export const env = {
    // retriever
    RETRIEVE_NUM_LAST_MESSAGES,
    K_TOP_DEVICES,
    RETRIEVE_MIN_SCORE,

    SAVE_ON_SEQ,
    HASS_ENDPOINTS,

    LLM,
    SecondaryLLM,
    ReasoningLLM,

    routingLLM,
    retrieveObjectsLLM,
}