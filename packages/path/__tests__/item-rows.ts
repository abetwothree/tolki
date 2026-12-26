/**
 * A stand-in for a Collection: an Enumerable that hands out its items through `all()` and reads them
 * through `offsetExists`, which treats a null item as absent, and `offsetGet`.
 */
export class ItemsTarget {
    constructor(private readonly items: unknown[] | Record<string, unknown>) {}

    all(): unknown[] | Record<string, unknown> {
        return this.items;
    }

    offsetExists(key: string): boolean {
        const value = this.offsetGet(key);

        return value !== null && value !== undefined;
    }

    offsetGet(key: string): unknown {
        return Object.hasOwn(this.items, key)
            ? (this.items as Record<string, unknown>)[key]
            : undefined;
    }
}

/**
 * An ItemsTarget that keeps the order of its entries, as a Collection does when `all()` cannot.
 */
export class OrderedItemsTarget extends ItemsTarget {
    constructor(private readonly entries: [number | string, unknown][]) {
        super(Object.fromEntries(entries));
    }

    orderedEntries(): [number | string, unknown][] {
        return this.entries;
    }
}

/** A collection that holds its integer keys out of ascending order, PHP's `[2 => 'c', 0 => 'a', 1 => 'b']`. */
export const outOfOrder = () =>
    new OrderedItemsTarget([
        [2, "c"],
        [0, "a"],
        [1, "b"],
    ]);

/** An OrderedItemsTarget that lists its stored entries, and that has a key whatever its `all()` leaves out. */
export class StoredItemsTarget extends OrderedItemsTarget {
    entriesInOrder(): [number | string, unknown][] {
        return this.orderedEntries();
    }

    has(key: number | string): boolean {
        return this.entriesInOrder().some(
            ([stored]) => String(stored) === String(key),
        );
    }
}

/** The probes' Gh201PublicUser: a collection whose `all()` leaves its secret out. */
export class PublicUserTarget extends StoredItemsTarget {
    override all(): Record<string, unknown> {
        const shown = { ...(super.all() as Record<string, unknown>) };
        delete shown["secret"];

        return shown;
    }
}

/** The probes' Gh201FirstTwo: a collection of a list whose `all()` gives only its first two items. */
export class FirstTwoTarget extends StoredItemsTarget {
    constructor(items: unknown[]) {
        super(items.map((item, index) => [index, item]));
    }

    override all(): unknown[] {
        return Object.values(super.all()).slice(0, 2);
    }
}

/** An item that is itself a Map, which is neither merged nor flattened. */
export const mapItem = new Map([["a", 1]]);

/** An Enumerable that is no Collection and hands out its items in a Map. */
export class MapItemsTarget {
    all(): Map<number, string> {
        return new Map([
            [2, "c"],
            [0, "a"],
        ]);
    }
}

/** A Map that is an Enumerable too, so its own entries are not its items. */
export class EnumerableMap extends Map<string, string> {
    all(): string[] {
        return ["c", "a"];
    }
}

/** Rows that a loop walks, and a field of their class. */
class WalkedRows {
    id = 7;

    *[Symbol.iterator](): Generator<number[]> {
        yield [5, 6];
        yield [7, 8];
    }
}

/** Rows whose `all()` loads others from a server. */
export class ServerRows extends WalkedRows {
    all(): Promise<number[]> {
        return Promise.resolve([1, 2]);
    }
}

/** Rows whose `all()` tells whether each of them passes a check. */
export class CheckedRows extends WalkedRows {
    all(): boolean {
        return true;
    }
}

/** Rows whose `all()` lists other rows, which nothing reads by key. */
export class ListedRows extends WalkedRows {
    all(): number[][] {
        return [
            [1, 2],
            [3, 4],
        ];
    }
}

/** A class with an `all()` of its own that no loop walks. */
export class Repository {
    ids = [7, 1];

    all(): string {
        return "every row";
    }
}

/** The classes above that a loop walks. None gives an item by key, as a collection does. */
export const walkedRows: [name: string, make: () => object][] = [
    ["a promise", () => new ServerRows()],
    ["a boolean", () => new CheckedRows()],
    ["other rows", () => new ListedRows()],
];

