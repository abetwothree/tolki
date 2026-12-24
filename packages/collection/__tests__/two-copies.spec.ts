import { collect, Collection } from "@tolki/collection";
import { isFunction } from "@tolki/utils";
import { describe, expect, it, vi } from "vitest";

type Collect = typeof collect;

/** The mark that each copy's collections carry. */
const mark = Symbol.for("@tolki/collection");

/** Load another copy of the package, whose Collection is another class. */
const loadAnotherCopy = async () => {
    vi.resetModules();

    return await import("../src/collection.js");
};

const another = await loadAnotherCopy();

/** Another copy as versions 1.0.0 to 1.0.5 are published: the same class without the mark. */
const published = await loadAnotherCopy();
Reflect.deleteProperty(published.Collection.prototype, mark);

/** The other copies, each by its collect(). */
const copies: Array<[copy: string, other: Collect]> = [
    ["another copy", another.collect],
    ["a published copy, which has no mark", published.collect],
];

/** The calls that take a collection, and what each gives when it is one of the same copy. */
const calls: Array<
    [call: string, run: (other: Collect) => unknown, result: unknown]
> = [
    [
        "mapWithKeys()",
        (other) =>
            collect([1])
                .mapWithKeys(() => other({ k: "v" }))
                .all(),
        { k: "v" },
    ],
    ["wrap()", (other) => Collection.wrap(other([1, 2])).all(), [1, 2]],
    ["unwrap()", (other) => Collection.unwrap(other([1, 2])), [1, 2]],
    [
        "only()",
        (other) =>
            collect({ a: 1, b: 2 })
                .only(other(["a"]))
                .all(),
        { a: 1 },
    ],
    [
        "except()",
        (other) =>
            collect({ a: 1, b: 2 })
                .except(other(["a"]))
                .all(),
        { b: 2 },
    ],
    [
        "select()",
        (other) =>
            collect([{ a: 1, b: 2 }])
                .select(other(["a"]))
                .all(),
        [{ a: 1 }],
    ],
    ["pull()", (other) => collect({ u: other({ a: 1 }) }).pull("u.a"), 1],
    [
        "collapse()",
        (other) =>
            collect([
                other(
                    new Map([
                        [2, "c"],
                        [0, "a"],
                    ]),
                ),
            ])
                .collapse()
                .all(),
        ["c", "a"],
    ],
    [
        "merge()",
        (other) =>
            collect([1])
                .merge(other([2]))
                .all(),
        [1, 2],
    ],
    [
        "zip()",
        (other) =>
            collect([1])
                .zip(other([2]))
                .toArray(),
        [[1, 2]],
    ],
];

/**
 * Protected members that another version of the package may lack, so this copy reads none of them. orderedEntries() is
 * not among them, as `@tolki/path` calls it on a collection of any copy.
 */
const protectedMembers: PropertyKey[] = [
    "entriesInOrder",
    "items",
    "keyOrder",
    "orderedItems",
    "orderedValues",
];

/** Collect in another copy, whose collections throw when a protected member of theirs is read from outside. */
const collectGuarded = ((items: unknown) =>
    new Proxy(another.collect(items) as object, {
        get: (target, key) => {
            if (protectedMembers.includes(key)) {
                throw new Error(`${String(key)} was read`);
            }

            const value: unknown = Reflect.get(target, key, target);

            // Bound, so that the other copy's own code still reads what it needs.
            return isFunction(value) ? value.bind(target) : value;
        },
    })) as Collect;

