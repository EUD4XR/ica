import {secrets} from "../secrets";
import fs from "fs";
import axios, {AxiosRequestConfig, ResponseType} from "axios";

async function transcribeAudio(filePath: string, sttModel:any = null): Promise<string> {
    const {AZURE} = secrets.settings;

    // Azure
    if(AZURE.apiKey){
        if (AZURE.azureWhisperUrl !== undefined) {
            const formData = new (require('form-data'))();
            formData.append('file', fs.createReadStream(filePath));
            formData.append('model', 'whisper-1');
            formData.append('language', 'it');
            const response = await axios.post(
                (AZURE.azureWhisperUrl as any),
                formData,
                {
                    headers: {
                        ...formData.getHeaders(),
                        'api-key': AZURE.apiKeyWhisper
                    },
                    maxBodyLength: Infinity
                }
            );
            if (response.data && response.data.text) {
                return response.data.text;
            }
            throw new Error('[TranscribeAudio] No transcription found in Azure Whisper response');
        }
        // Azure Speech-to-Text (without Whisper)
        else if (AZURE.azureSTTUrl !== undefined) {
            let endpoint = (AZURE.azureSTTUrl as any);
            const apiKey = AZURE.azureSTTKey;

            if (!endpoint.includes('/speech/recognition/conversation/cognitiveservices/v1')) {
                if (endpoint.endsWith('/')) endpoint = endpoint.slice(0, -1);
                endpoint = endpoint + '/speech/recognition/conversation/cognitiveservices/v1';
            }

            const audioStream = fs.createReadStream(filePath);
            const contentType = 'audio/wav';
            console.log('[Azure STT] Endpoint:', endpoint + '?language=it-IT&format=simple');
            console.log('[Azure STT] Content-Type:', contentType);
            const response = await axios.post(
                endpoint + '?language=it-IT&format=simple',
                audioStream,
                {
                    headers: {
                        'Ocp-Apim-Subscription-Key': apiKey,
                        'Content-Type': contentType,
                        'Accept': 'application/json',
                    },
                    maxBodyLength: Infinity
                }
            );
            if (response.data && response.data.DisplayText) {
                return response.data.DisplayText;
            } else if (response.data && response.data.NBest && response.data.NBest[0]) {
                return response.data.NBest[0].Display;
            } else {
                throw new Error('[TranscribeAudio] No transcription found in Azure STT response');
            }
        }
        else {
            throw new Error('[TranscribeAudio] No stt/whisper URLs available - (CHECK AZURE ENVs)');
        }
    }
    // OpenAI Whisper standard
    else {
        if(sttModel === undefined){
            throw new Error('[TranscribeAudio] Speech-to-Text model is null.');
        }
        const response = await sttModel.audio.transcriptions.create({
            file: fs.createReadStream(filePath),
            model: "whisper-1",
            language: "it"
        });
        if (response.text) {
            return response.text;
        }
        throw new Error('[TranscribeAudio] No transcription found in OpenAI Whisper response');
    }
}

async function generateAudio(message: any): Promise<any> {
    let mp3Response;

    if(secrets.settings.AZURE.apiKey !== undefined){
        let url = secrets.settings.AZURE.azureTTSUrl;
        const options = {
            method: 'POST',
            url,
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${secrets.settings.AZURE.apiKeyWhisper}`
            },
            data: {
                model: 'tts-1',
                voice: 'alloy',
                response_format: 'mp3',
                input: message,
                language: 'it'
            },
            responseType: 'arraybuffer' as ResponseType
        }
        mp3Response = await axios.request(options);

    }else if(secrets.settings.OPENAI.API_KEY !== undefined){
        const options: AxiosRequestConfig = {
            method: 'POST',
            url: 'https://api.openai.com/v1/audio/speech',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${secrets.settings.OPENAI.API_KEY}`
            },
            data: {
                model: 'tts-1',
                voice: 'onyx',
                response_format: 'mp3',
                input: message,
                language: "it"
            },
            responseType: 'arraybuffer' as ResponseType
        };
        mp3Response = await axios.request(options);
    }else{
        throw new Error("No model configuration found - ERROR");
    }

    return mp3Response;
}


export const audioUtils = {
    transcribeAudio,
    generateAudio
}