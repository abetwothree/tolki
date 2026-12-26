/**
 * The rows that `@tolki/arr` and `@tolki/data` answer alike for a list with a missing index. This file matches neither
 * Vitest include pattern, so it is never collected as a test.
 */

/** A list with an item at each given index and none at the others, as PHP's `[0 => 1, 2 => 3]`. */
export const listOf = <TValue>(items: Record<number, TValue>): TValue[] =>
    Object.assign([], items);

/** The list `[1, , 3]`. */
export const numbers = () => listOf({ 0: 1, 2: 3 });

/** The list `[1, 3, , ]`, which misses an index after its last item only. */
export const trailing = () => Object.assign(new Array<number>(4), [1, 3]);

/**
 * The list `["a", …, "x"]`, whose last item is at index 50,000,000 and which misses each index between the two.
 *
 * @returns The list, which throws when a method looks at more than 100,000 of its indexes
 */
export const farList = (): string[] => {
    let lookups = 0;

    /** Count a lookup, as a walk over all the indexes would take seconds. */
    const count = () => {
        lookups++;

        if (lookups > 100_000) {
            throw new Error("The method visits the missing indexes.");
        }
    };

    return new Proxy(listOf({ 0: "a", 50_000_000: "x" }), {
        get: (target, key, receiver): unknown => {
            count();

            return Reflect.get(target, key, receiver);
        },
        has: (target, key) => {
            count();

            return Reflect.has(target, key);
        },
    });
};

/** Rows under the keys 0 and 2. */
const rows = () => listOf({ 0: { v: 1 }, 2: { v: 3 } });

/** The function a transcript's label names: the label up to its first dash, after which it names the case. */
export const functionOf = (label: string) => label.replace(/-.*/, "");

const isNull = (value: unknown) => value == null;

/** The keys and values each callback is given when it runs for both items of `[1, , 3]`. */
export const bothCalls = [
    [1, 0],
    [3, 2],
];

/** What each function gives for `[1, , 3]` and these arguments. */
export type AnswerRow = [label: string, args: unknown[], result: unknown];

// docs/php-parity/Arr/missing-index.json, each row under the label it starts with
// JS-only: a list that loses an item is numbered again, where PHP keeps the keys that are left.
export const arrAnswers: AnswerRow[] = [
    [
        "divide",
        [],
        [
            [0, 2],
            [1, 3],
        ],
    ],
    ["dot-missing-index", [], { 0: 1, 2: 3 }],
    ["flatten", [], [1, 3]],
    ["collapse", [], []],
    ["exists", [1], false],
    ["exists-held", [2], true],
    ["has", [1], false],
    ["has-held", [[0, 2]], true],
    ["hasAll", [[0, 1]], false],
    ["hasAny", [[1]], false],
    ["hasAny-held", [[1, 2]], true],
    ["get", [1, "default"], "default"],
    ["get-no-default", [1], null],
    ["get-held", [2], 3],
    ["boolean", [1, true], true],
    ["float-missing-index", [1, 56.78], 56.78],
    ["integer", [1, 999], 999],
    ["string", [1, "default"], "default"],
    ["only", [[0, 1]], [1]],
    ["except", [[0, 1]], [3]],
    ["first", [], 1],
    ["last-missing-index", [], 3],
    ["take", [2], [1, 3]],
    ["take-negative", [-1], [3]],
    ["exceptValues", [[null]], [1, 3]],
    ["onlyValues", [[null]], []],
    ["onlyValues-held", [[3]], [3]],
    ["whereNotNull", [], [1, 3]],
    ["join", [", "], "1, 3"],
    ["join-final-glue", [", ", " and "], "1 and 3"],
    ["query", [], "0=1&2=3"],
    ["prependKeysWith", ["test."], { "test.0": 1, "test.2": 3 }],
    ["prepend", ["zero"], ["zero", 1, 3]],
    ["prepend-key", [0, "zero"], { zero: 0, 0: 1, 2: 3 }],
    ["prepend-missing-key", ["one", 1], { 1: "one", 0: 1, 2: 3 }],
    // JS-only: PHP keeps the keys 0 and 2; the types promise a list for the key 0, so the items are numbered again.
    ["prepend-key-held", [9, 0], [9, 3]],
    [
        "crossJoin",
        [["a", "b"]],
        [
            [1, "a"],
            [1, "b"],
            [3, "a"],
            [3, "b"],
        ],
    ],
    ["sort-missing-index", [], [1, 3]],
    ["sortDesc", [], [3, 1]],
    ["sortRecursiveDesc", [], [3, 1]],
    ["random-every-item", [2], [1, 3]],
    ["random-every-item-with-keys", [2, true], { 0: 1, 2: 3 }],
    // JS-only: for add and set, PHP puts the new value last, after 1 and 3; a list holds a written key at its index.
    ["add", [1, 100], [1, 100, 3]],
    ["set-missing-index", [1, 500], [1, 500, 3]],
    [
        "push",
        [null, "Chris", "Nuno"],
        listOf<unknown>({ 0: 1, 2: 3, 3: "Chris", 4: "Nuno" }),
    ],
    ["pull", [1, "default"], { value: "default", data: numbers() }],
    ["pull-held", [0], { value: 1, data: [3] }],
    ["forget", [1], numbers()],
    ["forget-held", [0], [3]],
];

