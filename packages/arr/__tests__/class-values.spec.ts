import * as Arr from "@tolki/arr";
import { InvalidArgumentException } from "@tolki/utils";
import { describe, expect, it } from "vitest";

class Panel {}

/** `gh196Rows()`: rows that hold no key named after the class. */
const rows = [{ a: 2 }, { a: 1 }];

/** `gh196Values()`: a list holding the class as a plain value. */
const values = [1, Panel, 2];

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
        expect(Arr.contains(values, Panel)).toBe(true);
    });

    it("reads a class key as a path no row holds", () => {
        // docs/php-parity/Collection/class-values.json, "contains-class-key-operator"
        expect(Reflect.apply(Arr.contains, undefined, [rows, Panel, 1])).toBe(
            false,
        );
    });

    it("still calls an arrow", () => {
        expect(Arr.contains(values, (value) => value === 2)).toBe(true);
    });
});

describe("containsStrict", () => {
    it("compares a class as a value", () => {
        // docs/php-parity/Collection/class-values.json, "containsStrict-class-value"
        expect(Arr.containsStrict(values, Panel)).toBe(true);
    });

    it("reads a class key as a path no row holds", () => {
        // docs/php-parity/Collection/class-values.json, "containsStrict-class-key-value"
        expect(Arr.containsStrict(rows, Panel, 1)).toBe(false);
    });

    it("still calls an arrow", () => {
        expect(Arr.containsStrict(values, (value) => value === 2)).toBe(true);
    });
});

describe("chunkBy", () => {
    it("reads a class as a path no row holds", () => {
        // docs/php-parity/Collection/class-values.json, "chunkBy-class-key"
        expect(Reflect.apply(Arr.chunkBy, undefined, [rows, Panel])).toEqual([
            [{ a: 2 }, { a: 1 }],
        ]);
    });

    it("still calls an arrow", () => {
        expect(Arr.chunkBy(rows, (row) => row.a)).toEqual([
            [{ a: 2 }],
            [{ a: 1 }],
        ]);
    });
});

