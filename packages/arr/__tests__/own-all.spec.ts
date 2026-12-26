import * as Arr from "@tolki/arr";
import { describe, expect, it } from "vitest";

import {
    callersOf,
    Repository,
    walkedRows,
} from "../../path/__tests__/item-rows.js";

// JS-only: PHP asks for all() of an Enumerable alone, and has no class that names a method of its own all().

const { call, calls } = callersOf(Arr);

const rows = [
    [5, 6],
    [7, 8],
];

describe("from", () => {
    it.each(walkedRows)("walks a class whose all() gives %s", (_, make) => {
        expect(call("from", make())).toStrictEqual(rows);
    });

    it("gives a class that it cannot walk as it is", () => {
        const repository = new Repository();

        expect(call("from", repository)).toBe(repository);
    });
});

describe.each([
    ["every", true],
    ["some", false],
] as const)("%s", (method, answer) => {
    it.each(walkedRows)("walks a class whose all() gives %s", (_, make) => {
        expect(calls(method, make(), answer)).toStrictEqual([
            [rows[0], 0],
            [rows[1], 1],
        ]);
    });

    it("walks the fields of a class that has no iterator", () => {
        expect(calls(method, new Repository(), answer)).toStrictEqual([
            [[7, 1], 0],
        ]);
    });
});

describe.each(["flatten", "pluck"] as const)("%s", (method) => {
    it.each(walkedRows)("reads no class whose all() gives %s", (_, make) => {
        expect(call(method, make(), 1)).toStrictEqual([]);
    });
});

describe("mapWithKeys", () => {
    it.each(walkedRows)(
        "reads the fields of a class that the callback returns, whose all() gives %s",
        (_, make) => {
            expect(call("mapWithKeys", [1], make)).toStrictEqual({ id: 7 });
        },
    );

    it("reads the fields of a class that has no iterator", () => {
        const make = () => new Repository();

        expect(call("mapWithKeys", [1], make)).toStrictEqual({ ids: [7, 1] });
    });
});

describe("mapSpread", () => {
    it.each(walkedRows)("reads no class whose all() gives %s", (_, make) => {
        expect(calls("mapSpread", make(), 0)).toStrictEqual([]);
    });
});