// docs/php-parity/Collection/missing-index.json, each row under the label it starts with
// JS-only: a list that loses an item is numbered again, where PHP keeps the keys that are left.
export const collectionAnswers: AnswerRow[] = [
    ["keys", [], [0, 2]],
    ["values", [], [1, 3]],
    ["flip", [], { 1: 0, 3: 2 }],
    ["reverse", [], [3, 1]],
    ["contains", [null], false],
    ["containsStrict", [null], false],
    ["filter", [], [1, 3]],
    ["slice", [1], [3]],
    ["slice-length", [1, 1], [3]],
    ["skipUntil", [3], [3]],
    ["skipWhile", [1], [3]],
    ["takeUntil", [3], [1]],
    ["chunk", [1, true], [{ 0: 1 }, { 2: 3 }]],
    ["chunk-without-keys", [1, false], [[1], [3]]],
    ["pad", [4, 0], [1, 3, 0, 0]],
    ["pad-left", [-4, 0], [0, 0, 1, 3]],
    ["pad-long-enough", [2, 0], [1, 3]],
    ["combine", [[4, 5]], { 1: 4, 3: 5 }],
    ["diff", [[1, null]], [3]],
    ["diffAssoc", [[1, null]], [3]],
    ["diffKeys", [[1, null]], [3]],
    ["intersect", [[1, null]], [1]],
    ["intersectAssoc", [[1, null, 3]], [1, 3]],
    ["intersectByKeys", [[7, 8, 9]], [1, 3]],
];

/** What each function gives for other items, with these arguments. */
export type ItemsAnswerRow = [
    label: string,
    items: unknown[],
    args: unknown[],
    result: unknown,
];

// docs/php-parity/Arr/missing-index.json, each row under the label it starts with
// JS-only: a list takes the place of the array under "a" in the rows whose label holds "nested".
export const arrItemsAnswers: ItemsAnswerRow[] = [
    ["pluck", rows(), ["v"], [1, 3]],
    ["select", rows(), [["v"]], rows()],
    ["toCssClasses", listOf({ 0: "a", 2: "b" }), [], "a b"],
    ["toCssStyles", listOf({ 0: "a: b", 2: "c: d" }), [], "a: b; c: d;"],
    ["collapse-lists", listOf({ 0: [1], 2: [3] }), [], [1, 3]],
    ["flatten-lists", listOf({ 0: [1], 2: [3] }), [], [1, 3]],
    ["collapse-nested", [numbers()], [], [1, 3]],
    ["flatten-nested", [numbers()], [], [1, 3]],
    ["flatten-nested-depth-1", [numbers()], [1], [1, 3]],
    ["dot-list-item", [numbers(), 5], [], { "0.0": 1, "0.2": 3, 1: 5 }],
    ["get-nested", [numbers()], ["0.1", "default"], "default"],
    ["has-nested", [numbers()], ["0.1"], false],
    ["sortRecursive", listOf({ 0: 3, 2: 1 }), [], [3, 1]],
    ["sortRecursive-nested", [listOf({ 0: 3, 2: 1 })], [], [[3, 1]]],
    [
        "crossJoin-operand",
        ["a", "b"],
        [numbers()],
        [
            ["a", 1],
            ["a", 3],
            ["b", 1],
            ["b", 3],
        ],
    ],
];

// docs/php-parity/Collection/missing-index.json, each row under the label it starts with
export const collectionItemsAnswers: ItemsAnswerRow[] = [
    // Two items to a chunk, which a cut by two indexes would not give.
    [
        "chunk-of-two",
        listOf({ 0: 1, 2: 3, 4: 5 }),
        [2, true],
        [{ 0: 1, 2: 3 }, { 4: 5 }],
    ],
    [
        "chunk-of-two-without-keys",
        listOf({ 0: 1, 2: 3, 4: 5 }),
        [2, false],
        [[1, 3], [5]],
    ],
    ["takeWhile", listOf({ 0: 1, 2: 1, 3: 3 }), [1], [1, 1]],
    ["pluck-key", rows(), ["v", "v"], { 1: 1, 3: 3 }],
    ["replace-operand", ["x", "y", "z"], [numbers()], [1, "y", 3]],
    ["replaceRecursive-operand", ["x", "y", "z"], [numbers()], [1, "y", 3]],
    ["combine-operand", ["x", "y"], [numbers()], { x: 1, y: 3 }],
    ["diffKeys-operand", ["x", "y", "z"], [numbers()], ["y"]],
    ["intersectByKeys-operand", ["x", "y", "z"], [numbers()], ["x", "z"]],
];

