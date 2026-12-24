import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./logger.js", () => ({
    logger: { info: vi.fn(), error: vi.fn() },
}));

import {
    getCircuitState,
    isDatabaseAvailable,
    recordFailure,
    recordSuccess,
    startHealthMonitor,
} from "./circuit-breaker.js";

describe("circuit-breaker", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        recordSuccess();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("starts CLOSED and opens after 3 consecutive failures", () => {
        startHealthMonitor();
        expect(getCircuitState()).toBe("CLOSED");
        expect(isDatabaseAvailable()).toBe(true);

        recordFailure();
        recordFailure();
        expect(getCircuitState()).toBe("CLOSED");

        recordFailure();
        expect(getCircuitState()).toBe("OPEN");
        expect(isDatabaseAvailable()).toBe(false);
    });

    it("transitions to HALF_OPEN after recovery timeout and closes on success", () => {
        recordFailure();
        recordFailure();
        recordFailure();
        expect(getCircuitState()).toBe("OPEN");

        vi.advanceTimersByTime(30_000);
        expect(isDatabaseAvailable()).toBe(true);
        expect(getCircuitState()).toBe("HALF_OPEN");

        recordSuccess();
        expect(getCircuitState()).toBe("CLOSED");
    });
});
