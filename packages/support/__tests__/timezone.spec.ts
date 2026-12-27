import { readFileSync } from "node:fs";

import * as Arr from "@tolki/arr";
import { collect } from "@tolki/collection";
import * as Str from "@tolki/str";
import { afterEach, describe, expect, it, vi } from "vitest";

import { carbon } from "../../utils/__tests__/date-rows.js";
import { defaultTimezone, useTimezone, withTimezone } from "../src/index.js";

const own = new Intl.DateTimeFormat().resolvedOptions().timeZone;

// JS-only: Laravel reads the zone from its app.timezone config, so it has none of these functions.
afterEach(() => useTimezone(null));

describe("useTimezone", () => {
    it("sets the zone", () => {
        useTimezone("America/New_York");

        expect(defaultTimezone()).toBe("America/New_York");
    });

    it("goes back to the user's zone with null", () => {
        useTimezone("America/New_York");
        useTimezone(null);

        expect(defaultTimezone()).toBe(own);
    });

    it("throws for a bad name and keeps the zone", () => {
        useTimezone("UTC");

        expect(() => useTimezone("Nope")).toThrow(
            "Unknown or bad timezone (Nope)",
        );
        expect(defaultTimezone()).toBe("UTC");
    });

    it("changes what where() finds", () => {
        const items = collect([{ at: carbon }]);

        useTimezone("UTC");

        expect(items.where("at", "2026-01-01 00:00:00").count()).toBe(1);

        useTimezone("America/New_York");

        expect(items.where("at", "2026-01-01 00:00:00").count()).toBe(0);
    });

    it("changes what Arr.join() writes", () => {
        useTimezone("UTC");

        expect(Arr.join([carbon], ", ")).toBe("2026-01-01 00:00:00");

        useTimezone("America/New_York");

        expect(Arr.join([carbon], ", ")).toBe("2025-12-31 19:00:00");
    });

    it("changes what Str.of() takes", () => {
        const of = (): string =>
            String(Reflect.apply(Str.of, undefined, [carbon]));

        useTimezone("UTC");

        expect(of()).toBe("2026-01-01 00:00:00");

        useTimezone("America/New_York");

        expect(of()).toBe("2025-12-31 19:00:00");
    });
});

describe("withTimezone", () => {
    it("runs the callback in the zone and returns its result", () => {
        useTimezone("UTC");

        const result = withTimezone("America/New_York", () =>
            Arr.join([carbon], ", "),
        );

        expect(result).toBe("2025-12-31 19:00:00");
        expect(defaultTimezone()).toBe("UTC");
    });

    it("runs the callback in the user's zone with null", () => {
        useTimezone("Asia/Tokyo");

        expect(withTimezone(null, () => defaultTimezone())).toBe(own);
        expect(defaultTimezone()).toBe("Asia/Tokyo");
    });

    it("puts the zone back after the callback throws", () => {
        useTimezone("UTC");

        expect(() =>
            withTimezone("Asia/Tokyo", () => {
                throw new Error("boom");
            }),
        ).toThrow("boom");
        expect(defaultTimezone()).toBe("UTC");
    });

    it("puts each zone back when nested", () => {
        useTimezone("UTC");

        withTimezone("Asia/Tokyo", () => {
            withTimezone("America/New_York", () => {
                expect(defaultTimezone()).toBe("America/New_York");
            });

            expect(defaultTimezone()).toBe("Asia/Tokyo");
        });

        expect(defaultTimezone()).toBe("UTC");
    });

    it("leaves no zone set when none was", () => {
        withTimezone("Asia/Tokyo", () => {});

        // A zone set by the user's name would pass defaultTimezone(), so read the key that no zone leaves empty.
        expect(
            Reflect.get(globalThis, Symbol.for("@tolki/timezone")),
        ).toBeUndefined();
    });

    it("throws for a bad name, without running the callback, and keeps the zone", () => {
        const callback = vi.fn();

        useTimezone("UTC");

        expect(() => withTimezone("Nope", callback)).toThrow(
            "Unknown or bad timezone (Nope)",
        );
        expect(callback).not.toHaveBeenCalled();
        expect(defaultTimezone()).toBe("UTC");
    });
});

describe("defaultTimezone", () => {
    it("is the user's zone when none is set", () => {
        expect(defaultTimezone()).toBe(own);
    });

    it("is the zone that is set", () => {
        useTimezone("+02:00");

        expect(defaultTimezone()).toBe("+02:00");
    });
});

describe("the packages that write dates", () => {
    it.each(["arr", "obj", "data", "collection", "str", "lang"])(
        "installs @tolki/support with @tolki/%s",
        (name) => {
            const manifest = JSON.parse(
                readFileSync(
                    new URL(`../../${name}/package.json`, import.meta.url),
                    "utf8",
                ),
            ) as { dependencies: Record<string, string> };

            // Their code never imports it. It is there so that an app that has one of them can call useTimezone().
            expect(manifest.dependencies).toHaveProperty(
                ["@tolki/support"],
                "workspace:^",
            );
        },
    );
});