/** What each function gives for `[1, , 3]` and a callback, and the arguments of each call. */
export type CallbackRow = [
    label: string,
    answer: (...args: never[]) => unknown,
    rest: unknown[],
    result: unknown,
    calls?: unknown[][],
];

// docs/php-parity/Arr/missing-index.json, each row under the label it starts with
export const arrCallbacks: CallbackRow[] = [
    ["every", (v) => !isNull(v), [], true],
    ["some", isNull, [], false],
    ["first-callback", isNull, ["default"], "default"],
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
    ["sole-callback", (v) => v === 3, [], 3],
    ["where", () => true, [], [1, 3]],
    ["where-null", isNull, [], []],
    ["reject", isNull, [], [1, 3]],
    ["partition", (v) => !isNull(v), [], [[1, 3], []]],
    ["map-missing-index", (v) => v, [], numbers()],
    ["mapWithKeys", (v, k) => ({ [v]: k }), [], { 1: 0, 3: 2 }],
    ["keyBy", (v) => v, [], { 1: 1, 3: 3 }],
    ["pluck-callback", (v) => v, [], [1, 3], [[1], [3]]],
    ["sort-callback", (v) => -v, [], [3, 1]],
    ["sortDesc-callback", (v) => v, [], [3, 1]],
];

// docs/php-parity/Collection/missing-index.json, each row under the label it starts with
export const collectionCallbacks: CallbackRow[] = [
    ["contains-callback", isNull, [], false],
    ["containsStrict-callback", isNull, [], false],
    ["filter-callback", isNull, [], []],
    ["filter-callback-true", () => true, [], [1, 3]],
    ["skipUntil-callback", (v) => v > 1, [], [3]],
    ["skipWhile-callback", (v) => v === 1, [], [3]],
    ["takeUntil-callback", isNull, [], [1, 3]],
    ["takeWhile-callback", () => true, [], [1, 3]],
    ["chunkWhile", () => true, [], [[1, 3]], [[3, 2, [1]]]],
    ["chunkWhile-split", () => false, [], [[1], [3]], [[3, 2, [1]]]],
    [
        "chunkBy",
        (v) => v,
        [],
        [[1], [3]],
        [
            [3, 2],
            [1, 0],
        ],
    ],
];

/** What each comparing function gives for `[1, , 3]`, and the distinct values its comparator is given. */
export type ComparatorRow = [
    label: string,
    result: unknown,
    compared: number[],
];

// docs/php-parity/Collection/missing-index.json, each row under the label it starts with
export const comparators: ComparatorRow[] = [
    ["diffUsing", [3], [1, 3, 5]],
    ["diffAssocUsing", [3], [0, 1, 2]],
    ["diffKeysUsing", [3], [0, 1, 2]],
    ["intersectUsing", [1], [1, 3, 5]],
    ["intersectAssocUsing", [1], [0, 1, 2]],
];

/** What a function that writes into the list it is given hands out, and what it leaves of `[1, , 3]`. */
export type MutatorRow = [
    label: string,
    args: unknown[],
    returned: unknown,
    left: unknown[],
];

// docs/php-parity/Collection/missing-index.json, each row under the label it starts with
export const mutators: MutatorRow[] = [
    ["pop", [], 3, [1]],
    ["pop-count", [2], [3, 1], []],
    ["shift", [], 1, [3]],
    ["shift-count", [2], [1, 3], []],
    ["splice", [1], [3], [1]],
    ["splice-insert", [1, 0, "bar"], [], [1, "bar", 3]],
    ["splice-length", [0, 1], [1], [3]],
    ["unshift", ["a", "b"], ["a", "b", 1, 3], ["a", "b", 1, 3]],
];

// JS-only: PHP has no missing index after the last item, so a function that builds a list from [1, 3, , ] gives [1, 3].
export const trailingAnswers: AnswerRow[] = [
    ["map", [(v: number) => v], [1, 3]],
    ["mapSpread", [(v: number) => v], [1, 3]],
    ["set", [0, 1], [1, 3]],
    ["add", [0, 9], [1, 3]],
    ["add", [2, 9], [1, 3, 9]],
    ["push", [null, 9], [1, 3, 9]],
    ["forget", [5], [1, 3]],
    ["forget", [0], [3]],
    ["pull", [5], { value: null, data: [1, 3] }],
    ["pull", [null], { value: null, data: [1, 3] }],
    ["except", [[]], [1, 3]],
    ["last", [], 3],
    ["take", [-1], [3]],
    ["pad", [3, 0], [1, 3, 0]],
    ["values", [], [1, 3]],
    ["sortRecursiveDesc", [], [3, 1]],
    ["union", [[]], [1, 3]],
    ["replace", [[]], [1, 3]],
    ["replaceRecursive", [[]], [1, 3]],
];
