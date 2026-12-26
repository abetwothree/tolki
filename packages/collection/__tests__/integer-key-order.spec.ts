import { collect, Collection, type CollectionShape } from "@tolki/collection";
import { dataCollapse, dataFlatten } from "@tolki/data";
import type { Jsonable, JsonSerializable } from "@tolki/types";
import { describe, expect, it, vi } from "vitest";

/** The PHP array `[2 => 'c', 0 => 'a', 1 => 'b']`, which only a Map expresses in JS. */
const outOfOrder = () =>
    collect(
        new Map([
            [2, "c"],
            [0, "a"],
            [1, "b"],
        ]),
    );

/** A collection's keys and values, in the order it holds them. */
const order = <
    TValue,
    TKey extends PropertyKey,
    TShape extends CollectionShape,
>(
    collection: Collection<TValue, TKey, TShape>,
) => ({ keys: collection.keys().all(), values: collection.values().all() });

/** The keys and values of each collection in a list of them, in the order it holds them. */
const orders = <
    TValue,
    TKey extends PropertyKey,
    TShape extends CollectionShape,
>(
    collections: Collection<Collection<TValue, TKey, TShape>, number, "list">,
) => collections.map((collection) => order(collection)).all();

/** The PHP array `[5 => 'a', 2 => 'a', 9 => 'b', 0 => 'b']`, two runs of equal values. */
const runsOutOfOrder = () =>
    collect(
        new Map([
            [5, "a"],
            [2, "a"],
            [9, "b"],
            [0, "b"],
        ]),
    );

/** Rows whose `v` is below, between and above the bounds below. */
const measured = () => collect([{ v: 2 }, { v: 5 }, { v: 9 }]);

/** Rows whose `v` is a letter from "a" to "c". */
const lettered = () => collect([{ v: "a" }, { v: "b" }, { v: "c" }]);

/** The PHP array `[1 => 4, 0 => 8]`, whose lower bound comes first. */
const boundsOutOfOrder = () =>
    collect(
        new Map([
            [1, 4],
            [0, 8],
        ]),
    );

/** Wrap a collection in a proxy that hears each assignment to it or to its items, and each deletion. */
const watch = <TTarget extends object>(
    target: TTarget,
    heard: () => void,
): TTarget =>
    new Proxy(target, {
        get: (object, key, receiver) => {
            const value: unknown = Reflect.get(object, key, receiver);

            return key === "items" ? watch(value as object, heard) : value;
        },
        set: (object, key, value) => {
            const written = Reflect.set(object, key, value);
            heard();

            return written;
        },
        deleteProperty: (object, key) => {
            const deleted = Reflect.deleteProperty(object, key);
            heard();

            return deleted;
        },
    });

type Numbers = Collection<number, string | number, "keyed">;

/** The PHP array `[7 => 1, 5 => 2]`, whose order a plain object cannot hold. */
const numbersOutOfOrder = (): Numbers =>
    collect(
        new Map<string | number, number>([
            [7, 1],
            [5, 2],
        ]),
    );

/** A collection whose plain object holds the order, and one that stores it. */
const backings: Array<[string, () => Numbers]> = [
    [
        "a plain object",
        () => collect<Record<string | number, number>>({ a: 1 }),
    ],
    ["a Map", numbersOutOfOrder],
];

/** The order a listener reads on each assignment that a write makes. */
const ordersHeard = (
    collection: Numbers,
    write: (watched: Numbers) => unknown,
) => {
    const heard: unknown[] = [];
    write(watch(collection, () => heard.push(order(collection))));

    return heard;
};

/**
 * The answers a view gives: its first, and another when a write touches what it read. Like Vue's, the proxy hears a
 * read, an `in` and a listing of the keys, but not Object.hasOwn().
 */
const viewAnswers = (
    collection: Numbers,
    read: (watched: Numbers) => unknown,
    write: (watched: Numbers) => unknown,
): unknown[] => {
    const listing = Symbol("listing");
    const asked = new Set<PropertyKey>();
    const touched = new Set<PropertyKey>();
    const wrap = <TTarget extends object>(target: TTarget): TTarget =>
        new Proxy(target, {
            get: (object, key, receiver) => {
                asked.add(key);
                const value: unknown = Reflect.get(object, key, receiver);

                return key === "items" ? wrap(value as object) : value;
            },
            has: (object, key) => {
                asked.add(key);

                return Reflect.has(object, key);
            },
            ownKeys: (object) => {
                asked.add(listing);

                return Reflect.ownKeys(object);
            },
            set: (object, key, value) => {
                touched.add(key);

                if (!Object.hasOwn(object, key)) {
                    touched.add(listing);
                }

                return Reflect.set(object, key, value);
            },
            deleteProperty: (object, key) => {
                touched.add(key).add(listing);

                return Reflect.deleteProperty(object, key);
            },
        });
    const watched = wrap(collection);
    const first = read(watched);
    const tracked = [...asked];
    touched.clear();
    write(watched);

    return tracked.some((key) => touched.has(key))
        ? [first, read(collection)]
        : [first];
};

/** Each method that answers for one key, whether or not the collection holds it. */
const lookups: Array<[string, (collection: Numbers, key: number) => unknown]> =
    [
        ["has", (collection, key) => collection.has(key)],
        ["hasAny", (collection, key) => collection.hasAny(key)],
        ["get", (collection, key) => collection.get(key)],
        ["offsetExists", (collection, key) => collection.offsetExists(key)],
        ["offsetGet", (collection, key) => collection.offsetGet(key)],
    ];

/** Writes to numbersOutOfOrder() that remove or add the key beside them. */
const keyWrites: Array<[string, number, (collection: Numbers) => unknown]> = [
    ["pop()", 5, (collection) => collection.pop()],
    ["forget()", 5, (collection) => collection.forget(5)],
    ["put() of a missing key", 9, (collection) => collection.put(9, 3)],
];

/** Call back while two names on Object.prototype refuse an assignment to an object that lacks them. */
const withReadOnlyPrototype = <TResult>(callback: () => TResult): TResult => {
    const setWritable = (writable: boolean) => {
        for (const name of ["constructor", "toString"]) {
            Object.defineProperty(Object.prototype, name, { writable });
        }
    };
    setWritable(false);

    try {
        return callback();
    } finally {
        setWritable(true);
    }
};

/** A new item under a name of Object.prototype, written by each method that writes one item at a time. */
const inheritedNames: Array<[string, () => unknown, unknown]> = [
    [
        "put",
        () => order(collect({ a: 1 }).put("constructor", 9)),
        { keys: ["a", "constructor"], values: [1, 9] },
    ],
    [
        "getOrPut",
        () => {
            const collection = collect({ a: 1 });
            collection.getOrPut("toString", 4);

            return order(collection);
        },
        { keys: ["a", "toString"], values: [1, 4] },
    ],
    [
        "chunkWhile",
        () => orders(collect({ a: 1, constructor: 2 }).chunkWhile(() => true)),
        [{ keys: ["a", "constructor"], values: [1, 2] }],
    ],
];

/** A start, the key a callback forgets and puts back, and the items that its edits leave. */
const puttingBack: Array<[string, () => Numbers, number, unknown]> = [
    ["a stored order", numbersOutOfOrder, 7, { keys: [5, 7], values: [2, 1] }],
    [
        "no stored order",
        () => collect<Record<string | number, number>>({ 5: 2, 7: 1 }),
        5,
        { keys: [7, 5], values: [1, 2] },
    ],
];

type Rows = Collection<{ id: number; n: string }, number, "keyed">;

/** Rows under the keys 2, 0 and 1, the last of which repeats the first row's id. */
const rowsOutOfOrder = (): Rows =>
    collect(
        new Map([
            [2, { id: 1, n: "c" }],
            [0, { id: 2, n: "a" }],
            [1, { id: 1, n: "b" }],
        ]),
    );

type Marked = Collection<string, string | number, "keyed">;

const marker = Symbol("marker");

/** A collection with a stored order, which lists no symbol key, and an item under one. */
const symbolBesideOrder = (): Marked =>
    collect(
        new Map<PropertyKey, string>([
            [2, "c"],
            [0, "a"],
            [marker, "s"],
        ]),
    );

/** A collection whose plain object holds the order, and an item under a symbol key. */
const symbolBesideObject = (): Marked =>
    collect<Record<PropertyKey, string>>({ 0: "a", [marker]: "s" });

/** What a merge starts from and takes in, each time with an item under a symbol key. */
const symbolMerges: Array<[string, () => Marked, string[]]> = [
    ["nothing into a stored order", symbolBesideOrder, []],
    ["an item into a stored order", symbolBesideOrder, ["z"]],
    ["nothing into a plain object", symbolBesideObject, []],
    ["an item into a plain object", symbolBesideObject, ["z"]],
];

/** The PHP array `['x' => 1, 3 => 'd']`, which a plain object lists the other way round. */
const integerAfterString = () =>
    collect(
        new Map<string | number, unknown>([
            ["x", 1],
            [3, "d"],
        ]),
    );

/** A subclass whose `all()` hides the key 0. */
class Hiding<TValue = string> extends Collection<TValue, number, "keyed"> {
    override all() {
        const shown = { ...super.all() };
        delete shown[0];

        return shown;
    }
}

const hidingOutOfOrder = () =>
    new Hiding<string>(
        new Map([
            [2, "c"],
            [0, "a"],
            [1, "b"],
        ]),
    );

/** A subclass whose `all()` changes the key 2 and adds the key 9. */
class Editing extends Collection<string, number, "keyed"> {
    override all() {
        return { ...super.all(), 2: "C", 9: "z" };
    }
}

const editingOutOfOrder = () =>
    new Editing(
        new Map([
            [2, "c"],
            [0, "a"],
        ]),
    );

/** The keys and values a collection holds, iterated, as a subclass's all() can hide some of them or add others. */
const iterated = <
    TValue,
    TKey extends PropertyKey,
    TShape extends CollectionShape,
>(
    collection: Collection<TValue, TKey, TShape>,
) => ({ keys: [...collection.keys()], values: [...collection.values()] });

/** Bounds from 4 to 8, after which a subclass holds a 3 that its `all()` hides. */
const hidingBounds = () =>
    new Hiding<number>(
        new Map([
            [1, 4],
            [2, 8],
            [0, 3],
        ]),
    );

/** An object that gives its items as JSON, whose integer keys are out of ascending order. */
class JsonableOutOfOrder implements Jsonable {
    toJson() {
        return '{"2":"c","0":"a"}';
    }
}

/** The object above, which also counts how often its JSON is read. */
class CountingJsonable extends JsonableOutOfOrder {
    calls = 0;

    override toJson() {
        this.calls++;

        return super.toJson();
    }
}

/** An object that serializes as whatever it was given, which it also holds in a field. */
class Serializable implements JsonSerializable {
    constructor(readonly serialized: unknown) {}

    jsonSerialize() {
        return this.serialized;
    }
}

/** A class with only toArray(), which gives what a collection's jsonSerialize() gives. */
class Report {
    toArray() {
        return outOfOrder().jsonSerialize();
    }
}

/** A class with only toArray(), which gives a Map. */
class MapReport {
    toArray() {
        return new Map([
            [7, "a"],
            [3, "b"],
        ]);
    }
}

/** Two objects whose method gives a Map, where PHP's gives the array `[7 => 'a', 3 => 'b']`. */
const mapOperands: Array<[string, () => object]> = [
    ["toArray", () => new MapReport()],
    ["jsonSerialize", () => new Serializable(new MapReport().toArray())],
];

/** What each method that takes an operand gives for one, in the order it reads it. */
const operandReaders: Array<[string, (operand: object) => unknown]> = [
    ["collect", (operand) => order(collect<unknown>(operand))],
    ["combine", (operand) => order(collect(["x", "y"]).combine(operand))],
    ["concat", (operand) => order(collect(["z"]).concat(operand))],
    ["union", (operand) => order(collect({ 9: "z" }).union(operand))],
    ["merge", (operand) => order(collect({ x: "z" }).merge(operand))],
    [
        "mergeRecursive",
        (operand) => order(collect({ x: "z" }).mergeRecursive(operand)),
    ],
    ["replace", (operand) => order(collect({ 9: "z" }).replace(operand))],
    [
        "replaceRecursive",
        (operand) => order(collect({ 9: "z" }).replaceRecursive(operand)),
    ],
    [
        "whereBetween",
        (operand) => lettered().whereBetween("v", operand).values().all(),
    ],
    [
        "whereNotBetween",
        (operand) => lettered().whereNotBetween("v", operand).values().all(),
    ],
    [
        "zip",
        (operand) =>
            collect([1, 2])
                .zip(operand)
                .map((row) => row.all())
                .all(),
    ],
    ["crossJoin", (operand) => collect(["x"]).crossJoin(operand).all()],
    [
        "splice",
        (operand) => {
            const collection = collect<unknown[]>(["x", "y"]);
            collection.splice(1, 0, operand);

            return collection.all();
        },
    ],
];

/** Load a second copy of the package, whose Collection is another class. */
const loadAnotherCopy = async () => {
    vi.resetModules();

    return await import("@tolki/collection");
};

