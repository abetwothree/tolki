import vm from "node:vm";

import * as Path from "@tolki/path";
import {
    InvalidArgumentException,
    phpDebugType,
    setDateTimezone,
} from "@tolki/utils";
import { afterEach, describe, expect, it } from "vitest";

import { carbon, dateZones } from "../../utils/__tests__/date-rows.js";
import { transcript } from "../../utils/__tests__/transcript.js";
import { AccessTarget, Item, itemRows, ItemsTarget } from "./item-rows.js";

/** An item, the path to read from it, and the value at that path. */
type ReadCase = [title: string, item: unknown, path: unknown, value: unknown];

/** An item, the path to look for in it, and whether the item holds it. */
type HasCase = [title: string, item: unknown, path: unknown, held: boolean];

/**
 * An iterable with a field that is not among the values it iterates.
 */
class IteratedTarget {
    own = "own";

    *[Symbol.iterator](): Generator<number> {
        yield 1;
        yield 2;
    }
}

/**
 * An iterable ArrayAccess over a list of rows, with a field that is not one of them.
 */
class IterableAccessTarget extends AccessTarget {
    own = "own";

    constructor(private readonly rows: readonly unknown[]) {
        super({ ...rows });
    }

    [Symbol.iterator](): Iterator<unknown> {
        return this.rows[Symbol.iterator]();
    }
}

/**
 * An object whose `toArray()` keys differ from its own field.
 */
class ArrayableTarget {
    p = 5;

    toArray(): Record<string, number> {
        return { x: 10, y: 20 };
    }
}

/**
 * An ArrayAccess with a field that is not among its offsets.
 */
class FieldTarget extends AccessTarget {
    a = "field";
}

/**
 * An ArrayAccess whose `offsetExists` gives the same answer for every key.
 */
class AnsweringTarget {
    constructor(
        private readonly answer: unknown,
        private readonly value: unknown,
    ) {}

    offsetExists(): unknown {
        return this.answer;
    }

    offsetGet(): unknown {
        return this.value;
    }
}

/**
 * An iterable ArrayAccess over two items that holds every key but "" and answers with the type of the key it gets.
 */
class KeyTypesTarget {
    *[Symbol.iterator](): Generator<number> {
        yield 10;
        yield 20;
    }

    offsetExists(key: unknown): boolean {
        return key !== "";
    }

    offsetGet(key: unknown): string {
        return phpDebugType(key);
    }
}

/**
 * An Enumerable whose `has` records each key it is asked for and answers the same for all of them.
 */
class HasTarget {
    readonly asked: unknown[] = [];

    constructor(private readonly answer: unknown) {}

    all(): Record<string, string> {
        return { a: "listed" };
    }

    has(key: unknown): unknown {
        this.asked.push(key);

        return this.answer;
    }

    offsetExists(): boolean {
        return false;
    }

    offsetGet(key: unknown): unknown {
        return key;
    }
}

/**
 * A collection over a Map, which keeps integer keys in the order they were stored.
 */
class MapItemsTarget {
    constructor(private readonly items: ReadonlyMap<number, unknown>) {}

    all(): ReadonlyMap<number, unknown> {
        return this.items;
    }

    offsetExists(key: string): boolean {
        return this.items.has(Number(key));
    }

    offsetGet(key: string): unknown {
        return this.items.get(Number(key));
    }
}

/**
 * An object with one own field that holds null.
 */
class Point {
    p = null;
}

class Panel {}

const unordered = new Map([
    [2, "c"],
    [0, "a"],
]);

const closure = () => 1;

/** Holds a field under the text of each key that no array can hold. */
const spelled = {
    [String(Panel)]: "class",
    [String(closure)]: "closure",
    "[object Object]": "object",
    a: "array",
};

const illegalKeys: [title: string, key: unknown][] = [
    // docs/php-parity/Helpers/item-keys.json, "get-class-segment"
    ["a class", Panel],
    // docs/php-parity/Helpers/item-keys.json, "get-closure-segment"
    ["a function", closure],
    // docs/php-parity/Helpers/item-keys.json, "get-array-segment"
    ["an array", ["a"]],
    // docs/php-parity/Helpers/item-keys.json, "get-object-segment"
    ["an object", {}],
    // docs/php-parity/Helpers/item-keys.json, "get-object-segment"
    ["an object with its own toString", { toString: () => "a" }],
];

