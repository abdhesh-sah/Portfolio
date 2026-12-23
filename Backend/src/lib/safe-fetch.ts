import http from "node:http";
import https from "node:https";
import { isIP } from "node:net";
import { Readable } from "node:stream";
import { validateSafeUrl } from "./url-validator.js";

type SafeFetchOptions = {
    method?: "GET" | "POST" | "HEAD";
    signal?: AbortSignal;
    headers?: Record<string, string>;
};

export async function fetchSafeUrl(url: string, options: SafeFetchOptions = {}): Promise<Response> {
    const { url: safeUrl, resolvedIp } = await validateSafeUrl(url);
    const target = new URL(safeUrl);
    const family = isIP(resolvedIp);
    if (family === 0) throw new Error("Safe URL resolved to an invalid IP address");

    const lookup: NonNullable<http.RequestOptions["lookup"]> = (_hostname, lookupOptions, callback) => {
        if (typeof lookupOptions === "object" && lookupOptions.all) {
            callback(null, [{ address: resolvedIp, family }]);
        } else {
            callback(null, resolvedIp, family);
        }
    };

    const transport = target.protocol === "https:" ? https : http;
    return new Promise((resolve, reject) => {
        const request = transport.request(target, {
            method: options.method ?? "GET",
            signal: options.signal,
            headers: options.headers,
            lookup,
        }, (response) => {
            const status = response.statusCode ?? 502;
            const body = status === 204 || status === 304 ? null : Readable.toWeb(response);
            const headers = new Headers();

            for (const name of ["content-type", "location"]) {
                const value = response.headers[name];
                if (typeof value === "string") headers.set(name, value);
            }

            resolve(new Response(body, {
                status,
                statusText: response.statusMessage,
                headers,
            }));
        });

        request.once("error", reject);
        request.end();
    });
}
