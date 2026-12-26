import { collect, Collection } from "@tolki/collection";
import { MultipleItemsFoundException } from "@tolki/utils";
import { describe, expect, it, vi } from "vitest";

import { farList } from "../../arr/__tests__/missing-index-rows.js";
import { call } from "./helpers.js";

/** A list with an item at each given index and none at the others, as PHP's `[0 => 1, 2 => 3]`. */
const listOf = <TValue>(items: Record<number, TValue>): TValue[] =>
    Object.assign([], items);

/** The list `[1, , 3]`. */
const numbers = () => listOf({ 0: 1, 2: 3 });

/** Rows under the same keys. */
const rows = () => listOf({ 0: { v: 1 }, 2: { v: 3 } });

/** Lists under the same keys. */
const lists = () => listOf<unknown[]>({ 0: [1, "a"], 2: [3, "b"] });

/** The keys and values of a collection, in the order it holds them. */
interface Held {
    keys: unknown[];
    values: unknown[];
}

/** A collection as its keys and values, one inside it too; any other value as it is. */
const shown = (value: unknown): unknown =>
    value instanceof Collection
        ? {
              keys: value.keys().all(),
              values: value.values().all().map(shown),
          }
        : value;

/** What shown() gives for a collection with these keys and values. */
const held = (keys: unknown[], values: unknown[]): Held => ({ keys, values });

/** What shown() gives for a list of these values. */
const listed = (...values: unknown[]): Held => held([...values.keys()], values);

/** Both items under their own keys, and each one alone. */
const both = held([0, 2], [1, 3]);
const one = held([0], [1]);
const three = held([2], [3]);

/** The method a transcript's label names: the label up to its first dash, after which it names the case. */
const methodOf = (label: string) => label.replace(/-.*/, "");

const isNull = (value: unknown) => value == null;

/** A class that keeps the arguments it is constructed with. */
class Args {
    args: unknown[];

    constructor(...args: unknown[]) {
        this.args = args;
    }
}

class User {
    constructor(readonly id: number) {}
}

/** A value whose toArray() gives a list with a missing index. */
class Lister {
    toArray() {
        return numbers();
    }
}

/** A collection whose all() gives a list with a missing index. */
class Sparse extends Collection<number> {
    override all() {
        return numbers();
    }
}

