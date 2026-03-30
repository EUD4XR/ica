import fs from 'fs';
import { logger } from './utils/logger';

export function writeConfig(abstractPlan: any): void {
    const fileName = `user-config.json`;
    const currentConfig = readConfig();

    const dataToWrite = {
        abstractPlan: abstractPlan,
        flagAskConfirmNode: currentConfig.flagAskConfirmNode,
    };

    try {
        const jsonString = JSON.stringify(dataToWrite, null, 2);
        fs.writeFileSync(fileName, jsonString, 'utf-8');
        logger.debug(`Config ${fileName} saved correctly - ${JSON.stringify(dataToWrite)}.`);
    } catch (error) {
        logger.debug(`Error on writing ${fileName}.`, error);
    }
}

export function readConfig(): any {
    const fileName = `user-config.json`;
    let data = {
        abstractPlan: null,
        flagAskConfirmNode: false,
    };
    try {
        if (fs.existsSync(fileName)) {
            const fileContent = fs.readFileSync(fileName, 'utf-8');
            const parsedData = JSON.parse(fileContent)
            data = {
                abstractPlan: parsedData.abstractPlan ?? null,
                flagAskConfirmNode: parsedData.flagAskConfirmNode ?? false
            }
        }
    } catch (error) {
        logger.debug(`Error reading ${fileName}, returning defaults.`, error);
    }

    return data;
}
