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
    const seen = new Set<unknown>();
    let current = error;

    while (current && typeof current === "object" && !seen.has(current)) {
        seen.add(current);
        const details = current as ErrorDetails;

        if (typeof details.code === "string" && /^[0-9A-Z]{5}$/.test(details.code)) {
            return true;
        }

        current = details.cause;
    }

    return false;
}