describe("Path Item Functions", () => {
    describe("itemReader", () => {
        it("hands a callback back as it is", () => {
            const callback = (item: unknown) => item;

            expect(Path.itemReader(callback)).toBe(callback);
        });

        it("reads a path", () => {
            expect(Path.itemReader("a.b")({ a: { b: 1 } })).toBe(1);
        });

        it("reads a class as a path", () => {
            // JS-only: PHP reads a key spelled like the class name; a minifier changes what a JS class spells.
            expect(Path.itemReader(Panel)(spelled)).toBeNull();
        });
    });

    describe("itemPathReader", () => {
        // docs/php-parity/Arr/item-keys.json, "pluck-<slug>"
        it.each(itemRows((items) => new ItemsTarget(items)))(
            "reads $slug rows",
            ({ key, rows, values }) => {
                expect(rows.map(Path.itemPathReader(key))).toEqual(values);
            },
        );

        describe("nested wildcards", () => {
            const items = [
                { tags: [{ id: 1 }, { id: 2 }] },
                { tags: [{ id: 3 }] },
            ];

            it.each<ReadCase>([
                // docs/php-parity/Helpers/item-keys.json, "get-nested-wildcard"
                [
                    "a field behind two wildcards",
                    { items },
                    "items.*.tags.*.id",
                    [1, 2, 3],
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-nested-wildcard-last"
                [
                    "a wildcard at the end",
                    { items },
                    "items.*.tags.*",
                    [{ id: 1 }, { id: 2 }, { id: 3 }],
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-wildcard-wildcard"
                ["two wildcards in a row", [[1, 2], [3]], "*.*", [1, 2, 3]],
                // docs/php-parity/Helpers/item-keys.json, "get-three-wildcards"
                [
                    "three wildcards in a row",
                    [[[1, 2], [3]], [[4]]],
                    "*.*.*",
                    [1, 2, 3, 4],
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-nested-wildcard-missing-branch"
                [
                    "nothing from a missing or null branch",
                    { items: [{ tags: ["a"] }, { tags: null }, {}] },
                    "items.*.tags.*",
                    ["a"],
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-nested-wildcard-collections"
                [
                    "collections at each level",
                    new ItemsTarget([
                        new ItemsTarget({ tags: new ItemsTarget([1, 2]) }),
                        new ItemsTarget({ tags: new ItemsTarget([3]) }),
                    ]),
                    "*.tags.*",
                    [1, 2, 3],
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-nested-wildcard-list-leaves"
                [
                    "lists at the end, whole",
                    [{ a: [[1], [2]] }, { a: [[3]] }],
                    "*.a.*",
                    [[1], [2], [3]],
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-wildcard-list-leaves"
                [
                    "lists behind one wildcard, whole",
                    [{ a: [1, 2] }, { a: [3] }],
                    "*.a",
                    [[1, 2], [3]],
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-wildcard-empty"
                ["an empty list", [], "*", []],
                // docs/php-parity/Helpers/item-keys.json, "get-nested-wildcard-empty"
                ["an empty list under two wildcards", [], "*.a.*", []],
            ])("reads %s", (_title, item, path, value) => {
                expect(Path.itemPathReader(path)(item)).toEqual(value);
            });
        });

        describe("what a wildcard expands", () => {
            it.each<ReadCase>([
                // docs/php-parity/Helpers/item-keys.json, "get-wildcard-keyed"
                ["a plain object", { x: 1, y: 2 }, "*", [1, 2]],
                // docs/php-parity/Helpers/item-keys.json, "get-wildcard-collection"
                ["a collection", new ItemsTarget({ x: 1, y: 2 }), "*", [1, 2]],
                // docs/php-parity/Helpers/item-keys.json, "get-wildcard-unordered-collection"
                [
                    "a collection in the order its keys were stored",
                    new MapItemsTarget(unordered),
                    "*",
                    ["c", "a"],
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-wildcard-iterator"
                ["an iterable", new IteratedTarget(), "*", [1, 2]],
                // docs/php-parity/Helpers/item-keys.json, "get-wildcard-generator"
                [
                    "a generator",
                    new IteratedTarget()[Symbol.iterator](),
                    "*",
                    [1, 2],
                ],
            ])("expands %s", (_title, item, path, value) => {
                expect(Path.itemPathReader(path)(item)).toEqual(value);
            });

            it.each<ReadCase>([
                // docs/php-parity/Helpers/item-keys.json, "get-wildcard-object"
                ["a class instance", new Item(1, 2), "*", null],
                // docs/php-parity/Helpers/item-keys.json, "get-wildcard-arrayable"
                ["an Arrayable", new ArrayableTarget(), "*", null],
                // docs/php-parity/Helpers/item-keys.json, "get-wildcard-array-access"
                ["an ArrayAccess", new AccessTarget({ x: 1 }), "*", null],
                // docs/php-parity/Helpers/item-keys.json, "get-wildcard-string"
                ["a string", "ab", "*", null],
                // docs/php-parity/Helpers/item-keys.json, "get-wildcard-null"
                ["null", null, "*", null],
            ])("does not expand %s", (_title, item, path, value) => {
                expect(Path.itemPathReader(path)(item)).toBe(value);
            });

            it("expands nothing from an instance of a class that extends null", () => {
                // JS-only: PHP has no class without the base object.
                class Bare extends null {
                    constructor() {
                        return Object.create(new.target.prototype) as Bare;
                    }
                }
                const item: unknown = Object.assign(new Bare(), { a: 1 });

                expect(Path.itemPathReader("*")(item)).toBeNull();
            });

            it("expands nothing from a subclass instance whose class has an isPrototypeOf method", () => {
                // JS-only: only another realm's Object.prototype may own isPrototypeOf and pass for a plain object.
                class Base {
                    a = 1;
                }
                class Child extends Base {
                    override isPrototypeOf(): boolean {
                        return false;
                    }
                }

                expect(Path.itemPathReader("*")(new Child())).toBeNull();
            });

            it("expands a plain object of another realm", () => {
                // JS-only: PHP has one kind of array, where each JavaScript realm has its own Object.prototype.
                const item: unknown = vm.runInNewContext(
                    "({ t: { x: { id: 1 }, y: { id: 2 } } })",
                );

                expect(Path.itemPathReader("t.*.id")(item)).toEqual([1, 2]);
            });

            it("takes the keys of another realm's plain object as data, an iterator among them", () => {
                // JS-only: PHP arrays have no iterator of their own.
                const item: unknown = vm.runInNewContext(
                    "({ x: 1, [Symbol.iterator]: function* () { yield 2; } })",
                );

                expect(Path.itemPathReader("{first}")(item)).toBe(1);
                expect(Path.itemPathReader("*")(item)).toEqual([1]);
            });

            it.each([
                ["a class instance", "new (class Row { a = 1 })()"],
                ["a date", "new Date()"],
            ])("expands nothing from %s of another realm", (_title, source) => {
                // JS-only: PHP has one realm.
                const item: unknown = vm.runInNewContext(source);

                expect(Path.itemPathReader("*")(item)).toBeNull();
            });

            // JS-only: PHP has none of these types; a Map and a null-prototype object stand for arrays.
            it("expands what JavaScript iterates", () => {
                const read = Path.itemPathReader("*");

                expect(
                    read(
                        new Map<unknown, string>([
                            [1, "a"],
                            ["1", "b"],
                        ]),
                    ),
                ).toEqual(["b"]);
                expect(read(new Set(["a", "b"]))).toEqual(["a", "b"]);
                expect(
                    read(Object.assign(Object.create(null), { a: 1 })),
                ).toEqual([1]);
                expect(read(new Date(0))).toBeNull();
                expect(read(new Point())).toBeNull();
            });
        });

        describe("{first} and {last}", () => {
            it.each<ReadCase>([
                // docs/php-parity/Helpers/item-keys.json, "get-first-list"
                ["the first item of a list", ["a", "b", "c"], "{first}", "a"],
                // docs/php-parity/Helpers/item-keys.json, "get-last-list"
                ["the last item of a list", ["a", "b", "c"], "{last}", "c"],
                // docs/php-parity/Helpers/item-keys.json, "get-first-keyed"
                ["the first value of an object", { x: 1, y: 2 }, "{first}", 1],
                // docs/php-parity/Helpers/item-keys.json, "get-last-keyed"
                ["the last value of an object", { x: 1, y: 2 }, "{last}", 2],
                // docs/php-parity/Helpers/item-keys.json, "get-first-collection"
                [
                    "the first item of a collection",
                    new ItemsTarget({ x: 1, y: 2 }),
                    "{first}",
                    1,
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-last-collection"
                [
                    "the last item of a collection",
                    new ItemsTarget({ x: 1, y: 2 }),
                    "{last}",
                    2,
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-first-unordered-collection"
                [
                    "the item a collection stored first",
                    new MapItemsTarget(unordered),
                    "{first}",
                    "c",
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-first-object"
                [
                    "the first field of an instance",
                    new Item(1, 2),
                    "{first}",
                    1,
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-last-object"
                ["the last field of an instance", new Item(1, 2), "{last}", 2],
                // docs/php-parity/Helpers/item-keys.json, "get-first-behind-wildcard"
                [
                    "the first item of each list",
                    [
                        [1, 2],
                        [3, 4],
                    ],
                    "*.{first}",
                    [1, 3],
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-wildcard-behind-first"
                [
                    "each item of the first list",
                    [
                        [1, 2],
                        [3, 4],
                    ],
                    "{first}.*",
                    [1, 2],
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-first-empty"
                ["null from an empty list", [], "{first}", null],
                // docs/php-parity/Helpers/item-keys.json, "get-first-missing"
                ["null behind a missing key", { a: 1 }, "b.{first}", null],
                // docs/php-parity/Helpers/item-keys.json, "get-first-null-property"
                [
                    "null behind an instance's null field",
                    new Point(),
                    "p.{first}",
                    null,
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-last-null-property"
                [
                    "null behind an instance's null field, from the end",
                    new Point(),
                    "p.{last}",
                    null,
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-first-closure"
                ["null from a function", { v: closure }, "v.{first}", null],
                // docs/php-parity/Helpers/item-keys.json, "get-first-real-key"
                [
                    "the first value, not a key named {first}",
                    { x: "other", "{first}": "real" },
                    "{first}",
                    "other",
                ],
            ])("reads %s", (_title, item, path, value) => {
                expect(Path.itemPathReader(path)(item)).toEqual(value);
            });

            it.each(["{first}", "{last}"])(
                "lists what an iterable yields for %s, not its fields",
                (path) => {
                    // docs/php-parity/Helpers/item-keys.json, "get-first-iterator", "get-last-iterator"
                    expect(
                        Path.itemPathReader(path)(new IteratedTarget()),
                    ).toBeNull();
                },
            );

            it.each([
                // docs/php-parity/Helpers/item-keys.json, "get-first-iterable-access"
                ["{first}.a", 1],
                // docs/php-parity/Helpers/item-keys.json, "get-last-iterable-access"
                ["{last}.a", 2],
            ])("reads %s of an iterable ArrayAccess", (path, value) => {
                const target = new IterableAccessTarget([{ a: 1 }, { a: 2 }]);

                expect(Path.itemPathReader(path)(target)).toBe(value);
            });

            it("reads all() when an Enumerable has no orderedEntries()", () => {
                // JS-only: PHP's order is in the array all() gives, where a plain object sorts integer keys.
                const target = new ItemsTarget({ 9: "a", 3: "b" });

                expect(Path.itemPathReader("{first}")(target)).toBe("b");
                expect(Path.itemPathReader("{last}")(target)).toBe("a");
                expect(Path.itemPathReader("*")(target)).toEqual(["b", "a"]);
            });

            it("reads all() when orderedEntries is not a method", () => {
                // JS-only: PHP's Enumerable has no such member.
                const target = Object.assign(
                    new ItemsTarget({ 9: "a", 3: "b" }),
                    {
                        orderedEntries: "a field",
                    },
                );

                expect(Path.itemPathReader("*")(target)).toEqual(["b", "a"]);
            });

            it("expands nothing when an Enumerable's all() gives null", () => {
                // JS-only: PHP's all() is typed to give an array.
                const target = { __proto__: { all: () => null } };

                expect(Path.itemPathReader("*", "none")(target)).toBe("none");
            });

            it.each([
                ["{first}", "v1"],
                ["{last}", "1"],
            ])(
                "reads %s of a match array from its indexes, not its groups",
                (segment, value) => {
                    // JS-only: a RegExp match is an array with named properties, which a PHP list never has.
                    const item = { m: "v1".match(/v(\d)/) };

                    expect(Path.itemPathReader(`m.${segment}`)(item)).toBe(
                        value,
                    );
                },
            );

            it("skips a hole at either end of a list", () => {
                // JS-only: PHP has no holes.
                const list: string[] = new Array(4);
                list[1] = "b";
                list[2] = "c";

                expect(Path.itemPathReader("{first}")(list)).toBe("b");
                expect(Path.itemPathReader("{last}")(list)).toBe("c");
                expect(Path.itemPathReader("{first}")(new Array(2))).toBeNull();
            });

            it("takes the first and last key of a Map in insertion order", () => {
                // docs/php-parity/Helpers/item-keys.json, "get-first-unordered-keys", "get-last-unordered-keys"
                const item = { m: unordered };

                expect(Path.itemPathReader("m.{first}")(item)).toBe("c");
                expect(Path.itemPathReader("m.{last}")(item)).toBe("a");
            });

            it("takes the first and last entry of a Map whose keys PHP cannot store", () => {
                // JS-only: a PHP array has no object or symbol keys.
                const item = new Map<unknown, unknown>([
                    [{ id: 1 }, "a"],
                    ["[object Object]", "b"],
                    [Symbol("s"), "c"],
                ]);

                expect(Path.itemPathReader("{first}")(item)).toBe("a");
                expect(Path.itemPathReader("{last}")(item)).toBe("c");
            });

            it("reads under {first} and {last} of a Map keyed by dates", () => {
                // JS-only: a PHP array has no object keys.
                const item = {
                    m: new Map([
                        [new Date(0), { x: 1 }],
                        [new Date(1), { x: 2 }],
                    ]),
                };

                expect(Path.itemPathReader("m.{first}.x")(item)).toBe(1);
                expect(Path.itemPathReader("m.{last}.x")(item)).toBe(2);
            });

            it.each(["{first}", "{last}"])(
                "finds no %s in an empty Map, or in one that holds undefined",
                (segment) => {
                    // JS-only: PHP has no Map, and no undefined.
                    const read = Path.itemPathReader(segment, "def");

                    expect(read(new Map())).toBe("def");
                    expect(read(new Map([["a", undefined]]))).toBe("def");
                },
            );

            it.each(["{first}", "{last}"])(
                "keeps a null a Map holds at %s",
                (segment) => {
                    // JS-only: a PHP array has no object keys, so no PHP item holds a null under one.
                    const item = new Map([[{ id: 1 }, null]]);

                    expect(
                        Path.itemPathReader(segment, "def")(item),
                    ).toBeNull();
                },
            );

            it.each<[title: string, item: unknown, path: string]>([
                // docs/php-parity/Helpers/item-keys.json, "get-first-string"
                ["a string under {first}", { v: "abc" }, "v.{first}"],
                // docs/php-parity/Helpers/item-keys.json, "get-first-number"
                ["a number under {first}", { v: 5 }, "v.{first}"],
                // docs/php-parity/Helpers/item-keys.json, "get-first-boolean"
                ["a boolean under {first}", { v: true }, "v.{first}"],
                // docs/php-parity/Helpers/item-keys.json, "get-first-null"
                ["null under {first}", { v: null }, "v.{first}"],
                // docs/php-parity/Helpers/item-keys.json, "get-last-string"
                ["a string under {last}", { v: "abc" }, "v.{last}"],
                // docs/php-parity/Helpers/item-keys.json, "get-last-number"
                ["a number under {last}", { v: 5 }, "v.{last}"],
                // docs/php-parity/Helpers/item-keys.json, "get-last-boolean"
                ["a boolean under {last}", { v: true }, "v.{last}"],
                // docs/php-parity/Helpers/item-keys.json, "get-last-null"
                ["null under {last}", { v: null }, "v.{last}"],
                // docs/php-parity/Helpers/item-keys.json, "get-first-null-in-collection"
                [
                    "null in a collection",
                    new ItemsTarget({ v: null }),
                    "v.{first}",
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-first-null-in-access"
                [
                    "null in an ArrayAccess",
                    new AnsweringTarget(true, null),
                    "v.{first}",
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-first-null"
                [
                    "null in a Map, as the array it stands for",
                    new Map([["v", null]]),
                    "v.{first}",
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-first-null"
                ["null in a list", [null], "0.{first}"],
            ])("throws for %s", (_title, item, path) => {
                expect(() => Path.itemPathReader(path)(item)).toThrow(
                    new InvalidArgumentException(
                        "Items cannot be represented by a scalar value.",
                    ),
                );
            });
        });

        describe("escaped segments", () => {
            it.each<ReadCase>([
                // docs/php-parity/Helpers/item-keys.json, "get-escaped-wildcard"
                ["a key named *", { "*": 1, b: 2 }, "\\*", 1],
                // docs/php-parity/Helpers/item-keys.json, "get-escaped-wildcard-nested"
                [
                    "a key named * mid-path",
                    { a: { "*": { b: 1 } } },
                    "a.\\*.b",
                    1,
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-escaped-first"
                [
                    "a key named {first}",
                    { x: "other", "{first}": "real" },
                    "\\{first}",
                    "real",
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-escaped-last"
                [
                    "a key named {last}",
                    { "{last}": "real", x: "other" },
                    "\\{last}",
                    "real",
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-key-spelled-escaped-wildcard"
                [
                    "a key named * before one spelled with the escape",
                    { "\\*": "spelled", "*": "star" },
                    "\\*",
                    "star",
                ],
            ])("reads %s", (_title, item, path, value) => {
                expect(Path.itemPathReader(path)(item)).toBe(value);
            });
        });

        describe("array paths and nulls", () => {
            const dotted = { "a.b": "literal", a: { b: "nested" } };

            it.each<ReadCase>([
                // docs/php-parity/Helpers/item-keys.json, "get-null-path"
                ["the item for a null path", { a: 1 }, null, { a: 1 }],
                // docs/php-parity/Helpers/item-keys.json, "get-null-segment"
                ["the item for a null segment", { a: 1 }, [null], { a: 1 }],
                // docs/php-parity/Helpers/item-keys.json, "get-null-segment-mid-path"
                [
                    "the value a null segment stops at",
                    { a: { b: 1 } },
                    ["a", null, "b"],
                    { b: 1 },
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-wildcard-null-segment"
                [
                    "each value a null segment stops at",
                    [{ a: 1 }, { a: 2 }],
                    ["*", null],
                    [{ a: 1 }, { a: 2 }],
                ],
                // docs/php-parity/Helpers/item-keys.json, "get-empty-array-path"
                ["the item for an empty array", { a: 1 }, [], { a: 1 }],
                // docs/php-parity/Helpers/item-keys.json, "get-empty-string"
                ["an empty key", { "": "blank", a: 1 }, "", "blank"],
                // docs/php-parity/Helpers/item-keys.json, "get-integer-segment"
                ["an integer segment", ["x", "y"], [1], "y"],
                // docs/php-parity/Helpers/item-keys.json, "get-dotted-segment"
                ["a dotted segment as one key", dotted, ["a.b"], "literal"],
                // docs/php-parity/Helpers/item-keys.json, "get-dotted-literal"
                ["a dotted path as two keys", dotted, "a.b", "nested"],
            ])("reads %s", (_title, item, path, value) => {
                expect(Path.itemPathReader(path)(item)).toEqual(value);
            });

            it("reads undefined in a path as null", () => {
                // JS-only: PHP has no undefined.
                const item = { a: { b: 1 } };

                expect(Path.itemPathReader(undefined)(item)).toBe(item);
                expect(Path.itemPathReader(["a", undefined, "b"])(item)).toBe(
                    item.a,
                );
            });
        });

        it.each(["constructor", "toString", "hasOwnProperty", "__proto__"])(
            "reads a field named like an Object.prototype member: %s",
            (name) => {
                // docs/php-parity/Helpers/item-keys.json, "get-prototype-names", "get-own-property-name"
                const row = Object.create(null);
                row[name] = "own";

                expect(Path.itemPathReader(name)(row)).toBe("own");
                expect(Path.itemPathReader(name)({ a: 1 })).toBeNull();
            },
        );

        it("reads a boolean path as PHP casts it", () => {
            // docs/php-parity/Helpers/item-keys.json, "get-boolean-path"
            const row = { "": "blank", 1: "one", false: "f", true: "t" };

            expect(
                [false, true].map((path) => Path.readItemPath(row, path)),
            ).toEqual(["blank", "one"]);
        });

        it("finds nothing for a bare object as the path", () => {
            // JS-only: PHP throws a TypeError; read as text, the object would match a field that spells it.
            expect(Path.itemPathReader({})(spelled)).toBeNull();
            expect(Path.itemHasPath(spelled, {})).toBe(false);
        });

        it("reads an object with its own toString as its text", () => {
            // JS-only: the JavaScript reading of a PHP Stringable as a key path.
            const path = { toString: () => "a.b" };

            expect(Path.itemPathReader(path)({ a: { b: 1 } })).toBe(1);
        });

        describe("a date", () => {
            const recorded = transcript("Helpers/date-as-text");

            afterEach(() => setDateTimezone(null));

            it.each(dateZones)(
                "is read as the text it has in $timezone",
                ({ timezone, suffix, text }) => {
                    setDateTimezone(timezone);

                    const item = { [text]: 1, x: 2 };

                    // docs/php-parity/Helpers/date-as-text.json, "data_get-utc" and "data_get-new-york"
                    expect(Path.readItemPath(item, carbon)).toBe(
                        recorded.get(`data_get-${suffix}`),
                    );
                    // docs/php-parity/Helpers/date-as-text.json, "data_has-utc" and "data_has-new-york"
                    expect(Path.itemHasPath(item, carbon)).toBe(
                        recorded.get(`data_has-${suffix}`),
                    );
                    expect(Path.itemHasPath({ x: 2 }, carbon)).toBe(false);
                },
            );
        });

        it("reads a stored undefined as null", () => {
            // JS-only: PHP has no undefined; a path that reaches one answers null, as a missing key does.
            expect(Path.itemPathReader("a")({ a: undefined })).toBeNull();
            expect(
                Path.itemPathReader("a.{first}")({ a: undefined }),
            ).toBeNull();
        });

        // JS-only: PHP reads the class name as a key and throws for the others; the port's types refuse all four.
        describe("a key no array can hold", () => {
            it.each(illegalKeys)(
                "finds nothing for a key no array can hold: %s",
                (_title, key) => {
                    expect(Path.itemPathReader([key])(spelled)).toBeNull();
                    expect(
                        Path.itemPathReader(["*", key])([spelled]),
                    ).toBeNull();
                },
            );

            it("gives the item when a null segment ends the path first", () => {
                expect(Path.itemPathReader([null, Panel])(spelled)).toBe(
                    spelled,
                );
            });
        });

        it.each<[row: string, segment: unknown, type: string]>([
            // docs/php-parity/Helpers/item-keys.json, "get-access-integer-segment"
            ["integer", 1, "int"],
            // docs/php-parity/Helpers/item-keys.json, "get-access-float-segment"
            ["float", 1.5, "float"],
            // docs/php-parity/Helpers/item-keys.json, "get-access-boolean-segment"
            ["boolean", true, "bool"],
            // docs/php-parity/Helpers/item-keys.json, "get-access-text-segment"
            ["text", "1", "string"],
        ])(
            "hands an ArrayAccess the %s segment as given",
            (_row, segment, type) => {
                expect(
                    Path.itemPathReader([segment])(new KeyTypesTarget()),
                ).toBe(type);
            },
        );

        it.each(["{first}", "{last}"])(
            "hands an ArrayAccess an integer for %s",
            (segment) => {
                // docs/php-parity/Helpers/item-keys.json, "get-access-first-segment", "get-access-last-segment"
                expect(Path.itemPathReader(segment)(new KeyTypesTarget())).toBe(
                    "int",
                );
            },
        );

        it("reads a number-keyed Map behind an ArrayAccess by a number segment", () => {
            // docs/php-parity/Helpers/item-keys.json, "get-access-integer-segment"
            const rows = new Map([[1, { n: "a" }]]);
            const g = {
                __proto__: {
                    offsetExists: (key: number) => rows.has(key),
                    offsetGet: (key: number) => rows.get(key),
                },
            };

            expect(Path.readItemPath({ g }, ["g", 1, "n"])).toBe("a");
        });

        it.each([1, 1.5, true, "1"])(
            "asks an Enumerable's has() for %j as given",
            (segment) => {
                // docs/php-parity/Helpers/item-keys.json, "has-receives-segments"
                const target = new HasTarget(true);

                expect(Path.itemPathReader([segment])(target)).toBe(segment);
                expect(target.asked).toEqual([segment]);
            },
        );

        it.each([1, "yes"])(
            "holds the key when has() answers the truthy %s",
            (answer) => {
                // docs/php-parity/Helpers/item-keys.json, "get-enumerable-has-truthy"
                const target = new HasTarget(answer);

                expect(Path.itemPathReader("a", "none")(target)).toBe("a");
            },
        );

        it.each([false, null, 0, "0", "", []])(
            "holds no key when has() answers the falsy %j",
            (answer) => {
                // docs/php-parity/Helpers/item-keys.json, "get-enumerable-has-falsy"
                const target = new HasTarget(answer);

                expect(Path.itemPathReader("a", "none")(target)).toBe("none");
            },
        );

        it("keeps reading the path it was made with", () => {
            // JS-only: an array is shared by reference, where PHP copies it, so the reader keeps its own copy.
            const path = ["a"];
            const read = Path.itemPathReader(path);
            path[0] = "b";

            expect(read({ a: 1, b: 2 })).toBe(1);
        });

        it.each<[backing: string, item: unknown]>([
            ["list", ["a", "b"]],
            ["Map", new Map([[1, "b"]])],
        ])("reads no key of a %s by a float segment", (_backing, item) => {
            // docs/php-parity/Helpers/item-keys.json, "get-float-segment-list"
            expect(Path.itemPathReader([1.5], "def")(item)).toBe("def");
        });

        describe("where the port differs from data_get()", () => {
            it("reads a float segment by its text", () => {
                // docs/php-parity/Helpers/item-keys.json, "get-float-segment"
                // JS-only: PHP finds the key "1.5", then truncates the float and reads the key 1 instead.
                expect(
                    Path.itemPathReader([1.5])({ 1: "integer", "1.5": "text" }),
                ).toBe("text");
            });

            it("reads no field when an ArrayAccess lacks the key", () => {
                // docs/php-parity/Helpers/item-keys.json, "get-access-property-fallback"
                // JS-only: JavaScript cannot tell a public property from private state, so the port reads neither.
                expect(
                    Path.itemPathReader("a")(new FieldTarget({ x: 1 })),
                ).toBeNull();
            });

            it("takes the first field of an Arrayable", () => {
                // docs/php-parity/Helpers/item-keys.json, "get-first-arrayable"
                // JS-only: PHP takes the first key of toArray(), which the object itself usually does not hold.
                expect(
                    Path.itemPathReader("{first}")(new ArrayableTarget()),
                ).toBe(5);
            });

            it("collapses nothing for a wildcard behind a null segment", () => {
                // docs/php-parity/Helpers/item-keys.json, "get-wildcard-null-wildcard"
                // JS-only: PHP still collapses for a wildcard it never reads; the port ends the path at the null.
                expect(
                    Path.itemPathReader(["*", null, "*"])([[1, 2], [3]]),
                ).toEqual([[1, 2], [3]]);
            });
        });
    });

    describe("readItemPath", () => {
        it("reads one path from one item", () => {
            expect(Path.readItemPath({ a: { b: 1 } }, "a.b")).toBe(1);
        });

        it.each([
            ["a missing key", { a: 1 }, "b"],
            ["a null field of an instance", new Point(), "p"],
            ["a {first} with no keys", { a: [] }, "a.{first}"],
            ["a * over a scalar", { a: 1 }, "a.*"],
            ["a key no array can hold", { a: 1 }, [{}]],
        ])("gives the answer passed for %s", (_title, item, path) => {
            // JS-only: the marker stands for data_get()'s default, which Collection::value() passes.
            const missing = Symbol("missing");

            expect(Path.readItemPath(item, path, missing)).toBe(missing);
            expect(Path.itemPathReader(path, missing)(item)).toBe(missing);
        });

        it("reads each value under a * without the answer for a missing key", () => {
            // docs/php-parity/Helpers/item-keys.json, "get-nested-wildcard-missing-branch"
            const item = { t: [{ a: 1 }, {}] };

            expect(Path.readItemPath(item, "t.*.a", "def")).toEqual([1, null]);
        });

        it("keeps a null another realm's plain object holds", () => {
            // JS-only: PHP has one kind of array, where each JavaScript realm has its own Object.prototype.
            const item: unknown = vm.runInNewContext("({ a: null })");

            expect(Path.readItemPath(item, "a", "def")).toBeNull();
        });

        it("keeps a null an array holds", () => {
            // docs/php-parity/Collection/item-keys.json, "value-null-item"
            expect(Path.readItemPath({ a: null }, "a", "def")).toBeNull();
        });

        it.each([
            // docs/php-parity/Helpers/item-keys.json, "get-true-segment"
            [true, { 1: "one", true: "text" }, "one"],
            // docs/php-parity/Helpers/item-keys.json, "get-false-segment"
            [false, { 0: "zero", false: "text", "": "blank" }, "zero"],
        ])(
            "casts %s in a list path as PHP casts an array key",
            (segment, item, value) => {
                expect(Path.readItemPath(item, [segment])).toBe(value);
            },
        );

        it.each<[backing: string, item: unknown]>([
            ["list", ["zero", "one"]],
            [
                "Map",
                new Map([
                    [0, "zero"],
                    [1, "one"],
                ]),
            ],
        ])(
            "casts a boolean segment over a %s as PHP does",
            (_backing, item) => {
                // docs/php-parity/Helpers/item-keys.json, "get-true-segment", "get-false-segment"
                expect(
                    [false, true].map((segment) =>
                        Path.readItemPath(item, [segment]),
                    ),
                ).toEqual(["zero", "one"]);
            },
        );

        it("reads the item itself for a null path", () => {
            // docs/php-parity/Helpers/item-keys.json, "get-null-path"
            const item = { a: 1 };

            expect(Path.readItemPath(item, null)).toBe(item);
        });
    });

    describe("itemHasPath", () => {
        it.each<HasCase>([
            // docs/php-parity/Helpers/item-keys.json, "has-nested-wildcard"
            ["a wildcard", { items: [{ tags: ["a"] }] }, "items.*.tags", false],
            // docs/php-parity/Helpers/item-keys.json, "has-first"
            ["{first}", { a: [1] }, "a.{first}", false],
            // docs/php-parity/Helpers/item-keys.json, "has-escaped-wildcard"
            ["an escaped wildcard", { "*": 1 }, "\\*", false],
            // docs/php-parity/Helpers/item-keys.json, "has-real-wildcard-key"
            ["a wildcard over a key named *", { "*": 1 }, "*", true],
            // docs/php-parity/Helpers/item-keys.json, "has-null-path"
            ["a null path", { a: 1 }, null, false],
            // docs/php-parity/Helpers/item-keys.json, "has-null-segment"
            ["a null segment", { a: 1 }, [null], false],
            // docs/php-parity/Helpers/item-keys.json, "has-null-segment"
            ["a null segment over an empty key", { "": 1 }, [null], true],
            // docs/php-parity/Helpers/item-keys.json, "has-null-segment"
            [
                "a null segment over a Map's empty key",
                new Map([["", 1]]),
                [null],
                true,
            ],
            // docs/php-parity/Helpers/item-keys.json, "has-null-segment-mid-path"
            [
                "a null segment mid-path",
                { a: { b: 1 } },
                ["a", null, "b"],
                false,
            ],
            // docs/php-parity/Helpers/item-keys.json, "has-null-segment-mid-path"
            [
                "a null segment mid-path over an empty key",
                { a: { "": { b: 1 } } },
                ["a", null, "b"],
                true,
            ],
            // docs/php-parity/Helpers/item-keys.json, "has-empty-array-path"
            ["an empty array", { a: 1 }, [], false],
        ])("reads %s as plain names", (_title, item, path, held) => {
            expect(Path.itemHasPath(item, path)).toBe(held);
        });

        it.each([
            // docs/php-parity/Helpers/item-keys.json, "get-true-segment"
            [true, { 1: "one", true: "text" }],
            // docs/php-parity/Helpers/item-keys.json, "get-false-segment"
            [false, { 0: "zero", false: "text", "": "blank" }],
        ])(
            "finds %s in a list path as PHP casts an array key",
            (segment, item) => {
                expect(Path.itemHasPath(item, [segment])).toBe(true);
            },
        );

        it("finds a key that holds null", () => {
            // docs/php-parity/Helpers/data_has.json, "C32-D-data-has-array-and-object-targets"
            expect(Path.itemHasPath({ a: null }, "a")).toBe(true);
            expect(Path.itemHasPath({ a: null }, "b")).toBe(false);
        });

        it("hands an ArrayAccess a null segment as given", () => {
            // docs/php-parity/Helpers/item-keys.json, "has-access-null-segment"
            expect(Path.itemHasPath(new KeyTypesTarget(), [null])).toBe(true);
        });

        it("asks an Enumerable's has() for a null segment as given", () => {
            // docs/php-parity/Helpers/item-keys.json, "has-receives-segments"
            const target = new HasTarget(true);

            expect(Path.itemHasPath(target, [null])).toBe(true);
            expect(target.asked).toStrictEqual([null]);
        });

        it("reads an undefined segment as a null one", () => {
            // JS-only: PHP has no undefined.
            const target = new HasTarget(true);

            expect(Path.itemHasPath(target, [undefined])).toBe(true);
            expect(target.asked).toStrictEqual([null]);
        });

        it("finds a key a collection holds, even when it holds null", () => {
            // docs/php-parity/Helpers/data_has.json, "C32-D-data-has-collection-target"
            expect(Path.itemHasPath(new ItemsTarget({ v: null }), "v")).toBe(
                true,
            );
        });

        it("finds nothing behind a scalar", () => {
            // docs/php-parity/Collection/item-paths.json, "C32-D-item-paths-by-backing":
            // value('a.b', 'miss') over ['a.b' => 1] finds no item, since 'a' holds no array.
            expect(Path.itemHasPath({ "a.b": 1 }, "a.b")).toBe(false);
        });

        // JS-only: PHP reads the class name as a key and throws for the others; the port's types refuse all four.
        it.each(illegalKeys)(
            "finds nothing for a key no array can hold: %s",
            (_title, key) => {
                expect(Path.itemHasPath(spelled, [key])).toBe(false);
                expect(Path.itemHasPath({ "": spelled }, [null, key])).toBe(
                    false,
                );
            },
        );
    });

    describe("readItemKey", () => {
        it("tells a key that holds null from a missing one", () => {
            // docs/php-parity/Helpers/data_has.json, "C32-D-data-has-array-and-object-targets"
            expect(Path.readItemKey({ a: null }, "a")).toEqual([true, null]);
            expect(Path.readItemKey({ a: 1 }, "b")).toEqual([false, undefined]);
            expect(Path.readItemKey(new Point(), "p")).toEqual([true, null]);
            expect(Path.readItemKey(new Point(), "q")).toEqual([
                false,
                undefined,
            ]);
        });

        it("reads a wildcard as a plain name", () => {
            // docs/php-parity/Helpers/item-keys.json, "has-real-wildcard-key"
            expect(Path.readItemKey({ "*": 1 }, "*")).toEqual([true, 1]);
        });

        it("reads a list by the integer keys PHP stores", () => {
            // docs/php-parity/Helpers/data_has.json, "C32-D-data-has-array-and-object-targets"
            expect(Path.readItemKey([10, 20], "1")).toEqual([true, 20]);
        });

        it.each([
            ["01", [10, 20]],
            ["", [10]],
            ["-1", [10]],
        ])("finds no key %j in a list", (key, target) => {
            // docs/php-parity/Helpers/item-keys.json, "has-list-keys"
            expect(Path.readItemKey(target, key)).toEqual([false, undefined]);
        });

        it("reads a Map's entries, as the array it stands for", () => {
            // docs/php-parity/Helpers/data_has.json, "C32-D-data-has-array-and-object-targets"
            const target = new Map([[1, null]]);

            expect(Path.readItemKey(target, "1")).toEqual([true, null]);
            expect(Path.readItemKey(target, "01")).toEqual([false, undefined]);
        });

        it("reads no member of a list or a Map", () => {
            // JS-only: a PHP array has no members beside its keys.
            expect(Path.readItemKey([10], "length")).toEqual([
                false,
                undefined,
            ]);
            expect(Path.readItemKey(new Map(), "size")).toEqual([
                false,
                undefined,
            ]);
        });

        it("reads an Enumerable's items, never its own fields", () => {
            // docs/php-parity/Helpers/data_get.json, "C32-D-data-get-collection-target"
            const target = new ItemsTarget({ a: 1, n: null });

            expect(Path.readItemKey(target, "a")).toEqual([true, 1]);
            expect(Path.readItemKey(target, "n")).toEqual([true, null]);
            expect(Path.readItemKey(target, "items")).toEqual([
                false,
                undefined,
            ]);
        });

        it("reads an ArrayAccess that is not Enumerable through offsetExists", () => {
            // docs/php-parity/Helpers/data_get.json, "C32-D-data-get-arrayaccess-target"
            const target = new AccessTarget({ a: 1, n: null });

            expect(Path.readItemKey(target, "a")).toEqual([true, 1]);
            expect(Path.readItemKey(target, "n")).toEqual([false, undefined]);
        });

        it("judges an ArrayAccess's offsetExists answer by PHP truthiness", () => {
            // docs/php-parity/Helpers/data_get.json, "C32-D-data-get-offset-exists-php-truthiness"
            const found = ["0", [], new Date(0), "x"].map(
                (answer) =>
                    Path.readItemKey(new AnsweringTarget(answer, 1), "a")[0],
            );

            expect(found).toEqual([false, false, true, true]);
        });

        it("reads a plain object's own keys, whatever members it has", () => {
            // docs/php-parity/Collection/collapse.json, "C32-E-array-item-all-member-is-data"
            const target = {
                all: () => ({ b: "from all" }),
                offsetExists: () => true,
                offsetGet: () => "from offsetGet",
                a: "own",
            };

            expect(Path.readItemKey(target, "a")).toEqual([true, "own"]);
            expect(Path.readItemKey(target, "b")).toEqual([false, undefined]);
        });

        it("finds nothing in a scalar", () => {
            // docs/php-parity/Collection/item-paths.json, "C32-D-item-paths-by-backing"
            expect(Path.readItemKey("abc", "length")).toEqual([
                false,
                undefined,
            ]);
            expect(Path.readItemKey(null, "a")).toEqual([false, undefined]);
        });
    });

    describe("isArrayAccess", () => {
        it("accepts an object with offsetExists and offsetGet", () => {
            // docs/php-parity/Helpers/data_get.json, "C32-D-data-get-arrayaccess-target"
            expect(Path.isArrayAccess(new AccessTarget({}))).toBe(true);
        });

        it("refuses an object that lacks either method", () => {
            // JS-only: PHP's interface requires both methods; JavaScript has to look for each.
            class ExistsOnly {
                offsetExists() {
                    return true;
                }
            }

            class GetOnly {
                offsetGet() {
                    return 1;
                }
            }

            expect(Path.isArrayAccess(new ExistsOnly())).toBe(false);
            expect(Path.isArrayAccess(new GetOnly())).toBe(false);
        });

        it("refuses a plain object, whose members are data", () => {
            // docs/php-parity/Collection/collapse.json, "C32-E-array-item-all-member-is-data"
            expect(
                Path.isArrayAccess({
                    offsetExists: () => true,
                    offsetGet: () => 1,
                }),
            ).toBe(false);
        });

        it("refuses another realm's plain object", () => {
            // JS-only: each realm has its own Object.prototype.
            const item: unknown = vm.runInNewContext(
                "({ offsetExists: () => true, offsetGet: () => 1 })",
            );

            expect(Path.isArrayAccess(item)).toBe(false);
        });

        it("refuses a value that is no object", () => {
            // JS-only: a type guard over unknown; PHP's instanceof answers false for these too.
            expect([null, "a", [1]].map(Path.isArrayAccess)).toEqual([
                false,
                false,
                false,
            ]);
        });
    });

    describe("isEnumerable", () => {
        it("accepts an object with an all method", () => {
            // docs/php-parity/Helpers/data_get.json, "C32-D-data-get-collection-target"
            expect(Path.isEnumerable(new ItemsTarget([]))).toBe(true);
        });

        it("refuses an object without one", () => {
            // docs/php-parity/Helpers/data_get.json, "C32-D-data-get-arrayaccess-target"
            expect(Path.isEnumerable(new AccessTarget({}))).toBe(false);
        });

        it("refuses a plain object, whose members are data", () => {
            // docs/php-parity/Collection/collapse.json, "C32-E-array-item-all-member-is-data"
            expect(Path.isEnumerable({ all: () => [] })).toBe(false);
        });

        it("refuses another realm's plain object", () => {
            // JS-only: each realm has its own Object.prototype.
            const item: unknown = vm.runInNewContext("({ all: () => [] })");

            expect(Path.isEnumerable(item)).toBe(false);
        });

        it("refuses a value that is no object", () => {
            // JS-only: a type guard over unknown; PHP's instanceof answers false for these too.
            expect([null, "a", [1]].map(Path.isEnumerable)).toEqual([
                false,
                false,
                false,
            ]);
        });
    });

    describe("isKeyedCollection", () => {
        it("accepts an Enumerable with an ArrayAccess", () => {
            // docs/php-parity/Arr/subclass-all.json, "get-item"
            expect(Path.isKeyedCollection(new ItemsTarget([]))).toBe(true);
        });

        it("refuses an object that is only one of the two", () => {
            class ShownOnly {
                all() {
                    return [];
                }
            }

            // JS-only: Laravel's Enumerable has no ArrayAccess of its own, so JavaScript has to look for both.
            expect(Path.isKeyedCollection(new ShownOnly())).toBe(false);
            expect(Path.isKeyedCollection(new AccessTarget({}))).toBe(false);
        });

        it("refuses a class without an offsetExists()", () => {
            class Shelf {
                all() {
                    return [1];
                }

                offsetGet() {
                    return 1;
                }
            }

            // JS-only: PHP's ArrayAccess promises both methods, where JavaScript has to look for each.
            expect(Path.isKeyedCollection(new Shelf())).toBe(false);
        });

        it("refuses a class with data under the name of offsetGet()", () => {
            class Numbered {
                offsetGet = 5;

                all() {
                    return [1];
                }

                offsetExists() {
                    return true;
                }
            }

            // JS-only: a PHP property and a method of one name do not meet, where JavaScript keeps one of the two.
            expect(Path.isKeyedCollection(new Numbered())).toBe(false);
        });

        it("refuses a plain object, whose members are data", () => {
            // docs/php-parity/Collection/collapse.json, "C32-E-array-item-all-member-is-data"
            expect(
                Path.isKeyedCollection({
                    all: () => [],
                    offsetExists: () => true,
                    offsetGet: () => 1,
                }),
            ).toBe(false);
        });
    });
});
