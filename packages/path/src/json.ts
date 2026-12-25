import {
    hasGap,
    isArray,
    isFunction,
    isMap,
    isPlainObject,
    isSymbol,
    isTruthyObject,
    listEntries,
    phpArrayKey,
} from "@tolki/utils";

/** The entries of a PHP array in its order, each key as PHP stores it, and none of them twice. */
type JsonEntries = ReadonlyArray<readonly [key: PropertyKey, item: unknown]>;

/** The methods that an object may have to write itself. */
interface JsonMethods {
    jsonSerialize?: unknown;
    toJSON?: unknown;
}

/** What one conversion hands down to each value below the outermost one. */
export interface JsonWalk {
    /**
     * When an object below an item is written through its methods, as json_encode() does: now, later when
     * JSON.stringify() asks for it, or never, so that it stays as it is.
     */
    readonly asks: "now" | "later" | "never";

    /** Converts an object that stands for a PHP array, such as a collection, and gives undefined for another one. */
    readonly encodeCollection?: (
        value: object,
        walk: JsonWalk,
        depth: number,
    ) => object | undefined;

    /** Each copy by its source, in the second walk that walkJson() may need. */
    readonly copies?: Map<object, object>;
}

/** The levels of arrays and objects that PHP's json_encode() writes, the outermost one included. */
const maxLevels = 512;

/** What JSON that would hold more is refused with. */
const limitMessage = `Maximum stack depth exceeded: JSON holds at most ${maxLevels} levels.`;

/** The first walks that may run inside each other: a circle through methods that start one would fill the stack. */
const maxWalks = 32;

/** How many first walks are running, each inside a method that the one before it has called. */
let walks = 0;

/** Whether the running first walks have given up, which a method that catches the error cannot undo. */
let isRefused = false;

/** How many levels lie above the object whose method is running, where a walk that the method starts goes on. */
let level = 0;

/**
 * Convert the parts of a value that JSON.stringify() writes in another way than PHP's json_encode().
 *
 * A Map, or a list that misses an index, becomes the list or the record that it stands for as a PHP array.
 *
 * @param value - The value to convert, which is not changed
 * @param callsJsonSerialize - Whether each object is written through its jsonSerialize(), or a toJSON() that is nearer
 * on its prototype chain, or its fields without either; otherwise an object of a class stays as it is, and so does a
 * Map that it holds
 * @returns The value itself when nothing in it needs a change, otherwise a copy of what is around each change; for a
 * circular structure a circular copy, which JSON.stringify() refuses unless a replacer cuts it. In such a copy, an
 * object with a toJSON() stands for each object that has a method, and asks it
 * @throws TypeError past 512 levels
 *
 * @example
 * jsonEncodable({ a: new Map([[0, "x"]]) }, false); -> { a: ["x"] }
 * jsonEncodable([collect({ a: 1 })], true); -> [{ a: 1 }]
 */
/* @__NO_SIDE_EFFECTS__ */
export function jsonEncodable(
    value: unknown,
    callsJsonSerialize: boolean,
): unknown {
    return walkJson(
        { asks: callsJsonSerialize ? "now" : "never" },
        (walk, depth) => encodeJsonAnswer(value, walk, "", depth),
    );
}

/**
 * Run a conversion, and past 512 levels or 32 walks inside each other a second one, which keeps a circular structure
 * and leaves each object with a method to JSON.stringify() to ask for.
 *
 * @param options - What JsonWalk says of each
 * @param encode - Converts the outermost value with one of the functions below, at the depth that it is given
 * @returns What `encode` gives
 * @throws TypeError past 512 levels
 *
 * @example
 * walkJson({ asks: "now" }, (walk, depth) => encodeJson(new Map([["a", 1]]), walk, "", depth)); -> { a: 1 }
 */
/* @__NO_SIDE_EFFECTS__ */
export function walkJson(
    options: Omit<JsonWalk, "copies">,
    encode: (walk: JsonWalk, depth: number) => unknown,
): unknown {
    const outer = walks;
    // A walk that a method starts inside a first one goes on at its level: 32 of 512 levels each would fill the stack.
    const depth = outer ? level : 0;
    walks++;

    try {
        // To copy every container at once would cost too much, and few structures are circular.
        const encoded = encode(options, depth);

        if (!isRefused) {
            return encoded;
        }
    } catch (error) {
        if (!isRefused) {
            throw error;
        }
    } finally {
        walks = outer;
        isRefused &&= walks > 0;
    }

    // Only the outermost walk goes on to a second one, as the work would double at every level otherwise.
    // A method that keeps its answer would keep a wrong one, if a walk that has given up gave it a result.
    if (outer) {
        throw new TypeError(limitMessage);
    }

    const asks = options.asks === "now" ? "later" : options.asks;

    return encode({ ...options, asks, copies: new Map() }, depth);
}

