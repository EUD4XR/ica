import { env } from '../env';
import { secrets } from '../secrets';
import { logger } from "../utils/logger";

async function makeHttpRequest(
    url: string,
    bearer_token: string = "",
    method: string = 'GET',
    data: any = null,
    waitJson: boolean = true,
    contentType: string = 'application/json',
) {
    logger.debug(`Trying to make request - ${url} - ${data}`);

    let headers: any = {};
    if (bearer_token) {
        headers['Authorization'] = `Bearer ${bearer_token}`;
    }
    headers["User-Agent"] = "insomnia/9.3.2";
    headers["Content-Type"] = contentType

    const options: RequestInit= {
        headers: headers,
        method: method,
        body: data ? data : null
    }
    const response = await fetch(
        url,
        options
    )

    if (!response.ok || response.status !== 200) {
        throw new Error(`Failed to fetch ${url}. Error: ${response.status}`)
    }

    logger.debug("Request successful");

    return waitJson ? await response.json() : response.status;
}

async function getVirtualDevicesInfo(onlyObjects: boolean = false, objectNames: Array<string> = []) {
    const url = secrets.settings.HASS.url + env.HASS_ENDPOINTS.get_devices
    const token = secrets.settings.HASS.token

    let res = objectNames.length > 0 ?
        await makeHttpRequest(url, token, 'POST', JSON.stringify({"names": objectNames})) :
        await makeHttpRequest(
            onlyObjects ? `${url}?only_objects=${onlyObjects}` : url,
            token,
            'POST'
        );

    return JSON.stringify(res?.objects, null, 2);
}

async function listObjectsInfo(asString: boolean = true) {
    const url = secrets.settings.HASS.url + env.HASS_ENDPOINTS.objects
    const token = secrets.settings.HASS.token

    let res = await makeHttpRequest(
        url,
        token,
        'GET'
    )

    let list_real_objects =  Object.values(res.real_objects || {}).map((obj: any) => { // {device_id: string;  name: string; manufacture: string | null; model: string}
        return {
            name: obj.name
        }
    })

    let list_virtual_objects = res.virtual_objects.map((obj: { name: string;  components: string[]; description: Record<string, string> | null}) => {
        return {
            name: obj.name
        }
    })

    let lst_all = list_real_objects.concat(list_virtual_objects)

    return asString ?
        JSON.stringify(lst_all)
        : lst_all;
}

async function getRealVirtualDevicesInfo(asString: boolean = true) {
    const url = secrets.settings.HASS.url + env.HASS_ENDPOINTS.objects
    const token = secrets.settings.HASS.token

    let res = await makeHttpRequest(
        url,
        token,
        'GET'
    );

    return asString ?
        JSON.stringify(res)
        : res;
}

async function getVirtualCapabilities() {
    const url: any = secrets.settings.HASS.url + env.HASS_ENDPOINTS.get_virtual_capabilities
    const token: string = secrets.settings.HASS.token

    let jsonArray: any = await makeHttpRequest(url, token);

    let capabilities: any = JSON.stringify(jsonArray?.capabilities, null, 2);
    return capabilities;
}

async function getFramedPointedGrabbedObjects() {
    const url = secrets.settings.HASS.url + env.HASS_ENDPOINTS.get_framed_pointed_interacted_objects
    const token = secrets.settings.HASS.token

    let res = await makeHttpRequest(url, token);

    return res
}

async function getMultimediaFiles() {
    const url: any = secrets.settings.HASS.url + env.HASS_ENDPOINTS.get_multimedia_files
    const token: string = secrets.settings.HASS.token

    let res: any = await makeHttpRequest(url, token);

    let multimedia_files: any = JSON.stringify(res, null, 2);
    return multimedia_files;
}

async function findCloseObjects(objectName: string) {
    const url: any = secrets.settings.HASS.url + env.HASS_ENDPOINTS.find_close_objects
    const token: string = secrets.settings.HASS.token

    let res: any = await makeHttpRequest(`${url}?name=${objectName}`, token);

    let distances: any = JSON.stringify(res, null, 2);
    return distances;
}

async function getAutomations()
{
    type RecursiveData = string | RecursiveData[] | { [key: string]: RecursiveData };
    function replaceNamesDeeply(list: RecursiveData[]): RecursiveData[] {
        const replaceNamesRecursively = (value: RecursiveData): RecursiveData => {
            if (typeof value === 'string' && value.includes('@')) {
                return value.split('@')[0].toLowerCase();
            } else if (Array.isArray(value)) {
                return value.map(item => replaceNamesRecursively(item));
            } else if (typeof value === 'object' && value !== null) {
                const newObject: { [key: string]: RecursiveData } = {};
                for (const key in value) {
                    newObject[key] = replaceNamesRecursively(value[key]);
                }
                return newObject;
            }
            return value;
        };
        return list.map(element => replaceNamesRecursively(element));
    }

    const url = secrets.settings.HASS.url + env.HASS_ENDPOINTS.automations
    const token = secrets.settings.HASS.token

    let res = await makeHttpRequest(
        url,
        token
    );

    let automations = replaceNamesDeeply(res?.automations)
    return JSON.stringify(automations, null, 2)
}

async function getExpressions()
{
    const url = secrets.settings.HASS.url + env.HASS_ENDPOINTS.expressions
    const token = secrets.settings.HASS.token

    let res = await makeHttpRequest(
        url,
        token
    );

    let expressions = res?.expressions
    return JSON.stringify(expressions, null, 2)
}

async function getAvailableECAScripts()
{
    const url = secrets.settings.HASS.url + env.HASS_ENDPOINTS.available_eca_scripts
    const token = secrets.settings.HASS.token

    let res = await makeHttpRequest(
        url,
        token
    );

    return res
}


export {
    makeHttpRequest,
    getVirtualCapabilities,
    getVirtualDevicesInfo,
    getFramedPointedGrabbedObjects,
    getAutomations,
    getMultimediaFiles,
    findCloseObjects,
    getExpressions,
    getRealVirtualDevicesInfo,
    getAvailableECAScripts,
    listObjectsInfo
}