describe("a list with a missing index", () => {
    // docs/php-parity/Collection/missing-index.json, each row under the label it starts with
    it.each<[label: string, args: unknown[], result: unknown]>([
        ["all", [], { 0: 1, 2: 3 }],
        ["collect", [], both],
        ["toBase", [], both],
        ["toArray", [], { 0: 1, 2: 3 }],
        ["jsonSerialize", [], { 0: 1, 2: 3 }],
        ["toJson", [], '{"0":1,"2":3}'],
        ["toPrettyJson", [], '{\n    "0": 1,\n    "2": 3\n}'],
        ["count", [], 2],
        ["isEmpty", [], false],
        ["isNotEmpty", [], true],
        ["keys", [], listed(0, 2)],
        ["values", [], listed(1, 3)],
        ["flip", [], held([1, 3], [0, 2])],
        ["reverse", [], held([2, 0], [3, 1])],
        ["dot-missing-index", [], both],
        ["undot", [], both],
        ["flatten", [], listed(1, 3)],
        ["collapse", [], listed()],
        ["collapseWithKeys", [], listed()],
        ["get", [2], 3],
        ["get-missing", [1], null],
        ["get-missing-default", [1, "default"], "default"],
        ["has", [1], false],
        ["has-list", [[0, 2]], true],
        ["hasAny", [1], false],
        ["hasAny-list", [[1, 2]], true],
        ["offsetExists", [1], false],
        ["offsetGet", [2], 3],
        ["only", [[0, 1]], one],
        ["except", [[0, 1]], three],
        ["contains", [null], false],
        ["doesntContain", [null], true],
        ["some", [null], false],
        ["containsStrict", [null], false],
        ["doesntContainStrict", [null], true],
        ["search", [null], false],
        ["whereNotNull", [], both],
        ["reject-null", [null], both],
        ["search-held", [3], 2],
        ["before", [3], 1],
        ["after", [1], 3],
        ["last-missing-index", [], 3],
        ["sum", [], 4],
        ["avg", [], 2],
        ["average", [], 2],
        ["median", [], 2],
        ["mode", [], [1, 3]],
        ["min", [], 1],
        ["max", [], 3],
        ["countBy", [], held([1, 3], [1, 1])],
        ["implode", [","], "1,3"],
        ["join", [", "], "1, 3"],
        ["join-final-glue", [", ", " and "], "1 and 3"],
        ["filter", [], both],
        ["unique", [], both],
        ["uniqueStrict", [], both],
        ["slice", [1], three],
        ["slice-length", [1, 1], three],
        ["skip", [1], three],
        ["take", [2], both],
        ["take-negative", [-1], three],
        ["forPage", [2, 1], three],
        ["nth", [1], listed(1, 3)],
        ["nth-offset", [1, 1], listed(3)],
        ["skipUntil", [3], three],
        ["skipWhile", [1], three],
        ["takeUntil", [3], one],
        ["chunk", [1], listed(one, three)],
        ["chunk-without-keys", [1, false], listed(one, listed(3))],
        ["split", [2], listed(one, listed(3))],
        ["splitIn", [2], listed(one, three)],
        ["sliding", [], listed(both)],
        ["sliding-one", [1], listed(one, three)],
        ["sort-missing-index", [], both],
        ["sortDesc", [], held([2, 0], [3, 1])],
        ["sortKeys", [], both],
        ["sortKeysDesc", [], held([2, 0], [3, 1])],
        ["pad", [4, 0], listed(1, 3, 0, 0)],
        ["pad-left", [-4, 0], listed(0, 0, 1, 3)],
        ["pad-long-enough", [2, 0], both],
        ["multiply", [2], listed(1, 3, 1, 3)],
        ["concat", [["a", "b"]], held([0, 2, 3, 4], [1, 3, "a", "b"])],
        ["merge", [["a", "b"]], listed(1, 3, "a", "b")],
        ["mergeRecursive", [["a", "b"]], listed(1, 3, "a", "b")],
        ["union", [["a", "b"]], held([0, 2, 1], [1, 3, "b"])],
        [
            "replace-missing-index",
            [listOf({ 1: "d", 2: "e" })],
            held([0, 2, 1], [1, "e", "d"]),
        ],
        [
            "replaceRecursive",
            [listOf({ 1: "d", 2: "e" })],
            held([0, 2, 1], [1, "e", "d"]),
        ],
        [
            "zip",
            [[4, 5, 6]],
            listed(listed(1, 4), listed(3, 5), listed(null, 6)),
        ],
        [
            "crossJoin",
            [["a", "b"]],
            listed([1, "a"], [1, "b"], [3, "a"], [3, "b"]),
        ],
        ["combine", [[4, 5]], held([1, 3], [4, 5])],
        ["diff", [[1, null]], three],
        ["diffAssoc", [[1, null]], three],
        ["diffKeys", [[1, null]], three],
        ["intersect", [[1, null]], one],
        ["intersectAssoc", [[1, null, 3]], both],
        ["intersectByKeys", [[7, 8, 9]], both],
        ["ensure", ["int"], both],
        ["random-every-item", [2], listed(1, 3)],
        ["random-every-item-with-keys", [2, true], both],
    ])("gives Laravel's answer for %s", (label, args, result) => {
        expect(
            shown(call(collect(numbers()), methodOf(label), ...args)),
        ).toStrictEqual(result);
    });

    // docs/php-parity/Collection/missing-index.json, each row under the label it starts with
    it.each<
        [label: string, items: unknown[], args: unknown[], result: unknown]
    >([
        ["first", listOf({ 1: 1, 2: 3 }), [], 1],
        ["firstOrFail", listOf({ 1: 1, 2: 3 }), [], 1],
        ["hasSole", listOf({ 2: 3 }), [], true],
        ["hasMany", listOf({ 2: 3 }), [], false],
        ["containsOneItem", listOf({ 2: 3 }), [], true],
        ["containsManyItems", listOf({ 2: 3 }), [], false],
        [
            "reject",
            listOf<unknown>({ 0: 0, 2: false }),
            [],
            held([0, 2], [0, false]),
        ],
        ["duplicates", listOf({ 0: 1, 2: 1, 3: null }), [], held([2], [1])],
        [
            "duplicatesStrict",
            listOf({ 0: 1, 2: 1, 3: null }),
            [],
            held([2], [1]),
        ],
        ["takeWhile", listOf({ 0: 1, 2: 1, 3: 3 }), [1], held([0, 2], [1, 1])],
        [
            "whereNull",
            listOf({ 0: null, 2: null }),
            [],
            held([0, 2], [null, null]),
        ],
        [
            "whereNull-key",
            listOf({ 0: { v: null }, 2: { v: null } }),
            ["v"],
            held([0, 2], [{ v: null }, { v: null }]),
        ],
        [
            "whereInstanceOf",
            listOf({ 0: new User(1), 2: new User(3) }),
            [User],
            held([0, 2], [new User(1), new User(3)]),
        ],
        ["pluck", rows(), ["v"], listed(1, 3)],
        ["pluck-key", rows(), ["v", "v"], held([1, 3], [1, 3])],
        ["select", rows(), [["v"]], held([0, 2], [{ v: 1 }, { v: 3 }])],
        ["value", rows(), ["v"], 1],
        ["firstWhere", rows(), ["v", "!=", 1], { v: 3 }],
        ["where", rows(), ["v", 3], held([2], [{ v: 3 }])],
        ["whereStrict", rows(), ["v", 3], held([2], [{ v: 3 }])],
        ["whereIn", rows(), ["v", [1, 3]], held([0, 2], [{ v: 1 }, { v: 3 }])],
        [
            "whereInStrict",
            rows(),
            ["v", [1, 3]],
            held([0, 2], [{ v: 1 }, { v: 3 }]),
        ],
        ["whereNotIn", rows(), ["v", [1]], held([2], [{ v: 3 }])],
        ["whereNotInStrict", rows(), ["v", [1]], held([2], [{ v: 3 }])],
        ["whereBetween", rows(), ["v", [2, 4]], held([2], [{ v: 3 }])],
        ["whereNotBetween", rows(), ["v", [2, 4]], held([0], [{ v: 1 }])],
        ["whereNotNull-key", rows(), ["v"], held([0, 2], [{ v: 1 }, { v: 3 }])],
        [
            "sortBy-list",
            rows(),
            [[["v", "desc"]]],
            held([2, 0], [{ v: 3 }, { v: 1 }]),
        ],
        [
            "sortByDesc-list",
            rows(),
            [["v"]],
            held([2, 0], [{ v: 3 }, { v: 1 }]),
        ],
        ["collapse-lists", lists(), [], listed(1, "a", 3, "b")],
        ["collapseWithKeys-lists", lists(), [], listed(3, "b")],
        ["flatten-lists", lists(), [], listed(1, "a", 3, "b")],
    ])("gives Laravel's answer for %s", (label, items, args, result) => {
        expect(
            shown(call(collect(items), methodOf(label), ...args)),
        ).toStrictEqual(result);
    });

    // docs/php-parity/Collection/missing-index.json, each row under the label it starts with
    it.each<
        [
            label: string,
            answer: (...args: never[]) => unknown,
            rest: unknown[],
            result: unknown,
            calls?: unknown[][],
        ]
    >([
        ["each", () => null, [], both],
        ["map-missing-index", (v) => v, [], both],
        ["flatMap", (v, k) => [v, k], [], listed(1, 0, 3, 2)],
        ["mapWithKeys", (v, k) => ({ [v]: k }), [], held([1, 3], [0, 2])],
        ["mapToDictionary", (v) => ({ g: v }), [], held(["g"], [[1, 3]])],
        ["mapToGroups", (v) => ({ g: v }), [], held(["g"], [listed(1, 3)])],
        ["groupBy", () => "g", [], held(["g"], [listed(1, 3)])],
        ["groupBy-preserve-keys", () => "g", [true], held(["g"], [both])],
        ["keyBy", (v) => v, [], held([1, 3], [1, 3])],
        ["countBy-callback", () => "g", [], held(["g"], [2])],
        ["contains-callback", isNull, [], false],
        ["doesntContain-callback", isNull, [], true],
        ["some-callback", isNull, [], false],
        ["containsStrict-callback", isNull, [], false],
        ["doesntContainStrict-callback", isNull, [], true],
        ["search-callback", isNull, [], false],
        ["before-callback", (v) => v === 3, [], 1],
        ["after-callback", (v) => v === 1, [], 3, [[1, 0]]],
        ["first-callback", isNull, [], null],
        ["first-callback-default", isNull, ["default"], "default"],
        [
            "last-callback",
            isNull,
            ["default"],
            "default",
            [
                [3, 2],
                [1, 0],
            ],
        ],
        ["firstOrFail-callback", (v) => v === 3, [], 3],
        ["sole-callback", (v) => v === 3, [], 3],
        ["hasSole-callback", isNull, [], false],
        ["hasMany-callback", () => true, [], true],
        ["containsOneItem-callback", isNull, [], false],
        ["containsManyItems-callback", () => true, [], true],
        ["every", (v) => !isNull(v), [], true],
        ["filter-callback", isNull, [], listed()],
        ["filter-callback-true", () => true, [], both],
        ["reject-callback", isNull, [], both],
        ["partition", (v) => v > 1, [], listed(three, one)],
        ["percentage", (v) => v === 1, [], 50],
        ["skipUntil-callback", (v) => v > 1, [], three],
        ["skipWhile-callback", (v) => v === 1, [], three],
        ["takeUntil-callback", isNull, [], both],
        ["takeWhile-callback", () => true, [], both],
        ["chunkWhile", () => true, [], listed(both), [[3, 2, one]]],
        [
            "chunkWhile-split",
            () => false,
            [],
            listed(one, three),
            [[3, 2, one]],
        ],
        [
            "chunkBy",
            (v) => v,
            [],
            listed(one, three),
            [
                [3, 2],
                [1, 0],
            ],
        ],
        ["unique-callback", () => "same", [], one],
        ["uniqueStrict-callback", (v) => v, [], both],
        ["duplicates-callback", () => "same", [], held([2], ["same"])],
        ["duplicatesStrict-callback", () => "same", [], held([2], ["same"])],
        ["sortBy", (v) => -v, [], held([2, 0], [3, 1])],
        ["sortByDesc", (v) => v, [], held([2, 0], [3, 1])],
        ["sum-callback", (v) => v, [], 4],
        ["min-callback", (v) => v, [], 1, [[1], [3]]],
        ["max-callback", (v) => v, [], 3, [[1], [3]]],
        ["implode-callback", (v) => v, [","], "1,3"],
        [
            "reduce",
            (carry, v) => carry + v,
            [0],
            4,
            [
                [0, 1, 0],
                [1, 3, 2],
            ],
        ],
        [
            "reduceWithKeys",
            (carry, _, k) => carry + k,
            [0],
            2,
            [
                [0, 1, 0],
                [0, 3, 2],
            ],
        ],
        [
            "reduceSpread",
            (sum, keys, v, k) => [sum + v, keys + k],
            [0, 0],
            [4, 2],
            [
                [0, 0, 1, 0],
                [1, 0, 3, 2],
            ],
        ],
        ["pipe", (c) => call(c, "sum"), [], 4, [[both]]],
        ["tap", (c) => call(c, "sum"), [], both, [[both]]],
        ["whenEmpty", () => null, [], both, []],
        [
            "whenNotEmpty",
            (c) => call(c, "concat", ["adam"]),
            [],
            held([0, 2, 3], [1, 3, "adam"]),
            [[both, true]],
        ],
        [
            "unlessEmpty",
            (c) => call(c, "concat", ["adam"]),
            [],
            held([0, 2, 3], [1, 3, "adam"]),
            [[both, true]],
        ],
        ["unlessNotEmpty", () => null, [], both, []],
        ["transform", (v) => v * 2, [], held([0, 2], [2, 6])],
    ])(
        "runs the callback for the items only, for %s",
        (
            label,
            answer,
            rest,
            result,
            calls = [
                [1, 0],
                [3, 2],
            ],
        ) => {
            const seen: unknown[][] = [];
            const callback = (...args: never[]) => {
                seen.push(args.map(shown));

                return answer(...args);
            };

            expect(
                shown(
                    call(
                        collect(numbers()),
                        methodOf(label),
                        callback,
                        ...rest,
                    ),
                ),
            ).toStrictEqual(result);
            expect(seen).toStrictEqual(calls);
        },
    );

    // docs/php-parity/Collection/missing-index.json, each row under the label it starts with
    it.each<
        [label: string, args: unknown[], returned: unknown, after: unknown]
    >([
        ["add", [6], held([0, 2, 3], [1, 3, 6]), held([0, 2, 3], [1, 3, 6])],
        [
            "push",
            [4, 5],
            held([0, 2, 3, 4], [1, 3, 4, 5]),
            held([0, 2, 3, 4], [1, 3, 4, 5]),
        ],
        ["unshift", ["a", "b"], listed("a", "b", 1, 3), listed("a", "b", 1, 3)],
        ["prepend", ["zero"], listed("zero", 1, 3), listed("zero", 1, 3)],
        [
            "prepend-key",
            [0, "zero"],
            held(["zero", 0, 2], [0, 1, 3]),
            held(["zero", 0, 2], [0, 1, 3]),
        ],
        [
            "prepend-missing-key",
            ["one", 1],
            held([1, 0, 2], ["one", 1, 3]),
            held([1, 0, 2], ["one", 1, 3]),
        ],
        [
            "put",
            ["name", "dayle"],
            held([0, 2, "name"], [1, 3, "dayle"]),
            held([0, 2, "name"], [1, 3, "dayle"]),
        ],
        [
            "put-missing",
            [1, "dayle"],
            held([0, 2, 1], [1, 3, "dayle"]),
            held([0, 2, 1], [1, 3, "dayle"]),
        ],
        ["getOrPut", [1, "male"], "male", held([0, 2, 1], [1, 3, "male"])],
        ["offsetSet", [1, "bar"], undefined, held([0, 2, 1], [1, 3, "bar"])],
        [
            "offsetSet-null",
            [null, "qux"],
            undefined,
            held([0, 2, 3], [1, 3, "qux"]),
        ],
        ["offsetUnset", [1], undefined, both],
        ["offsetUnset-held", [0], undefined, three],
        ["forget", [0], three, three],
        ["forget-missing", [1], both, both],
        ["pull", [0], 1, three],
        ["pull-missing", [1, "default"], "default", both],
        ["pop", [], 3, one],
        ["pop-count", [2], listed(3, 1), listed()],
        ["shift", [], 1, listed(3)],
        ["shift-count", [2], listed(1, 3), listed()],
        ["splice", [1], listed(3), one],
        ["splice-insert", [1, 0, "bar"], listed(), listed(1, "bar", 3)],
        ["splice-length", [0, 1], one, listed(3)],
    ])(
        "leaves what Laravel leaves after %s",
        (label, args, returned, after) => {
            const collection = collect(numbers());

            expect(
                shown(call(collection, methodOf(label), ...args)),
            ).toStrictEqual(returned);
            expect(shown(collection)).toStrictEqual(after);
        },
    );

    // docs/php-parity/Collection/missing-index.json, each row under the label it starts with
    it.each<
        [label: string, args: unknown[], result: unknown, compared: number[]]
    >([
        ["sort-callback", [], both, [1, 3]],
        ["sortKeysUsing", [], both, [0, 2]],
        ["diffUsing", [[1, 5]], three, [1, 3, 5]],
        ["diffAssocUsing", [[1, 5]], three, [0, 1, 2]],
        ["diffKeysUsing", [[1, 5]], three, [0, 1, 2]],
        ["intersectUsing", [[1, 5]], one, [1, 3, 5]],
        ["intersectAssocUsing", [[1, 5]], one, [0, 1, 2]],
    ])("compares the items only, for %s", (label, args, result, compared) => {
        const seen = new Set<number>();
        const comparator = (a: number, b: number) => {
            seen.add(a).add(b);

            return a - b;
        };

        expect(
            shown(
                call(collect(numbers()), methodOf(label), ...args, comparator),
            ),
        ).toStrictEqual(result);
        expect([...seen].sort((a, b) => a - b)).toStrictEqual(compared);
    });

    // docs/php-parity/Collection/missing-index.json, each row under the label it starts with
    it.each<[label: string, receiver: unknown[], result: unknown]>([
        ["concat-operand", ["x", "y", "z"], listed("x", "y", "z", 1, 3)],
        ["merge-operand", ["x", "y", "z"], listed("x", "y", "z", 1, 3)],
        [
            "mergeRecursive-operand",
            ["x", "y", "z"],
            listed("x", "y", "z", 1, 3),
        ],
        ["replace-operand", ["x", "y", "z"], listed(1, "y", 3)],
        ["replaceRecursive-operand", ["x", "y", "z"], listed(1, "y", 3)],
        [
            "zip-operand",
            ["x", "y", "z"],
            listed(listed("x", 1), listed("y", 3), listed("z", null)),
        ],
        [
            "crossJoin-operand",
            ["x", "y", "z"],
            listed(["x", 1], ["x", 3], ["y", 1], ["y", 3], ["z", 1], ["z", 3]),
        ],
        ["combine-operand", ["x", "y"], held(["x", "y"], [1, 3])],
    ])("gives Laravel's answer for %s", (label, receiver, result) => {
        expect(
            shown(call(collect(receiver), methodOf(label), numbers())),
        ).toStrictEqual(result);
    });

    it("closes its gap however it enters a collection", () => {
        const items = numbers();

        // docs/php-parity/Collection/missing-index.json, "__construct", "make", "wrap", "unwrap", "fromJson"
        expect(shown(new Collection(items))).toStrictEqual(both);
        expect(shown(Collection.make(items))).toStrictEqual(both);
        expect(shown(Collection.wrap(items))).toStrictEqual(both);
        expect(Collection.unwrap(collect(items))).toStrictEqual({ 0: 1, 2: 3 });
        expect(shown(Collection.fromJson('{"0":1,"2":3}'))).toStrictEqual(both);
        // JS-only: a list that toArray() gives, and one that another collection's all() gives, enter the same way.
        expect(shown(collect(new Lister()))).toStrictEqual(both);
        expect(shown(collect(new Sparse([])))).toStrictEqual(both);
    });

    it("leaves the caller's own list as it is", () => {
        const items = Object.freeze(numbers());

        // JS-only: PHP copies an array that it hands over.
        expect(shown(collect(items))).toStrictEqual(both);
        expect(items).toStrictEqual(numbers());
    });

    it("is written as text by its keys", () => {
        // docs/php-parity/Collection/missing-index.json, "__toString", "escapeWhenCastingToString"
        expect(String(collect(numbers()))).toBe('{"0":1,"2":3}');
        expect(String(collect(numbers()).escapeWhenCastingToString())).toBe(
            "{&quot;0&quot;:1,&quot;2&quot;:3}",
        );
    });

    it("gives its items to a loop", () => {
        // docs/php-parity/Collection/missing-index.json, "getIterator"
        // JS-only: a JavaScript iterator gives the values without their keys.
        expect([...collect(numbers()).getIterator()]).toStrictEqual([1, 3]);
    });

    it("counts its items when a method throws", () => {
        // docs/php-parity/Collection/missing-index.json, "sole", "combine-one-too-many"
        expect(() => collect(numbers()).sole()).toThrow(
            new MultipleItemsFoundException(2),
        );
        expect(() => collect(numbers()).combine([4, 5, 6])).toThrow(
            "must have the same number of elements",
        );
    });

    it("passes its items on", () => {
        const collection = collect(numbers());

        // docs/php-parity/Collection/missing-index.json, "mapInto", "pipeInto", "pipeThrough"
        expect(shown(collection.mapInto(Args))).toStrictEqual(
            held([0, 2], [new Args(1, 0), new Args(3, 2)]),
        );
        expect(collection.pipeInto(Args).args).toStrictEqual([collection]);
        expect(collection.pipeThrough([(c) => c.keys(), (c) => c.sum()])).toBe(
            2,
        );
    });

    it("has nothing under the missing index", () => {
        // docs/php-parity/Collection/missing-index.json, "offsetGet-missing"
        // JS-only: PHP gives null with a warning, and JavaScript has no value for a missing key but undefined.
        expect(collect(numbers()).offsetGet(1)).toBeUndefined();
    });

    it("is logged by its keys", () => {
        const log = vi.spyOn(console, "log").mockImplementation(() => {});
        collect(numbers()).dump();

        // docs/php-parity/Collection/missing-index.json, "dump"
        expect(log.mock.calls).toStrictEqual([[{ 0: 1, 2: 3 }]]);
        log.mockRestore();
    });

    it("draws only its items", () => {
        const collection = collect(numbers());
        const drawn = Array.from({ length: 200 }, () => collection.random());

        // docs/php-parity/Collection/missing-index.json, "random", "shuffle"
        expect([...new Set(drawn)].sort()).toStrictEqual([1, 3]);
        expect(shown(collection.shuffle().sort())).toStrictEqual(listed(1, 3));
    });

    it("hands avg() and average() its items", () => {
        // docs/php-parity/Collection/missing-index.json, "avg-callback", "average-callback"
        for (const method of ["avg", "average"] as const) {
            const callback = vi.fn((value: number) => value);

            expect(collect(numbers())[method](callback)).toBe(2);
            // JS-only: the port hands over the key as well.
            expect(callback.mock.calls).toStrictEqual([
                [1, 0],
                [3, 2],
            ]);
        }
    });

    it("hands reduceInto() its items", () => {
        const pairs = collect(numbers()).reduceInto<number[][]>(
            [],
            (result, value, key) => {
                result.push([value, key]);
            },
        );

        // docs/php-parity/Collection/missing-index.json, "reduceInto"
        expect(pairs).toStrictEqual([
            [1, 0],
            [3, 2],
        ]);
    });

    it("goes on from its highest key in when() and unless()", () => {
        const added = held([0, 2, 3], [1, 3, "adam"]);

        // docs/php-parity/Collection/missing-index.json, "when", "unless"
        expect(
            shown(
                collect(numbers()).when("adam", (collection, name) =>
                    collection.concat([name]),
                ),
            ),
        ).toStrictEqual(added);
        expect(
            shown(
                collect(numbers()).unless(false, (collection) =>
                    collection.concat(["adam"]),
                ),
            ),
        ).toStrictEqual(added);
    });

    it("spreads its rows only", () => {
        const count = vi.fn((...args: unknown[]) => args.length);
        const seen = [
            [1, "a", 0],
            [3, "b", 2],
        ];

        // docs/php-parity/Collection/missing-index.json, "mapSpread", "eachSpread"
        expect(shown(collect(lists()).mapSpread(count))).toStrictEqual(
            held([0, 2], [3, 3]),
        );
        expect(count.mock.calls).toStrictEqual(seen);

        count.mockClear();

        expect(shown(collect(lists()).eachSpread(count))).toStrictEqual(
            held(
                [0, 2],
                [
                    [1, "a"],
                    [3, "b"],
                ],
            ),
        );
        expect(count.mock.calls).toStrictEqual(seen);
    });

    it("closes the gap of an operand", () => {
        // docs/php-parity/Collection/missing-index.json, "merge-operand", "concat-operand", "zip-operand",
        // "union-operand"
        expect(shown(collect([0]).merge(numbers()))).toStrictEqual(
            listed(0, 1, 3),
        );
        expect(shown(collect([0]).concat(numbers()))).toStrictEqual(
            listed(0, 1, 3),
        );
        expect(shown(collect([0]).zip(numbers()))).toStrictEqual(
            listed(listed(0, 1), listed(null, 3)),
        );
        expect(shown(collect([0]).union(numbers()))).toStrictEqual(
            held([0, 2], [0, 3]),
        );
        // JS-only: PHP has no undefined, which diff() would drop if the missing index held it.
        expect(
            shown(collect([1, undefined]).diff(numbers()).values()),
        ).toStrictEqual(listed(undefined));
    });

    it("does not find an operand's missing index among a list's keys", () => {
        const letters = collect(["x", "y", "z"]);

        // docs/php-parity/Collection/missing-index.json, "diffKeys-operand", "intersectByKeys-operand"
        // JS-only: a list that loses items is numbered again, where PHP keeps the keys 1, and 0 and 2.
        expect(shown(letters.diffKeys(numbers()))).toStrictEqual(listed("y"));
        expect(shown(letters.intersectByKeys(numbers()))).toStrictEqual(
            listed("x", "z"),
        );
    });

    it("adds an operand's items under their own keys", () => {
        // docs/php-parity/Collection/missing-index.json, "union-operand", "splice-operand"
        expect(
            shown(collect(["x", "y", "z"]).union(listOf({ 0: 1, 4: 3 }))),
        ).toStrictEqual(held([0, 1, 2, 4], ["x", "y", "z", 3]));

        const spliced = collect<Array<string | number>>(["x", "y", "z"]);

        expect(shown(spliced.splice(1, 1, numbers()))).toStrictEqual(
            listed("y"),
        );
        expect(shown(spliced)).toStrictEqual(listed("x", 1, 3, "z"));
    });

    it("agrees with count() in every method that takes a callback", () => {
        const collection = collect(numbers());

        // docs/php-parity/Collection/missing-index.json, "contains-callback" and the labels like it
        expect(collection.count()).toBe(2);
        expect(collection.contains(isNull)).toBe(false);
        expect(collection.some(isNull)).toBe(false);
        expect(collection.search(isNull)).toBe(false);
        expect(collection.filter(isNull).count()).toBe(0);
        expect(collection.first(isNull, "none")).toBe("none");
        expect(collection.every((value) => !isNull(value))).toBe(true);
        expect(
            collection
                .partition(isNull)
                .map((part) => part.count())
                .all(),
        ).toStrictEqual([0, 2]);
        expect(collection.reject(isNull).count()).toBe(2);
        expect(collection.skipUntil(isNull).count()).toBe(0);
        expect(collection.takeUntil(isNull).count()).toBe(2);
    });

    it("keeps undefined, which is an item", () => {
        const collection = collect([1, undefined, 3]);

        // JS-only: PHP has no undefined; an index that holds it is there, so the items stay a list.
        expect(collection.count()).toBe(3);
        expect(collection.keys().all()).toStrictEqual([0, 1, 2]);
        expect(collection.all()).toStrictEqual([1, undefined, 3]);
        expect(collection.contains(isNull)).toBe(true);
    });

    it("visits no missing index", () => {
        // JS-only: a list has a length, so a walk over it would visit each index below 50,000,000.
        expect(collect(farList()).all()).toStrictEqual({
            0: "a",
            50_000_000: "x",
        });
        expect(collect(farList()).values().all()).toStrictEqual(["a", "x"]);
        expect(collect({ tags: farList() }).toJson()).toBe(
            '{"tags":{"0":"a","50000000":"x"}}',
        );
    });

    it.each([9_999, 10_000, 10_001])("copies a list of %i items", (length) => {
        // JS-only: a list this long is copied in another way, as slice() visits each index that a list misses.
        const items = Array.from({ length }, (_, index) => index);
        const copy = collect(items).all();

        expect(copy).toStrictEqual(items);
        expect(copy).not.toBe(items);

        const last = Object.assign([], items, { [length + 1]: "last" });

        expect(collect(last).values().all()).toStrictEqual([...items, "last"]);
        expect(collect(last).keys().last()).toBe(length + 1);
    });

    it("reads a list of only gaps as empty", () => {
        const collection = collect(new Array(3));

        // JS-only: PHP has no array that holds only missing indexes.
        expect(collection.all()).toStrictEqual([]);
        expect(collection.count()).toBe(0);
        expect(collection.isEmpty()).toBe(true);
        expect(collection.toJson()).toBe("[]");
    });

    // JS-only: PHP has no missing index after the last item, so what is left is a list, which stays one.
    it.each<[name: string, items: () => number[], left: number[]]>([
        ["[1, , ]", () => Object.assign(new Array<number>(2), [1]), [1]],
        ["new Array(3)", () => new Array<number>(3), []],
    ])("stays a list when it is %s", (_, items, left) => {
        expect(collect(items()).all()).toStrictEqual(left);
        expect(collect(items()).push(9).all()).toStrictEqual([...left, 9]);
        expect(
            collect(items())
                .map((value) => value)
                .all(),
        ).toStrictEqual(left);
        expect(collect(items()).pad(3, 0).all()).toStrictEqual([
            ...left,
            ...[0, 0, 0].slice(left.length),
        ]);
    });

    it("keeps the keys of the items that a missing index comes before", () => {
        // docs/php-parity/Collection/missing-index.json, "first"
        expect(collect(listOf({ 1: 1, 2: 3 })).all()).toStrictEqual({
            1: 1,
            2: 3,
        });
        // JS-only: PHP has no missing index after the last item, and one more there changes no key.
        expect(
            collect(Object.assign(new Array<number>(4), { 0: 1, 2: 3 })).all(),
        ).toStrictEqual({ 0: 1, 2: 3 });
    });

    it("holds its own order when a collection with another one gives it", () => {
        const source = new Sparse(
            new Map([
                [2, 9],
                [0, 7],
            ]),
        );
        const all = vi.spyOn(source, "all");

        // JS-only: PHP's array holds its own order, so all() of the subclass leaves nothing of the stored one.
        expect(shown(collect(source))).toStrictEqual(both);
        // JS-only: a subclass's all() may do work, and Laravel's constructor calls it once.
        expect(all).toHaveBeenCalledTimes(1);
    });
});

