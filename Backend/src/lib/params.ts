import { Response } from "express";

/**
 * Safely parses an ID parameter from a request and handles invalid values.
 * Returns the parsed integer or sends a 400 response and returns null.
 */
export function parseIntParam(res: Response, param: string | string[] | undefined, name: string = "ID"): number | null {
    const raw = Array.isArray(param) ? param[0] : param;
    if (!raw || !/^\d+$/.test(raw)) {
        res.status(400).json({ success: false, message: `Invalid ${name}` });
        return null;
    }
    const id = Number(raw);
    if (!Number.isSafeInteger(id) || id < 1 || id > 2147483647) {
        res.status(400).json({ success: false, message: `Invalid ${name}` });
        return null;
    }
    return id;
}
