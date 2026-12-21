import crypto from "crypto";
import { env } from "../env.js";

const sign = (email: string): string =>
    crypto.createHmac("sha256", env.JWT_SECRET).update(`unsubscribe:${email.toLowerCase()}`).digest("hex");

export function verifyUnsubscribeToken(email: string, token: string): boolean {
    const expected = Buffer.from(sign(email));
    const given = Buffer.from(token);
    return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

export function buildUnsubscribeUrl(baseUrl: string, email: string): string {
    const query = new URLSearchParams({ email, token: sign(email) });
    return `${baseUrl.replace(/\/$/, "")}/api/v1/unsubscribe?${query}`;
}