/**
 * Call a method that converts an object, and that may start a walk of its own.
 *
 * @param depth - How many levels lie above the object
 * @param method - The method
 * @param value - The object
 * @param args - What the method is given
 * @returns What the method gives
 *
 * @example
 * callAtLevel(1, items.toArray, items); -> [1]
 *
 * @sideEffects callback
 */
export function callAtLevel<TArgs extends unknown[]>(
    depth: number,
    method: (...args: TArgs) => unknown,
    value: object,
    ...args: TArgs
): unknown {
    const outer = level;
    level = depth;

    try {
        return method.apply(value, args);
    } finally {
        level = outer;
    }
}

/**
 * Convert one value, and what lies below it, for JSON.stringify().
 *
 * @param value - The value to convert, which is not changed
 * @param walk - The walk that walkJson() gave
 * @param key - The key that the value is written under
 * @param depth - How many levels lie above the value
 * @returns The value itself when nothing in it needs a change, otherwise what is written in its place
 * @throws TypeError past 512 levels
 *
 * @example
 * walkJson({ asks: "now" }, (walk, depth) => encodeJson({ a: collect([1]) }, walk, "", depth)); -> { a: [1] }
 */
/* @__NO_SIDE_EFFECTS__ */
export function encodeJson(
    value: unknown,
    walk: JsonWalk,
    key: PropertyKey,
    depth: number,
): unknown {
    if (!isTruthyObject(value)) {
        return value;
    }

    return isPlainObject(value)
        ? encodeJsonRecord(value, walk, key, depth)
        : encodeJsonObject(value, walk, key, depth);
}

/**
 * Convert a plain object, and what lies below it, for JSON.stringify().
 *
 * @param record - The object, which stands for a PHP array, so that a jsonSerialize member of it is data
 * @param walk - The walk that walkJson() gave
 * @param key - The key that the object is written under
 * @param depth - How many levels lie above the object
 * @returns The object itself when nothing in it needs a change, otherwise what is written in its place
 * @throws TypeError past 512 levels
 *
 * @example
 * walkJson({ asks: "now" }, (walk, depth) => encodeJsonRecord({ a: collect([1]) }, walk, "", depth)); -> { a: [1] }
 */
/* @__NO_SIDE_EFFECTS__ */
export function encodeJsonRecord(
    record: Record<PropertyKey, unknown>,
    walk: JsonWalk,
    key: PropertyKey,
    depth: number,
): unknown {
    // Most data ends here, without the call to the larger function.
    return isFunction(record["toJSON"])
        ? encodeJsonObject(record, walk, key, depth)
        : encodeFields(record, walk, depth, false);
}

/**
 * Convert an object that may have a jsonSerialize() or a toJSON(), and what lies below it, for JSON.stringify().
 *
 * @param value - The object to convert, which is not changed
 * @param walk - The walk that walkJson() gave
 * @param key - The key that the object is written under
 * @param depth - How many levels lie above the object
 * @param asks - When this object is written through its methods, where the walk decides for those below it
 * @param asked - The toJSON() that gave the object, which JSON.stringify() does not call again
 * @returns The object itself when nothing in it needs a change, otherwise what is written in its place
 * @throws TypeError past 512 levels
 *
 * @example
 * walkJson({ asks: "never" }, (walk, depth) => encodeJsonObject(collect([1]), walk, "", depth, "now")); -> [1]
 */
