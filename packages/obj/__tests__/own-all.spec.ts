import * as Obj from "@tolki/obj";
import { describe, expect, it } from "vitest";

import {
    callersOf,
    Repository,
    walkedRows,
} from "../../path/__tests__/item-rows.js";

// JS-only: PHP asks for all() of an Enumerable alone, and has no class that names a method of its own all().

const { call, calls } = callersOf(Obj);

describe("collapse", () => {
    it("merges the lists among the fields of a class", () => {
        expect(call("collapse", new Repository())).toStrictEqual({
            0: 7,
            1: 1,
        });
    });
});

describe("from", () => {
    it.each(walkedRows)(
        "copies the fields of a class whose all() gives %s",
        (_, make) => {
            expect(call("from", make())).toStrictEqual({ id: 7 });
        },
    );
});

describe.each([
    ["every", true],
    ["some", false],
    ["mapSpread", 0],
] as const)("%s", (method, answer) => {
    it.each(walkedRows)("reads no class whose all() gives %s", (_, make) => {
        expect(calls(method, make(), answer)).toStrictEqual([]);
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
            expect(call("mapWithKeys", { a: 1 }, make)).toStrictEqual({
                id: 7,
            });
        },
    );
});