/**
 * Get two ways to call the methods of a package with the classes above, which the types of the methods do not take.
 *
 * @param methods - What the package exports
 * @returns `call`, which gives what a method gives for its arguments, and `calls`, which lists the arguments that a
 *          method hands its callback for the data, where the callback gives the answer
 */
export function callersOf<TMethods extends object>(methods: TMethods) {
    const call = (method: keyof TMethods, ...args: unknown[]): unknown =>
        Reflect.apply(methods[method] as () => unknown, undefined, args);

    const calls = (
        method: keyof TMethods,
        data: unknown,
        answer: unknown,
    ): unknown[] => {
        const seen: unknown[] = [];
        call(method, data, (...args: unknown[]) => {
            seen.push(args);

            return answer;
        });

        return seen;
    };

    return { call, calls };
}

/** A list with an item at each given index and none at the others, as PHP's `[0 => 'a', 2 => 'c']`. */
const listOf = (items: Record<number, unknown>): unknown[] =>
    Object.assign([], items);

/**
 * What `push()` of "b" puts in the place of a collection that the data holds. An `ItemsTarget` is a class of another
 * kind that is read by key.
 */
export const heldPushRows: [
    slug: string,
    path: string,
    make: () => object,
    kept: unknown,
][] = [
    [
        "list",
        "tags",
        () =>
            new StoredItemsTarget([
                ["tags", ["a"]],
                ["n", 1],
            ]),
        { tags: ["a", "b"] },
    ],
    [
        "keyed-array",
        "tags",
        () => new StoredItemsTarget([["tags", { 5: "a", k: "z" }]]),
        { tags: { 5: "a", k: "z", 6: "b" } },
    ],
    [
        "missing-index",
        "tags",
        () => new StoredItemsTarget([["tags", listOf({ 0: "a", 2: "c" })]]),
        { tags: listOf({ 0: "a", 2: "c", 3: "b" }) },
    ],
    [
        "missing-key",
        "tags",
        () => new StoredItemsTarget([["n", 1]]),
        { tags: ["b"] },
    ],
    [
        "two-deep",
        "user.tags",
        () =>
            new StoredItemsTarget([
                [
                    "user",
                    new StoredItemsTarget([
                        ["tags", ["a"]],
                        ["n", 1],
                    ]),
                ],
                ["n", 2],
            ]),
        { user: { tags: ["a", "b"] } },
    ],
    [
        "two-deep-missing-key",
        "user.tags",
        () =>
            new StoredItemsTarget([
                ["user", new StoredItemsTarget([["n", 1]])],
                ["n", 2],
            ]),
        { user: { tags: ["b"] } },
    ],
    [
        "array-below",
        "user.tags",
        () =>
            new StoredItemsTarget([
                ["user", { tags: ["a"], n: 1 }],
                ["n", 2],
            ]),
        { user: { tags: ["a", "b"] } },
    ],
    [
        "hidden-key",
        "secret",
        () =>
            new PublicUserTarget([
                ["id", 1],
                ["secret", ["a"]],
            ]),
        { secret: ["a", "b"] },
    ],
    [
        "array-access",
        "tags",
        () => new ItemsTarget({ tags: ["a"], n: 1 }),
        { tags: ["a", "b"] },
    ],
];

/** The collections above whose `tags` are no array, and how the message of `push()` names their type. */
export const refusedPushRows: [
    slug: string,
    make: () => object,
    type: string,
][] = [
    ["integer", () => new StoredItemsTarget([["tags", 5]]), "integer"],
    ["null", () => new StoredItemsTarget([["tags", null]]), "NULL"],
    [
        "collection",
        () => new StoredItemsTarget([["tags", new StoredItemsTarget([])]]),
        "object",
    ],
];

/**
 * Search the collection above for a value, and list the keys the callback saw.
 *
 * @param method - A package's `first` or `last`, whose types reject the stand-in
 * @param wanted - The value to look for
 * @returns The keys in the order the callback got them, and the answer
 */