describe("keyBy", () => {
    it("checks a callback once per call", () => {
        // JS-only: a class check reads a property descriptor, which PHP's own check does not.
        const key = counted((row: { a: number }) => row.a);

        Reflect.apply(Arr.keyBy, undefined, [rows, key.proxy]);

        expect(key.checks).toEqual(["prototype"]);
    });

    it("reads a class as a path no row holds", () => {
        // docs/php-parity/Arr/class-values.json, "keyBy-class-key"
        expect(Reflect.apply(Arr.keyBy, undefined, [rows, Panel])).toEqual({
            "": { a: 1 },
        });
    });

    it("still calls an arrow", () => {
        expect(Arr.keyBy(rows, (row) => row.a)).toEqual({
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

        Reflect.apply(Arr.pluck, undefined, [rows, value.proxy, key.proxy]);

        expect(value.checks).toEqual(["prototype"]);
        expect(key.checks).toEqual(["prototype"]);
    });

    /** Rows holding the keys a class would turn into if it were read as text. */
    const named = [
        { a: 2, [String(Panel)]: "source", Panel: "name" },
        { a: 1, [String(Panel)]: "source", Panel: "name" },
    ];

    it("reads a class value path as missing", () => {
        // docs/php-parity/Arr/class-values.json, "pluck-class-key"
        // JS-only: PHP reads a key spelled like the class name; the port finds nothing, however a minifier names it.
        expect(Reflect.apply(Arr.pluck, undefined, [named, Panel])).toEqual([
            null,
            null,
        ]);
    });

    it("reads a class key path as missing", () => {
        // docs/php-parity/Collection/class-values.json, "pluck-class-key-by"
        // JS-only: PHP reads a key spelled like the class name; the port finds nothing, however a minifier names it.
        expect(
            Reflect.apply(Arr.pluck, undefined, [named, "a", Panel]),
        ).toEqual({ "": 1 });
    });

    it("still calls an arrow", () => {
        expect(
            Arr.pluck(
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
        expect(Arr.skipUntil(values, Panel)).toEqual([Panel, 2]);
    });

    it("still calls an arrow", () => {
        expect(Arr.skipUntil(values, (value) => value === 2)).toEqual([2]);
    });
});

describe("skipWhile", () => {
    it("compares a class as a value", () => {
        // docs/php-parity/Collection/class-values.json, "skipWhile-class-value"
        expect(Arr.skipWhile([Panel, 1, Panel], Panel)).toEqual([1, Panel]);
    });

    it("still calls an arrow", () => {
        expect(Arr.skipWhile(values, (value) => value === 1)).toEqual([
            Panel,
            2,
        ]);
    });
});

describe("takeUntil", () => {
    it("compares a class as a value", () => {
        // docs/php-parity/Collection/class-values.json, "takeUntil-class-value"
        expect(Arr.takeUntil(values, Panel)).toEqual([1]);
    });

    it("still calls an arrow", () => {
        expect(Arr.takeUntil(values, (value) => value === 2)).toEqual([
            1,
            Panel,
        ]);
    });
});

describe("takeWhile", () => {
    it("compares a class as a value", () => {
        // docs/php-parity/Collection/class-values.json, "takeWhile-class-value"
        expect(Arr.takeWhile([Panel, 1, Panel], Panel)).toEqual([Panel]);
    });

    it("still calls an arrow", () => {
        expect(Arr.takeWhile(values, (value) => value === 1)).toEqual([1]);
    });
});

describe("random", () => {
    it("throws for a class count, naming the class", () => {
        const run = () => Reflect.apply(Arr.random, undefined, [rows, Panel]);

        // docs/php-parity/Arr/class-values.json, "random-class-count"
        expect(run).toThrow(InvalidArgumentException);
        expect(run).toThrow(
            "You requested Panel items, but there are only 2 items available.",
        );
    });

    it("throws for an anonymous class count", () => {
        const run = () => Reflect.apply(Arr.random, undefined, [[1], class {}]);

        // docs/php-parity/Arr/class-values.json, "random-class-count"
        // JS-only: the row counts by a named class; PHP's own prefix for an anonymous one is `class@anonymous`.
        expect(run).toThrow(InvalidArgumentException);
        expect(run).toThrow(
            "You requested class@anonymous items, but there are only 1 items available.",
        );
    });

    it("names an anonymous subclass count after the class it extends", () => {
        const run = () =>
            Reflect.apply(Arr.random, undefined, [[1], class extends Panel {}]);

        // docs/php-parity/Arr/class-values.json, "random-class-count"
        // docs/php-parity/Collection/ensure.json, "C32-A-ensure-anonymous-subclass-name"
        // JS-only: the first row counts by a named class; PHP's prefix for an anonymous subclass is `Panel@anonymous`.
        expect(run).toThrow(
            "You requested Panel@anonymous items, but there are only 1 items available.",
        );
    });

    // JS-only: PHP takes no callback count; this pins that only a class is named in place of the count.
    it("does not name an arrow count as a class", () => {
        expect(Reflect.apply(Arr.random, undefined, [rows, () => 1])).toEqual(
            [],
        );
    });
});

describe("sort", () => {
    it("reads a class as a path no row holds", () => {
        // docs/php-parity/Arr/class-values.json, "sort-class-key"
        expect(Reflect.apply(Arr.sort, undefined, [rows, Panel])).toEqual([
            { a: 2 },
            { a: 1 },
        ]);
    });

    it("reads a class in a spec list as a path no row holds", () => {
        // docs/php-parity/Arr/class-values.json, "sort-class-key-list"
        expect(
            Reflect.apply(Arr.sort, undefined, [
                [{ a: 1 }, { a: 2 }],
                [[Panel, "desc"]],
            ]),
        ).toEqual([{ a: 1 }, { a: 2 }]);
    });

    it("still calls an arrow", () => {
        expect(Arr.sort(rows, (row) => row.a)).toEqual([{ a: 1 }, { a: 2 }]);
    });
});

describe("sortDesc", () => {
    it("reads a class as a path no row holds", () => {
        // docs/php-parity/Arr/class-values.json, "sortDesc-class-key"
        expect(
            Reflect.apply(Arr.sortDesc, undefined, [
                [{ a: 1 }, { a: 2 }],
                Panel,
            ]),
        ).toEqual([{ a: 1 }, { a: 2 }]);
    });

    it("reads a class in a spec list as a path no row holds", () => {
        // docs/php-parity/Collection/class-values.json, "sortByDesc-class-key-list"
        expect(
            Reflect.apply(Arr.sortDesc, undefined, [
                [{ a: 1 }, { a: 2 }],
                [Panel],
            ]),
        ).toEqual([{ a: 1 }, { a: 2 }]);
    });

    it("still calls an arrow", () => {
        expect(Arr.sortDesc([{ a: 1 }, { a: 2 }], (row) => row.a)).toEqual([
            { a: 2 },
            { a: 1 },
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
        ["flip", [[Panel]], {}],
        // docs/php-parity/Collection/class-values.json, "combine-class-items"
        ["combine", [[Panel], [1]], { [source]: 1 }],
        // docs/php-parity/Arr/class-values.json, "only-class-key-held"
        ["only", [["a"], Panel], []],
        // docs/php-parity/Arr/class-values.json, "pull-class-key-held"
        ["pull", [["a"], Panel, "none"], { value: "none", data: ["a"] }],
        // docs/php-parity/Arr/class-values.json, "prepend-class-key"
        ["prepend", [[2], 1, Panel], { [source]: 1, 0: 2 }],
        // docs/php-parity/Arr/class-values.json, "dot-class-prefix"
        ["dot", [[2], Panel], { [`${source}0`]: 2 }],
        // docs/php-parity/Arr/class-values.json, "prependKeysWith-class-prefix"
        ["prependKeysWith", [[2], Panel], { [`${source}0`]: 2 }],
        // docs/php-parity/Arr/class-values.json, "join-class-glue"
        ["join", [["a", "b"], Panel], `a${source}b`],
        // docs/php-parity/Arr/class-values.json, "toCssClasses-class-item"
        ["toCssClasses", [[Panel]], source],
        // docs/php-parity/Arr/class-values.json, "toCssStyles-class-item"
        ["toCssStyles", [[Panel]], `${source};`],
    ])("%s uses no class name", (method, args, expected) => {
        expect(
            Reflect.apply(Reflect.get(Arr, method), undefined, args),
        ).toStrictEqual(expected);
    });

    // JS-only: PHP uses the class name as the key or the text in each row; the port throws instead.
    it.each([
        // docs/php-parity/Arr/class-values.json, "except-class-key-held"
        ["except", [["a"], Panel], badKey],
        // docs/php-parity/Arr/class-values.json, "forget-class-key-held"
        ["forget", [["a"], Panel], badKey],
        // docs/php-parity/Arr/class-values.json, "select-class-key-held"
        ["select", [[{ a: 1 }], Panel], badKey],
        // docs/php-parity/Arr/class-values.json, "pluck-class-value-as-key"
        [
            "pluck",
            [[{ c: Panel, a: 1 }], "a", "c"],
            new TypeError("Cannot access offset of type Closure on array"),
        ],
        // docs/php-parity/Arr/class-values.json, "join-class-items"
        [
            "join",
            [[Panel, Panel], ","],
            new Error(
                "Object of class Closure could not be converted to string",
            ),
        ],
        // docs/php-parity/Arr/class-values.json, "keyBy-class-value"
        [
            "keyBy",
            [[{ c: Panel, a: 1 }], "c"],
            new Error(
                "Object of class Closure could not be converted to string",
            ),
        ],
    ])("%s throws", (method, args, error) => {
        expect(() =>
            Reflect.apply(Reflect.get(Arr, method), undefined, args),
        ).toThrow(error);
    });
});

describe("where and reject", () => {
    // docs/php-parity/Arr/class-values.json, "where-class-callable", "reject-class-callable"
    // JS-only: PHP rejects the class name at the parameter's type; the port fails when it calls the class.
    it.each([
        ["where", Arr.where],
        ["reject", Arr.reject],
    ])("%s throws when it calls a class", (_name, method) => {
        expect(() => Reflect.apply(method, undefined, [rows, Panel])).toThrow(
            new TypeError(
                "Class constructor Panel cannot be invoked without 'new'",
            ),
        );
    });

    it("never calls a class callback for an empty array", () => {
        // docs/php-parity/Arr/class-values.json, "where-class-callable-empty"
        // JS-only: PHP rejects the class name at the parameter's type; the port only fails when it calls the class.
        expect(Reflect.apply(Arr.where, undefined, [[], Panel])).toEqual([]);
    });
});
