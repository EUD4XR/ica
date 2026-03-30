// src/session.d.ts

import { Session } from "express-session";
export interface CustomSessionData extends Session {
    username?: string;
    sessionId?: string;
    isFirstMsg?: boolean;
}
