import * as Obj from "@tolki/obj";
import { InvalidArgumentException } from "@tolki/utils";
import { describe, expect, it } from "vitest";

class Panel {}

/** `gh196Rows()`: rows that hold no key named after the class. */
const rows = { x: { a: 2 }, y: { a: 1 } };

/** `gh196Values()`: an object holding the class as a plain value. */
const values = { x: 1, y: Panel, z: 2 };

/** Wrap a callback so each read of a property descriptor, which a class check makes, is recorded. */
function counted<TArgs extends unknown[], TResult>(
    callback: (...args: TArgs) => TResult,
) {
    const checks: PropertyKey[] = [];
    const proxy = new Proxy(callback, {
        getOwnPropertyDescriptor(target, property) {
            checks.push(property);

            return Reflect.getOwnPropertyDescriptor(target, property);
        },
    });

    return { proxy, checks };
}

describe("contains", () => {
    it("compares a class as a value", () => {
        // docs/php-parity/Collection/class-values.json, "contains-class-value"
        expect(Obj.contains(values, Panel)).toBe(true);
    });

    it("reads a class key as a path no row holds", () => {
        // docs/php-parity/Collection/class-values.json, "contains-class-key-operator"
        expect(Reflect.apply(Obj.contains, undefined, [rows, Panel, 1])).toBe(
            false,
        );
    });

    it("still calls an arrow", () => {
        expect(Obj.contains(values, (value) => value === 2)).toBe(true);
    });
});

describe("containsStrict", () => {
    it("compares a class as a value", () => {
        // docs/php-parity/Collection/class-values.json, "containsStrict-class-value"
        expect(Obj.containsStrict(values, Panel)).toBe(true);
    });

    it("reads a class key as a path no row holds", () => {
        // docs/php-parity/Collection/class-values.json, "containsStrict-class-key-value"
        expect(Obj.containsStrict(rows, Panel, 1)).toBe(false);
    });

    it("still calls an arrow", () => {
        expect(Obj.containsStrict(values, (value) => value === 2)).toBe(true);
    });
});

describe("chunkBy", () => {
    it("reads a class as a path no row holds", () => {
        // docs/php-parity/Collection/class-values.json, "chunkBy-class-key"
        expect(Reflect.apply(Obj.chunkBy, undefined, [rows, Panel])).toEqual({
            0: { x: { a: 2 }, y: { a: 1 } },
        });
    });

    it("still calls an arrow", () => {
        expect(Obj.chunkBy(rows, (row) => row.a)).toEqual({
            0: { x: { a: 2 } },
            1: { y: { a: 1 } },
        });
    });
});

describe("keyBy", () => {
    it("checks a callback once per call", () => {
        // JS-only: a class check reads a property descriptor, which PHP's own check does not.
        const key = counted((row: { a: number }) => row.a);

        Reflect.apply(Obj.keyBy, undefined, [rows, key.proxy]);

        expect(key.checks).toEqual(["prototype"]);
    });

    it("reads a class as a path no row holds", () => {
        // docs/php-parity/Arr/class-values.json, "keyBy-class-key"
        expect(Reflect.apply(Obj.keyBy, undefined, [rows, Panel])).toEqual({
            "": { a: 1 },
        });
    });

    it("still calls an arrow", () => {
        expect(Obj.keyBy(rows, (row) => row.a)).toEqual({
            1: { a: 1 },
            2: { a: 2 },
        });
    });
});

describe("pluck", () => {
    it("checks each callback once per call", () => {
        // JS-only: a class check reads a property descriptor, which PHP's `instanceof Closure` does not.
        const value = counted((row: { a: number }) => row.a);
        const key = counted((row: { a: number }) => `k${row.a}`);

        Reflect.apply(Obj.pluck, undefined, [rows, value.proxy, key.proxy]);

        expect(value.checks).toEqual(["prototype"]);
        expect(key.checks).toEqual(["prototype"]);
    });

    /** Rows holding the keys a class would turn into if it were read as text. */
    const named = {
        x: { a: 2, [String(Panel)]: "source", Panel: "name" },
        y: { a: 1, [String(Panel)]: "source", Panel: "name" },
    };

    it("reads a class value path as missing", () => {
        // docs/php-parity/Arr/class-values.json, "pluck-class-key"
        // JS-only: PHP reads a key spelled like the class name; the port finds nothing, however a minifier names it.
        expect(Reflect.apply(Obj.pluck, undefined, [named, Panel])).toEqual([
            null,
            null,
        ]);
    });

    it("reads a class key path as missing", () => {
        // docs/php-parity/Collection/class-values.json, "pluck-class-key-by"
        // JS-only: PHP reads a key spelled like the class name; the port finds nothing, however a minifier names it.
        expect(
            Reflect.apply(Obj.pluck, undefined, [named, "a", Panel]),
        ).toEqual({ "": 1 });
    });

    it("still calls an arrow", () => {
        expect(
            Obj.pluck(
                rows,
                (row) => row.a * 10,
                (row) => `k${row.a}`,
            ),
        ).toEqual({ k2: 20, k1: 10 });
    });
});

