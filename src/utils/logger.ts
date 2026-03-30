import {createLogger, format, transports} from "winston";
import {env} from "../env";
import {logOnSeq} from "./db-logger-seq";
import fs from "fs";
import path from "path";

const logsPath = path.join(__dirname, "../../logs");
if (!fs.existsSync(logsPath)) fs.mkdirSync(logsPath);

const __LOGGER_SETTINGS = {
    folderName: logsPath,
    overrideExistingLogs: true
}


const customFormat = format.combine(format.timestamp(), format.printf((info) => {
    return `${info.timestamp} - [${info.level.toUpperCase().padEnd(7)}] - ${info.message}`;
    //return `${info.message}`;
}));

const transportFiles = __LOGGER_SETTINGS.overrideExistingLogs ?
    [new transports.File({filename: `${__LOGGER_SETTINGS.folderName}/info-app.log`, level: 'info'}), // only info level logs will be saved to the file
        new transports.File({filename: `${__LOGGER_SETTINGS.folderName}/error-app.log`, level: 'error'}), // only info level logs will be saved to the file
        new transports.File({filename: `${__LOGGER_SETTINGS.folderName}/combined-app.log`}), // all level logs will be saved to the file
        new transports.File({filename: `${__LOGGER_SETTINGS.folderName}/debug.log`, level: 'debug'}), // all level logs will be saved to the file
    ]
    : [
        new transports.File({filename: `${__LOGGER_SETTINGS.folderName}/info-${getTimestamp()}.log`, level: 'info'}), // only info level logs will be saved to the file
        new transports.File({filename: `${__LOGGER_SETTINGS.folderName}/error-${getTimestamp()}.log`, level: 'error'}), // only info level logs will be saved to the file
        new transports.File({filename: `${__LOGGER_SETTINGS.folderName}/combined-${getTimestamp()}.log`}), // all level logs will be saved to the file
    ];

const winstonLogger = createLogger({
        format: customFormat,
        transports: [
            new transports.Console(),
            ...transportFiles
        ]
    }
);

// List of types of logs
// logger.error("error")
// logger.warn("warn")
// logger.info("info")
// logger.verbose("verbose")
// logger.debug("debug")
// logger.silly("silly")

//region Internal functions
function formatInputs(inputs: any[], flag_db: boolean = false): any[] {
    if (!flag_db && env.SAVE_ON_SEQ && inputs.length > 0) {
        // Combina tutti gli argomenti in un’unica stringa
        const message = inputs.map(input =>
            typeof input === "object" ? JSON.stringify(input, null, 2) : String(input)
        ).join(" ");

        // Crea un payload generico
        const payload = {
            sessionId: "unknown",
            msgType: "system",
            message,
            currNode: "unknown"
        };

        // @ts-ignore
        logOnSeq(payload.sessionId, payload.msgType, payload.message, payload.currNode);
    }

    return inputs.map(input =>
        typeof input === "object" && input !== null ? JSON.stringify(input, null, 2) : input
    );
}

const logDebug = (...inputs: any): void => {
    winstonLogger.debug(formatInputs(inputs, true))
};

const logInfo = (...inputs: any): void => {
    winstonLogger.info(formatInputs(inputs))
};
const logWarn = (...inputs: any): void => {
    winstonLogger.warn(formatInputs(inputs))
};
const logErr = (...inputs: any): void => {
    winstonLogger.warn(formatInputs(inputs))
};

function getTimestamp(): string {
    const date = new Date();
    return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}_${date.getHours()}-${date.getMinutes()}-${date.getSeconds()}`;
}

//endregion

const logger = {
    debug: logDebug,
    info: logInfo,
    warn: logWarn,
    error: logErr,
}

export {
    logger
}
