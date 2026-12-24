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
    /** Whether an object below an item is written through its methods, as json_encode() does, or stays as it is. */
    readonly callsMethods: boolean;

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

/** What a first walk throws past that, for walkJson() alone. */
const tooDeep = /* @__PURE__ */ new Error("The first walk is too deep.");

/**
 * Whether a second walk is running. A walk that an object's method starts inside it, as a subclass does that calls
 * super.jsonSerialize(), is then a second one at once: two walks for each such level would double the work each time.
 */
let isWalkingAgain = false;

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
 * circular structure a circular copy, which JSON.stringify() refuses unless a replacer cuts it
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
    return walkJson({ callsMethods: callsJsonSerialize }, (walk) =>
        encodeJson(value, walk, "", 0),
    );
}

/**
 * Run a conversion, and a second one that can keep a circular structure when the first goes past 512 levels.
 *
 * @param options - What JsonWalk says of both
 * @param encode - Converts the outermost value with one of the functions below, and is called once or twice
 * @returns What `encode` gives
 * @throws TypeError past 512 levels
 *
 * @example
 * walkJson({ callsMethods: true }, (walk) => encodeJson(new Map([["a", 1]]), walk, "", 0)); -> { a: 1 }
 */
/* @__NO_SIDE_EFFECTS__ */
export function walkJson(
    options: Omit<JsonWalk, "copies">,
    encode: (walk: JsonWalk) => unknown,
): unknown {
    if (!isWalkingAgain) {
        try {
            return encode(options);
        } catch (error) {
            // An object's own method cannot throw this one, as a walk that it starts ends here too.
            if (error !== tooDeep) {
                throw error;
            }
        }
    }

    const wasWalkingAgain = isWalkingAgain;
    isWalkingAgain = true;

    try {
        // To copy every container at once would cost too much, and few structures are circular.
        return encode({ ...options, copies: new Map() });
    } finally {
        isWalkingAgain = wasWalkingAgain;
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
 * walkJson({ callsMethods: true }, (walk) => encodeJson({ a: collect([1]) }, walk, "", 0)); -> { a: [1] }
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
 * walkJson({ callsMethods: true }, (walk) => encodeJsonRecord({ a: collect([1]) }, walk, "", 0)); -> { a: [1] }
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
 * @param callsMethods - Whether this object is written through its methods, where the walk decides for those below it
 * @param asked - The toJSON() that gave the object, which JSON.stringify() does not call again
 * @returns The object itself when nothing in it needs a change, otherwise what is written in its place
 * @throws TypeError past 512 levels
 *
 * @example
 * walkJson({ callsMethods: false }, (walk) => encodeJsonObject(collect([1]), walk, "", 0, true)); -> [1]
 */
/* @__NO_SIDE_EFFECTS__ */
export function encodeJsonObject(
    value: object,
    walk: JsonWalk,
    key: PropertyKey,
    depth: number,
    callsMethods: boolean = walk.callsMethods,
    asked?: unknown,
): unknown {
    const isPlain = isPlainObject(value);

    if (!isPlain && isFunction((value as JsonMethods).jsonSerialize)) {
        const items =
            callsMethods && walk.encodeCollection?.(value, walk, depth);

        if (items) {
            return items;
        }

        if (!asksToJSONFirst(value, asked)) {
            if (!callsMethods) {
                return value;
            }

            const serialized = (
                value as { jsonSerialize(): unknown }
            ).jsonSerialize();

            // json_encode() writes an object that serializes as itself by its public properties.
            if (serialized !== value || !walk.callsMethods) {
                return encodeJson(serialized, walk, key, depth);
            }
        }
    }

    const { toJSON } = value as JsonMethods;
    const hasToJSON = isFunction(toJSON);

    if (hasToJSON && toJSON !== asked) {
        if (!callsMethods) {
            return value;
        }

        const answer = toJSON.call(value, String(key));

        if (isTruthyObject(answer)) {
            return encodeJsonObject(
                answer,
                walk,
                key,
                depth,
                walk.callsMethods,
                toJSON,
            );
        }

        // JSON.stringify() asks the object again, so that a replacer finds it in what holds it.
        return walk.callsMethods ? value : answer;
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
    return isPlain || hasToJSON || walk.callsMethods
        ? encodeFields(value, walk, depth, hasToJSON)
        : value;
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
 * walkJson({ callsMethods: true }, (walk) =>
 *     encodeJsonEntries(new Map([["a", 1]]), (map) => [...map], encodeJson, walk, 0),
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
 * @throws TypeError past 512 levels, or in a first walk the error that starts a second one
 */
function enter(
    source: object,
    walk: JsonWalk,
    depth: number,
): object | undefined {
    const known = walk.copies?.get(source);

    // Not returned unconverted: an object down there would show the fields that its jsonSerialize() leaves out.
    if (!known && depth >= maxLevels) {
        throw walk.copies
            ? new TypeError(
                  `Maximum stack depth exceeded: JSON holds at most ${maxLevels} levels.`,
              )
            : tooDeep;
    }

    return known;
}

/**
 * Keep the copy of a container before a second walk converts an object in it, which may lead back to the container.
 *
 * @param source - The container
 * @param copy - Its copy, which still holds what the container holds
 * @param walk - The walk, of which a first one keeps nothing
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
