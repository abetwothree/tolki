import * as Obj from "@tolki/obj";
import { describe, expect, it, vi } from "vitest";

import {
    listOf,
    numbers,
    trailing,
} from "../../arr/__tests__/missing-index-rows.js";

/** An object whose item is the list `[1, , 3]`. */
const nested = () => ({ a: numbers() });

/** A collection-like object whose all() gives the list `[1, , 3]`. */
class Items {
    all() {
        return numbers();
    }
}

describe("first", () => {
    it("reads the items only of a collection it is given", () => {
        const seen = vi.fn(() => false);

        // docs/php-parity/Arr/missing-index.json, "first-callback"
        expect(Obj.first(new Items(), seen, "default")).toBe("default");
        expect(seen.mock.calls).toStrictEqual([
            [1, 0],
            [3, 2],
        ]);
    });
});

describe("last", () => {
    it("reads the items only of a collection it is given", () => {
        const seen = vi.fn(() => false);

        // docs/php-parity/Arr/missing-index.json, "last-callback"
        expect(Obj.last(new Items(), seen, "default")).toBe("default");
        expect(seen.mock.calls).toStrictEqual([
            [3, 2],
            [1, 0],
        ]);
    });
});

describe("flatten", () => {
    it("leaves a missing index out of a list it flattens", () => {
        // docs/php-parity/Arr/missing-index.json, "flatten-nested", "flatten-nested-depth-1"
        expect(Obj.flatten(nested())).toStrictEqual([1, 3]);
        expect(Obj.flatten(nested(), 1)).toStrictEqual([1, 3]);
        expect(Obj.flatten({ a: [numbers()] })).toStrictEqual([1, 3]);
    });
});

describe("flattenDot", () => {
    it("gives no key to a missing index", () => {
        // docs/php-parity/Arr/missing-index.json, "dot-nested"
        expect(Obj.flattenDot(nested())).toStrictEqual({ "a.0": 1, "a.2": 3 });
    });
});

describe("dot", () => {
    it("gives no key to a missing index", () => {
        // docs/php-parity/Arr/missing-index.json, "dot-nested"
        expect(Obj.dot(nested())).toStrictEqual({ "a.0": 1, "a.2": 3 });
        // JS-only: PHP has no array of only missing indexes, so such a list stays whole, as an empty one does.
        expect(Obj.dot({ a: new Array(2) })).toStrictEqual({
            a: new Array(2),
        });
    });
});

describe("collapse", () => {
    it("leaves a missing index out of a list it collapses", () => {
        // docs/php-parity/Arr/missing-index.json, "collapse-nested"
        // JS-only: an object stands for the list array_merge() gives.
        expect(Obj.collapse(nested())).toStrictEqual({ 0: 1, 1: 3 });
    });
});

describe("get", () => {
    it("gives the default for a missing index", () => {
        // docs/php-parity/Arr/missing-index.json, "get-nested"
        expect(Obj.get(nested(), "a.1", "default")).toBe("default");
    });
});

describe("has", () => {
    it("does not find a missing index", () => {
        // docs/php-parity/Arr/missing-index.json, "has-nested"
        expect(Obj.has(nested(), "a.1")).toBe(false);
    });
});

describe("mapSpread", () => {
    it("spreads a list without its missing index", () => {
        const count = vi.fn((...args: unknown[]) => args.length);

        // docs/php-parity/Arr/missing-index.json, "mapSpread-nested"
        expect(Obj.mapSpread(nested(), count)).toStrictEqual({ a: 3 });
        expect(count.mock.calls).toStrictEqual([[1, 3, "a"]]);
    });
});

describe("sortRecursive", () => {
    it("sorts a list by key when a missing index comes before an item", () => {
        // docs/php-parity/Arr/missing-index.json, "sortRecursive-nested", "sortRecursiveDesc"
        // JS-only: the items that are left are numbered again, where PHP keeps their keys.
        expect(Obj.sortRecursive({ a: listOf({ 0: 3, 2: 1 }) })).toStrictEqual({
            a: [3, 1],
        });
        expect(Obj.sortRecursiveDesc(nested())).toStrictEqual({ a: [3, 1] });
        // JS-only: PHP has no missing index after the last item, so what is left is a list, sorted by value.
        expect(
            Obj.sortRecursive({ a: Object.assign(new Array(3), [3, 1]) }),
        ).toStrictEqual({ a: [1, 3] });
    });
});

describe("crossJoin", () => {
    it("combines the items only", () => {
        // docs/php-parity/Arr/missing-index.json, "crossJoin"
        expect(Obj.crossJoin({ size: numbers() })).toStrictEqual([
            { size: 1 },
            { size: 3 },
        ]);
    });
});

describe("combine", () => {
    it("pairs the items only", () => {
        // docs/php-parity/Collection/missing-index.json, "combine", "combine-operand"
        expect(Obj.combine({ a: "x", b: "y" }, numbers())).toStrictEqual({
            x: 1,
            y: 3,
        });
    });
});