// JS-only: PHP loads a class once, so Laravel never meets a second Collection class. That holds for every test here.
describe("a collection from another copy of the package", () => {
    it("is no instance of this copy's Collection", () => {
        expect(another.collect([1])).not.toBeInstanceOf(Collection);
        expect(published.collect([1])).not.toBeInstanceOf(Collection);
        expect(mark in another.collect([1])).toBe(true);
        expect(mark in published.collect([1])).toBe(false);
    });

    it.each(calls)("reads one from the same copy in %s", (_, run, result) => {
        expect(run(collect)).toStrictEqual(result);
    });

    it.each(calls)("reads another copy in %s", (_, run, result) => {
        expect(run(another.collect)).toStrictEqual(result);
    });

    it.each(calls)(
        "reads the published copies, which have no mark, in %s",
        (_, run, result) => {
            expect(run(published.collect)).toStrictEqual(result);
        },
    );

    it.each(protectedMembers)("throws when %s is read from outside", (key) => {
        expect(() => Reflect.get(collectGuarded([1]), key)).toThrow(
            `${String(key)} was read`,
        );
    });

    it.each(calls)(
        "calls no protected method of another copy in %s",
        (_, run, result) => {
            expect(run(collectGuarded)).toStrictEqual(result);
        },
    );

    it.each(copies)("keeps the order of the keys of %s", (_, other) => {
        const outOfOrder = other(
            new Map([
                [2, "c"],
                [0, "a"],
            ]),
        );
        const collected = collect(outOfOrder);
        const mapped = collect([1]).mapWithKeys(() => outOfOrder);

        expect(collected.keys().all()).toStrictEqual([2, 0]);
        expect(collected.values().all()).toStrictEqual(["c", "a"]);
        expect(mapped.keys().all()).toStrictEqual([2, 0]);
        expect(mapped.values().all()).toStrictEqual(["c", "a"]);
    });

    it.each(copies)("takes what pull() removes out of %s", (_, other) => {
        const user = other({ a: 1, b: 2 });
        collect({ user }).pull("user.a");

        expect(user.all()).toStrictEqual({ b: 2 });
    });

    it("knows a copy whose protected methods have other names by its mark", () => {
        class Renamed {
            get [mark]() {
                return true;
            }

            all() {
                return [1, 2];
            }

            toArray() {
                return ["from toArray()"];
            }
        }

        expect(collect(new Renamed()).all()).toStrictEqual([1, 2]);
        expect(Collection.unwrap(new Renamed())).toStrictEqual([1, 2]);
    });
});

describe("a collection behind a proxy", () => {
    it.each([["this copy", collect] as [string, Collect], ...copies])(
        "recognises a collection behind a proxy, from %s",
        (_, other) => {
            const proxy = new Proxy(other([1, 2]), {});

            // JS-only: PHP has no object that stands for another, as a Vue reactive() collection does.
            expect(Collection.wrap(proxy).all()).toStrictEqual([1, 2]);
            expect(collect([0]).merge(proxy).all()).toStrictEqual([0, 1, 2]);
            expect(
                collect({ 1: "b", 2: "c", 3: "d" }).only(proxy).all(),
            ).toStrictEqual({ 1: "b", 2: "c" });
        },
    );
});

describe("an object that is no collection", () => {
    const all = () => [];
    const data = {
        [mark]: true,
        all,
        toArray: all,
        orderedEntries: all,
        entriesInOrder: all,
    };

    class Session {
        id = 1;

        all() {
            return [];
        }
    }

    class Ledger extends Session {
        orderedEntries() {
            return [];
        }

        toArray() {
            return [];
        }
    }

    class Archive extends Session {
        orderedEntries() {
            return [];
        }

        entriesInOrder() {
            return [];
        }
    }

    // JS-only: a plain object and a Map stand for PHP arrays, so a method's name on one is a key.
    it.each<[string, unknown, unknown]>([
        ["a plain object with an all()", { all }, { all }],
        ["a plain object with every name and the mark", data, data],
        ["a Map", new Map([["all", all]]), { all }],
        ["an array", [1, 2], [1, 2]],
    ])("does not take %s for a collection", (_, value, items) => {
        expect(Collection.wrap(value).all()).toStrictEqual(items);
        expect(Collection.unwrap(value)).toBe(value);
    });

    // JS-only: Laravel knows a collection by its interface, where a class here may share some of its method names.
    it.each<[string, object]>([
        ["neither toArray() nor a collection's other names", new Session()],
        ["no entriesInOrder()", new Ledger()],
        ["no toArray()", new Archive()],
    ])("does not take an instance with %s for a collection", (_, value) => {
        expect(Collection.wrap(value).all()).toStrictEqual([value]);
        expect(Collection.unwrap(value)).toBe(value);
    });
});

describe("the mark", () => {
    it("shows in no list of a collection's members and not in its JSON", () => {
        const collection = collect({ a: 1 });

        // JS-only: PHP needs no mark.
        expect(Reflect.ownKeys(collection)).not.toContain(mark);
        expect(Object.keys(Collection.prototype)).toStrictEqual([]);
        expect(Object.getOwnPropertySymbols({ ...collection })).toStrictEqual(
            [],
        );
        expect(JSON.stringify(collection)).toBe('{"a":1}');
    });
});
