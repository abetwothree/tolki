import * as Data from "@tolki/data";
import { describe, expect, it } from "vitest";

import { Repository, walkedRows } from "../../path/__tests__/item-rows.js";

// JS-only: PHP asks for all() of an Enumerable alone, and has no class that names a method of its own all().

type Method = keyof typeof Data;

/**
 * Call a method whose types take another shape than the class's.
 *
 * @param method - The method's name
 * @param args - Its arguments, an instance of the class among them
 * @returns What the method gives
 */
const call = (method: Method, ...args: unknown[]): unknown =>
    Reflect.apply(Data[method] as () => unknown, undefined, args);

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