describe("constructor", () => {
    it("keeps a negative key where the Map holds it", () => {
        const collection = collect(
            new Map([
                [2, "c"],
                [-1, "n"],
                [0, "a"],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "keys-negative"
        expect(order(collection)).toStrictEqual({
            keys: [2, -1, 0],
            values: ["c", "n", "a"],
        });
    });

    it.each([4294967294, 4294967295, 4294967296])(
        "keeps the key %d ahead of a smaller one",
        (key) => {
            const collection = collect(
                new Map([
                    [key, "big"],
                    [0, "a"],
                ]),
            );

            // docs/php-parity/Collection/integer-key-order.json, "keys-past-index-limit"
            expect(order(collection)).toStrictEqual({
                keys: [key, 0],
                values: ["big", "a"],
            });
        },
    );

    it("keeps a key with a leading zero between integer keys", () => {
        const collection = collect(
            new Map<string | number, string>([
                [2, "c"],
                ["01", "a"],
                [0, "b"],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "keys-leading-zero"
        expect(order(collection)).toStrictEqual({
            keys: [2, "01", 0],
            values: ["c", "a", "b"],
        });
    });

    it('keeps the key "-0" apart from 0', () => {
        const collection = collect(
            new Map<string | number, string>([
                [1, "a"],
                ["-0", "b"],
                [0, "c"],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "keys-minus-zero"
        expect(order(collection)).toStrictEqual({
            keys: [1, "-0", 0],
            values: ["a", "b", "c"],
        });
    });

    it("reads a Jsonable in the order its JSON lists the keys", () => {
        // docs/php-parity/Collection/integer-key-order.json, "jsonable-operand"
        expect(order(collect(new JsonableOutOfOrder()))).toStrictEqual({
            keys: [2, 0],
            values: ["c", "a"],
        });
    });

    it("reads a Jsonable that has a toArray() through that", () => {
        class ArrayableJsonable implements Jsonable {
            toArray() {
                return { from: "toArray" };
            }

            toJson() {
                return '{"from":"toJson"}';
            }
        }

        // docs/php-parity/Collection/integer-key-order.json, "jsonable-arrayable-operand"
        expect(order(collect(new ArrayableJsonable()))).toStrictEqual({
            keys: ["from"],
            values: ["toArray"],
        });
    });

    it("reads a Jsonable that can be iterated through its iterator", () => {
        class IterableJsonable implements Jsonable {
            *[Symbol.iterator]() {
                yield "iterated";
            }

            toJson() {
                return '["decoded"]';
            }
        }

        // docs/php-parity/Collection/integer-key-order.json, "jsonable-iterable-operand"
        expect(order(collect(new IterableJsonable()))).toStrictEqual({
            keys: [0],
            values: ["iterated"],
        });
    });

    it("reads a Jsonable that has a jsonSerialize() through its JSON", () => {
        class SerializableJsonable extends JsonableOutOfOrder {
            jsonSerialize() {
                return { from: "jsonSerialize" };
            }
        }

        // docs/php-parity/Collection/integer-key-order.json, "jsonable-json-serializable-operand"
        expect(order(collect(new SerializableJsonable()))).toStrictEqual({
            keys: [2, 0],
            values: ["c", "a"],
        });
    });

    it("keeps an arrayable item of a collection from another copy of the package", async () => {
        const copy = await loadAnotherCopy();
        const item = outOfOrder();

        // JS-only: two copies of the package have two Collection classes. Laravel reads the items through all() too
        // (Arr.php::from), where toArray() would convert this one.
        expect(collect(copy.collect([item])).first()).toBe(item);
    });

    it("reads a class of another kind that lists orderedEntries() through its toArray()", () => {
        class Account {
            all() {
                return { id: 1, password: "p" };
            }

            toArray() {
                return { id: 1 };
            }

            orderedEntries() {
                return [{ id: 1 }];
            }
        }

        // JS-only: Laravel knows an Enumerable by its interface, where a class here may share one of its method names.
        expect(collect(new Account()).all()).toStrictEqual({ id: 1 });
    });

    it("reads a class of another kind that lists entriesInOrder() through its toArray()", () => {
        class Ledger {
            all() {
                return { id: 1, password: "p" };
            }

            toArray() {
                return { id: 1 };
            }

            entriesInOrder() {
                return [["id", 1]];
            }
        }

        // JS-only: Laravel knows an Enumerable by its interface, where a class here may share one of its method names.
        expect(collect(new Ledger()).all()).toStrictEqual({ id: 1 });
    });

    it("reads the fields of a class that has a collection's method names and no toArray()", () => {
        class Session {
            id = 1;

            all() {
                return { id: 1, password: "p" };
            }

            orderedEntries() {
                return [];
            }

            entriesInOrder() {
                return [];
            }
        }

        // JS-only: a collection always has toArray(), so a class without one is not another copy's collection.
        expect(collect(new Session()).all()).toStrictEqual({ id: 1 });
    });

    it("reads a JsonSerializable in the order jsonSerialize() lists the keys", () => {
        const operand = new Serializable(outOfOrder().jsonSerialize());

        // docs/php-parity/Collection/integer-key-order.json, "json-serializable-operand"
        expect(order(collect<unknown>(operand))).toStrictEqual({
            keys: [2, 0, 1],
            values: ["c", "a", "b"],
        });
    });

    it("reads an object with toArray() in the order it lists the keys", () => {
        // docs/php-parity/Collection/integer-key-order.json, "arrayable-operand"
        expect(order(collect<unknown>(new Report()))).toStrictEqual({
            keys: [2, 0, 1],
            values: ["c", "a", "b"],
        });
    });

    it("reads an object that can be iterated through its toArray()", () => {
        class Page extends Report {
            *[Symbol.iterator]() {
                yield "iterated";
            }
        }

        // docs/php-parity/Collection/integer-key-order.json, "arrayable-iterable-operand"
        expect(order(collect<unknown>(new Page()))).toStrictEqual({
            keys: [2, 0, 1],
            values: ["c", "a", "b"],
        });
    });

    it("reads an object whose jsonSerialize() gives its toArray() in that order", () => {
        class SerializableReport extends Report {
            jsonSerialize() {
                return this.toArray();
            }
        }

        // docs/php-parity/Collection/integer-key-order.json, "arrayable-operand"
        expect(order(collect<unknown>(new SerializableReport()))).toStrictEqual(
            {
                keys: [2, 0, 1],
                values: ["c", "a", "b"],
            },
        );
    });

    it("reads a Map that has a toArray() through its entries", () => {
        class ArrayableMap extends Map<number, string> {
            toArray() {
                return ["toArray"];
            }
        }

        // JS-only: a Map stands for a PHP array, which has no methods to ask.
        expect(order(collect(new ArrayableMap([[5, "b"]])))).toStrictEqual({
            keys: [5],
            values: ["b"],
        });
    });

    it.each(mapOperands)("reads the Map that %s() gives", (_, make) => {
        // JS-only: a Map stands for a PHP array, which is what the method gives in PHP.
        expect(order(collect<unknown>(make()))).toStrictEqual({
            keys: [7, 3],
            values: ["a", "b"],
        });
    });

    it("keeps an item under a symbol key beside the order jsonSerialize() lists", () => {
        const record = outOfOrder().jsonSerialize();
        Reflect.set(record, marker, "s");
        const collection = collect<unknown>(new Serializable(record));

        // JS-only: PHP has no symbol key; reading the items must not lose what keys() leaves out.
        expect(collection.all()).toStrictEqual({
            0: "a",
            1: "b",
            2: "c",
            [marker]: "s",
        });
    });

    it("reads the fields of an instance that jsonSerialize() gives", () => {
        const operand = new Serializable(new Serializable("x"));

        // docs/php-parity/Collection/integer-key-order.json, "json-serializable-instance"
        expect(order(collect<unknown>(operand))).toStrictEqual({
            keys: ["serialized"],
            values: ["x"],
        });
    });

    it("reads the fields of an instance whose toJson and jsonSerialize are no methods", () => {
        class Flags {
            toJson = true;
            jsonSerialize = false;
        }

        // JS-only: PHP asks whether the class implements an interface, where the port looks for a method by its name.
        expect(order(collect(new Flags()))).toStrictEqual({
            keys: ["toJson", "jsonSerialize"],
            values: [true, false],
        });
    });

    it("keeps integer keys behind a string key", () => {
        const collection = collect(
            new Map<string | number, string>([
                ["x", "a"],
                [5, "b"],
                [0, "c"],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "keys-integer-after-string"
        expect(order(collection)).toStrictEqual({
            keys: ["x", 5, 0],
            values: ["a", "b", "c"],
        });
    });

    it("keeps the order of the other keys beside a symbol key", () => {
        const marker = Symbol("marker");
        const collection = collect(
            new Map<symbol | number, string>([
                [2, "c"],
                [marker, "s"],
                [0, "a"],
            ]),
        );

        // JS-only: PHP has no symbol key, so it stays out of keys() and values().
        expect(order(collection)).toStrictEqual({
            keys: [2, 0],
            values: ["c", "a"],
        });
    });

    it("stores no text for a symbol key in the order", () => {
        const marker = Symbol("k");

        // JS-only: PHP has no symbol key; its text would be the place of an item that is written through all() later.
        for (const first of [0, 2]) {
            const collection = collect(
                new Map<symbol | number, string>([
                    [first, "a"],
                    [marker, "s"],
                    [1, "b"],
                ]),
            );
            Object.assign(collection.all(), { "Symbol(k)": "z" });

            expect(order(collection)).toStrictEqual({
                keys: [first, 1, "Symbol(k)"],
                values: ["a", "b", "z"],
            });
        }
    });

    it("gives a copy of a collection an order of its own", () => {
        const source = outOfOrder();
        const copy = collect(source).forget(0);

        // JS-only: a PHP array is copied by value, where a shared order would let the copy write to its source.
        expect(order(copy).keys).toStrictEqual([2, 1]);
        expect(order(source).keys).toStrictEqual([2, 0, 1]);
    });

    it.each([
        // docs/php-parity/Collection/integer-key-order.json, "copy-subclass-editing-constructor"
        ["collect(x)", () => collect(editingOutOfOrder())],
        // docs/php-parity/Collection/integer-key-order.json, "copy-subclass-editing-toBase"
        ["x.toBase()", () => editingOutOfOrder().toBase()],
        // docs/php-parity/Collection/integer-key-order.json, "copy-subclass-editing-collect"
        ["x.collect()", () => editingOutOfOrder().collect()],
    ])(
        "keeps an item that a subclass's all() adds before a new one in %s",
        (_, copy) => {
            const collection = copy().put(1, "q");

            expect(iterated(collection)).toStrictEqual({
                keys: [2, 0, 9, 1],
                values: ["C", "a", "z", "q"],
            });
            expect(collection.pop()).toBe("q");
        },
    );

    it("keeps an item written through all() before a new one in a copy", () => {
        const source: Collection<string, number, "keyed"> = outOfOrder();
        source.all()[9] = "z";
        const copy = collect(source).put(5, "q");

        // JS-only: all() hands out the items themselves, where PHP hands out a copy.
        expect(order(copy)).toStrictEqual({
            keys: [2, 0, 1, 9, 5],
            values: ["c", "a", "b", "z", "q"],
        });
        expect(copy.pop()).toBe("q");
        expect(order(source).keys).toStrictEqual([2, 0, 1, 9]);
    });

    it.each([
        [
            "collect(x)",
            (source: Collection<string, number, "keyed">) => collect(source),
        ],
        [
            "x.toBase()",
            (source: Collection<string, number, "keyed">) => source.toBase(),
        ],
    ])(
        "keeps an item written through all() after a larger index in %s",
        (_, copy) => {
            const source: Collection<string, number, "keyed"> = collect(
                new Map([
                    [5, "a"],
                    [3, "b"],
                ]),
            );
            source.forget(3);
            source.all()[3] = "x";

            // JS-only: all() hands out the items themselves, where PHP hands out a copy.
            expect(order(source)).toStrictEqual({
                keys: [5, 3],
                values: ["a", "x"],
            });
            expect(order(copy(source))).toStrictEqual(order(source));
            expect(copy(source).first()).toBe("a");
        },
    );

    it("keeps the order of the names in a copy, when one was written through all()", () => {
        const source: Collection<string, string | number, "keyed"> = collect(
            new Map<string | number, string>([
                [5, "a"],
                [3, "b"],
            ]),
        );
        source.forget(3);
        source.all()["late"] = "x";
        source.put("new", "y");

        // JS-only: put() does not look for a key that all() added, so this one stays last.
        expect(order(source)).toStrictEqual({
            keys: [5, "new", "late"],
            values: ["a", "y", "x"],
        });
        expect(order(collect(source))).toStrictEqual(order(source));
    });

    it("keeps the order in a copy, when a key was deleted through all() and another one was written", () => {
        const source: Collection<string, number, "keyed"> = outOfOrder();
        source.forget([0, 1]).put(7, "z");
        const items = source.all() as Record<number, string>;
        delete items[2];
        items[3] = "x";

        // JS-only: all() hands out the items themselves, where PHP hands out a copy.
        expect(order(source)).toStrictEqual({
            keys: [7, 3],
            values: ["z", "x"],
        });
        expect(order(collect(source))).toStrictEqual(order(source));
    });

    it("stores no order in a copy whose record lists the items in it", () => {
        const source = outOfOrder().forget(2).put(7, "z").put(9, "y");
        delete (source.all() as Record<number, string>)[7];
        const copy = collect(source);

        // JS-only: a PHP array holds its own order. The order is not enumerable, and makes each later read slower.
        expect(order(copy)).toStrictEqual({
            keys: [0, 1, 9],
            values: ["a", "b", "y"],
        });
        expect(Object.hasOwn(source, "keyOrder")).toBe(true);
        expect(Object.hasOwn(copy, "keyOrder")).toBe(false);
    });

    it("carries the order into a subclass and back", () => {
        class Named extends Collection<string, number, "keyed"> {}
        const named = new Named(outOfOrder());

        // JS-only: the order lives beside the items here, where a PHP array holds its own.
        expect(order(named).keys).toStrictEqual([2, 0, 1]);
        expect(order(named.concat([])).keys).toStrictEqual([2, 0, 1]);
        expect(order(collect(named)).keys).toStrictEqual([2, 0, 1]);
    });

    it("lists no order among its own keys", () => {
        // JS-only: a listed order would show up wherever code compares or walks the collection's fields.
        expect(Object.keys(outOfOrder())).not.toContain("keyOrder");
    });

    it("keeps no order for a subclass whose all() gives a list", () => {
        class Listed extends Collection<string, number, "keyed"> {
            override all(): never {
                return Object.values(super.all()) as never;
            }
        }
        const collection = collect(
            new Listed(
                new Map([
                    [7, "a"],
                    [5, "b"],
                ]),
            ),
        );
        collection.pop();

        // JS-only: a list with a stored order would turn into a record on the first pop().
        expect(Array.isArray(collection.all())).toBe(true);
    });

    it("runs no getter named toJson on a plain object", () => {
        // Not enumerable, so the copy the collection takes of its items leaves it out.
        const items = Object.defineProperty({ a: 1 }, "toJson", {
            get: () => {
                throw new Error("toJson was read");
            },
        });

        // JS-only: a plain object models a PHP array, whose members are data and never a Jsonable's methods.
        expect(order(collect(items))).toStrictEqual({
            keys: ["a"],
            values: [1],
        });
    });

    it("reads a Jsonable's JSON once", () => {
        const operand = new CountingJsonable();
        collect(operand);

        // JS-only: the port decodes an operand in more than one helper, where Laravel has getArrayableItems() alone
        expect(operand.calls).toBe(1);
    });

    it("keeps an item under a symbol key in a copy of a collection", () => {
        // JS-only: PHP has no symbol key; copying the items must not lose what keys() leaves out.
        expect(collect(symbolBesideOrder()).all()).toStrictEqual({
            0: "a",
            2: "c",
            [marker]: "s",
        });
    });
});

describe("a subclass that assigns a list to its items", () => {
    class Users extends Collection<string, PropertyKey> {
        reset(names: string[]) {
            this.items = names;

            return this;
        }
    }

    /** The PHP list `['x', 'y', 'z']` in a collection that stored the order 2, 0, 1 for the items it had before. */
    const resetUsers = () => new Users(outOfOrder()).reset(["x", "y", "z"]);

    it("reads the list in its own order", () => {
        const users = resetUsers();

        // JS-only: PHP's array holds its own order, so assigning another one leaves nothing of the old order.
        expect([...users]).toStrictEqual(["x", "y", "z"]);
        expect(users.toJson()).toBe('["x","y","z"]');
        expect(order(users)).toStrictEqual({
            keys: [0, 1, 2],
            values: ["x", "y", "z"],
        });
    });

    it("keeps the order of the list when put() turns it into a record", () => {
        // JS-only: PHP's array holds its own order, so assigning another one leaves nothing of the old order.
        expect(order(resetUsers().put(9, "w"))).toStrictEqual({
            keys: [0, 1, 2, 9],
            values: ["x", "y", "z", "w"],
        });
    });

    it("drops the old order when prepend() turns an emptied list into a record", () => {
        const users = new Users(outOfOrder()).reset([]).prepend("w", "a");

        // JS-only: PHP's array holds its own order, so assigning another one leaves nothing of the old order.
        expect(order(users.put("b", "z"))).toStrictEqual({
            keys: ["a", "b"],
            values: ["w", "z"],
        });
    });

    it("copies and dumps the list in its own order when all() gives a record of it", () => {
        class Recorded extends Users {
            override all(): never {
                return { ...this.items } as never;
            }
        }
        const recorded = new Recorded(outOfOrder()).reset(["x", "y", "z"]);

        // JS-only: PHP's array holds its own order, so assigning another one leaves nothing of the old order.
        expect(logged(recorded)).toStrictEqual([[{ 0: "x", 1: "y", 2: "z" }]]);
        expect(order(collect(recorded))).toStrictEqual({
            keys: [0, 1, 2],
            values: ["x", "y", "z"],
        });
    });

    it("walks the items held at the start while the loop pushes one", () => {
        const users = resetUsers();
        const walked: string[] = [];

        for (const user of users) {
            walked.push(user);

            if (users.count() < 5) {
                users.push("late");
            }
        }

        // JS-only: PHP's foreach walks a copy of the array, where a JavaScript loop would see the pushed items.
        expect(walked).toStrictEqual(["x", "y", "z"]);
    });
});

describe("every method that takes an operand", () => {
    it.each(operandReaders)(
        "reads a collection from another copy of the package in its order with %s()",
        async (_, read) => {
            const copy = await loadAnotherCopy();
            const items = { 3: "b", 7: "a" };

            // JS-only: two copies of the package have two Collection classes, so instanceof fails between them.
            expect(copy.Collection).not.toBe(Collection);
            expect(read(copy.collect(items).sort())).toStrictEqual(
                read(collect(items).sort()),
            );
        },
    );

    it.each(operandReaders)(
        "calls jsonSerialize() once with %s()",
        (_, read) => {
            const operand = new Serializable(["a", "b"]);
            const jsonSerialize = vi.spyOn(operand, "jsonSerialize");
            read(operand);

            // JS-only: the port reads an operand in more than one helper, where Laravel has getArrayableItems() alone.
            expect(jsonSerialize).toHaveBeenCalledTimes(1);
        },
    );
});

describe("put", () => {
    it("adds a new integer key last", () => {
        // docs/php-parity/Collection/integer-key-order.json, "put-new"
        expect(order(outOfOrder().put(5, "z"))).toStrictEqual({
            keys: [2, 0, 1, 5],
            values: ["c", "a", "b", "z"],
        });
    });

    it("leaves an existing key in its place", () => {
        // docs/php-parity/Collection/integer-key-order.json, "put-existing"
        expect(order(outOfOrder().put(0, "A"))).toStrictEqual({
            keys: [2, 0, 1],
            values: ["c", "A", "b"],
        });
    });

    it("adds an integer key after a string key", () => {
        // docs/php-parity/Collection/integer-key-order.json, "put-integer-after-string"
        expect(order(collect({ x: "a" }).put(0, "b"))).toStrictEqual({
            keys: ["x", 0],
            values: ["a", "b"],
        });
    });

    it("equals a collection built with the same entries", () => {
        // JS-only: the write stores an order that the object holds too, which must not tell the two apart.
        expect(collect({ 1: "a" }).put(2, "b")).toEqual(
            collect({ 1: "a", 2: "b" }),
        );
    });

    it("adds a forgotten key last", () => {
        // docs/php-parity/Collection/integer-key-order.json, "forget-then-put"
        expect(order(outOfOrder().forget(0).put(0, "a"))).toStrictEqual({
            keys: [2, 1, 0],
            values: ["c", "b", "a"],
        });
    });

    it("adds a key deleted through all() last", () => {
        const collection = outOfOrder();
        Reflect.deleteProperty(collection.all(), 0);

        // JS-only: all() hands out the items themselves, where PHP hands out a copy.
        expect(order(collection.put(0, "a"))).toStrictEqual({
            keys: [2, 1, 0],
            values: ["c", "b", "a"],
        });
    });

    it("leaves a key written through all() at the end", () => {
        const collection: Numbers = collect<Record<string | number, number>>({
            a: 1,
        }).push(2);
        collection.all()["w"] = 3;

        // JS-only: put() does not look for keys all() added, as that would count every key on each write.
        expect(order(collection.put("q", 4))).toStrictEqual({
            keys: ["a", 0, "q", "w"],
            values: [1, 2, 4, 3],
        });
    });

    it("stores the key __proto__ as an own key beside integer keys", () => {
        const collection = collect(
            new Map<string | number, unknown>([
                [7, "a"],
                [5, "b"],
            ]),
        ).put("__proto__", { polluted: true });

        // JS-only: assigning this key would replace the items' prototype, and PHP has none.
        expect(order(collection)).toStrictEqual({
            keys: [7, 5, "__proto__"],
            values: ["a", "b", { polluted: true }],
        });
        expect(Object.getPrototypeOf(collection.all())).toBe(Object.prototype);
        expect("polluted" in {}).toBe(false);
    });

    it("writes over an item under the key __proto__ through an assignment", () => {
        const collection = collect<Record<string | number, number>>({ a: 1 });
        collection.put("__proto__", 2);
        const heard = ordersHeard(collection, (watched) =>
            watched.put("__proto__", 3),
        );

        // JS-only: an item of its own hides the setter that objects inherit under this name, so assigning it is safe.
        expect(heard).toStrictEqual([
            { keys: ["a", "__proto__"], values: [1, 3] },
        ]);
        expect(Object.getPrototypeOf(collection.all())).toBe(Object.prototype);
    });

    it("writes a new item under a name of Object.prototype through an assignment", () => {
        const collection = collect<Record<string | number, number>>({ a: 1 });
        const heard = ordersHeard(collection, (watched) =>
            watched.put("constructor", 2),
        );

        // JS-only: defining the key would pass by a proxy: a reactive one misses it, and a read-only one lets it in.
        expect(heard).toStrictEqual([
            { keys: ["a", "constructor"], values: [1, 2] },
        ]);
    });

    // JS-only: a reactive proxy, such as Vue's, hears an assignment but not Object.defineProperty().
    it.each(backings)(
        "writes a new item through an assignment on %s",
        (_, make) => {
            const before = order(make());
            const after = {
                keys: [...before.keys, 9],
                values: [...before.values, 3],
            };
            const heard = ordersHeard(make(), (watched) => watched.put(9, 3));

            expect(heard).toContainEqual(after);
            expect([before, after]).toEqual(expect.arrayContaining(heard));
        },
    );

    it.each(backings)(
        "leaves the order alone when the items of %s refuse a new one",
        (_, make) => {
            const collection = make();
            const refusing = new Proxy(collection, {
                get: (target, key, receiver) => {
                    const value: unknown = Reflect.get(target, key, receiver);

                    return key === "items"
                        ? new Proxy(value as object, { set: () => false })
                        : value;
                },
            });

            expect(() => refusing.put(9, 3)).toThrow(TypeError);
            collection.put(8, 4).all()[9] = 5;

            // JS-only: a refused key that stayed in the order would come before the 8, though it was written after it.
            expect(order(collection).keys.slice(-2)).toStrictEqual([8, 9]);
        },
    );

    it.each(backings)(
        "writes over an existing key through an assignment on %s",
        (_, make) => {
            const { keys, values } = order(make());
            const heard = ordersHeard(make(), (watched) =>
                watched.put(keys[0], 9),
            );

            // JS-only: a reactive proxy hears an assignment but not Object.defineProperty().
            expect(heard).toStrictEqual([
                { keys, values: [9, ...values.slice(1)] },
            ]);
        },
    );

    it("hands a subclass's constructor a plain object after it adds a text key", () => {
        class Spreading extends Collection<unknown, PropertyKey> {
            constructor(items?: Record<PropertyKey, unknown>) {
                super({ ...items });
            }
        }
        const kept = new Spreading({ a: 1 }).put("b", 2).filter(() => true);

        // JS-only: PHP has one array type; in JS, a constructor that spreads a Map loses every item.
        expect(kept.all()).toStrictEqual({ a: 1, b: 2 });
    });
});

describe("every method that takes an object with toArray()", () => {
    it.each(operandReaders)("calls toArray() once with %s()", (_, read) => {
        class Letters {
            toArray() {
                return ["a", "b"];
            }
        }
        const operand = new Letters();
        const toArray = vi.spyOn(operand, "toArray");
        read(operand);

        // JS-only: the port reads an operand in more than one helper, where Laravel has getArrayableItems() alone.
        expect(toArray).toHaveBeenCalledTimes(1);
    });
});

describe("push", () => {
    it("appends an integer key after a string key", () => {
        // docs/php-parity/Collection/integer-key-order.json, "push-after-string"
        expect(order(collect({ x: "a" }).push("b"))).toStrictEqual({
            keys: ["x", 0],
            values: ["a", "b"],
        });
    });

    it.each<[string, (collection: Numbers) => unknown]>([
        ["push", (collection) => collection.push(4)],
        ["add", (collection) => collection.add(4)],
    ])("appends after a key written through all() with %s()", (_, append) => {
        const collection = numbersOutOfOrder();
        collection.all()["w"] = 3;
        append(collection);

        // JS-only: all() hands out the items themselves, so a key can arrive that the stored order does not know.
        expect(order(collection)).toStrictEqual({
            keys: [7, 5, "w", 8],
            values: [1, 2, 3, 4],
        });
        expect(collection.pop()).toBe(4);
    });

    it("appends after a key deleted and written again through all()", () => {
        const collection = numbersOutOfOrder();
        Reflect.deleteProperty(collection.all(), 7);
        collection.all()[7] = 3;
        collection.push(4);

        // JS-only: the stored order hears neither edit made through all(), so the key keeps its place.
        expect(order(collection)).toStrictEqual({
            keys: [7, 5, 8],
            values: [3, 2, 4],
        });
        expect(collection.pop()).toBe(4);
    });

    it("counts the items that values() lists past the highest safe integer key", () => {
        const collection = Collection.fromJson(
            '{"9007199254740991":"a","1":"b"}',
        );
        collection.push("c");
        collection.push("d");

        // JS-only: the second push reuses the first one's key, as a number cannot hold the next one; PHP's int can.
        expect(collection.values().all()).toHaveLength(collection.count());
    });

    it("lists the keys once for many values past the highest safe integer key", () => {
        const collection = Collection.fromJson(
            '{"9007199254740991":"a","b":1}',
        );
        const keys = vi.spyOn(Object, "keys");
        collection.push(...Array.from({ length: 100 }, (_, index) => index));
        const scans = keys.mock.calls.length;
        keys.mockRestore();

        // JS-only: a number cannot hold the next key, and a search for one per value would take quadratic time.
        expect(scans).toBeLessThan(10);
    });

    it.each(backings)("appends through an assignment on %s", (_, make) => {
        const before = order(make());
        const next = before.keys.includes(7) ? 8 : 0;
        const after = {
            keys: [...before.keys, next],
            values: [...before.values, 3],
        };
        const heard = ordersHeard(make(), (watched) => watched.push(3));

        // JS-only: a reactive proxy hears an assignment but not Object.defineProperty().
        expect(heard).toContainEqual(after);
        expect([before, after]).toEqual(expect.arrayContaining(heard));
    });

    it("keeps the items that a listener appends between two of its writes", () => {
        const collection = collect<Record<string | number, string>>({ k: "x" });
        let heard = false;
        const watched = watch(collection, () => {
            if (!heard) {
                heard = true;
                watched.push("L", "M");
            }
        });
        watched.push("a", "b");

        // JS-only: a reactive proxy runs a listener between the writes, which PHP's array has no way to do.
        expect(order(collection)).toStrictEqual({
            keys: ["k", 0, 1, 2, 3],
            values: ["x", "a", "L", "M", "b"],
        });
    });
});

describe("offsetSet", () => {
    it.each(backings)("writes through an assignment on %s", (_, make) => {
        const before = order(make());
        const after = {
            keys: [...before.keys, 9],
            values: [...before.values, 3],
        };
        const heard = ordersHeard(make(), (watched) => watched.offsetSet(9, 3));

        // JS-only: a reactive proxy hears an assignment but not Object.defineProperty().
        expect(heard).toContainEqual(after);
        expect([before, after]).toEqual(expect.arrayContaining(heard));
    });
});

describe("every method that looks up one key", () => {
    it.each(
        lookups.flatMap(([name, look]) =>
            keyWrites.map(
                ([write, key, run]) => [name, write, look, key, run] as const,
            ),
        ),
    )("lets a view that calls %s() hear %s", (_, _write, look, key, run) => {
        const plain = numbersOutOfOrder();
        const before = look(plain, key);
        run(plain);
        const answers = viewAnswers(
            numbersOutOfOrder(),
            (watched) => look(watched, key),
            run,
        );

        // JS-only: PHP has no reactive proxy, whose view stays as it is when the write touches nothing it asked for.
        expect(answers).toStrictEqual([before, look(plain, key)]);
        expect(answers[0]).not.toBe(answers[1]);
    });

    it.each<[string, (collection: Numbers, key: number) => unknown]>([
        ["forget", (collection, key) => collection.forget(key)],
        ["offsetUnset", (collection, key) => collection.offsetUnset(key)],
    ])("does not let %s() depend on the key it removes", (_, remove) => {
        const answers = viewAnswers(
            numbersOutOfOrder(),
            (watched) => remove(watched, 5),
            (watched) => watched.put(5, 2),
        );

        // JS-only: a reactive effect that only removes a key would run again, and remove an item put back under it.
        expect(answers).toHaveLength(1);
    });

    it.each(["toString", "constructor", "__proto__"])(
        "misses %s, which a plain object inherits",
        (name) => {
            const record = collect<Record<string, number>>({ a: 1 });

            // JS-only: PHP's array inherits no key.
            expect(record.has(name)).toBe(false);
            expect(record.hasAny(name)).toBe(false);
            expect(record.get(name, "none")).toBe("none");
            expect(record.offsetExists(name)).toBe(false);
            expect(record.offsetGet(name)).toBeUndefined();
        },
    );
});

describe("every method that writes one item at a time", () => {
    it.each(inheritedNames)(
        "stores a name that Object.prototype holds as read-only with %s()",
        (_, write, expected) => {
            // JS-only: PHP has no prototype. A frozen Object.prototype makes each of its names read-only like this.
            expect(withReadOnlyPrototype(write)).toStrictEqual(expected);
        },
    );
});

describe("all", () => {
    it("reads a key written through it last", () => {
        const collection = collect(
            new Map([
                [7, "a"],
                [5, "b"],
            ]),
        );
        collection.all()[1] = "z";

        // JS-only: all() hands out the items themselves, where PHP hands out a copy.
        expect(order(collection)).toStrictEqual({
            keys: [7, 5, 1],
            values: ["a", "b", "z"],
        });
    });

    it("drops a key deleted through it", () => {
        const collection = outOfOrder();
        Reflect.deleteProperty(collection.all(), 0);

        // JS-only: all() hands out the items themselves, where PHP hands out a copy.
        expect(order(collection)).toStrictEqual({
            keys: [2, 1],
            values: ["c", "b"],
        });
    });

    it("reads one key written and another deleted through it", () => {
        const collection = outOfOrder();
        Reflect.deleteProperty(collection.all(), 2);
        collection.all()[9] = "z";

        // JS-only: the number of keys is unchanged here, so counting them would miss both edits.
        expect(order(collection)).toStrictEqual({
            keys: [0, 1, 9],
            values: ["a", "b", "z"],
        });
    });
});

describe("forget", () => {
    it("drops the old place of the key it removes", () => {
        const collection = outOfOrder().forget(0);
        Reflect.set(collection.all(), 0, "a");

        // JS-only: all() hands out the items themselves, where PHP hands out a copy.
        expect(order(collection)).toStrictEqual({
            keys: [2, 1, 0],
            values: ["c", "b", "a"],
        });
    });
});

describe("pull", () => {
    it("keeps the order of the keys that stay", () => {
        const collection = outOfOrder();

        // docs/php-parity/Collection/integer-key-order.json, "pull-keys"
        expect(collection.pull(0)).toBe("a");
        expect(order(collection)).toStrictEqual({
            keys: [2, 1],
            values: ["c", "b"],
        });
    });
});

describe("pop", () => {
    it("removes the last item, not the highest key", () => {
        const collection = outOfOrder();

        // docs/php-parity/Collection/integer-key-order.json, "pop-keys"
        expect(collection.pop()).toBe("b");
        expect(order(collection)).toStrictEqual({
            keys: [2, 0],
            values: ["c", "a"],
        });
    });

    it("lets a listener hear only the new order", () => {
        const heard = ordersHeard(numbersOutOfOrder(), (watched) =>
            watched.pop(),
        );

        // JS-only: a reactive proxy hears each assignment, so the order must be right by the first one.
        expect(heard).toStrictEqual([{ keys: [7], values: [1] }]);
    });

    it("keeps an item under a symbol key", () => {
        const collection = symbolBesideOrder();
        collection.pop();

        // JS-only: PHP has no symbol key; replacing the items must not lose what keys() leaves out.
        expect(collection.all()).toStrictEqual({ 2: "c", [marker]: "s" });
    });

    it("removes one item without rebuilding the others", () => {
        const collection = outOfOrder();
        const held = collection.all();
        collection.pop();

        // JS-only: a rebuild on every call would make a loop that empties a large collection block the page.
        expect(collection.all()).toBe(held);
    });

    it("keeps the place of an item that a listener puts back", () => {
        const collection = numbersOutOfOrder();
        let heard = false;
        const watched = watch(collection, () => {
            if (!heard) {
                heard = true;
                collection.put(5, 2);
            }
        });
        watched.pop();

        // JS-only: a reactive proxy can run a listener while the item is removed, which PHP's array has no way to do.
        expect(order(collection.put(9, 3))).toStrictEqual({
            keys: [7, 5, 9],
            values: [1, 2, 3],
        });
    });

    it("removes an undefined last item and gives null for it", () => {
        const collection = collect(
            new Map([
                [2, "c"],
                [0, undefined],
            ]),
        );

        // JS-only: PHP has no undefined, and pop() on a list gives null for it too.
        expect(collection.pop()).toBeNull();
        expect(order(collection)).toStrictEqual({ keys: [2], values: ["c"] });
    });

    it("gives null once every key is forgotten", () => {
        // JS-only: the stored order is still there when its last key goes, so pop() reads an empty one.
        expect(outOfOrder().forget([0, 1, 2]).pop()).toBeNull();
    });
});

describe("shift", () => {
    it("removes the first item, not the lowest key", () => {
        const collection = outOfOrder();

        // docs/php-parity/Collection/integer-key-order.json, "shift-keys"
        expect(collection.shift()).toBe("c");
        expect(order(collection)).toStrictEqual({
            keys: [0, 1],
            values: ["a", "b"],
        });
    });

    it("lets a listener hear only the new order", () => {
        const heard = ordersHeard(numbersOutOfOrder(), (watched) =>
            watched.shift(),
        );

        // JS-only: a reactive proxy hears each assignment, so the order must be right by the first one.
        expect(heard).toStrictEqual([{ keys: [0], values: [2] }]);
    });

    it("keeps a renumbered key after a string key", () => {
        const collection = collect({ x: "a", y: "b", "-1": "c" });
        collection.shift();

        // JS-only: the object holds this order until -1 becomes 0, which it would list first.
        expect(order(collection)).toStrictEqual({
            keys: ["y", 0],
            values: ["b", "c"],
        });
    });
});

describe("splice", () => {
    it("cuts by position in the stored order", () => {
        const collection = outOfOrder();

        // docs/php-parity/Collection/integer-key-order.json, "splice-keys"
        expect(order(collection.splice(1, 1))).toStrictEqual({
            keys: [0],
            values: ["a"],
        });
        expect(order(collection)).toStrictEqual({
            keys: [0, 1],
            values: ["c", "b"],
        });
    });

    it("reads a Jsonable in the order its JSON lists the keys", () => {
        const collection = collect(["x", "y"]);
        collection.splice(1, 0, new JsonableOutOfOrder());

        // docs/php-parity/Collection/integer-key-order.json, "jsonable-splice"
        expect(collection.all()).toStrictEqual(["x", "c", "a", "y"]);
    });

    it("keeps an item under a symbol key", () => {
        const collection = symbolBesideOrder();
        collection.splice(0, 1);

        // JS-only: PHP has no symbol key; replacing the items must not lose what keys() leaves out.
        expect(collection.all()).toStrictEqual({ 0: "a", [marker]: "s" });
    });
});

describe("prepend", () => {
    it("renumbers the keys in the stored order", () => {
        // docs/php-parity/Collection/integer-key-order.json, "prepend-keys"
        expect(order(outOfOrder().prepend("z"))).toStrictEqual({
            keys: [0, 1, 2, 3],
            values: ["z", "c", "a", "b"],
        });
    });

    it("lets a listener hear only the new order", () => {
        const heard = ordersHeard(numbersOutOfOrder(), (watched) =>
            watched.prepend(3, 6),
        );

        // JS-only: a reactive proxy hears each assignment, so the order must be right by the first one.
        expect(heard).toStrictEqual([{ keys: [6, 7, 5], values: [3, 1, 2] }]);
    });

    it("puts a given key first and keeps the others", () => {
        // docs/php-parity/Collection/integer-key-order.json, "prepend-with-key"
        expect(order(outOfOrder().prepend("z", 5))).toStrictEqual({
            keys: [5, 2, 0, 1],
            values: ["z", "c", "a", "b"],
        });
    });

    it("keeps an item under a symbol key beside a given key", () => {
        // JS-only: PHP has no symbol key; replacing the items must not lose what keys() leaves out.
        expect(symbolBesideOrder().prepend("z", 5).all()).toStrictEqual({
            0: "a",
            2: "c",
            5: "z",
            [marker]: "s",
        });
    });

    it("keeps a renumbered key after a string key", () => {
        // JS-only: the object holds this order until -1 becomes 1, which it would list first.
        expect(
            order(collect({ x: "a", "-1": "b" }).prepend("z")),
        ).toStrictEqual({ keys: [0, "x", 1], values: ["z", "a", "b"] });
    });

    it("changes nothing through a read-only proxy", () => {
        const collection = numbersOutOfOrder();
        new Proxy(collection, { set: () => true }).prepend(3);

        // JS-only: a read-only proxy, such as Vue's, refuses the new items, so the order must not change either.
        expect(order(collection)).toStrictEqual({
            keys: [7, 5],
            values: [1, 2],
        });
    });

    it("stores no first order when a read-only proxy refuses the items", () => {
        const collection = collect<Record<string | number, number>>({
            3: 1,
            7: 2,
        });
        new Proxy(collection, { set: () => true }).prepend(9, 7);

        // JS-only: a read-only proxy, such as Vue's, refuses the new items, so their order must not stay behind.
        expect(order(collection)).toStrictEqual({
            keys: [3, 7],
            values: [1, 2],
        });
    });

    it("changes nothing through a proxy that makes a write throw", () => {
        const collection = numbersOutOfOrder();
        const readOnly = new Proxy(collection, { set: () => false });

        // JS-only: strict mode throws when a proxy refuses a write, and the order must not change then either.
        expect(() => readOnly.prepend(3)).toThrow(TypeError);
        expect(order(collection)).toStrictEqual({
            keys: [7, 5],
            values: [1, 2],
        });
    });

    it("keeps an order that later writes can use, through a proxy that wraps the set", () => {
        const collection = numbersOutOfOrder();
        const ignoreWrites = (keys: ReadonlySet<unknown>) =>
            new Proxy(keys, {
                get: (set, name) => {
                    const member: unknown = Reflect.get(set, name, set);

                    if (name === "add" || name === "delete") {
                        return () => set;
                    }

                    return typeof member === "function"
                        ? member.bind(set)
                        : member;
                },
            });
        const readOnly = new Proxy(collection, {
            get: (target, name, receiver) => {
                const value: unknown = Reflect.get(target, name, receiver);

                return value instanceof Set ? ignoreWrites(value) : value;
            },
            set: () => true,
        });
        readOnly.prepend(3);
        collection.put(9, 4).put(8, 5);

        // JS-only: Vue's readonly() wraps the set it hands out, so storing that set again would refuse every new key.
        expect(collection.keys().all()).toStrictEqual([7, 5, 9, 8]);
    });
});

describe("unshift", () => {
    it("keeps a renumbered key after a string key", () => {
        // JS-only: the object holds this order until -1 becomes 1, which it would list first.
        expect(
            order(collect({ x: "a", "-1": "b" }).unshift("z")),
        ).toStrictEqual({ keys: [0, "x", 1], values: ["z", "a", "b"] });
    });
});

describe("concat", () => {
    it("keeps an item under a symbol key", () => {
        // JS-only: PHP has no symbol key; copying the items must not lose what keys() leaves out.
        expect(symbolBesideOrder().concat(["z"]).all()).toStrictEqual({
            0: "a",
            2: "c",
            3: "z",
            [marker]: "s",
        });
    });
});

describe("pad", () => {
    it("pads on the right in the stored order", () => {
        // docs/php-parity/Collection/integer-key-order.json, "pad-right"
        expect(order(outOfOrder().pad(5, "z"))).toStrictEqual({
            keys: [0, 1, 2, 3, 4],
            values: ["c", "a", "b", "z", "z"],
        });
    });

    it("pads on the left in the stored order", () => {
        // docs/php-parity/Collection/integer-key-order.json, "pad-left"
        expect(order(outOfOrder().pad(-5, "z"))).toStrictEqual({
            keys: [0, 1, 2, 3, 4],
            values: ["z", "z", "c", "a", "b"],
        });
    });

    it("appends the padding after a string key", () => {
        // docs/php-parity/Collection/pad.json, "pad-negative-int-key"
        expect(
            order(
                collect(
                    new Map<string | number, string | number>([
                        [-1, "a"],
                        ["x", "b"],
                    ]),
                ).pad(4, 0),
            ),
        ).toStrictEqual({ keys: [0, "x", 1, 2], values: ["a", "b", 0, 0] });
    });

    it("keeps an item under a symbol key when there is nothing to pad", () => {
        const marker = Symbol("marker");
        const collection = collect(
            new Map<symbol | number, string>([
                [2, "c"],
                [marker, "s"],
            ]),
        );

        // JS-only: PHP has no symbol key, and array_pad() hands back an array that is long enough untouched.
        expect(collection.pad(1, "z").all()).toStrictEqual({
            2: "c",
            [marker]: "s",
        });
    });
});

describe("transform", () => {
    it("keeps the stored order", () => {
        const collection = outOfOrder().transform((value) =>
            value.toUpperCase(),
        );

        // docs/php-parity/Collection/integer-key-order.json, "transform-keys"
        expect(order(collection)).toStrictEqual({
            keys: [2, 0, 1],
            values: ["C", "A", "B"],
        });
    });

    it("runs a subclass's own map() over a stored order", () => {
        class Trimming extends Collection<string, number, "keyed"> {
            override map<TMapValue>(
                callback: (value: string, key: number) => TMapValue,
            ) {
                return super.map(
                    (value, key) =>
                        String(callback(value, key)).trim() as TMapValue,
                );
            }
        }
        const sorted = new Trimming({ 5: "b", 9: "a" }).sort();

        // docs/php-parity/Collection/integer-key-order.json, "transform-subclass-map"
        expect(order(sorted.transform((value) => `${value} `))).toStrictEqual({
            keys: [9, 5],
            values: ["a", "b"],
        });
    });

    it("drops an item that a subclass's all() hides", () => {
        const collection = hidingOutOfOrder().transform((value) => value);

        // docs/php-parity/Collection/integer-key-order.json, "transform-subclass-hiding"
        expect(iterated(collection)).toStrictEqual({
            keys: [2, 1],
            values: ["c", "b"],
        });
        // docs/php-parity/Collection/integer-key-order.json, "transform-subclass-hiding-put-back"
        expect(iterated(collection.put(0, "z"))).toStrictEqual({
            keys: [2, 1, 0],
            values: ["c", "b", "z"],
        });
    });

    it("drops the old place of the item that a subclass's all() hides", () => {
        const copy = collect(hidingOutOfOrder().transform((value) => value));
        copy.all()[0] = "z";

        // JS-only: all() hands out the items themselves, where PHP hands out a copy.
        expect(order(copy)).toStrictEqual({
            keys: [2, 1, 0],
            values: ["c", "b", "z"],
        });
    });

    it("keeps an item that a subclass's all() adds after the others", () => {
        const collection = editingOutOfOrder().transform((value) => value);

        // docs/php-parity/Collection/integer-key-order.json, "transform-subclass-editing"
        expect(iterated(collection.put(1, "q"))).toStrictEqual({
            keys: [2, 0, 9, 1],
            values: ["C", "a", "z", "q"],
        });
    });

    it("keeps the order when a subclass's map() changes the items in place", () => {
        class InPlace extends Collection<string, number, "keyed"> {
            override map(callback: (value: string, key: number) => unknown) {
                for (const [key, value] of this.orderedEntries() ?? []) {
                    this.put(key, callback(value, key) as string);
                }

                return this as never;
            }
        }
        const collection = new InPlace(outOfOrder()).transform((value) =>
            value.toUpperCase(),
        );

        // JS-only: the order is stored beside the items, and both sides share it here; PHP's array holds its own.
        expect(order(collection.put(9, "Z"))).toStrictEqual({
            keys: [2, 0, 1, 9],
            values: ["C", "A", "B", "Z"],
        });
    });

    it.each<[string, () => Collection<string, number, "keyed">]>([
        ["a stored order", outOfOrder],
        ["no stored order", () => collect(new Map([[3, "c"]]))],
    ])(
        "leaves a collection that a subclass's map() keeps alone, with %s",
        (_, make) => {
            const kept = make();
            const before = order(kept);

            class Remembering extends Collection<string, number, "keyed"> {
                override map() {
                    return kept as never;
                }
            }
            new Remembering({ 5: "x" }).transform(String).put(9, "z").pull(2);

            // JS-only: all() hands out the items themselves, where PHP hands out a copy.
            expect(order(kept)).toStrictEqual(before);
        },
    );

    it("reads what a subclass's map() gives from another copy of the package in its order", async () => {
        const copy = await loadAnotherCopy();

        class Foreign extends Collection<string, number, "keyed"> {
            override map() {
                return copy.collect({ 3: "b", 7: "a" }).sort() as never;
            }
        }

        // JS-only: two copies of the package have two Collection classes, so instanceof fails between them.
        expect(
            order(new Foreign({ 1: "x" }).transform(String).put(0, "z")),
        ).toStrictEqual({ keys: [7, 3, 0], values: ["a", "b", "z"] });
    });

    it("reads a Map from the all() of what a subclass's map() gives", () => {
        class Foreign extends Collection<string, number, "keyed"> {
            override map() {
                return {
                    all: () =>
                        new Map([
                            ["7", "a"],
                            ["3", "b"],
                        ]),
                } as never;
            }
        }

        // JS-only: a Map stands for a PHP array, which casts these keys to integers.
        expect(
            order(new Foreign({ 1: "x" }).transform(String).put(0, "z")),
        ).toStrictEqual({ keys: [7, 3, 0], values: ["a", "b", "z"] });
    });

    it("lets a listener hear only the new order after its callback moved a key", () => {
        const collection = collect<Record<string | number, number>>({
            5: 2,
            7: 1,
        });
        const heard = ordersHeard(collection, (watched) =>
            watched.transform((value, key) => {
                if (key === 5) {
                    collection.forget(5).put(5, value);
                }

                return value * 10;
            }),
        );

        // JS-only: a reactive proxy hears each assignment, so the order must be right by the first one.
        expect(heard).toStrictEqual([{ keys: [5, 7], values: [20, 10] }]);
    });

    it("leaves a list without the order of keys its callback wrote", () => {
        const collection = collect(["a", "b"]);
        collection.transform((value) => {
            collection.put("x", "x").put(9, "z");

            return value.toUpperCase();
        });
        collection.pop();

        // JS-only: a list with a stored order would turn into a record on the first pop().
        expect(collection.all()).toStrictEqual(["A"]);
    });

    it.each(puttingBack)(
        "keeps only its callback's edits through a read-only proxy on %s",
        (_, make, forgotten, expected) => {
            const collection = make();
            new Proxy(collection, { set: () => true }).transform(
                (value, key) => {
                    if (key === forgotten) {
                        collection.forget(key).put(key, value);
                    }

                    return value * 10;
                },
            );

            // JS-only: a read-only proxy, such as Vue's, refuses the new items, so their order must not stay behind.
            expect(order(collection)).toStrictEqual(expected);
        },
    );

    it.each(puttingBack)(
        "keeps only its callback's edits through a proxy that makes a write throw on %s",
        (_, make, forgotten, expected) => {
            const collection = make();
            const readOnly = new Proxy(collection, { set: () => false });

            // JS-only: strict mode throws when a proxy refuses a write, and the order must not change then either.
            expect(() =>
                readOnly.transform((value, key) => {
                    if (key === forgotten) {
                        collection.forget(key).put(key, value);
                    }

                    return value * 10;
                }),
            ).toThrow(TypeError);
            expect(order(collection)).toStrictEqual(expected);
        },
    );

    it.each<[string, () => Marked, Record<number, string>]>([
        ["a stored order", symbolBesideOrder, { 0: "a", 2: "c" }],
        ["no stored order", symbolBesideObject, { 0: "a" }],
    ])("leaves out an item under a symbol key with %s", (_, make, expected) => {
        // JS-only: PHP has no symbol key; map() leaves such an item out as well.
        expect(
            make()
                .transform((value) => value)
                .all(),
        ).toStrictEqual(expected);
    });
});

type OutOfOrder = ReturnType<typeof outOfOrder>;

describe("every method that keeps items", () => {
    it.each<[string, (items: OutOfOrder) => unknown, unknown[], unknown[]]>([
        // docs/php-parity/Collection/integer-key-order.json, "table-flip"
        ["flip", (items) => order(items.flip()), ["c", "a", "b"], [2, 0, 1]],
        // docs/php-parity/Collection/integer-key-order.json, "table-keyBy"
        [
            "keyBy",
            (items) => order(items.keyBy((_value, key) => key)),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-merge"
        [
            "merge",
            (items) => order(items.merge([])),
            [0, 1, 2],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-replace"
        [
            "replace",
            (items) => order(items.replace([])),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-skip"
        ["skip", (items) => order(items.skip(0)), [2, 0, 1], ["c", "a", "b"]],
        // docs/php-parity/Collection/integer-key-order.json, "table-slice"
        ["slice", (items) => order(items.slice(0)), [2, 0, 1], ["c", "a", "b"]],
        // docs/php-parity/Collection/integer-key-order.json, "table-take"
        ["take", (items) => order(items.take(3)), [2, 0, 1], ["c", "a", "b"]],
        // docs/php-parity/Collection/integer-key-order.json, "table-union"
        [
            "union",
            (items) => order(items.union([])),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-diff"
        ["diff", (items) => order(items.diff([])), [2, 0, 1], ["c", "a", "b"]],
        // docs/php-parity/Collection/integer-key-order.json, "table-diffKeys"
        [
            "diffKeys",
            (items) => order(items.diffKeys([])),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-except"
        [
            "except",
            (items) => order(items.except([])),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-filter"
        [
            "filter",
            (items) => order(items.filter(() => true)),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-groupBy"
        [
            "groupBy",
            (items) => order(items.groupBy(() => "g", true).firstOrFail()),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-intersect"
        [
            "intersect",
            (items) => order(items.intersect(["a", "b", "c"])),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-intersectByKeys"
        [
            "intersectByKeys",
            (items) => order(items.intersectByKeys({ 0: 1, 1: 1, 2: 1 })),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-map"
        [
            "map",
            (items) => order(items.map((value) => value)),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-only"
        [
            "only",
            (items) => order(items.only([0, 1, 2])),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-partition"
        [
            "partition",
            (items) => order(items.partition(() => true).firstOrFail()),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-reject"
        [
            "reject",
            (items) => order(items.reject(() => false)),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-takeWhile"
        [
            "takeWhile",
            (items) => order(items.takeWhile(() => true)),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-unique"
        [
            "unique",
            (items) => order(items.unique()),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
        // docs/php-parity/Collection/integer-key-order.json, "table-whereNotNull"
        [
            "whereNotNull",
            (items) => order(items.whereNotNull()),
            [2, 0, 1],
            ["c", "a", "b"],
        ],
    ])("%s() keeps them in the order they are held", (_, run, keys, values) => {
        expect(run(outOfOrder())).toStrictEqual({ keys, values });
    });

    it.each<
        [string, (items: Hiding) => Collection<string, number, CollectionShape>]
    >([
        // docs/php-parity/Collection/integer-key-order.json, "map-subclass-hiding"
        ["map", (items) => items.map((value) => value)],
        // docs/php-parity/Collection/integer-key-order.json, "filter-subclass-hiding"
        ["filter", (items) => items.filter(() => true)],
        // docs/php-parity/Collection/integer-key-order.json, "diff-subclass-hiding"
        ["diff", (items) => items.diff([])],
        // docs/php-parity/Collection/integer-key-order.json, "takeWhile-subclass-hiding"
        ["takeWhile", (items) => items.takeWhile(() => true)],
    ])("%s() reads the items, not what a subclass's all() lists", (_, run) => {
        const kept = run(hidingOutOfOrder());

        // The result is of the same class, so its lists are iterated: all() would hide their first item.
        expect({
            keys: [...kept.keys()],
            values: [...kept.values()],
        }).toStrictEqual({
            keys: [2, 0, 1],
            values: ["c", "a", "b"],
        });
    });
});

/** A callback that edits the collection it walks, then returns the value: truthy, and unlike the others. */
type Edit = (value: string, key: number) => string;

/** Every kind of walk that hands its callback each item and keeps all of them for `Edit`. */
const walks: Array<[string, (items: OutOfOrder, edit: Edit) => unknown]> = [
    // docs/php-parity/Collection/integer-key-order.json, "takeWhile-while-forgetting", "takeWhile-while-putting-back"
    ["takeWhile", (items, edit) => order(items.takeWhile(edit))],
    // docs/php-parity/Collection/integer-key-order.json, "skipUntil-while-forgetting", "skipUntil-while-putting-back"
    ["skipUntil", (items, edit) => order(items.skipUntil(edit))],
    // docs/php-parity/Collection/integer-key-order.json, "partition-while-forgetting", "partition-while-putting-back"
    ["partition", (items, edit) => order(items.partition(edit).firstOrFail())],
    // docs/php-parity/Collection/integer-key-order.json, "unique-while-forgetting", "unique-while-putting-back"
    ["unique", (items, edit) => order(items.unique(edit))],
    // docs/php-parity/Collection/integer-key-order.json, "filter-while-forgetting", "filter-while-putting-back"
    ["filter", (items, edit) => order(items.filter(edit))],
    // docs/php-parity/Collection/integer-key-order.json, "map-while-forgetting", "map-while-putting-back"
    ["map", (items, edit) => order(items.map(edit))],
];

/** Those walks, and others whose callback has to answer otherwise, or skips an item, for every item to stay. */
const walksPuttingBack: typeof walks = [
    ...walks,
    [
        "skipWhile",
        // docs/php-parity/Collection/integer-key-order.json, "skipWhile-while-putting-back"
        (items, edit) =>
            order(items.skipWhile((value, key) => edit(value, key) === "")),
    ],
    [
        "takeUntil",
        // docs/php-parity/Collection/integer-key-order.json, "takeUntil-while-putting-back"
        (items, edit) =>
            order(items.takeUntil((value, key) => edit(value, key) === "")),
    ],
    [
        "diffUsing",
        // docs/php-parity/Collection/integer-key-order.json, "diffUsing-while-putting-back"
        (items, edit) =>
            order(
                items.diffUsing(["z"], (a, b) => edit(a, 5).localeCompare(b)),
            ),
    ],
    [
        "intersectUsing",
        // docs/php-parity/Collection/integer-key-order.json, "intersectUsing-while-putting-back"
        (items, edit) =>
            order(
                items.intersectUsing(["a", "b", "c"], (a, b) =>
                    edit(a, 5).localeCompare(b),
                ),
            ),
    ],
    [
        "diffAssocUsing",
        // docs/php-parity/Collection/integer-key-order.json, "diffAssocUsing-while-putting-back"
        (items, edit) =>
            order(
                items.diffAssocUsing({ 1: "a" }, (a, b) => {
                    edit("", 5);

                    return a - b;
                }),
            ),
    ],
    [
        "diffKeysUsing",
        // docs/php-parity/Collection/integer-key-order.json, "diffKeysUsing-while-putting-back"
        (items, edit) =>
            order(
                items.diffKeysUsing({ 1: "a" }, (a, b) => {
                    edit("", 5);

                    return a - b;
                }),
            ),
    ],
    [
        "intersectAssocUsing",
        // docs/php-parity/Collection/integer-key-order.json, "intersectAssocUsing-while-putting-back"
        (items, edit) =>
            order(
                items.intersectAssocUsing(
                    { 5: "a", 7: "b", 9: "c" },
                    (a, b) => {
                        edit("", 5);

                        return a - b;
                    },
                ),
            ),
    ],
    [
        "chunkWhile",
        // docs/php-parity/Collection/integer-key-order.json, "chunkWhile-while-putting-back"
        (items, edit) => order(items.chunkWhile(edit).firstOrFail()),
    ],
    [
        "chunkBy",
        // docs/php-parity/Collection/integer-key-order.json, "chunkBy-while-putting-back"
        (items, edit) =>
            order(
                items
                    .chunkBy((value, key) => edit(value, key) !== "")
                    .firstOrFail(),
            ),
    ],
];

describe("every callback that edits the collection it walks", () => {
    it.each(walks)(
        "leaves %s() the order of the items it forgets",
        (_, walk) => {
            const items = outOfOrder();

            expect(
                walk(items, (value, key) => {
                    items.forget(key);

                    return value;
                }),
            ).toStrictEqual({ keys: [2, 0, 1], values: ["c", "a", "b"] });
        },
    );

    it.each(walksPuttingBack)(
        "leaves %s() the place of an item it forgets and puts back",
        (_, walk) => {
            const items = collect(
                new Map([
                    [5, "a"],
                    [7, "b"],
                    [9, "c"],
                ]),
            );

            expect(
                walk(items, (value) => {
                    items.forget(5).put(5, "a");

                    return value;
                }),
            ).toStrictEqual({ keys: [5, 7, 9], values: ["a", "b", "c"] });
        },
    );
});

describe("map", () => {
    it("keeps empty values in their place", () => {
        const items = collect(
            new Map<number, unknown>([
                [2, null],
                [0, false],
                [1, 0],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "map-empty-values"
        expect(order(items.map((value) => value))).toStrictEqual({
            keys: [2, 0, 1],
            values: [null, false, 0],
        });
    });

    it("keeps undefined in its place", () => {
        const items = collect(
            new Map<number, unknown>([
                [2, undefined],
                [0, null],
                [1, 0],
            ]),
        );

        // JS-only: PHP has no undefined; a key that holds it is still a key the collection has.
        expect(order(items.map((value) => value))).toStrictEqual({
            keys: [2, 0, 1],
            values: [undefined, null, 0],
        });
    });
});

describe("values", () => {
    it("keeps empty values in their place", () => {
        const items = collect(
            new Map<number, unknown>([
                [2, null],
                [0, false],
                [1, 0],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "values-empty-values"
        expect(order(items.values())).toStrictEqual({
            keys: [0, 1, 2],
            values: [null, false, 0],
        });
    });
});

describe("diff", () => {
    it.each(mapOperands)(
        "removes the items of the Map that %s() gives",
        (_, make) => {
            // JS-only: a Map stands for a PHP array, which is what the method gives in PHP.
            expect(
                collect(["a", "q"]).diff(make()).values().all(),
            ).toStrictEqual(["q"]);
        },
    );

    it("keeps undefined in its place", () => {
        const items = collect(
            new Map<number, unknown>([
                [2, undefined],
                [0, null],
                [1, 0],
            ]),
        );

        // JS-only: PHP has no undefined; a key that holds it is still a key the collection has.
        expect(order(items.diff([0]))).toStrictEqual({
            keys: [2, 0],
            values: [undefined, null],
        });
    });

    it("reads a Jsonable's JSON once", () => {
        const operand = new CountingJsonable();
        collect(["a", "b"]).diff(operand);

        // JS-only: the port decodes an operand in more than one helper, where Laravel has getArrayableItems() alone
        expect(operand.calls).toBe(1);
    });
});

describe("filter", () => {
    it("drops the falsy items without a callback, and keeps the rest in order", () => {
        const items = collect(
            new Map<string | number, string | number>([
                ["x", 0],
                [2, "c"],
                ["y", "y"],
                [0, ""],
                [1, "b"],
            ]),
        );

        // docs/php-parity/Collection/filter.json, "filter-mixed-no-callback"
        expect(order(items.filter())).toStrictEqual({
            keys: [2, "y", 1],
            values: ["c", "y", "b"],
        });
    });
});

describe("pluck", () => {
    it("keeps the order in which the rows name their keys", () => {
        const rows = collect([
            { id: 2, v: "c" },
            { id: 0, v: "a" },
            { id: 1, v: "b" },
        ]);

        // docs/php-parity/Collection/integer-key-order.json, "table-pluck"
        expect(order(rows.pluck("v", "id"))).toStrictEqual({
            keys: [2, 0, 1],
            values: ["c", "a", "b"],
        });
    });
});

describe("partition", () => {
    it("keeps the order of both halves", () => {
        const [passed, failed] = outOfOrder().partition(
            (value) => value === "b",
        );

        // docs/php-parity/Collection/integer-key-order.json, "partition-halves"
        expect([order(passed), order(failed)]).toStrictEqual([
            { keys: [1], values: ["b"] },
            { keys: [2, 0], values: ["c", "a"] },
        ]);
    });
});

describe("unique", () => {
    it.each<[string, (rows: Rows) => unknown]>([
        // docs/php-parity/Collection/integer-key-order.json, "unique-key"
        ["a key", (rows) => order(rows.unique("id"))],
        // docs/php-parity/Collection/integer-key-order.json, "unique-callback"
        ["a callback", (rows) => order(rows.unique((row) => row.id))],
        // docs/php-parity/Collection/integer-key-order.json, "uniqueStrict-key"
        ["a key, strictly", (rows) => order(rows.uniqueStrict("id"))],
    ])("keeps the order of the first rows by %s", (_, run) => {
        expect(run(rowsOutOfOrder())).toStrictEqual({
            keys: [2, 0],
            values: [
                { id: 1, n: "c" },
                { id: 2, n: "a" },
            ],
        });
    });
});

describe("select", () => {
    it("keeps the order of the rows it cuts down", () => {
        // docs/php-parity/Collection/integer-key-order.json, "select-rows"
        expect(order(rowsOutOfOrder().select(["n"]))).toStrictEqual({
            keys: [2, 0, 1],
            values: [{ n: "c" }, { n: "a" }, { n: "b" }],
        });
    });

    it("keeps the order for a null key", () => {
        // docs/php-parity/Collection/integer-key-order.json, "select-null"
        expect(order(outOfOrder().select(null))).toStrictEqual({
            keys: [2, 0, 1],
            values: ["c", "a", "b"],
        });
    });
});

describe("random", () => {
    it("lists the values it draws in the order they are held", () => {
        // docs/php-parity/Collection/random.json, "C32-C-random-out-of-order-full-count"
        expect(outOfOrder().random(3).all()).toStrictEqual(["c", "a", "b"]);
    });

    it("keeps the keys it draws in the order they are held", () => {
        // docs/php-parity/Collection/integer-key-order.json, "random-all-with-keys"
        expect(order(outOfOrder().random(3, true))).toStrictEqual({
            keys: [2, 0, 1],
            values: ["c", "a", "b"],
        });
    });

    it("draws from the items held before a callback answers the count", () => {
        const items = collect(
            new Map([
                [5, "a"],
                [7, "b"],
                [9, "c"],
            ]),
        );
        const drawn = items.random((held) => {
            held.forget(5).put(5, "a");

            return 3;
        }, true);

        // docs/php-parity/Collection/integer-key-order.json, "random-count-putting-back"
        expect(order(drawn)).toStrictEqual({
            keys: [5, 7, 9],
            values: ["a", "b", "c"],
        });
    });

    it("lists the items it draws when their keys run from 0", () => {
        const items = collect<Record<number, string>>({}).put(0, "a");

        // JS-only: put() stores an order, which must not turn the list that random() declares into a record.
        expect(items.put(1, "b").random(2, true).all()).toStrictEqual([
            "a",
            "b",
        ]);
    });
});

describe("only", () => {
    it("keeps the order for a null key", () => {
        // docs/php-parity/Collection/integer-key-order.json, "only-null"
        expect(order(outOfOrder().only(null))).toStrictEqual({
            keys: [2, 0, 1],
            values: ["c", "a", "b"],
        });
    });

    it("finds an item under a symbol key beside a stored order", () => {
        // JS-only: PHP has no symbol key, and a stored order lists none, so the lookup must not depend on it.
        expect(symbolBesideOrder().only([marker, 2]).all()).toStrictEqual({
            2: "c",
            [marker]: "s",
        });
    });
});

describe("except", () => {
    it("keeps the order for a null key", () => {
        // docs/php-parity/Collection/integer-key-order.json, "except-null"
        expect(order(outOfOrder().except(null))).toStrictEqual({
            keys: [2, 0, 1],
            values: ["c", "a", "b"],
        });
    });

    it("keeps an item under a symbol key beside a stored order", () => {
        // JS-only: PHP has no symbol key; except() leaves out only the keys it is given.
        expect(symbolBesideOrder().except([0]).all()).toStrictEqual({
            2: "c",
            [marker]: "s",
        });
    });
});

describe("replace", () => {
    it("adds an operand's keys in the order the operand holds them", () => {
        // docs/php-parity/Collection/integer-key-order.json, "replace-operand"
        expect(order(collect({ 9: "z" }).replace(outOfOrder()))).toStrictEqual({
            keys: [9, 2, 0, 1],
            values: ["z", "c", "a", "b"],
        });
    });

    it("puts the keys the items had before those of an operand that pushes to them", () => {
        const items = collect<Record<string | number, string>>({
            x: "a",
            y: "b",
        });
        const operand = function* () {
            items.push("p");
            yield "q";
            yield "r";
        };

        // docs/php-parity/Collection/integer-key-order.json, "replace-while-pushing"
        expect(order(items.replace(operand()))).toStrictEqual({
            keys: ["x", "y", 0, 1],
            values: ["a", "b", "q", "r"],
        });
    });

    it.each<[string, (items: Collection<string, string | number>) => unknown]>([
        // docs/php-parity/Collection/integer-key-order.json, "replace-while-pushing-empty"
        ["pushes to them", (items) => items.push("p")],
        // docs/php-parity/Collection/integer-key-order.json, "replace-while-putting-back-empty"
        [
            "forgets one and puts it back",
            (items) => items.forget("x").put("x", "a"),
        ],
    ])("keeps the items as they were when an empty operand %s", (_, edit) => {
        const items = collect<Record<string | number, string>>({
            x: "a",
            y: "b",
        });
        const operand = function* () {
            edit(items);
            yield* [];
        };

        expect(order(items.replace(operand()))).toStrictEqual({
            keys: ["x", "y"],
            values: ["a", "b"],
        });
    });

    it.each(symbolMerges)(
        "leaves a symbol-keyed item out, merging %s",
        (_, build, operand) => {
            // JS-only: PHP has no symbol key, and an operand never replaces one, so every path leaves it out.
            expect(
                Object.getOwnPropertySymbols(build().replace(operand).all()),
            ).toStrictEqual([]);
        },
    );

    it("reads a Jsonable in the order its JSON lists the keys", () => {
        // docs/php-parity/Collection/integer-key-order.json, "jsonable-replace"
        expect(
            order(collect({ 9: "z" }).replace(new JsonableOutOfOrder())),
        ).toStrictEqual({ keys: [9, 2, 0], values: ["z", "c", "a"] });
    });
});

describe("replaceRecursive", () => {
    it("puts the keys the items had before those of an operand that pushes to them", () => {
        const items = collect<Record<string | number, string>>({
            x: "a",
            y: "b",
        });
        const operand = function* () {
            items.push("p");
            yield "q";
            yield "r";
        };

        // docs/php-parity/Collection/integer-key-order.json, "replaceRecursive-while-pushing"
        expect(order(items.replaceRecursive(operand()))).toStrictEqual({
            keys: ["x", "y", 0, 1],
            values: ["a", "b", "q", "r"],
        });
    });

    it.each(symbolMerges)(
        "leaves a symbol-keyed item out, merging %s",
        (_, build, operand) => {
            // JS-only: PHP has no symbol key, and an operand never replaces one, so every path leaves it out.
            expect(
                Object.getOwnPropertySymbols(
                    build().replaceRecursive(operand).all(),
                ),
            ).toStrictEqual([]);
        },
    );

    it("adds no item for an operand key it refuses to write", () => {
        const replaced = collect({ a: 1 }).replaceRecursive(
            new Map([["__proto__", 2]]),
        );

        // JS-only: obj's replaceRecursive skips "__proto__", which would otherwise read as the object's prototype here.
        expect(replaced.keys().all()).toStrictEqual(["a"]);
    });

    it("reads a Jsonable in the order its JSON lists the keys", () => {
        // docs/php-parity/Collection/integer-key-order.json, "jsonable-replaceRecursive"
        expect(
            order(
                collect({ 9: "z" }).replaceRecursive(new JsonableOutOfOrder()),
            ),
        ).toStrictEqual({ keys: [9, 2, 0], values: ["z", "c", "a"] });
    });
});

describe("flatten", () => {
    it("reads a nested collection in the order it holds its items", () => {
        // docs/php-parity/Collection/integer-key-order.json, "flatten-collection"
        expect(collect([outOfOrder()]).flatten().all()).toStrictEqual([
            "c",
            "a",
            "b",
        ]);
    });

    it("leaves out what a nested collection's all() hides", () => {
        // docs/php-parity/Collection/integer-key-order.json, "flatten-subclass-hiding"
        expect(collect([hidingOutOfOrder()]).flatten().all()).toStrictEqual([
            "c",
            "b",
        ]);
    });
});

describe("mapSpread", () => {
    it("leaves the place of an item its callback forgets and puts back", () => {
        const items = collect(
            new Map([
                [5, ["a"]],
                [7, ["b"]],
                [9, ["c"]],
            ]),
        );

        const spread = items.mapSpread((value) => {
            items.forget(5).put(5, ["a"]);

            return value;
        });

        // docs/php-parity/Collection/integer-key-order.json, "mapSpread-while-putting-back"
        expect(order(spread)).toStrictEqual({
            keys: [5, 7, 9],
            values: ["a", "b", "c"],
        });
    });

    it("spreads a nested collection in the order it holds its items", () => {
        // docs/php-parity/Collection/integer-key-order.json, "mapSpread-collection"
        expect(
            collect([outOfOrder()])
                .mapSpread((...args: unknown[]) => args)
                .all(),
        ).toStrictEqual([["c", "a", "b", 0]]);
    });

    it("spreads the items a nested collection's all() hides too", () => {
        // docs/php-parity/Collection/integer-key-order.json, "mapSpread-subclass-hiding"
        expect(
            collect([hidingOutOfOrder()])
                .mapSpread((...args: unknown[]) => args)
                .all(),
        ).toStrictEqual([["c", "a", "b", 0]]);
    });
});

describe("eachSpread", () => {
    it("spreads a nested collection in the order it holds its items", () => {
        const calls: unknown[][] = [];
        collect([outOfOrder()]).eachSpread((...args: unknown[]) => {
            calls.push(args);
        });

        // docs/php-parity/Collection/integer-key-order.json, "eachSpread-collection"
        expect(calls).toStrictEqual([["c", "a", "b", 0]]);
    });

    it("spreads the items a nested collection's all() hides too", () => {
        const calls: unknown[][] = [];
        collect([hidingOutOfOrder()]).eachSpread((...args: unknown[]) => {
            calls.push(args);
        });

        // docs/php-parity/Collection/integer-key-order.json, "eachSpread-subclass-hiding"
        expect(calls).toStrictEqual([["c", "a", "b", 0]]);
    });
});

describe("union", () => {
    it.each(mapOperands)(
        "adds the items of the Map that %s() gives in its order",
        (_, make) => {
            // JS-only: a Map stands for a PHP array, which is what the method gives in PHP.
            expect(order(collect({ 9: "z" }).union(make()))).toStrictEqual({
                keys: [9, 7, 3],
                values: ["z", "a", "b"],
            });
        },
    );

    it("adds the keys of an object with toArray() in the order it lists them", () => {
        // docs/php-parity/Collection/integer-key-order.json, "arrayable-union"
        expect(
            order(collect<unknown>({ 9: "z" }).union(new Report())),
        ).toStrictEqual({ keys: [9, 2, 0, 1], values: ["z", "c", "a", "b"] });
    });

    it("puts the keys the items had before those of an operand that pushes to them", () => {
        const items = collect<Record<string | number, string>>({
            x: "a",
            y: "b",
        });
        const operand = function* () {
            items.push("p");
            yield "q";
            yield "r";
        };

        // The keys only: under key 0 the port's union() gives the pushed "p", where Laravel gives the operand's "q".
        // docs/php-parity/Collection/integer-key-order.json, "union-while-pushing"
        expect(items.union(operand()).keys().all()).toStrictEqual([
            "x",
            "y",
            0,
            1,
        ]);
    });

    it("adds an operand's keys in the order the operand holds them", () => {
        // docs/php-parity/Collection/integer-key-order.json, "union-operand"
        expect(order(collect({ 9: "z" }).union(outOfOrder()))).toStrictEqual({
            keys: [9, 2, 0, 1],
            values: ["z", "c", "a", "b"],
        });
    });

    it("reads a Jsonable in the order its JSON lists the keys", () => {
        // docs/php-parity/Collection/integer-key-order.json, "jsonable-union"
        expect(
            order(collect({ 9: "z" }).union(new JsonableOutOfOrder())),
        ).toStrictEqual({ keys: [9, 2, 0], values: ["z", "c", "a"] });
    });

    it("reads a JsonSerializable in the order jsonSerialize() lists the keys", () => {
        const operand = new Serializable(outOfOrder().jsonSerialize());

        // docs/php-parity/Collection/integer-key-order.json, "json-serializable-union"
        expect(order(collect({ 9: "z" }).union(operand))).toStrictEqual({
            keys: [9, 2, 0, 1],
            values: ["z", "c", "a", "b"],
        });
    });

    it("reads a Jsonable's JSON once", () => {
        const operand = new CountingJsonable();
        collect({ 9: "z" }).union(operand);

        // JS-only: the port decodes an operand in more than one helper, where Laravel has getArrayableItems() alone
        expect(operand.calls).toBe(1);
    });
});

describe("merge", () => {
    it("appends an operand's items in the order the operand holds them", () => {
        // docs/php-parity/Collection/integer-key-order.json, "merge-operand"
        expect(order(collect({ x: "z" }).merge(outOfOrder()))).toStrictEqual({
            keys: ["x", 0, 1, 2],
            values: ["z", "c", "a", "b"],
        });
    });

    it("reads a Jsonable in the order its JSON lists the keys", () => {
        // docs/php-parity/Collection/integer-key-order.json, "jsonable-merge"
        expect(
            order(collect({ x: "z" }).merge(new JsonableOutOfOrder())),
        ).toStrictEqual({ keys: ["x", 0, 1], values: ["z", "c", "a"] });
    });
});

describe("mergeRecursive", () => {
    it("reads a Jsonable in the order its JSON lists the keys", () => {
        const merged = collect({ x: "z" }).mergeRecursive(
            new JsonableOutOfOrder(),
        );

        // docs/php-parity/Collection/integer-key-order.json, "jsonable-mergeRecursive"
        expect(order(merged)).toStrictEqual({
            keys: ["x", 0, 1],
            values: ["z", "c", "a"],
        });
    });
});

describe("whereBetween", () => {
    it("reads the bounds in the order the operand holds them", () => {
        // docs/php-parity/Collection/integer-key-order.json, "whereBetween-bounds"
        expect(
            measured().whereBetween("v", boundsOutOfOrder()).values().all(),
        ).toStrictEqual([{ v: 5 }]);
    });

    it("leaves out a bound that the operand's all() hides", () => {
        // docs/php-parity/Collection/integer-key-order.json, "whereBetween-subclass-hiding"
        expect(
            measured().whereBetween("v", hidingBounds()).values().all(),
        ).toStrictEqual([{ v: 5 }]);
    });

    it("reads a Jsonable in the order its JSON lists the keys", () => {
        // docs/php-parity/Collection/integer-key-order.json, "jsonable-whereBetween"
        expect(
            lettered()
                .whereBetween("v", new JsonableOutOfOrder())
                .values()
                .all(),
        ).toStrictEqual([]);
    });
});

describe("whereNotBetween", () => {
    it("reads the bounds in the order the operand holds them", () => {
        // docs/php-parity/Collection/integer-key-order.json, "whereNotBetween-bounds"
        expect(
            measured().whereNotBetween("v", boundsOutOfOrder()).values().all(),
        ).toStrictEqual([{ v: 2 }, { v: 9 }]);
    });

    it("leaves out a bound that the operand's all() hides", () => {
        // docs/php-parity/Collection/integer-key-order.json, "whereNotBetween-subclass-hiding"
        expect(
            measured().whereNotBetween("v", hidingBounds()).values().all(),
        ).toStrictEqual([{ v: 2 }, { v: 9 }]);
    });

    it("reads a Jsonable in the order its JSON lists the keys", () => {
        // docs/php-parity/Collection/integer-key-order.json, "jsonable-whereNotBetween"
        expect(
            lettered()
                .whereNotBetween("v", new JsonableOutOfOrder())
                .values()
                .all(),
        ).toStrictEqual([{ v: "a" }, { v: "b" }, { v: "c" }]);
    });
});

describe("combine", () => {
    it.each(mapOperands)(
        "pairs the values of the Map that %s() gives in its order",
        (_, make) => {
            // JS-only: a Map stands for a PHP array, which is what the method gives in PHP.
            expect(order(collect(["x", "y"]).combine(make()))).toStrictEqual({
                keys: ["x", "y"],
                values: ["a", "b"],
            });
        },
    );

    it("pairs the values in the order the operand holds them", () => {
        // docs/php-parity/Collection/integer-key-order.json, "combine-values"
        expect(
            order(collect(["x", "y", "z"]).combine(outOfOrder())),
        ).toStrictEqual({ keys: ["x", "y", "z"], values: ["c", "a", "b"] });
    });

    it("pairs the values in the order an object's toArray() lists them", () => {
        // docs/php-parity/Collection/integer-key-order.json, "arrayable-combine"
        expect(
            order(collect(["x", "y", "w"]).combine(new Report())),
        ).toStrictEqual({ keys: ["x", "y", "w"], values: ["c", "a", "b"] });
    });

    it("leaves out what the operand's all() hides", () => {
        // docs/php-parity/Collection/integer-key-order.json, "combine-subclass-hiding"
        expect(
            order(collect(["x", "y"]).combine(hidingOutOfOrder())),
        ).toStrictEqual({ keys: ["x", "y"], values: ["c", "b"] });
    });

    it("reads a Jsonable in the order its JSON lists the keys", () => {
        // docs/php-parity/Collection/integer-key-order.json, "jsonable-combine"
        expect(
            order(collect(["x", "y"]).combine(new JsonableOutOfOrder())),
        ).toStrictEqual({ keys: ["x", "y"], values: ["c", "a"] });
    });
});

describe("zip", () => {
    it("pairs the values in the order the operand holds them", () => {
        const zipped = collect([1, 2, 3]).zip(outOfOrder());

        // docs/php-parity/Collection/integer-key-order.json, "zip-operand"
        expect(zipped.map((row) => row.all()).all()).toStrictEqual([
            [1, "c"],
            [2, "a"],
            [3, "b"],
        ]);
    });

    it("leaves out what the operand's all() hides", () => {
        const zipped = collect(["x", "y", "z"]).zip(hidingOutOfOrder());

        // docs/php-parity/Collection/integer-key-order.json, "zip-subclass-hiding"
        expect(zipped.map((row) => row.all()).all()).toStrictEqual([
            ["x", "c"],
            ["y", "b"],
            ["z", null],
        ]);
    });

    it("reads its own items after an operand that pushes to them", () => {
        const items = collect<Record<string | number, string>>({
            x: "a",
            y: "b",
        });
        const operand = function* () {
            items.push("p");
            yield "q";
        };
        const zipped = items.zip(operand());

        // docs/php-parity/Collection/integer-key-order.json, "zip-while-pushing"
        expect(zipped.map((row) => row.all()).all()).toStrictEqual([
            ["a", "q"],
            ["b", null],
            ["p", null],
        ]);
    });

    it("reads a Jsonable in the order its JSON lists the keys", () => {
        const zipped = collect([1, 2]).zip(new JsonableOutOfOrder());

        // docs/php-parity/Collection/integer-key-order.json, "jsonable-zip"
        expect(zipped.map((row) => row.all()).all()).toStrictEqual([
            [1, "c"],
            [2, "a"],
        ]);
    });

    it("reads a Jsonable's JSON once", () => {
        const operand = new CountingJsonable();
        collect([1, 2]).zip(operand);

        // JS-only: the port decodes an operand in more than one helper, where Laravel has getArrayableItems() alone
        expect(operand.calls).toBe(1);
    });
});

describe("crossJoin", () => {
    it("pairs the values in the order the operand holds them", () => {
        // docs/php-parity/Collection/integer-key-order.json, "crossJoin-operand"
        expect(collect(["x"]).crossJoin(outOfOrder()).all()).toStrictEqual([
            ["x", "c"],
            ["x", "a"],
            ["x", "b"],
        ]);
    });

    it("leaves out what the operand's all() hides", () => {
        // docs/php-parity/Collection/integer-key-order.json, "crossJoin-subclass-hiding"
        expect(
            collect(["x"]).crossJoin(hidingOutOfOrder()).all(),
        ).toStrictEqual([
            ["x", "c"],
            ["x", "b"],
        ]);
    });

    it("reads a Jsonable in the order its JSON lists the keys", () => {
        // docs/php-parity/Collection/integer-key-order.json, "jsonable-crossJoin"
        expect(
            collect(["x"]).crossJoin(new JsonableOutOfOrder()).all(),
        ).toStrictEqual([
            ["x", "c"],
            ["x", "a"],
        ]);
    });
});

describe("multiply", () => {
    it("repeats the values in the order they are held", () => {
        // docs/php-parity/Collection/integer-key-order.json, "multiply-order"
        expect(outOfOrder().multiply(2).all()).toStrictEqual([
            "c",
            "a",
            "b",
            "c",
            "a",
            "b",
        ]);
    });
});

describe("each", () => {
    it("walks the items in the order they are held", () => {
        const seen: unknown[] = [];
        outOfOrder().each((value, key) => {
            seen.push([key, value]);
        });

        // docs/php-parity/Collection/integer-key-order.json, "each-order"
        expect(seen).toStrictEqual([
            [2, "c"],
            [0, "a"],
            [1, "b"],
        ]);
    });

    it("walks the items held at the start while its callback forgets one", () => {
        const items = outOfOrder();
        const seen: unknown[] = [];
        items.each((value, key) => {
            seen.push([key, value]);
            items.forget(1);
        });

        // docs/php-parity/Collection/integer-key-order.json, "each-while-forgetting"
        expect(seen).toStrictEqual([
            [2, "c"],
            [0, "a"],
            [1, "b"],
        ]);
        expect(order(items)).toStrictEqual({
            keys: [2, 0],
            values: ["c", "a"],
        });
    });

    it("walks the items held at the start while its callback puts one", () => {
        const items = outOfOrder();
        const seen: unknown[] = [];
        items.each((value, key) => {
            seen.push([key, value]);
            items.put(5, "z");
        });

        // docs/php-parity/Collection/integer-key-order.json, "each-while-putting"
        expect(seen).toStrictEqual([
            [2, "c"],
            [0, "a"],
            [1, "b"],
        ]);
        expect(order(items)).toStrictEqual({
            keys: [2, 0, 1, 5],
            values: ["c", "a", "b", "z"],
        });
    });
});

describe("every", () => {
    it("walks the items in the order they are held", () => {
        const seen: unknown[] = [];
        outOfOrder().every((value, key) => seen.push([key, value]));

        // docs/php-parity/Collection/integer-key-order.json, "every-order"
        expect(seen).toStrictEqual([
            [2, "c"],
            [0, "a"],
            [1, "b"],
        ]);
    });
});

describe("getIterator", () => {
    it("walks the items in the order they are held", () => {
        // docs/php-parity/Collection/integer-key-order.json, "foreach-order"
        expect([...outOfOrder()]).toStrictEqual(["c", "a", "b"]);
    });

    it("walks the items held at the start while the loop forgets one", () => {
        const items = outOfOrder();
        const seen: string[] = [];

        for (const value of items) {
            seen.push(value);
            items.forget(1);
        }

        // docs/php-parity/Collection/integer-key-order.json, "each-while-forgetting"
        expect(seen).toStrictEqual(["c", "a", "b"]);
        expect(order(items)).toStrictEqual({
            keys: [2, 0],
            values: ["c", "a"],
        });
    });

    it("walks the items held at the start while the loop puts one", () => {
        const items = outOfOrder();
        const seen: string[] = [];

        for (const value of items) {
            seen.push(value);
            items.put(5, "z");
        }

        // docs/php-parity/Collection/integer-key-order.json, "each-while-putting"
        expect(seen).toStrictEqual(["c", "a", "b"]);
        expect(order(items)).toStrictEqual({
            keys: [2, 0, 1, 5],
            values: ["c", "a", "b", "z"],
        });
    });
});

describe("dot", () => {
    it("keeps a list's nested keys between its integer keys", () => {
        // docs/php-parity/Collection/integer-key-order.json, "dot-list"
        expect(order(collect(["x", { z: 1 }, "y"]).dot())).toStrictEqual({
            keys: [0, "1.z", 2],
            values: ["x", 1, "y"],
        });
    });

    it("keeps nested keys in the place of the item that holds them", () => {
        const items = collect(
            new Map<number, unknown>([
                [2, "c"],
                [0, { z: "a" }],
                [1, "b"],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "dot-keyed"
        expect(order(items.dot())).toStrictEqual({
            keys: [2, "0.z", 1],
            values: ["c", "a", "b"],
        });
    });

    it("keeps the order when a depth stops it", () => {
        const items = collect(
            new Map<number, unknown>([
                [2, { x: { y: "c" } }],
                [0, "a"],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "dot-depth"
        expect(order(items.dot(1))).toStrictEqual({
            keys: ["2.x", 0],
            values: [{ y: "c" }, "a"],
        });
    });

    it("keeps a repeated path in its first place, with its last value", () => {
        const items = collect(
            new Map<string | number, unknown>([
                ["1.a", "x"],
                [5, "f"],
                [1, { a: "y", b: "z" }],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "dot-repeated-path"
        expect(order(items.dot())).toStrictEqual({
            keys: ["1.a", 5, "1.b"],
            values: ["y", "f", "z"],
        });
    });

    it("keeps an item whose key is the path of another item's value", () => {
        const items = collect(
            new Map<string | number, unknown>([
                [5, "f"],
                ["x.y", { z: 1 }],
                ["x", { y: 2 }],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "dot-key-is-a-path"
        expect(order(items.dot())).toStrictEqual({
            keys: [5, "x.y.z", "x.y"],
            values: ["f", 1, 2],
        });
    });

    it("keeps the integer keys an object lists as strings in their place", () => {
        const items = collect(
            new Map<string | number, unknown>([
                [5, "c"],
                [-1, "n"],
                ["01", "z"],
                [4294967295, "b"],
                [3, { x: "d" }],
                [0, "a"],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "dot-special-keys"
        expect(order(items.dot())).toStrictEqual({
            keys: [5, -1, "01", 4294967295, "3.x", 0],
            values: ["c", "n", "z", "b", "d", "a"],
        });
    });

    it.each([-1, "01", 4294967295])(
        "keeps nested keys between a list's integer keys before the key %j",
        (key) => {
            const items = collect(
                new Map<string | number, unknown>([
                    [0, "x"],
                    [1, { z: 1 }],
                    [2, "y"],
                    [key, "k"],
                ]),
            );

            // docs/php-parity/Collection/integer-key-order.json, "dot-special-key-last"
            expect(order(items.dot())).toStrictEqual({
                keys: [0, "1.z", 2, key],
                values: ["x", 1, "y", "k"],
            });
        },
    );
});

describe("undot", () => {
    it("orders the keys by where each first segment comes", () => {
        const items = collect(
            new Map<string | number, number>([
                ["5.b", 1],
                [3, 2],
                ["5.a", 3],
                ["1.x", 4],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "undot-keys"
        expect(order(items.undot())).toStrictEqual({
            keys: [5, 3, 1],
            values: [{ b: 1, a: 3 }, 2, { x: 4 }],
        });
    });

    it("keeps the integer keys an object lists as strings in their place", () => {
        const items = collect(
            new Map<string | number, number>([
                ["5.b", 1],
                ["-1.x", 2],
                ["01.y", 3],
                [4294967295, 4],
                [3, 5],
                ["5.a", 6],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "undot-special-keys"
        expect(order(items.undot())).toStrictEqual({
            keys: [5, -1, "01", 4294967295, 3],
            values: [{ b: 1, a: 6 }, { x: 2 }, { y: 3 }, 4, 5],
        });
    });
});

describe("collapse", () => {
    it("keeps a nested collection's string key between its integer keys", () => {
        const nested = collect(
            new Map<string | number, unknown>([
                [5, "e"],
                ["x", 1],
                [3, "d"],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "collapse-mixed-keys"
        expect(order(collect([nested]).collapse())).toStrictEqual({
            keys: [0, "x", 1],
            values: ["e", 1, "d"],
        });
    });

    it("renumbers every integer key, but not one with a leading zero", () => {
        const nested = collect(
            new Map<string | number, string>([
                [2, "c"],
                [-1, "n"],
                ["01", "z"],
                [4294967295, "b"],
                [0, "a"],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "collapse-special-keys"
        expect(order(collect([nested]).collapse())).toStrictEqual({
            keys: [0, 1, "01", 2, 3],
            values: ["c", "n", "z", "b", "a"],
        });
    });

    it("reads nested collections in the order each holds its items", () => {
        const other = collect(
            new Map([
                [9, "z"],
                [8, "y"],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "collapse-collections"
        expect(order(collect([outOfOrder(), other]).collapse())).toStrictEqual({
            keys: [0, 1, 2, 3, 4],
            values: ["c", "a", "b", "z", "y"],
        });
    });

    it("merges another class with an all() method into mixed keys", () => {
        const lazyLike = new (class {
            all() {
                return { 7: "l", y: 2 };
            }
        })();

        // docs/php-parity/Collection/integer-key-order.json, "collapse-lazy-collection"
        expect(
            order(collect([integerAfterString(), lazyLike]).collapse()),
        ).toStrictEqual({ keys: ["x", 0, 1, "y"], values: [1, "d", "l", 2] });
    });

    it("skips an item that is itself a Map beside mixed keys", () => {
        // JS-only: PHP has no Map; collapse() skips one as it does any other object that is no plain one.
        expect(
            order(
                collect<unknown>([
                    integerAfterString(),
                    new Map([["m", "n"]]),
                ]).collapse(),
            ),
        ).toStrictEqual({ keys: ["x", 0], values: [1, "d"] });
    });

    it("leaves out what a nested collection's all() hides", () => {
        // docs/php-parity/Collection/integer-key-order.json, "collapse-subclass-hiding"
        expect(collect([hidingOutOfOrder()]).collapse().all()).toStrictEqual([
            "c",
            "b",
        ]);
    });

    it("leaves out what a nested collection's all() hides, beside an object", () => {
        // docs/php-parity/Collection/integer-key-order.json, "collapse-subclass-hiding-beside-array"
        expect(
            order(collect([{ x: 1 }, hidingOutOfOrder()]).collapse()),
        ).toStrictEqual({ keys: ["x", 0, 1], values: [1, "c", "b"] });
    });

    it("reads another class's all() once beside mixed keys", () => {
        const all = vi.fn(() => ({ 7: "l", y: 2 }));
        const lazyLike = new (class {
            all = all;
        })();
        collect([integerAfterString(), lazyLike]).collapse();

        // JS-only: the port merges mixed keys a second time, where Laravel calls array_merge() once.
        expect(all).toHaveBeenCalledTimes(1);
    });

    it("reads a subclass's all() once beside mixed keys", () => {
        const hiding = hidingOutOfOrder();
        const all = vi.spyOn(hiding, "all");
        const collapsed = collect([{ x: 1 }, hiding]).collapse();

        // JS-only: the port merges mixed keys a second time, where Laravel calls array_merge() once.
        expect(all).toHaveBeenCalledTimes(1);
        expect(collapsed.keys().all()).toStrictEqual(["x", 0, 1]);
    });

    it("gives a record for another class whose all() gives a Map", () => {
        const mapped = new (class {
            all() {
                return new Map([
                    [7, "l"],
                    [5, "k"],
                ]);
            }
        })();

        // JS-only: PHP has no Map, nor two forms for an array; the keys renumber in the order the Map holds them.
        expect(collect([mapped]).collapse().all()).toStrictEqual({
            0: "l",
            1: "k",
        });
    });

    it("keeps objects with integer keys a record", () => {
        // JS-only: the type declares a record, which all() must hand out though the keys now run from 0.
        expect(
            collect([{ 5: "e" }, { 3: "d" }])
                .collapse()
                .all(),
        ).toStrictEqual({ 0: "e", 1: "d" });
    });
});

describe("collapseWithKeys", () => {
    it("leaves out what a nested collection's all() hides", () => {
        // docs/php-parity/Collection/integer-key-order.json, "collapseWithKeys-subclass-hiding"
        expect(
            order(collect([hidingOutOfOrder()]).collapseWithKeys()),
        ).toStrictEqual({ keys: [2, 1], values: ["c", "b"] });
    });

    it("reads a nested collection's all() once", () => {
        const hiding = hidingOutOfOrder();
        const all = vi.spyOn(hiding, "all");
        collect([hiding]).collapseWithKeys();

        // JS-only: PHP has one kind of array, where the port also asks whether all() gave a list.
        expect(all).toHaveBeenCalledTimes(1);
    });

    it("merges another class whose all() gives a Map, in the Map's order", () => {
        const mapped = new (class {
            all() {
                return new Map([
                    [7, "l"],
                    [5, "k"],
                ]);
            }
        })();

        // JS-only: PHP has no Map; collapse() merges the same class.
        expect(order(collect([mapped]).collapseWithKeys())).toStrictEqual({
            keys: [7, 5],
            values: ["l", "k"],
        });
        expect(
            order(collect([{ 5: "e" }, mapped]).collapseWithKeys()),
        ).toStrictEqual({ keys: [5, 7], values: ["k", "l"] });
    });

    it("keeps the order of a collection from another copy of the package", () => {
        const foreign = new (class {
            all() {
                return { 0: "a", 2: "c" };
            }

            orderedEntries() {
                return [
                    [2, "c"],
                    [0, "a"],
                ];
            }
        })();

        // JS-only: two copies of the package have two Collection classes, so instanceof fails between them.
        expect(order(collect([foreign]).collapseWithKeys())).toStrictEqual({
            keys: [2, 0],
            values: ["c", "a"],
        });
    });
});

describe("flatMap", () => {
    it("keeps a string key between integer keys", () => {
        const mapped = collect([1, 2]).flatMap(
            (value): Record<string | number, unknown> =>
                value === 1 ? { 5: "e", x: 1 } : { 3: "d", y: 2 },
        );

        // docs/php-parity/Collection/integer-key-order.json, "flatMap-mixed-keys"
        expect(order(mapped)).toStrictEqual({
            keys: [0, "x", 1, "y"],
            values: ["e", 1, "d", 2],
        });
    });
});

describe("duplicates", () => {
    it("walks the items in the order they are held", () => {
        const items = collect(
            new Map([
                [5, "a"],
                [7, "b"],
                [3, "a"],
                [9, "b"],
                [1, "a"],
            ]),
        );

        // docs/php-parity/Collection/integer-key-order.json, "duplicates-keys"
        expect(order(items.duplicates())).toStrictEqual({
            keys: [3, 9, 1],
            values: ["a", "b", "a"],
        });
    });
});

describe("chunk", () => {
    it("keeps the order within one chunk", () => {
        // docs/php-parity/Collection/integer-key-order.json, "table-chunk"
        expect(orders(outOfOrder().chunk(3))).toStrictEqual([
            { keys: [2, 0, 1], values: ["c", "a", "b"] },
        ]);
    });

    it("cuts by position in the stored order", () => {
        // docs/php-parity/Collection/integer-key-order.json, "chunk-keeps-keys"
        expect(orders(runsOutOfOrder().chunk(2))).toStrictEqual([
            { keys: [5, 2], values: ["a", "a"] },
            { keys: [9, 0], values: ["b", "b"] },
        ]);
    });

    it("numbers each chunk from 0 without the keys", () => {
        // docs/php-parity/Collection/integer-key-order.json, "chunk-without-keys"
        expect(orders(runsOutOfOrder().chunk(2, false))).toStrictEqual([
            { keys: [0, 1], values: ["a", "a"] },
            { keys: [0, 1], values: ["b", "b"] },
        ]);
    });
});

describe("splitIn", () => {
    it("cuts by position in the stored order", () => {
        // docs/php-parity/Collection/integer-key-order.json, "splitIn-keys"
        expect(orders(runsOutOfOrder().splitIn(2))).toStrictEqual([
            { keys: [5, 2], values: ["a", "a"] },
            { keys: [9, 0], values: ["b", "b"] },
        ]);
    });
});

describe("chunkBy", () => {
    it("hands its callback the key", () => {
        const chunks = runsOutOfOrder().chunkBy((_value, key) => key === 2);

        // docs/php-parity/Collection/integer-key-order.json, "chunkBy-by-key"
        expect(orders(chunks)).toStrictEqual([
            { keys: [5], values: ["a"] },
            { keys: [2], values: ["a"] },
            { keys: [9, 0], values: ["b", "b"] },
        ]);
    });

    it("keeps the order within each chunk", () => {
        // docs/php-parity/Collection/integer-key-order.json, "chunkBy-keys"
        expect(
            orders(runsOutOfOrder().chunkBy((value) => value)),
        ).toStrictEqual([
            { keys: [5, 2], values: ["a", "a"] },
            { keys: [9, 0], values: ["b", "b"] },
        ]);
    });
});

describe("chunkWhile", () => {
    it("keeps the order within each chunk", () => {
        const chunks = runsOutOfOrder().chunkWhile(
            (value, _key, chunk) => value === chunk.last(),
        );

        // docs/php-parity/Collection/integer-key-order.json, "chunkWhile-keys"
        expect(orders(chunks)).toStrictEqual([
            { keys: [5, 2], values: ["a", "a"] },
            { keys: [9, 0], values: ["b", "b"] },
        ]);
    });

    it("copies its last chunk, which its callback may still hold", () => {
        const kept: Array<Collection<string, number, "partial">> = [];
        const chunks = runsOutOfOrder().chunkWhile((_value, _key, chunk) => {
            kept.push(chunk);

            return true;
        });
        kept[0]?.put(7, "z");

        // docs/php-parity/Collection/integer-key-order.json, "chunkWhile-writing-to-the-last-chunk"
        expect(orders(chunks)).toStrictEqual([
            { keys: [5, 2, 9, 0], values: ["a", "a", "b", "b"] },
        ]);
        expect(kept[0]?.keys().all()).toStrictEqual([5, 2, 9, 0, 7]);
        expect(kept[0]?.values().all()).toStrictEqual([
            "a",
            "a",
            "b",
            "b",
            "z",
        ]);
    });

    it("hands its callback the chunk so far in the stored order", () => {
        const seen: unknown[] = [];
        runsOutOfOrder().chunkWhile((value, _key, chunk) => {
            seen.push(order(chunk));

            return value === chunk.last();
        });

        // docs/php-parity/Collection/integer-key-order.json, "chunkWhile-third-argument"
        expect(seen).toStrictEqual([
            { keys: [5], values: ["a"] },
            { keys: [5, 2], values: ["a", "a"] },
            { keys: [9], values: ["b"] },
        ]);
    });

    it("gives no chunk for a keyed collection without items", () => {
        const chunks = collect(new Map<number, string>()).chunkWhile(
            () => true,
        );

        // docs/php-parity/Collection/chunkWhile.json, "chunkWhile on an empty collection"
        expect(chunks.all()).toStrictEqual([]);
    });

    it("keeps a key its callback writes ahead of the next item's", () => {
        const items = collect<Record<string | number, string>>({
            5: "a",
            7: "b",
            9: "c",
        });
        const chunks = items.chunkWhile((_value, key, chunk) => {
            chunk.put(`k${key}`, "z");

            return key === 7;
        });

        // docs/php-parity/Collection/integer-key-order.json, "chunkWhile-writing-to-an-ascending-chunk"
        expect(orders(chunks)).toStrictEqual([
            { keys: [5, "k7", 7, "k9"], values: ["a", "z", "b", "z"] },
            { keys: [9], values: ["c"] },
        ]);
    });

    it("keeps what its callback writes to a chunk until the chunk is complete", () => {
        const items = collect(
            new Map<string | number, string>([
                [5, "a"],
                [2, "b"],
                [9, "c"],
                [0, "d"],
            ]),
        );
        const kept: Array<Collection<string, string | number, "partial">> = [];
        const chunks = items.chunkWhile((_value, key, chunk) => {
            kept.push(chunk);
            kept.slice(0, 1).forEach((first) => first.put(`k${key}`, "z"));

            return key === 2;
        });

        // docs/php-parity/Collection/integer-key-order.json, "chunkWhile-writing-to-a-chunk"
        expect(orders(chunks)).toStrictEqual([
            { keys: [5, "k2", 2, "k9"], values: ["a", "z", "b", "z"] },
            { keys: [9], values: ["c"] },
            { keys: [0], values: ["d"] },
        ]);
        expect(kept.slice(0, 1).map((chunk) => order(chunk))).toStrictEqual([
            {
                keys: [5, "k2", 2, "k9", "k0"],
                values: ["a", "z", "b", "z", "z"],
            },
        ]);
    });
});

type Sortable<TValue> = Collection<TValue, string | number, "keyed">;

/** The PHP array `[5 => 3, 7 => 1, 3 => 2, 9 => 4]`, whose keys no sort of the values leaves ascending. */
const unsorted = (): Sortable<number> =>
    collect(
        new Map<string | number, number>([
            [5, 3],
            [7, 1],
            [3, 2],
            [9, 4],
        ]),
    );

/** The PHP array `[5 => 'c', 'x' => 'a', 2 => 'b']`, whose string key belongs between its integer ones. */
const mixedUnsorted = (): Sortable<string> =>
    collect(
        new Map<string | number, string>([
            [5, "c"],
            ["x", "a"],
            [2, "b"],
        ]),
    );

/** The PHP array `['01' => 'a', 1 => 'b', 0 => 'c']`, two of whose keys are equal numbers. */
const leadingZero = (): Sortable<string> =>
    collect(
        new Map<string | number, string>([
            ["01", "a"],
            [1, "b"],
            [0, "c"],
        ]),
    );

/** The PHP array `[2 => 'a', -1 => 'b', '1.5' => 'c', -3 => 'd', 0 => 'e']`, whose keys all read as numbers. */
const numericKeys = (): Sortable<string> =>
    collect(
        new Map<string | number, string>([
            [2, "a"],
            [-1, "b"],
            ["1.5", "c"],
            [-3, "d"],
            [0, "e"],
        ]),
    );

/** The PHP array `['x' => 'a', '10.5' => 'b', '9a' => 'c', '9.5' => 'd', '1.0' => 'e', '01' => 'f']`. */
const digitStrings = (): Sortable<string> =>
    collect(
        new Map<string | number, string>([
            ["x", "a"],
            ["10.5", "b"],
            ["9a", "c"],
            ["9.5", "d"],
            ["1.0", "e"],
            ["01", "f"],
        ]),
    );

/** The PHP array `[5 => 2, 3 => 1, 9 => 2, 1 => 1]`, whose equal items only their keys tell apart. */
const tied = (): Sortable<number> =>
    collect(
        new Map<string | number, number>([
            [5, 2],
            [3, 1],
            [9, 2],
            [1, 1],
        ]),
    );

/** Those items as rows. */
const tiedRows = () => tied().map((n) => ({ n }));

/** Every method that puts the items in another order. */
const sorts: Array<
    [string, <TValue>(items: Sortable<TValue>) => Sortable<TValue>]
> = [
    ["sort", (items) => items.sort()],
    ["sortDesc", (items) => items.sortDesc()],
    ["sortBy", (items) => items.sortBy((value) => value)],
    ["sortByDesc", (items) => items.sortByDesc((value) => value)],
    ["sortKeys", (items) => items.sortKeys()],
    ["sortKeysDesc", (items) => items.sortKeysDesc()],
    ["sortKeysUsing", (items) => items.sortKeysUsing(() => 0)],
    ["reverse", (items) => items.reverse()],
];

describe("every method that sorts", () => {
    // docs/php-parity/Collection/integer-key-order.json, "sort-one-item", "sortDesc-one-item", "sortBy-one-item",
    // "sortByDesc-one-item", "sortKeys-one-item", "sortKeysDesc-one-item", "sortKeysUsing-one-item" and
    // "reverse-one-item"
    it.each(sorts)("%s() keeps the key of a single item", (_, sort) => {
        const sorted = sort(
            collect<Record<string | number, string>>({ 5: "a" }),
        );

        expect(order(sorted)).toStrictEqual({ keys: [5], values: ["a"] });
        expect(sorted.all()).toStrictEqual({ 5: "a" });
    });

    it.each(sorts)("%s() keeps an empty record a record", (_, sort) => {
        const sorted = sort(collect<Record<string | number, string>>({}));

        // JS-only: PHP has one empty array, while a keyed collection's type declares a record.
        expect(sorted.all()).toStrictEqual({});
    });

    it.each(sorts)("%s() leaves out an item under a symbol key", (_, sort) => {
        // JS-only: PHP has no symbol key, and keys() and values() leave such an item out as well.
        expect(
            [symbolBesideOrder(), symbolBesideObject()].map((items) =>
                Object.getOwnPropertySymbols(sort(items).all()),
            ),
        ).toStrictEqual([[], []]);
    });
});

type Edited<TValue> = Collection<TValue, number, CollectionShape>;

/** Every kind of sort that runs a callback, with one that leaves the items in the order the sort read them. */
const callbackSorts: Array<
    [string, <TValue>(items: Edited<TValue>, edit: () => 0) => Edited<TValue>]
> = [
    // docs/php-parity/Collection/integer-key-order.json, "sort-while-putting-back", "sort-while-putting-a-key"
    ["sort", (items, edit) => items.sort(edit)],
    // docs/php-parity/Collection/integer-key-order.json, "sortBy-while-putting-back", "sortBy-while-putting-a-key"
    ["sortBy", (items, edit) => items.sortBy(edit)],
    [
        "sortBy with a list",
        // docs/php-parity/Collection/integer-key-order.json, "sortBy-list-while-putting-back" and
        // "sortBy-list-while-putting-a-key"
        (items, edit) => items.sortBy([edit]),
    ],
    [
        "sortKeysUsing",
        // docs/php-parity/Collection/integer-key-order.json, "sortKeysUsing-while-putting-back" and
        // "sortKeysUsing-while-putting-a-key"
        (items, edit) => items.sortKeysUsing(edit),
    ],
];

describe("every callback that edits the collection it sorts", () => {
    it.each(callbackSorts)(
        "leaves %s the place of an item it forgets and puts back",
        (_, sort) => {
            const items = collect(
                new Map([
                    [5, "a"],
                    [7, "b"],
                    [9, "c"],
                ]),
            );
            const sorted = sort(items, () => {
                items.forget(5).put(5, "a");

                return 0;
            });

            expect([order(sorted), order(items)]).toStrictEqual([
                { keys: [5, 7, 9], values: ["a", "b", "c"] },
                { keys: [7, 9, 5], values: ["b", "c", "a"] },
            ]);
        },
    );

    it.each(callbackSorts)(
        "leaves %s a list when it puts a string key",
        (_, sort) => {
            const items = collect([3, 1, 2]);
            const sorted = sort(items, () => {
                items.put("x", 9);

                return 0;
            });

            expect(sorted.all()).toStrictEqual([3, 1, 2]);
            expect(order(items)).toStrictEqual({
                keys: [0, 1, 2, "x"],
                values: [3, 1, 2, 9],
            });
        },
    );
});

describe("sort", () => {
    it("keeps every integer key", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sort-integer-keys"
        expect(order(unsorted().sort())).toStrictEqual({
            keys: [7, 3, 5, 9],
            values: [1, 2, 3, 4],
        });
    });

    it("keeps every integer key through a comparator", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sort-callback"
        expect(order(unsorted().sort((a, b) => a - b))).toStrictEqual({
            keys: [7, 3, 5, 9],
            values: [1, 2, 3, 4],
        });
    });

    it("hands its comparator two items and no key", () => {
        const calls: unknown[][] = [];
        collect(
            new Map([
                [5, 3],
                [7, 1],
                [3, 2],
            ]),
        ).sort((...items) => {
            calls.push(items);

            return items[0] - items[1];
        });

        // docs/php-parity/Collection/integer-key-order.json, "sort-callback-arguments"
        // JS-only: JavaScript may compare other pairs than PHP, so only what a call receives is checked.
        expect(new Set(calls.map((items) => items.length))).toStrictEqual(
            new Set([2]),
        );
        expect(new Set(calls.flat())).toStrictEqual(new Set([1, 2, 3]));
    });

    it("keeps a string key ahead of the integer keys", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sort-mixed-keys"
        expect(order(mixedUnsorted().sort())).toStrictEqual({
            keys: ["x", 2, 5],
            values: ["a", "b", "c"],
        });
    });

    it("leaves equal items in the order they are held", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sort-ties"
        expect(order(tied().sort())).toStrictEqual({
            keys: [3, 1, 5, 9],
            values: [1, 1, 2, 2],
        });
    });

    it("leaves the items its comparator finds equal in the order they are held", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sort-callback-ties"
        expect(order(tied().sort((a, b) => a - b))).toStrictEqual({
            keys: [3, 1, 5, 9],
            values: [1, 1, 2, 2],
        });
    });

    it("renumbers a list", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sort-list"
        // JS-only: a list has no other keys than 0, 1 and 2, where PHP keeps 1, 2 and 0
        expect(order(collect([3, 1, 2]).sort())).toStrictEqual({
            keys: [0, 1, 2],
            values: [1, 2, 3],
        });
    });

    it("lets get() find an item under its own key", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sort-then-get"
        expect(unsorted().sort().get(7)).toBe(1);
    });

    it("puts the smallest item first", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sort-then-first"
        expect(unsorted().sort().first()).toBe(1);
    });

    it("gives its values as a JSON list", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sort-then-values-toJson"
        expect(unsorted().sort().values().toJson()).toBe("[1,2,3,4]");
    });

    it("keeps the sorted order through later edits", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sort-then-put"
        expect(order(unsorted().sort().put(1, 0))).toStrictEqual({
            keys: [7, 3, 5, 9, 1],
            values: [1, 2, 3, 4, 0],
        });
        // docs/php-parity/Collection/integer-key-order.json, "sort-then-forget-put"
        expect(order(unsorted().sort().forget(7).put(7, 1))).toStrictEqual({
            keys: [3, 5, 9, 7],
            values: [2, 3, 4, 1],
        });
    });
});

describe("sortDesc", () => {
    it("swaps the operands instead of negating the comparison", () => {
        const rows = collect<Record<string, Record<string, number>>>({
            x: { a: 1 },
            y: { b: 1 },
        });

        // PHP answers 1 both ways round for two arrays with other keys.
        // docs/php-parity/Collection/integer-key-order.json, "sortDesc-arrays-with-other-keys"
        expect(rows.sortDesc().keys().all()).toStrictEqual(["x", "y"]);
    });

    it("keeps every integer key", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sortDesc-integer-keys"
        expect(order(unsorted().sortDesc())).toStrictEqual({
            keys: [9, 5, 3, 7],
            values: [4, 3, 2, 1],
        });
    });

    it("leaves equal items in the order they are held", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sortDesc-ties"
        expect(order(tied().sortDesc())).toStrictEqual({
            keys: [5, 9, 3, 1],
            values: [2, 2, 1, 1],
        });
    });
});

describe("sortBy", () => {
    it("keeps every integer key", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sortBy-integer-keys"
        expect(order(unsorted().sortBy((value) => value))).toStrictEqual({
            keys: [7, 3, 5, 9],
            values: [1, 2, 3, 4],
        });
    });

    it("keeps every integer key through a list of comparisons", () => {
        const rows = unsorted().map((n) => ({ n }));

        // docs/php-parity/Collection/integer-key-order.json, "sortBy-list"
        expect(order(rows.sortBy([["n", "desc"]]))).toStrictEqual({
            keys: [9, 5, 3, 7],
            values: [{ n: 4 }, { n: 3 }, { n: 2 }, { n: 1 }],
        });
    });

    it("leaves every item in its place when its callback finds them equal", () => {
        // docs/php-parity/Collection/integer-key-order.json, "table-sortBy"
        expect(order(outOfOrder().sortBy(() => 0))).toStrictEqual({
            keys: [2, 0, 1],
            values: ["c", "a", "b"],
        });
    });

    it("leaves equal items in the order they are held", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sortBy-ties"
        expect(order(tied().sortBy((value) => value))).toStrictEqual({
            keys: [3, 1, 5, 9],
            values: [1, 1, 2, 2],
        });
    });

    it("leaves equal rows in the order they are held through a list of comparisons", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sortBy-list-ties"
        expect(order(tiedRows().sortBy([["n", "asc"]]))).toStrictEqual({
            keys: [3, 1, 5, 9],
            values: [{ n: 1 }, { n: 1 }, { n: 2 }, { n: 2 }],
        });
    });

    it("hands its callback each item and its key, in the order they are held", () => {
        const calls: unknown[][] = [];
        collect(
            new Map([
                [5, 3],
                [7, 1],
                [3, 2],
            ]),
        ).sortBy((...item) => {
            calls.push(item);

            return item[0];
        });

        // docs/php-parity/Collection/integer-key-order.json, "sortBy-callback-arguments"
        expect(calls).toStrictEqual([
            [3, 5],
            [1, 7],
            [2, 3],
        ]);
    });

    it("lets get() find a row under the key keyBy() gave it", () => {
        const people = collect([
            { id: 3, name: "Bob" },
            { id: 7, name: "Alice" },
        ]);

        // docs/php-parity/Collection/integer-key-order.json, "keyBy-sortBy-get"
        expect(people.keyBy("id").sortBy("name").get(7)).toStrictEqual({
            id: 7,
            name: "Alice",
        });
    });
});

describe("sortByDesc", () => {
    it("keeps every integer key", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sortByDesc-integer-keys"
        expect(order(unsorted().sortByDesc((value) => value))).toStrictEqual({
            keys: [9, 5, 3, 7],
            values: [4, 3, 2, 1],
        });
    });

    it("leaves equal items in the order they are held", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sortByDesc-ties"
        expect(order(tied().sortByDesc((value) => value))).toStrictEqual({
            keys: [5, 9, 3, 1],
            values: [2, 2, 1, 1],
        });
    });

    it("leaves equal rows in the order they are held through a list of comparisons", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sortByDesc-list-ties"
        expect(order(tiedRows().sortByDesc(["n"]))).toStrictEqual({
            keys: [5, 9, 3, 1],
            values: [{ n: 2 }, { n: 2 }, { n: 1 }, { n: 1 }],
        });
    });
});

describe("sortKeys", () => {
    it("keeps every integer key", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sortKeys-integer-keys"
        expect(order(unsorted().sortKeys())).toStrictEqual({
            keys: [3, 5, 7, 9],
            values: [2, 3, 1, 4],
        });
    });

    it("puts the integer keys ahead of a string key", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sortKeys-mixed-keys"
        expect(order(mixedUnsorted().sortKeys())).toStrictEqual({
            keys: [2, 5, "x"],
            values: ["b", "c", "a"],
        });
    });

    it("leaves two keys that are equal numbers in the order they are held", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sortKeys-leading-zero"
        expect(order(leadingZero().sortKeys())).toStrictEqual({
            keys: [0, "01", 1],
            values: ["c", "a", "b"],
        });
    });

    it("compares negative and decimal keys as numbers", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sortKeys-numeric-keys"
        expect(order(numericKeys().sortKeys())).toStrictEqual({
            keys: [-3, -1, 0, "1.5", 2],
            values: ["d", "b", "e", "c", "a"],
        });
    });

    it("compares two string keys as numbers when both are numeric, and as text otherwise", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sortKeys-digit-strings"
        expect(order(digitStrings().sortKeys())).toStrictEqual({
            keys: ["1.0", "01", "9.5", "10.5", "9a", "x"],
            values: ["e", "f", "d", "b", "c", "a"],
        });
    });

    it("leaves a list as it is", () => {
        const sorted = collect([3, 1, 2]).sortKeys();

        // docs/php-parity/Collection/integer-key-order.json, "sortKeys-list"
        expect(sorted.all()).toStrictEqual([3, 1, 2]);
        expect(sorted.keys().all()).toStrictEqual([0, 1, 2]);
    });
});

describe("sortKeysDesc", () => {
    it("leaves the list it sorts alone", () => {
        const list = collect([3, 1, 2]);
        list.sortKeysDesc();
        list.sortKeys().push(4);

        // JS-only: PHP copies an array, where a shared one would change here.
        expect(list.all()).toStrictEqual([3, 1, 2]);
    });

    it("keeps every integer key", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sortKeysDesc-integer-keys"
        expect(order(unsorted().sortKeysDesc())).toStrictEqual({
            keys: [9, 7, 5, 3],
            values: [4, 1, 3, 2],
        });
    });

    it("leaves two keys that are equal numbers in the order they are held", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sortKeysDesc-leading-zero"
        expect(order(leadingZero().sortKeysDesc())).toStrictEqual({
            keys: ["01", 1, 0],
            values: ["a", "b", "c"],
        });
    });

    it("compares negative and decimal keys as numbers", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sortKeysDesc-numeric-keys"
        expect(order(numericKeys().sortKeysDesc())).toStrictEqual({
            keys: [2, "1.5", 0, -1, -3],
            values: ["a", "c", "e", "b", "d"],
        });
    });

    it("compares two string keys as numbers when both are numeric, and as text otherwise", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sortKeysDesc-digit-strings"
        expect(order(digitStrings().sortKeysDesc())).toStrictEqual({
            keys: ["x", "9a", "10.5", "9.5", "1.0", "01"],
            values: ["a", "c", "b", "d", "e", "f"],
        });
    });
});

describe("sortKeysUsing", () => {
    it("keeps every integer key", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sortKeysUsing-integer-keys"
        expect(
            order(
                unsorted().sortKeysUsing(
                    (a, b) => (Number(a) % 7) - (Number(b) % 7),
                ),
            ),
        ).toStrictEqual({ keys: [7, 9, 3, 5], values: [1, 4, 2, 3] });
    });

    it("hands its comparator two keys, each as PHP stores it", () => {
        const calls: unknown[][] = [];
        collect(
            new Map<string | number, string>([
                [5, "a"],
                ["01", "b"],
                [3, "c"],
            ]),
        ).sortKeysUsing((...keys) => {
            calls.push(keys);

            return 0;
        });

        // docs/php-parity/Collection/integer-key-order.json, "sortKeysUsing-callback-arguments"
        // JS-only: JavaScript may hand over a pair the other way round, so only what a call receives is checked.
        expect(new Set(calls.map((keys) => keys.length))).toStrictEqual(
            new Set([2]),
        );
        expect(new Set(calls.flat())).toStrictEqual(new Set([5, "01", 3]));
    });

    it("leaves the keys its comparator finds equal in the order they are held", () => {
        // docs/php-parity/Collection/integer-key-order.json, "sortKeysUsing-ties"
        expect(order(tied().sortKeysUsing(() => 0))).toStrictEqual({
            keys: [5, 3, 9, 1],
            values: [2, 1, 2, 1],
        });
    });
});

describe("reverse", () => {
    it("reverses the order the items are held in", () => {
        // docs/php-parity/Collection/integer-key-order.json, "table-reverse"
        expect(order(outOfOrder().reverse())).toStrictEqual({
            keys: [1, 0, 2],
            values: ["b", "a", "c"],
        });
    });

    it("keeps every integer key", () => {
        // docs/php-parity/Collection/integer-key-order.json, "reverse-integer-keys"
        expect(order(unsorted().reverse())).toStrictEqual({
            keys: [9, 3, 7, 5],
            values: [4, 2, 1, 3],
        });
    });

    it("keeps a string key between the integer keys", () => {
        // docs/php-parity/Collection/integer-key-order.json, "reverse-mixed-keys"
        expect(order(mixedUnsorted().reverse())).toStrictEqual({
            keys: [2, "x", 5],
            values: ["b", "a", "c"],
        });
    });
});

/** JSON text, and the keys and values a collection built from it holds. */
const texts: Array<[string, string, Array<string | number>, unknown[]]> = [
    // docs/php-parity/Collection/integer-key-order.json, "fromJson-order"
    [
        "integer keys out of ascending order",
        '{"2":"c","0":"a","1":"b"}',
        [2, 0, 1],
        ["c", "a", "b"],
    ],
    // docs/php-parity/Collection/integer-key-order.json, "fromJson-ascending-keys"
    [
        "integer keys in ascending order",
        '{"0":"a","2":"c","x":"d"}',
        [0, 2, "x"],
        ["a", "c", "d"],
    ],
    // docs/php-parity/Collection/integer-key-order.json, "fromJson-repeated-key"
    [
        "a repeated key, in its first place with its last value",
        '{"2":"first","0":"a","2":"last"}',
        [2, 0],
        ["last", "a"],
    ],
    // docs/php-parity/Collection/integer-key-order.json, "fromJson-escaped-key"
    [
        "escaped keys",
        '{"2":"c","\\u0030":"a","q\\"k":"b"}',
        [2, 0, 'q"k'],
        ["c", "a", "b"],
    ],
    // docs/php-parity/Collection/integer-key-order.json, "fromJson-special-keys"
    [
        "keys that only look like an array's indexes",
        '{"4294967295":"b","-1":"n","01":"z","2":"c","-0":"m","":"e","__proto__":"p","0":"a"}',
        [4294967295, -1, "01", 2, "-0", "", "__proto__", 0],
        ["b", "n", "z", "c", "m", "e", "p", "a"],
    ],
    // docs/php-parity/Collection/integer-key-order.json, "fromJson-string-values"
    [
        "values that look like keys",
        '{"2":"{\\"9\\":1}","0":"x:y","1":"\\"7\\":"}',
        [2, 0, 1],
        ['{"9":1}', "x:y", '"7":'],
    ],
    // docs/php-parity/Collection/integer-key-order.json, "fromJson-punctuation-keys"
    [
        "keys that hold JSON's own punctuation",
        '{"2":"c","{":"d","}":"e","x]":"f","y:z":"g","p,q":"h","0":"a"}',
        [2, "{", "}", "x]", "y:z", "p,q", 0],
        ["c", "d", "e", "f", "g", "h", "a"],
    ],
    // docs/php-parity/Collection/integer-key-order.json, "fromJson-backslashes"
    [
        "strings that end in a backslash",
        '{"2":"c\\\\","k\\\\":"\\"","0":"\\\\\\"\\\\"}',
        [2, "k\\", 0],
        ["c\\", '"', '\\"\\'],
    ],
    // docs/php-parity/Collection/integer-key-order.json, "fromJson-spaces"
    [
        "spaces around every part",
        '\n{ "2" : "c" ,\r\n\t"0"\t:\n"a : b" }\n',
        [2, 0],
        ["c", "a : b"],
    ],
    // docs/php-parity/Collection/integer-key-order.json, "fromJson-nested-keys"
    [
        "nested values with integer keys of their own",
        '{"2":[{"7":"x"},"8"],"0":{"9":{"6":"y"}},"1":[]}',
        [2, 0, 1],
        [[{ 7: "x" }, "8"], { 9: { 6: "y" } }, []],
    ],
];

describe("fromJson", () => {
    it.each(texts)("keeps the order of %s", (_, json, keys, values) => {
        expect(order(Collection.fromJson(json))).toStrictEqual({
            keys,
            values,
        });
    });

    it("lists the integer keys of a nested object ascending", () => {
        const collection = Collection.fromJson<object>(
            '{"5":{"2":"c","0":"a"},"1":"b"}',
        );

        // docs/php-parity/Collection/integer-key-order.json, "fromJson-nested-object"
        expect(collection.keys().all()).toStrictEqual([5, 1]);
        // JS-only: a nested object stays a plain object, which cannot hold PHP's order of 2 before 0
        expect(Object.keys(collection.get(5) ?? {})).toStrictEqual(["0", "2"]);
    });

    it('stores an item under the key "__proto__" without changing the prototype', () => {
        const all = Collection.fromJson(
            '{"2":"c","__proto__":{"polluted":true},"0":"a"}',
        ).all();

        // JS-only: PHP objects have no prototype that a key could name
        expect(Object.getPrototypeOf(all)).toBe(Object.prototype);
        expect(Object.keys(all)).toStrictEqual(["0", "2", "__proto__"]);
    });

    it("reads back what toJson() writes", () => {
        // docs/php-parity/Collection/integer-key-order.json, "toJson-then-fromJson"
        expect(order(Collection.fromJson(outOfOrder().toJson()))).toStrictEqual(
            { keys: [2, 0, 1], values: ["c", "a", "b"] },
        );
    });

    it("reads a string with millions of escaped characters", () => {
        const lines = "\n".repeat(5_000_000);
        const collection = Collection.fromJson(
            `{"2":${JSON.stringify(lines)},"0":"a"}`,
        );

        // JS-only: a regular expression that repeats over each escape runs out of stack at about four million
        expect(collection.keys().all()).toStrictEqual([2, 0]);
        expect(collection.first() === lines).toBe(true);
    });

    it("reads an object that casts to JSON text", () => {
        const buffer = { toString: () => '{"2":"c","0":"a"}' };
        const collection: Collection<unknown, PropertyKey> = Reflect.apply(
            Collection.fromJson,
            Collection,
            [buffer],
        );

        // JS-only: JSON.parse() casts its argument, so a caller may pass a Node Buffer
        expect(order(collection)).toStrictEqual({
            keys: [2, 0],
            values: ["c", "a"],
        });
    });

    it("casts an object to JSON text once", () => {
        const toString = vi.fn(() => '{"2":"c","0":"a"}');
        Reflect.apply(Collection.fromJson, Collection, [{ toString }]);

        // JS-only: PHP takes a string; a second cast could give other text than the one that was decoded
        expect(toString).toHaveBeenCalledTimes(1);
    });

    it("gives no items for an object that cannot be cast to a string", () => {
        const refusing = {
            toString: () => {
                throw new Error("no text");
            },
        };
        const collection: Collection<unknown, PropertyKey> = Reflect.apply(
            Collection.fromJson,
            Collection,
            [refusing],
        );

        // JS-only: PHP takes a string; what is no JSON text gives an empty collection, whatever the reason
        expect(collection.all()).toStrictEqual([]);
    });

    it("hands a subclass's constructor a plain object that holds the order itself", () => {
        const received: unknown[] = [];

        class Receiving extends Collection<unknown, PropertyKey> {
            constructor(items?: Record<PropertyKey, unknown>) {
                super(items);
                received.push(items);
            }
        }

        Receiving.fromJson('{"0":"a","2":"c"}');

        // JS-only: PHP has one array type, where a Map in place of a plain object could surprise a constructor
        expect(received).toStrictEqual([{ 0: "a", 2: "c" }]);
    });

    it("keeps later writes out of an argument that a subclass's constructor kept", () => {
        const received: unknown[] = [];

        class Keeping extends Collection<unknown, PropertyKey> {
            constructor(items?: Record<PropertyKey, unknown>) {
                super(items);
                received.push(items);
            }
        }

        const collection = Keeping.fromJson('{"a":1}').put("b", 2);

        // JS-only: PHP copies an array that is written to, so only a shared JavaScript object could show the write
        expect(received[0]).toStrictEqual({ a: 1 });
        expect(collection.all()).toStrictEqual({ a: 1, b: 2 });
    });
});

/** A collection's JSON, written in each way there is. */
const written = <
    TValue,
    TKey extends PropertyKey,
    TShape extends CollectionShape,
>(
    collection: Collection<TValue, TKey, TShape>,
) => ({
    toJson: collection.toJson(),
    string: `${collection}`,
    toJSON: JSON.stringify(collection.toJSON()),
    stringify: JSON.stringify(collection),
    inObject: JSON.stringify({ a: collection }),
    inArray: JSON.stringify([collection]),
    inItem: collect([{ a: collection }]).toJson(),
});

/** What `written()` gives when each way writes the same JSON. */
const everywhere = (json: string): ReturnType<typeof written> => ({
    toJson: json,
    string: json,
    toJSON: json,
    stringify: json,
    inObject: `{"a":${json}}`,
    inArray: `[${json}]`,
    inItem: `[{"a":${json}}]`,
});

/** The PHP array `[5 => $c, 1 => 'n']`, where `$c` is the collection above. */
const nested = () =>
    collect(
        new Map<number, unknown>([
            [5, outOfOrder()],
            [1, "n"],
        ]),
    );

/** Keys that a plain object keeps in place, around the two array indexes it would list first. */
const specialKeys = () =>
    collect(
        new Map<string | number, string>([
            [4294967295, "b"],
            [-1, "n"],
            ["01", "z"],
            [2, "c"],
            ["-0", "m"],
            ["", "e"],
            ["__proto__", "p"],
            [0, "a"],
        ]),
    );

/** Collections written in each way, and their JSON. */
const encoded: Array<[string, () => ReturnType<typeof written>, string]> = [
    // docs/php-parity/Collection/integer-key-order.json, "toJson-order", "string-cast-order",
    // "toJson-collection-in-array", "toJson-collection-in-list" and "toJson-collection-in-item"
    [
        "integer keys out of ascending order",
        () => written(outOfOrder()),
        '{"2":"c","0":"a","1":"b"}',
    ],
    // docs/php-parity/Collection/integer-key-order.json, "toJson-mixed-keys"
    [
        "a string key between integer keys",
        () =>
            written(
                collect(
                    new Map<string | number, string>([
                        [5, "a"],
                        ["x", "b"],
                        [2, "c"],
                    ]),
                ),
            ),
        '{"5":"a","x":"b","2":"c"}',
    ],
    // docs/php-parity/Collection/integer-key-order.json, "toJson-special-keys"
    [
        "keys that only look like an array's indexes",
        () => written(specialKeys()),
        '{"4294967295":"b","-1":"n","01":"z","2":"c","-0":"m","":"e","__proto__":"p","0":"a"}',
    ],
    // docs/php-parity/Collection/integer-key-order.json, "toJson-empty-values"
    [
        "values that are empty in PHP",
        () =>
            written(
                collect(
                    new Map<number, unknown>([
                        [2, null],
                        [0, false],
                        [1, 0],
                    ]),
                ),
            ),
        '{"2":null,"0":false,"1":0}',
    ],
    // docs/php-parity/Collection/integer-key-order.json, "toJson-nested-collection"
    [
        "a collection inside a collection",
        () => written(nested()),
        '{"5":{"2":"c","0":"a","1":"b"},"1":"n"}',
    ],
    // docs/php-parity/Collection/integer-key-order.json, "jsonable-items"
    [
        "a Jsonable item",
        () => written(collect([new JsonableOutOfOrder()])),
        '[{"2":"c","0":"a"}]',
    ],
    // docs/php-parity/Collection/integer-key-order.json, "sort-then-toJson"
    [
        "sorted items",
        () => written(unsorted().sort()),
        '{"7":1,"3":2,"5":3,"9":4}',
    ],
];

describe("every way to write JSON", () => {
    it.each(encoded)("keeps the order of %s", (_, write, json) => {
        expect(write()).toStrictEqual(everywhere(json));
    });
});

describe("toJson", () => {
    it("answers for no item and for one", () => {
        // docs/php-parity/Collection/integer-key-order.json, "toJson-empty"
        expect(collect([]).toJson()).toBe("[]");
        // docs/php-parity/Collection/integer-key-order.json, "toJson-one-item"
        expect(collect(new Map([[3, "a"]])).toJson()).toBe('{"3":"a"}');
    });

    it("writes only the keys that a list names", () => {
        // JS-only: PHP takes flags here, and JSON.stringify() writes the keys in the order the list names them
        expect(outOfOrder().toJson(["0", "2"])).toBe('{"0":"a","2":"c"}');
        expect(outOfOrder().toJson(["2", "0"])).toBe('{"2":"c","0":"a"}');
    });

    it("hands a replacer each item in the order they are held", () => {
        const seen: string[] = [];
        const json = outOfOrder().toJson((key, value) => {
            seen.push(key);

            return key === "0" ? undefined : value;
        });

        // JS-only: PHP takes flags here, and calls no replacer
        expect(json).toBe('{"2":"c","1":"b"}');
        expect(seen).toStrictEqual(["", "2", "0", "1"]);
    });

    it("writes what a subclass's jsonSerialize() adds and removes", () => {
        class Editing extends Collection<string, number, "keyed"> {
            override jsonSerialize() {
                const items = super.jsonSerialize() as Record<number, unknown>;
                delete items[0];
                items[7] = "z";

                return items;
            }
        }

        const collection = new Editing(
            new Map([
                [2, "c"],
                [0, "a"],
                [1, "b"],
            ]),
        );

        // JS-only: PHP's jsonSerialize() gives an array, and here an object that orders its own keys must take edits
        expect(collection.toJson()).toBe('{"2":"c","1":"b","7":"z"}');
    });

    it("keeps the order of an item whose toJSON() gives a collection", () => {
        class Wrapper {
            toJSON() {
                return outOfOrder().toJSON();
            }
        }

        // JS-only: toJSON is JavaScript's own serialization hook, which PHP has no counterpart for
        expect(collect([new Wrapper()]).toJson()).toBe(
            '[{"2":"c","0":"a","1":"b"}]',
        );
    });
});

describe("toPrettyJson", () => {
    it("writes the keys in the order they are held", () => {
        // docs/php-parity/Collection/integer-key-order.json, "toPrettyJson-order"
        expect(outOfOrder().toPrettyJson()).toBe(
            '{\n    "2": "c",\n    "0": "a",\n    "1": "b"\n}',
        );
    });
});

// JS-only: PHP gives an array, which holds any order itself; a JavaScript object needs a Proxy around it to do so.
describe("toJSON", () => {
    /** The object that JSON.stringify() is given, whose keys are out of ascending order. */
    const given = () => outOfOrder().toJSON() as Record<string, unknown>;

    it("can be copied into a plain object", () => {
        expect({ ...given() }).toStrictEqual({ 0: "a", 1: "b", 2: "c" });
        expect(structuredClone({ ...given() })).toStrictEqual({
            0: "a",
            1: "b",
            2: "c",
        });
    });

    it("lists its keys in the order they are held", () => {
        expect(Object.entries(given())).toStrictEqual([
            ["2", "c"],
            ["0", "a"],
            ["1", "b"],
        ]);
    });

    it("lists a key that was defined on it as non-enumerable", () => {
        const items = Object.defineProperty(given(), "hidden", { value: 1 });

        // JS-only: a proxy whose list of own keys leaves out a non-configurable one throws a TypeError.
        expect(Object.getOwnPropertyNames(items)).toStrictEqual([
            "2",
            "0",
            "1",
            "hidden",
        ]);
        expect(JSON.stringify(items)).toBe('{"2":"c","0":"a","1":"b"}');
    });

    it("writes a key that was added to it", () => {
        const items = given();
        items["7"] = "z";

        expect(JSON.stringify(items)).toBe('{"2":"c","0":"a","1":"b","7":"z"}');
    });

    it("leaves out a key that was deleted from it", () => {
        const items = given();
        delete items["0"];

        expect(JSON.stringify(items)).toBe('{"2":"c","1":"b"}');
    });

    it("can be frozen and then encoded", () => {
        const items = Object.freeze(given());

        expect(Object.isFrozen(items)).toBe(true);
        expect(JSON.stringify(items)).toBe('{"2":"c","0":"a","1":"b"}');
    });

    it("cannot be cloned, unlike its decoded JSON", () => {
        const decoded: unknown = JSON.parse(outOfOrder().toJson());

        expect(() => structuredClone(given())).toThrow(
            expect.objectContaining({ name: "DataCloneError" }),
        );
        expect(structuredClone(decoded)).toStrictEqual({
            0: "a",
            1: "b",
            2: "c",
        });
    });

    it("can be cloned when a plain object holds the order itself", () => {
        const items = collect({ 3: "c", 5: "e", x: "f" }).toJSON();

        expect(structuredClone(items)).toStrictEqual({
            3: "c",
            5: "e",
            x: "f",
        });
    });
});

/** What dump() logs for a collection, call by call. */
const logged = <
    TValue,
    TKey extends PropertyKey,
    TShape extends CollectionShape,
>(
    collection: Collection<TValue, TKey, TShape>,
    ...args: unknown[]
) => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});

    try {
        collection.dump(...args);

        return log.mock.calls;
    } finally {
        log.mockRestore();
    }
};

/** The entries of the Map that dump() logs for a collection, as toStrictEqual() ignores the order of a Map. */
const loggedEntries = <
    TValue,
    TKey extends PropertyKey,
    TShape extends CollectionShape,
>(
    collection: Collection<TValue, TKey, TShape>,
) => {
    const [[items] = []] = logged(collection);

    return items instanceof Map ? [...items] : items;
};

describe("dump", () => {
    it("logs a sorted collection as a Map in its order, each key as PHP stores it", () => {
        const sorted = collect({ 3: "Bo", 7: "Al" }).sort();
        const map = new Map([
            [7, "Al"],
            [3, "Bo"],
        ]);

        // docs/php-parity/Collection/integer-key-order.json, "sort-then-dump"
        expect(logged(sorted, "sorted")).toStrictEqual([[map, "sorted"]]);
        expect(loggedEntries(sorted)).toStrictEqual([...map]);
    });

    it.each<[string, () => unknown, unknown]>([
        ["a list", () => logged(collect(["b", "a"]).sort()), ["a", "b"]],
        [
            "text keys",
            () => logged(collect({ b: 2, a: 1 }).sort()),
            { a: 1, b: 2 },
        ],
        [
            "ascending ids",
            () => logged(collect({ 3: "a", 7: "b" })),
            { 3: "a", 7: "b" },
        ],
        [
            "ids stored in ascending order",
            () =>
                logged(
                    collect<Record<number, string>>({}).put(1, "a").put(2, "b"),
                ),
            { 1: "a", 2: "b" },
        ],
    ])("logs the items as all() gives them for %s", (_, dump, items) => {
        // JS-only: a Map is logged only where a plain object cannot list the keys in PHP's order.
        expect(dump()).toStrictEqual([[items]]);
    });

    it("leaves out an item that a subclass's all() hides", () => {
        // docs/php-parity/Collection/integer-key-order.json, "dump-subclass-hiding"
        expect(loggedEntries(hidingOutOfOrder())).toStrictEqual([
            [2, "c"],
            [1, "b"],
        ]);
    });

    it("logs an item that a subclass's all() adds or changes", () => {
        // docs/php-parity/Collection/integer-key-order.json, "dump-subclass-editing"
        expect(loggedEntries(editingOutOfOrder())).toStrictEqual([
            [2, "C"],
            [0, "a"],
            [9, "z"],
        ]);
    });

    it("logs a plain object when all() hides the only item out of order", () => {
        const collection = new Hiding(
            new Map([
                [1, "a"],
                [0, "b"],
                [2, "c"],
            ]),
        );

        // JS-only: a Map is logged only where a plain object cannot list the keys in PHP's order.
        expect(logged(collection)).toStrictEqual([[{ 1: "a", 2: "c" }]]);
    });

    it("logs the list that a subclass's all() gives", () => {
        class Listed extends Collection<string, number, "keyed"> {
            override all(): never {
                return ["x", "y"] as never;
            }
        }
        const collection = new Listed(
            new Map([
                [1, "b"],
                [0, "a"],
            ]),
        );

        // JS-only: PHP's list holds its own order, which the stored order of the keys must not change.
        expect(logged(collection)).toStrictEqual([[["x", "y"]]]);
    });

    it("logs a key written through all() last", () => {
        const collection = numbersOutOfOrder();
        collection.all()["w"] = 3;

        // JS-only: all() hands out the items themselves, so a key can arrive that the stored order does not know.
        expect(loggedEntries(collection)).toStrictEqual([
            [7, 1],
            [5, 2],
            ["w", 3],
        ]);
    });

    it("logs an item under a symbol key beside a stored order", () => {
        // JS-only: PHP has no symbol key; the log must not lose what keys() leaves out.
        expect(loggedEntries(symbolBesideOrder())).toStrictEqual([
            [2, "c"],
            [0, "a"],
            [marker, "s"],
        ]);
    });

    it("reads all() once", () => {
        const collection = outOfOrder();
        const all = vi.spyOn(collection, "all");
        logged(collection);

        // JS-only: a subclass's all() may do work, and Laravel's dump() calls it once.
        expect(all).toHaveBeenCalledTimes(1);
    });
});

describe("dataFlatten", () => {
    it("reads a collection in the order it holds its items", () => {
        // docs/php-parity/Arr/nested-collection-order.json, "flatten-direct"
        expect(dataFlatten(outOfOrder())).toStrictEqual(["c", "a", "b"]);
    });
});

describe("dataCollapse", () => {
    it("reads a collection in the order it holds its items", () => {
        const items = collect(
            new Map([
                [2, ["c"]],
                [0, ["a"]],
                [1, ["b"]],
            ]),
        );

        // docs/php-parity/Arr/nested-collection-order.json, "collapse-direct"
        expect(dataCollapse(items)).toStrictEqual(["c", "a", "b"]);
    });
});