/* @__NO_SIDE_EFFECTS__ */
export function encodeJsonObject(
    value: object,
    walk: JsonWalk,
    key: PropertyKey,
    depth: number,
    asks: JsonWalk["asks"] = walk.asks,
    asked?: unknown,
): unknown {
    const isPlain = isPlainObject(value);
    const jsonSerialize = isPlain
        ? undefined
        : (value as JsonMethods).jsonSerialize;

    if (isFunction(jsonSerialize)) {
        const items =
            asks !== "never" && walk.encodeCollection?.(value, walk, depth);

        if (items) {
            return items;
        }

        if (!asksToJSONFirst(value, asked)) {
            if (asks !== "now") {
                return asks === "never"
                    ? value
                    : encodeLater(value, walk, depth, encodeJsonObject);
            }

            const serialized = callAtLevel(depth, jsonSerialize, value);

            // json_encode() writes an object that serializes as itself by its public properties.
            if (serialized !== value || walk.asks === "never") {
                return encodeJsonAnswer(serialized, walk, key, depth);
            }
        }
    }

    const { toJSON } = value as JsonMethods;
    const hasToJSON = isFunction(toJSON);

    if (hasToJSON && toJSON !== asked) {
        if (asks !== "now") {
            // A replacer looks for a Date in what holds it.
            return asks === "never" || toJSON === Date.prototype.toJSON
                ? value
                : encodeLater(value, walk, depth, encodeJsonObject);
        }

        const answer = callAtLevel(depth, toJSON, value, String(key));

        // JSON.stringify() asks the object again, so that a replacer finds it in what holds it. So it does for a boxed
        // value that has the same toJSON(), of which a copy would hold the fields alone.
        if (
            !isTruthyObject(answer) ||
            ((answer as JsonMethods).toJSON === toJSON &&
                [Boolean, Number, String].some((Box) => answer instanceof Box))
        ) {
            return walk.asks === "now" ? value : answer;
        }

        return encodeJsonAnswer(answer, walk, key, depth, toJSON);
    }

    if (isMap(value)) {
        return encodeJsonEntries(value, phpEntries, encodeJson, walk, depth);
    }

    if (isArray(value)) {
        return hasGap(value)
            ? encodeJsonEntries(value, listEntries, encodeJson, walk, depth)
            : encodeList(value, walk, depth, hasToJSON);
    }

    // Without a call of its methods, an object of a class is written by whoever reads the answer.
    return isPlain || hasToJSON || walk.asks !== "never"
        ? encodeFields(value, walk, depth, hasToJSON)
        : value;
}

/**
 * Convert what a method of an object gave for it.
 *
 * @param answer - What the method gave
 * @param walk - The walk that walkJson() gave
 * @param key - The key that the object is written under
 * @param depth - How many levels lie above the object
 * @param asked - The method, if it is a toJSON(), which JSON.stringify() does not call on its answer
 * @returns What is written in the place of the object
 * @throws TypeError past 512 levels
 *
 * @example
 * walkJson({ asks: "now" }, (walk, depth) => encodeJsonAnswer(new Map([[0, "a"]]), walk, "", depth)); -> ["a"]
 */
/* @__NO_SIDE_EFFECTS__ */
export function encodeJsonAnswer(
    answer: unknown,
    walk: JsonWalk,
    key: PropertyKey,
    depth: number,
    asked?: unknown,
): unknown {
    const asks = walk.asks === "never" ? "never" : "now";

    return isTruthyObject(answer)
        ? encodeJsonObject(answer, walk, key, depth, asks, asked)
        : answer;
}

/**
 * Convert the entries of an object that stands for a PHP array.
 *
 * @param source - The object, by which a second walk finds the copy that it made
 * @param readEntries - Gives the entries of the object that it is given
 * @param encodeItem - Converts one item, which lies one level further down
 * @param walk - The walk that walkJson() gave
 * @param depth - How many levels lie above the object
 * @returns The converted items as a list when the keys run from 0, else a record that lists them in their order
 * @throws TypeError past 512 levels
 *
 * @example
 * walkJson({ asks: "now" }, (walk, depth) =>
 *     encodeJsonEntries(new Map([["a", 1]]), (map) => [...map], encodeJson, walk, depth),
 * );
 */
/* @__NO_SIDE_EFFECTS__ */
export function encodeJsonEntries<TSource extends object>(
    source: TSource,
    readEntries: (source: TSource) => JsonEntries,
    encodeItem: typeof encodeJson,
    walk: JsonWalk,
    depth: number,
): object {
    const known = enter(source, walk, depth);

    if (known) {
        return known;
    }

    const entries = readEntries(source);
    const array = keep(source, jsonArray(entries), walk);

    for (const [key, item] of entries) {
        const encoded = encodeItem(item, walk, key, depth + 1);

        if (encoded !== item) {
            // The array holds every key itself, so this runs no setter, not even that of __proto__.
            (array as Record<PropertyKey, unknown>)[key] = encoded;
        }
    }

    return array;
}