describe("pluck", () => {
    it("reads no missing index under a wildcard", () => {
        // JS-only: data_get() walks the keys a PHP array holds, so it has no missing index to read.
        expect(Obj.pluck({ a: { tags: numbers() } }, "tags.*")).toStrictEqual([
            [1, 3],
        ]);
    });
});

describe("from", () => {
    it("gives no key to a missing index", () => {
        // docs/php-parity/Arr/missing-index.json, "from"
        expect(Obj.from(numbers())).toStrictEqual({ 0: 1, 2: 3 });
    });

    it("reads each item once", () => {
        // JS-only: PHP has no getter on an index, which would run again for each read.
        const get = vi.fn(() => "b");

        expect(
            Obj.from(Object.defineProperty(["a"], 1, { get })),
        ).toStrictEqual({ 0: "a", 1: "b" });
        expect(get).toHaveBeenCalledTimes(1);
    });
});

describe("set", () => {
    it("keeps the gap of the list it writes into", () => {
        // docs/php-parity/Arr/missing-index.json, "set-missing-index"
        expect(Obj.set(nested(), "a.1", 9)).toStrictEqual({ a: [1, 9, 3] });
        // JS-only: a key that holds an item leaves the missing one beside it alone, as PHP leaves the keys 0 and 2.
        expect(Obj.set(nested(), "a.2", 9)).toStrictEqual({
            a: listOf({ 0: 1, 2: 9 }),
        });
        expect(Obj.add(nested(), "a.3", 9)).toStrictEqual({
            a: listOf({ 0: 1, 2: 3, 3: 9 }),
        });
    });
});

describe("push", () => {
    it("keeps the gap of the list it adds to", () => {
        // docs/php-parity/Arr/missing-index.json, "push"
        expect(Obj.push(nested(), "a", 9)).toStrictEqual({
            a: listOf({ 0: 1, 2: 3, 3: 9 }),
        });

        const items = trailing();

        // JS-only: PHP has no missing index after the last item, so the next key follows that item.
        expect(Obj.push({ a: items }, "a", 9)).toStrictEqual({ a: [1, 3, 9] });
        expect(items).toStrictEqual(trailing());
    });
});

describe("forget", () => {
    it("renumbers a list without its gap only when it loses an item", () => {
        // docs/php-parity/Arr/missing-index.json, "forget", "forget-held", "pull-held"
        expect(Obj.forget(nested(), "a.1")).toStrictEqual(nested());
        expect(Obj.forget(nested(), "a.0")).toStrictEqual({ a: [3] });
        expect(Obj.pull(nested(), "a.0")).toStrictEqual({
            value: 1,
            data: { a: [3] },
        });
    });

    it("removes the items that several keys named before the call", () => {
        const items = { a: ["x", "b", "c"] };

        // docs/php-parity/Arr/missing-index.json, "forget-nested-keys", "forget-nested-keys-last-first"
        expect(Obj.forget(items, ["a.1", "a.2"])).toStrictEqual({ a: ["x"] });
        expect(Obj.forget(items, ["a.2", "a.1"])).toStrictEqual({ a: ["x"] });
        expect(items).toStrictEqual({ a: ["x", "b", "c"] });
    });

    it("removes nothing for a key that names an item a second time", () => {
        // docs/php-parity/Arr/missing-index.json, "forget-nested-key-twice"
        expect(
            Obj.forget({ a: ["x", "b", "c"] }, ["a.1", "a.1"]),
        ).toStrictEqual({ a: ["x", "c"] });
    });
});

describe("replaceRecursive", () => {
    it("merges into a list by its own keys", () => {
        // docs/php-parity/Collection/missing-index.json, "replaceRecursive"
        // JS-only: a list whose keys are not 0 to n-1 comes back as an object, which holds the keys PHP keeps.
        expect(Obj.replaceRecursive(nested(), { a: { 0: "x" } })).toStrictEqual(
            { a: { 0: "x", 2: 3 } },
        );
    });
});

describe("a list that holds undefined", () => {
    // JS-only: PHP has no undefined; an index that holds it is there, so it is an item as null is.
    it("keeps it as an item", () => {
        const items = { a: [1, undefined, 3] };

        expect(Obj.flatten(items)).toStrictEqual([1, undefined, 3]);
        expect(Obj.dot(items)).toStrictEqual({
            "a.0": 1,
            "a.1": undefined,
            "a.2": 3,
        });
        expect(Obj.set(items, "a.0", 2)).toStrictEqual({
            a: [2, undefined, 3],
        });
        // docs/php-parity/Arr/uncomparable-sort.json, "nested-list-with-null"
        expect(Obj.sortRecursive(items)).toStrictEqual({
            a: [undefined, 1, 3],
        });
    });
});
