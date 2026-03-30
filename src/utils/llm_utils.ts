import {AzureChatOpenAI, ChatOpenAI} from "@langchain/openai";
import {OpenAI} from "openai";
import {ALLOWED_APIs, env} from "../env";
import {secrets} from "../secrets";
import {BaseChatModel} from "@langchain/core/language_models/chat_models";

function loadLLM(modelName: string, temperature: number = 0):BaseChatModel {
    let llm:BaseChatModel;

    // azure
    if(secrets.settings.AZURE.apiKey !== undefined) {
        llm = new AzureChatOpenAI({
            model: modelName,
            temperature: temperature,
            openAIApiKey: secrets.settings.AZURE.apiKey,
            azureOpenAIApiInstanceName: secrets.settings.AZURE.OpenAIApiInstanceName,
            azureOpenAIApiDeploymentName: env.LLM.model_name,
            azureOpenAIApiVersion: secrets.settings.AZURE.OpenAIApiVersion,
        })
    }
    // openai
    else if(secrets.settings.OPENAI.API_KEY !== undefined) {
        llm = new ChatOpenAI({
            model: modelName,
            temperature: temperature,
            openAIApiKey: secrets.settings.OPENAI.API_KEY
        })
    }
    // ollama (local models)
    /*else if() {
        llm = new ChatOllama({
            model: modelName,
            temperature: temperature,
        })
    }*/
    else {
        throw new Error(`Model API (${env.LLM.model_api}) not supported. Current supported APIs are: ${Object.values(ALLOWED_APIs)}`);
    }

    return llm;
}

function loadRoutingLLM(){
    return loadLLM(env.routingLLM.model_name);
}

function loadRetrieveObjectsLLM(){
    return loadLLM(env.retrieveObjectsLLM.model_name);
}

function loadChatLLM(){
    return loadLLM(env.LLM.model_name)
}

function loadSecondaryLLM() {
    return loadLLM(env.SecondaryLLM.model_name)
}

function loadReasoningLLM() {
    return loadLLM(env.ReasoningLLM.model_name)
}

function loadOpenAIBaseModel() {
    return new OpenAI(
        {
            apiKey: secrets.settings.OPENAI.API_KEY
        }
    );
}

export const llm_utils = {
    loadRoutingLLM,
    loadRetrieveObjectsLLM,

    loadChatLLM,
    loadSecondaryLLM,
    loadOpenAIBaseModel,
    loadReasoningLLM,
}