/**
 * Leave an object with a method to JSON.stringify(), which asks for it before the replacer sees it, and goes no
 * further when the replacer cuts it.
 *
 * @param value - The object
 * @param walk - The walk, which is a second one
 * @param depth - How many levels lie above the object
 * @param encode - Converts the object through its method
 * @returns An object whose toJSON() converts the given one, and which shows nothing else of it
 *
 * @example
 * JSON.stringify(encodeLater(collect([1]), walk, 1, encodeJsonObject)); -> "[1]"
 */
/* @__NO_SIDE_EFFECTS__ */
export function encodeLater(
    value: object,
    walk: JsonWalk,
    depth: number,
    encode: typeof encodeJsonObject,
): object {
    let encoded: unknown;

    return {
        toJSON: (key: string) => {
            try {
                // A replacer that looks for an object it has seen needs the same one when the text comes here again.
                return (encoded ??= encode(value, walk, key, depth, "now"));
            } catch (error) {
                // The copies around the error still hold what they were made of, and may be asked for again.
                walk.copies?.clear();

                throw error;
            }
        },
    };
}

/**
 * Make the list or the record that json_encode() writes for a PHP array.
 *
 * @param entries - The entries of the array
 * @returns The items as a list when the keys run from 0, else a record that lists them in the order of the entries
 *
 * @example
 * jsonArray([[0, "a"], [1, "b"]]); -> ["a", "b"]
 * jsonArray([[2, "c"], [0, "a"]]); -> { "2": "c", "0": "a" }
 */
/* @__NO_SIDE_EFFECTS__ */
export function jsonArray(
    entries: JsonEntries,
): unknown[] | Record<PropertyKey, unknown> {
    if (entries.every(([key], index) => key === index)) {
        return entries.map(([, item]) => item);
    }

    return listInOrder(
        Object.fromEntries(entries),
        entries.map(([key]) => String(key)),
    );
}

/**
 * Convert the items of a list without a missing index.
 *
 * @param list - The list
 * @param walk - The walk
 * @param depth - How many levels lie above it
 * @param isAnswer - Whether its own toJSON() gave it, which only a copy can leave out
 * @returns The list itself when no item needs a change, otherwise a copy
 */
function encodeList(
    list: unknown[],
    walk: JsonWalk,
    depth: number,
    isAnswer: boolean,
): object {
    const known = enter(list, walk, depth);

    if (known) {
        return known;
    }

    let copy = isAnswer ? keep(list, [...list], walk) : undefined;

    // Faster than a loop over entries(), which is felt in small lists.
    for (let index = 0; index < list.length; index++) {
        const item = list[index];

        if (!isTruthyObject(item)) {
            continue;
        }

        if (walk.copies) {
            copy ??= keep(list, [...list], walk);
        }

        const encoded = encodeJson(item, walk, index, depth + 1);

        if (encoded !== item) {
            copy ??= [...list];
            copy[index] = encoded;
        }
    }

    return copy ?? list;
}

/**
 * Convert the fields that JSON.stringify() writes of an object.
 *
 * @param source - The object
 * @param walk - The walk
 * @param depth - How many levels lie above it
 * @param isAnswer - Whether its own toJSON() gave it, which only a copy can leave out
 * @returns The object itself when no field needs a change, otherwise a copy of its class that lists its keys in order
 */
function encodeFields(
    source: object,
    walk: JsonWalk,
    depth: number,
    isAnswer: boolean,
): object {
    const known = enter(source, walk, depth);

    if (known) {
        return known;
    }

    let copy = isAnswer ? keep(source, copyFields(source), walk) : undefined;

    // Faster than a loop over Object.keys(), but it lists an inherited key too, which JSON.stringify() does not write.
    for (const key in source) {
        const item = (source as Record<string, unknown>)[key];

        if (!isTruthyObject(item) || !Object.hasOwn(source, key)) {
            continue;
        }

        // Only now, as a boxed number or a Set without a field of its own would be none in a copy.
        if (walk.copies) {
            copy ??= keep(source, copyFields(source), walk);
        }

        const encoded = encodeJson(item, walk, key, depth + 1);

        if (encoded !== item) {
            copy ??= copyFields(source);
            // The copy holds every key itself, so this runs no setter, not even that of __proto__.
            copy[key] = encoded;
        }
    }

    return copy ?? source;
}

