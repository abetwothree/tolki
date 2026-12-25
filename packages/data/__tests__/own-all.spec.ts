import * as Data from "@tolki/data";
import { describe, expect, it } from "vitest";

import {
    callersOf,
    Repository,
    walkedRows,
} from "../../path/__tests__/item-rows.js";

// JS-only: PHP asks for all() of an Enumerable alone, and has no class that names a method of its own all().

const { call, calls } = callersOf(Data);

const rows = [
    [5, 6],
    [7, 8],
];

describe("dataFrom", () => {
    it.each(walkedRows)("walks a class whose all() gives %s", (_, make) => {
        expect(call("dataFrom", make())).toStrictEqual(rows);
    });

    it("copies the fields of a class that it cannot walk", () => {
        expect(call("dataFrom", new Repository())).toStrictEqual({
            ids: [7, 1],
        });
    });
});

describe.each([
    ["dataEvery", true],
    ["dataSome", false],
] as const)("%s", (method, answer) => {
    it.each(walkedRows)("walks a class whose all() gives %s", (_, make) => {
        expect(calls(method, make(), answer)).toStrictEqual([
            [rows[0], 0],
            [rows[1], 1],
        ]);
    });
});

describe("dataMapWithKeys", () => {
    it.each(walkedRows)(
        "reads the fields of a class that the callback returns, whose all() gives %s",
        (_, make) => {
            expect(call("dataMapWithKeys", [1], make)).toStrictEqual({ id: 7 });
        },
    );
});