describe("skipUntil", () => {
    it("compares a class as a value", () => {
        // docs/php-parity/Collection/class-values.json, "skipUntil-class-value"
        expect(Obj.skipUntil(values, Panel)).toEqual({ y: Panel, z: 2 });
    });

    it("still calls an arrow", () => {
        expect(Obj.skipUntil(values, (value) => value === 2)).toEqual({
            z: 2,
        });
    });
});

describe("skipWhile", () => {
    it("compares a class as a value", () => {
        // docs/php-parity/Collection/class-values.json, "skipWhile-class-value"
        expect(Obj.skipWhile({ x: Panel, y: 1, z: Panel }, Panel)).toEqual({
            y: 1,
            z: Panel,
        });
    });

    it("still calls an arrow", () => {
        expect(Obj.skipWhile(values, (value) => value === 1)).toEqual({
            y: Panel,
            z: 2,
        });
    });
});

describe("takeUntil", () => {
    it("compares a class as a value", () => {
        // docs/php-parity/Collection/class-values.json, "takeUntil-class-value"
        expect(Obj.takeUntil(values, Panel)).toEqual({ x: 1 });
    });

    it("still calls an arrow", () => {
        expect(Obj.takeUntil(values, (value) => value === 2)).toEqual({
            x: 1,
            y: Panel,
        });
    });
});

describe("takeWhile", () => {
    it("compares a class as a value", () => {
        // docs/php-parity/Collection/class-values.json, "takeWhile-class-value"
        expect(Obj.takeWhile({ x: Panel, y: 1, z: Panel }, Panel)).toEqual({
            x: Panel,
        });
    });

    it("still calls an arrow", () => {
        expect(Obj.takeWhile(values, (value) => value === 1)).toEqual({ x: 1 });
    });
});

describe("random", () => {
    it("throws for a class count, naming the class", () => {
        const run = () => Reflect.apply(Obj.random, undefined, [rows, Panel]);

        // docs/php-parity/Arr/class-values.json, "random-class-count"
        expect(run).toThrow(InvalidArgumentException);
        expect(run).toThrow(
            "You requested Panel items, but there are only 2 items available.",
        );
    });

    it("throws for an anonymous class count", () => {
        const run = () =>
            Reflect.apply(Obj.random, undefined, [{ x: 1 }, class {}]);

        // docs/php-parity/Arr/class-values.json, "random-class-count"
        // JS-only: the row counts by a named class; PHP's own prefix for an anonymous one is `class@anonymous`.
        expect(run).toThrow(InvalidArgumentException);
        expect(run).toThrow(
            "You requested class@anonymous items, but there are only 1 items available.",
        );
    });

    it("names an anonymous subclass count after the class it extends", () => {
        const run = () =>
            Reflect.apply(Obj.random, undefined, [
                { x: 1 },
                class extends Panel {},
            ]);

        // docs/php-parity/Arr/class-values.json, "random-class-count"
        // docs/php-parity/Collection/ensure.json, "C32-A-ensure-anonymous-subclass-name"
        // JS-only: the first row counts by a named class; PHP's prefix for an anonymous subclass is `Panel@anonymous`.
        expect(run).toThrow(
            "You requested Panel@anonymous items, but there are only 1 items available.",
        );
    });

    // JS-only: PHP takes no callback count; this pins that only a class is named in place of the count.
    it("does not name an arrow count as a class", () => {
        expect(Reflect.apply(Obj.random, undefined, [rows, () => 1])).toEqual(
            {},
        );
    });
});

/** Rows in ascending order, which a descending sort by `a` would swap. */
const ascending = { x: { a: 1 }, y: { a: 2 } };

describe("sort", () => {
    it("reads a class as a path no row holds", () => {
        const sorted = Reflect.apply(Obj.sort, undefined, [rows, Panel]);

        // docs/php-parity/Arr/class-values.json, "sort-class-key"
        expect(Object.entries(sorted)).toEqual([
            ["x", { a: 2 }],
            ["y", { a: 1 }],
        ]);
    });

    it("reads a class in a spec list as a path no row holds", () => {
        const sorted = Reflect.apply(Obj.sort, undefined, [
            ascending,
            [[Panel, "desc"]],
        ]);

        // docs/php-parity/Arr/class-values.json, "sort-class-key-list"
        expect(Object.keys(sorted)).toEqual(["x", "y"]);
    });

    it("still calls an arrow", () => {
        expect(Object.keys(Obj.sort(rows, (row) => row.a))).toEqual(["y", "x"]);
    });
});