/**
 * Copy the fields of an object, for JSON.stringify() to write them without a call to its toJSON().
 *
 * @param source - The object
 * @returns An object of the same class that lists the same keys in the same order
 */
function copyFields(source: object): Record<string, unknown> {
    // A replacer may ask for the class, and for what its prototype gives.
    const copy = listInOrder(
        Object.setPrototypeOf({ ...source }, Object.getPrototypeOf(source)),
        Object.keys(source),
    );

    if (isFunction(copy["toJSON"])) {
        Object.defineProperty(copy, "toJSON", {
            value: undefined,
            enumerable: false,
        });
    }

    return copy;
}

/**
 * Go into a container that is about to be converted.
 *
 * @param source - The container
 * @param walk - The walk
 * @param depth - How many levels lie above it
 * @returns The copy that a second walk made of it already, which needs no other one, or undefined
 * @throws TypeError past 512 levels, and in a first walk that has given up
 */
function enter(
    source: object,
    walk: JsonWalk,
    depth: number,
): object | undefined {
    const known = walk.copies?.get(source);

    // Not returned unconverted: an object down there would show the fields that its jsonSerialize() leaves out.
    // Once a walk has given up, it would follow every path past a method that catches the error.
    if (!known && (depth >= maxLevels || walks > maxWalks || isRefused)) {
        isRefused = walks > 0;

        throw new TypeError(limitMessage);
    }

    return known;
}

/**
 * Keep the copy of a container before a second walk converts an object in it, which may lead back to the container.
 *
 * @param source - The container
 * @param copy - Its copy, which still holds what the container holds
 * @param walk - The walk, which keeps nothing if it is a first one
 * @returns The copy
 */
function keep<TCopy extends object>(
    source: object,
    copy: TCopy,
    walk: JsonWalk,
): TCopy {
    walk.copies?.set(source, copy);

    return copy;
}

/**
 * Determine whether a toJSON() writes an object that has a jsonSerialize() too, as the class that overrides one of
 * the two decides what is shown.
 *
 * @param value - An object with a jsonSerialize()
 * @param asked - The toJSON() that gave the object, which is not called again
 * @returns True when a toJSON() is nearer on the prototype chain, and false on a tie
 */
function asksToJSONFirst(value: object, asked: unknown): boolean {
    let owner: object | null = value;

    while (owner && !Object.hasOwn(owner, "jsonSerialize")) {
        if (Object.hasOwn(owner, "toJSON")) {
            const { toJSON } = value as JsonMethods;

            return isFunction(toJSON) && toJSON !== asked;
        }

        owner = Object.getPrototypeOf(owner) as object | null;
    }

    return false;
}

/**
 * Get the entries of a Map as a PHP array holds them.
 *
 * @param map - The Map to read
 * @returns The entries in the order of the Map, each key as PHP stores it, without a symbol key, which PHP has not
 */
function phpEntries(
    map: ReadonlyMap<unknown, unknown>,
): Array<[string | number, unknown]> {
    const entries = new Map<string | number, unknown>();

    for (const [key, item] of map) {
        if (!isSymbol(key)) {
            entries.set(phpArrayKey(key), item);
        }
    }

    return [...entries];
}

/**
 * Make a record list its keys in PHP's order, which a plain object cannot do for every order.
 *
 * @param record - The record, which a Proxy may keep
 * @param keys - The record's keys in PHP's order
 * @returns The record itself when it lists them in that order already, otherwise a Proxy around it
 */
function listInOrder(
    record: Record<PropertyKey, unknown>,
    keys: readonly string[],
): Record<PropertyKey, unknown> {
    if (Object.keys(record).every((key, index) => key === keys[index])) {
        return record;
    }

    return new Proxy(record, {
        // The keys the record holds now: a list fixed above would lose an added key and make Object.freeze() throw.
        ownKeys: (target) =>
            [...new Set([...keys, ...Reflect.ownKeys(target)])].filter((key) =>
                Object.hasOwn(target, key),
            ),
    });
}
