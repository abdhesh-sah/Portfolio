import http from "node:http";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("./url-validator.js", () => ({
    validateSafeUrl: vi.fn(async (url: string) => ({ url, resolvedIp: "127.0.0.1" })),
}));

import { fetchSafeUrl } from "./safe-fetch.js";

describe("fetchSafeUrl", () => {
    let server: http.Server;
    let port: number;
    let receivedHost: string | undefined;

    beforeAll(async () => {
        server = http.createServer((request, response) => {
            receivedHost = request.headers.host;
            response.writeHead(200, { "content-type": "image/png" });
            response.end("image");
        });
        await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
        const address = server.address();
        if (!address || typeof address === "string") throw new Error("Test server did not bind to a TCP port");
        port = address.port;
    });

    afterAll(async () => {
        await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    });

    it("pins the connection IP without replacing the hostname in the request URL", async () => {
        const response = await fetchSafeUrl(`http://pin-test.invalid:${port}/asset`);

        expect(response.status).toBe(200);
        expect(await response.text()).toBe("image");
        expect(receivedHost).toBe(`pin-test.invalid:${port}`);
    });
});