describe("sortDesc", () => {
    it("reads a class as a path no row holds", () => {
        const sorted = Reflect.apply(Obj.sortDesc, undefined, [
            ascending,
            Panel,
        ]);

        // docs/php-parity/Arr/class-values.json, "sortDesc-class-key"
        expect(Object.keys(sorted)).toEqual(["x", "y"]);
    });

    it("reads a class in a spec list as a path no row holds", () => {
        const sorted = Reflect.apply(Obj.sortDesc, undefined, [
            ascending,
            [Panel],
        ]);

        // docs/php-parity/Collection/class-values.json, "sortByDesc-class-key-list"
        expect(Object.keys(sorted)).toEqual(["x", "y"]);
    });

    it("still calls an arrow", () => {
        expect(Object.keys(Obj.sortDesc(ascending, (row) => row.a))).toEqual([
            "y",
            "x",
        ]);
    });
});

describe("a class used as text or as a key", () => {
    const source = String(Panel);
    const badKey = new TypeError(
        "array_key_exists(): Argument #1 ($key) must be a valid array offset type",
    );

    // JS-only: PHP uses the class name in each row; this port does not, because a minifier renames classes.
    it.each([
        // docs/php-parity/Collection/class-values.json, "flip-class-items"
        ["flip", [{ x: Panel }], {}],
        // docs/php-parity/Collection/class-values.json, "combine-class-items"
        ["combine", [{ x: Panel }, { x: 1 }], { [source]: 1 }],
        // docs/php-parity/Arr/class-values.json, "only-class-key-held"
        ["only", [{ Panel: 1, [source]: 2, a: 3 }, Panel], {}],
        // docs/php-parity/Arr/class-values.json, "pull-class-key-held"
        [
            "pull",
            [{ Panel: 1, [source]: 2, a: 3 }, Panel, "none"],
            { value: "none", data: { Panel: 1, [source]: 2, a: 3 } },
        ],
        // docs/php-parity/Arr/class-values.json, "prepend-class-key"
        ["prepend", [{ a: 2 }, 1, Panel], { [source]: 1, a: 2 }],
        // docs/php-parity/Arr/class-values.json, "dot-class-prefix"
        ["dot", [{ a: 2 }, Panel], { [`${source}a`]: 2 }],
        // docs/php-parity/Arr/class-values.json, "prependKeysWith-class-prefix"
        ["prependKeysWith", [{ a: 2 }, Panel], { [`${source}a`]: 2 }],
        // docs/php-parity/Arr/class-values.json, "join-class-glue"
        ["join", [{ x: "a", y: "b" }, Panel], `a${source}b`],
        // docs/php-parity/Arr/class-values.json, "toCssClasses-class-item"
        ["toCssClasses", [{ 0: Panel }], source],
        // docs/php-parity/Arr/class-values.json, "toCssStyles-class-item"
        ["toCssStyles", [{ 0: Panel }], `${source};`],
    ])("%s uses no class name", (method, args, expected) => {
        expect(
            Reflect.apply(Reflect.get(Obj, method), undefined, args),
        ).toStrictEqual(expected);
    });

    // JS-only: PHP uses the class name as the key or the text in each row; the port throws instead.
    it.each([
        // docs/php-parity/Arr/class-values.json, "except-class-key-held"
        ["except", [{ a: 1 }, Panel], badKey],
        // docs/php-parity/Arr/class-values.json, "forget-class-key-held"
        ["forget", [{ a: 1 }, Panel], badKey],
        // docs/php-parity/Arr/class-values.json, "select-class-key-held"
        ["select", [{ x: { a: 1 } }, Panel], badKey],
        // docs/php-parity/Arr/class-values.json, "pluck-class-value-as-key"
        [
            "pluck",
            [{ x: { c: Panel, a: 1 } }, "a", "c"],
            new TypeError("Cannot access offset of type Closure on array"),
        ],
        // docs/php-parity/Arr/class-values.json, "join-class-items"
        [
            "join",
            [{ x: Panel, y: Panel }, ","],
            new Error(
                "Object of class Closure could not be converted to string",
            ),
        ],
        // docs/php-parity/Arr/class-values.json, "keyBy-class-value"
        [
            "keyBy",
            [{ x: { c: Panel, a: 1 } }, "c"],
            new Error(
                "Object of class Closure could not be converted to string",
            ),
        ],
    ])("%s throws", (method, args, error) => {
        expect(() =>
            Reflect.apply(Reflect.get(Obj, method), undefined, args),
        ).toThrow(error);
    });
});

describe("where and reject", () => {
    // docs/php-parity/Arr/class-values.json, "where-class-callable", "reject-class-callable"
    // JS-only: PHP rejects the class name at the parameter's type; the port fails when it calls the class.
    it.each([
        ["where", Obj.where],
        ["reject", Obj.reject],
    ])("%s throws when it calls a class", (_name, method) => {
        expect(() => Reflect.apply(method, undefined, [rows, Panel])).toThrow(
            new TypeError(
                "Class constructor Panel cannot be invoked without 'new'",
            ),
        );
    });
});
