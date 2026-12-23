import { ZodError } from "zod";

type ErrorDetails = {
    status?: number;
    statusCode?: number;
    code?: string;
    cause?: unknown;
};

export function getHttpErrorStatus(error: unknown): number {
    if (error instanceof ZodError) return 400;

    if (error && typeof error === "object") {
        const details = error as ErrorDetails;
        if (typeof details.status === "number") return details.status;
        if (typeof details.statusCode === "number") return details.statusCode;
    }

    return 500;
}

export function isDatabaseError(error: unknown): boolean {
    const databaseCodes = new Set([
        "08000", "08001", "08003", "08004", "08006", "08007", "08P01",
        "57P01", "57P02", "57P03", "53300", "53400", "55000", "XX000",
        "ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "EHOSTUNREACH", "ENETUNREACH",
    ]);
    const seen = new Set<unknown>();
    let current = error;

    while (current && typeof current === "object" && !seen.has(current)) {
        seen.add(current);
        const details = current as ErrorDetails;

        if (typeof details.code === "string" && databaseCodes.has(details.code)) {
            return true;
        }

        const { message } = current as { message?: string };
        if (message && /connection terminated|timeout exceeded when trying to connect/i.test(message)) {
            return true;
        }

        current = details.cause;
    }

    return false;
}
