import * as Obj from "@tolki/obj";
import { describe, expect, it } from "vitest";

import { Repository, walkedRows } from "../../path/__tests__/item-rows.js";

// JS-only: PHP asks for all() of an Enumerable alone, and has no class that names a method of its own all().

type Method = keyof typeof Obj;

/**
 * Call a method whose types take another shape than the class's.
 *
 * @param method - The method's name
 * @param args - Its arguments, an instance of the class among them
 * @returns What the method gives
 */
const call = (method: Method, ...args: unknown[]): unknown =>
    Reflect.apply(Obj[method] as () => unknown, undefined, args);

/**
 * List the arguments that a method hands its callback, which stops at nothing.
 *
 * @param method - The method's name
 * @param data - Its first argument
 * @param answer - What the callback gives
 * @returns The arguments of each call
 */
const calls = (method: Method, data: unknown, answer: unknown): unknown[] => {
    const seen: unknown[] = [];
    call(method, data, (...args: unknown[]) => {
        seen.push(args);

        return answer;
    });

    return seen;
};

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