describe("an item that is a list with a missing index", () => {
    // docs/php-parity/Collection/missing-index.json, each row under the label it starts with
    it.each<[label: string, args: unknown[], result: unknown]>([
        ["flatten-nested", [], listed(1, 3)],
        ["flatten-nested-depth-1", [1], listed(1, 3)],
        ["collapse-nested", [], listed(1, 3)],
        ["collapseWithKeys-nested", [], both],
        ["dot-nested", [], held(["a.0", "a.2"], [1, 3])],
    ])("gives Laravel's answer for %s", (label, args, result) => {
        expect(
            shown(call(collect({ a: numbers() }), methodOf(label), ...args)),
        ).toStrictEqual(result);
    });

    it("is replaced by key in collapseWithKeys(), where a key that fills a gap comes last", () => {
        const first = collect([numbers(), ["a", "b"]]).collapseWithKeys();
        const last = collect([["a", "b"], numbers()]).collapseWithKeys();

        // docs/php-parity/Collection/missing-index.json, "replace-missing-index": both call array_replace()
        expect(shown(first)).toStrictEqual(held([0, 2, 1], ["a", 3, "b"]));
        expect(shown(last)).toStrictEqual(listed(1, "b", 3));
    });

    it("is replaced in collapseWithKeys() without a text key it holds", () => {
        // JS-only: a PHP array holds a text key as an item, where a list holds only what is under its indexes.
        const match = "abc".match(/(b)/);

        expect(shown(collect([match, ["a"]]).collapseWithKeys())).toStrictEqual(
            listed("a", "b"),
        );
    });

    it("spreads its items only", () => {
        const count = vi.fn((...args: unknown[]) => args.length);

        // docs/php-parity/Collection/missing-index.json, "mapSpread-nested"
        expect(shown(collect({ a: numbers() }).mapSpread(count))).toStrictEqual(
            held(["a"], [3]),
        );
        expect(count.mock.calls).toStrictEqual([[1, 3, "a"]]);
    });

    it("is dropped by filter() when it holds no item, as an empty array is", () => {
        // docs/php-parity/Collection/filter.json, "Collection::filter() falsy set"
        const kept = collect({ a: new Array(3), b: numbers() }).filter();

        expect(shown(kept)).toStrictEqual(held(["b"], [numbers()]));
    });

    it("gives its items to flatMap()", () => {
        // docs/php-parity/Collection/missing-index.json, "collapse-nested": flatMap() collapses what map() gives.
        expect(shown(collect({ a: 1 }).flatMap(numbers))).toStrictEqual(
            listed(1, 3),
        );
        expect(shown(collect(["a"]).flatMap(numbers))).toStrictEqual(
            listed(1, 3),
        );
    });

    it("is read the same from a list", () => {
        // docs/php-parity/Collection/missing-index.json, "flatten-nested", "collapse-nested": the outer key is not read
        expect(shown(collect([numbers()]).flatten())).toStrictEqual(
            listed(1, 3),
        );
        expect(shown(collect([numbers()]).collapse())).toStrictEqual(
            listed(1, 3),
        );
    });
});