export function searchOutOfOrder(
    method: (...args: never[]) => unknown,
    wanted: string,
): { keys: unknown[]; answer: unknown } {
    const keys: unknown[] = [];
    const answer: unknown = Reflect.apply(method, undefined, [
        outOfOrder(),
        (value: unknown, key: unknown) => {
            keys.push(key);

            return value === wanted;
        },
    ]);

    return { keys, answer };
}

/**
 * An ArrayAccess that is not Enumerable, whose `offsetExists` is PHP's isset.
 */
export class AccessTarget {
    constructor(private readonly items: Record<string, unknown>) {}

    offsetExists(key: string): boolean {
        const value = this.items[key];

        return value !== null && value !== undefined;
    }

    offsetGet(key: string): unknown {
        return this.items[key];
    }
}

/**
 * An instance whose fields are its keys.
 */
export class Item {
    constructor(
        readonly a: number,
        readonly id: number,
    ) {}
}

/** Four rows from which `key` reads 3, 1, 1 and 2, and what each method answers for them. */
export interface ItemRows {
    /** The end of the transcript labels: `sort-<slug>`, `pluck-<slug>` and so on. */
    slug: string;
    key: unknown;
    rows: readonly unknown[];
    /** What pluck() gives. */
    values: readonly unknown[];
    /** What contains() looks for, and whether a row holds it. */
    needle: unknown;
    found: boolean;
    /** Row indexes, in sorted order. */
    sorted: readonly number[];
    sortedDesc: readonly number[];
    /** How many rows each chunk of chunkBy() holds. */
    chunks: readonly number[];
    /** The index of the row keyBy() keeps under each key; null where it throws. */
    keyed: Record<string, number> | null;
}

/**
 * Build each kind of row whose key `data_get()` reads, with Laravel's answers for it.
 *
 * @param collection - Makes the package's collection from its items
 * @returns One entry for each kind of row
 */
export function itemRows(
    collection: (items: Record<string, unknown>) => unknown,
): readonly ItemRows[] {
    /**
     * Build one kind of row.
     *
     * @param slug - The end of its transcript labels
     * @param key - The key each row is read by
     * @param row - Makes a row from its value and index
     * @param differs - The answers that differ from those of a plain key
     * @returns The kind of row
     */
    const kind = (
        slug: string,
        key: unknown,
        row: (value: number, id: number) => unknown,
        differs: Partial<ItemRows> = {},
    ): ItemRows => ({
        slug,
        key,
        rows: [3, 1, 1, 2].map(row),
        values: [3, 1, 1, 2],
        needle: 1,
        found: true,
        sorted: [1, 2, 3, 0],
        sortedDesc: [0, 3, 1, 2],
        chunks: [1, 2, 1],
        keyed: { 1: 2, 2: 3, 3: 0 },
        ...differs,
    });

    return [
        kind("collection-item", "a", (a, id) => collection({ a, id })),
        kind("instance", "a", (a, id) => new Item(a, id)),
        kind("access-item", "a", (a, id) => new AccessTarget({ a, id })),
        kind("nested-collection", "c.a", (a, id) => ({
            c: collection({ a }),
            id,
        })),
        kind("wildcard", "a.*.b", (b, id) => ({ a: [{ b }], id }), {
            values: [[3], [1], [1], [2]],
            needle: [1],
            keyed: null,
        }),
        kind("first", "a.{first}.b", (b, id) => ({ a: [{ b }, { b: 0 }], id })),
        kind("last", "a.{last}.b", (b, id) => ({ a: [{ b: 0 }, { b }], id })),
        kind("escaped-wildcard", "\\*", (value, id) => ({ "*": value, id })),
        kind("dotted-literal", "a.b", (value, id) => ({ "a.b": value, id }), {
            values: [null, null, null, null],
            found: false,
            sorted: [0, 1, 2, 3],
            sortedDesc: [0, 1, 2, 3],
            chunks: [4],
            keyed: { "": 3 },
        }),
        kind("array-path", ["a", "b"], (b, id) => ({ a: { b }, id })),
        kind("empty-key", "", (value, id) => ({ "": value, id })),
        kind("integer-key", 0, (value, id) => [value, id]),
        kind("null-key", null, (value) => value),
    ];
}
