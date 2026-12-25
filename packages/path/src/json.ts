import {
    hasGap,
    isArray,
    isFunction,
    isMap,
    isPlainObject,
    isSymbol,
    isTruthyObject,
    isUndefined,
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
    readonly asks: boolean;

    /** Converts an object that stands for a PHP array, such as a collection, and gives undefined for another one. */
    readonly encodeCollection?: (
        value: object,
        walk: JsonWalk,
        depth: number,
    ) => object | undefined;

    /** Each container's copy, in the second walk that walkJson() may need, which converts only what is read. */
    readonly copies?: Map<object, LazyCopy>;
}

/** A second walk. */
interface LazyWalk extends JsonWalk {
    readonly copies: Map<object, LazyCopy>;
}

/** What a second walk has made of a container. */
interface LazyCopy {
    readonly copy: object;
    readonly state: CopyState;
}

/** What a copy knows of the walk that made it when something reads one of its values. */
interface CopyState {
    /** Whether that walk writes an object below an item through its methods. */
    readonly asks: boolean;

    /** The fewest levels that were found above the copy. */
    depth: number;
}

/** What stands for an object with a method, which is called when something reads this. */
interface StandIn {
    /** Gives what the object is written as, a scalar boxed. */
    readonly open: () => object;

    readonly toJSON: (key: string) => unknown;
}

/** The levels of arrays and objects that PHP's json_encode() writes, the outermost one included. */
const maxLevels = 512;

/** What JSON that would hold more is refused with. */
const limitMessage = `Maximum stack depth exceeded: JSON holds at most ${maxLevels} levels.`;

/** The first walks that may run inside each other: a circle through methods that start one would fill the stack. */
const maxWalks = 32;

/** How many first walks are running, each inside a method that the one before it has called. */
let walks = 0;

/** The containers that first walks go into: one that holds another twice at each level would keep them busy forever. */
const maxVisits = 10_000_000;

/** How many containers the running first walks have gone into. */
let visits = 0;

/** Whether the running first walks have given up, which a method that catches the error cannot undo. */
let isRefused = false;

/** How many levels lie above the object whose method is running, where a walk that the method starts goes on. */
let level = 0;

/** Whether a second walk has called the method that is running. */
let isLazy = false;

/** The getter of each value of a copy that nothing has read or set yet, with what its copy knows. */
const unread = /* @__PURE__ */ new WeakMap<() => unknown, CopyState>();

/**
 * Convert the parts of a value that JSON.stringify() writes in another way than PHP's json_encode().
 *
 * A Map, or a list that misses an index, becomes the list or the record that it stands for as a PHP array.
 *
 * @param value - The value to convert, which is not changed
 * @param callsJsonSerialize - Whether each object is written through its jsonSerialize(), or a toJSON() that is nearer
 * on its prototype chain, or its fields without either; otherwise an object of a class stays as it is, and so does a
 * Map that it holds
 * @returns The value itself when nothing in it needs a change, otherwise a copy of what is around each change. For
 * data that is circular or too deep, or in which a method throws, a copy that converts each value when it is read
 * @throws TypeError when something reads past 512 levels of that copy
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
    return walkJson({ asks: callsJsonSerialize }, (walk, depth) =>
        encodeJsonAnswer(value, walk, "", depth),
    );
}

/**
 * Run a conversion, and a second one when it cannot be finished, which converts each value only when it is read: a
 * replacer may leave out what is circular, too deep or throws.
 *
 * @param options - What JsonWalk says of each
 * @param encode - Converts the outermost value with one of the functions below, at the depth that it is given
 * @returns What `encode` gives
 * @throws TypeError past 512 levels in a walk that a method has started, so that the outermost one starts again
 *
 * @example
 * walkJson({ asks: true }, (walk, depth) => encodeJson(new Map([["a", 1]]), walk, "", depth)); -> { a: 1 }
 */
/* @__NO_SIDE_EFFECTS__ */
export function walkJson(
    options: Omit<JsonWalk, "copies">,
    encode: (walk: JsonWalk, depth: number) => unknown,
): unknown {
    const outer = walks;

    if (!isLazy) {
        walks++;

        try {
            // To copy every container at once would cost too much, and few structures need it.
            // A walk that a method starts goes on at its level: 32 of 512 levels each would fill the stack.
            const encoded = encode(options, outer ? level : 0);

            if (!isRefused) {
                return encoded;
            }
        } catch (error) {
            // Only JSON.stringify() finds out whether a replacer leaves out the object whose method has thrown.
            if (!isRefused && (outer || !options.asks)) {
                throw error;
            }
        } finally {
            walks = outer;

            if (!outer) {
                visits = 0;
                isRefused = false;
            }
        }

        // Only the outermost walk goes on to a second one, as the work would double at every level otherwise.
        // A method that keeps its answer would keep a wrong one, if a walk that has given up gave it a result.
        if (outer) {
            throw new TypeError(limitMessage);
        }
    }

    return askNow(() => encode({ ...options, copies: new Map() }, 0));
}

/**
 * Call a method that converts an object, and that may start a walk of its own.
 *
 * @param walk - The walk that walkJson() gave
 * @param depth - How many levels lie above the object
 * @param method - The method
 * @param value - The object
 * @param args - What the method is given
 * @returns What the method gives
 *
 * @example
 * callAtLevel(walk, 1, items.toArray, items); -> [1]
 *
 * @sideEffects callback
 */
export function callAtLevel<TArgs extends unknown[]>(
    walk: JsonWalk,
    depth: number,
    method: (...args: TArgs) => unknown,
    value: object,
    ...args: TArgs
): unknown {
    const outerLevel = level;
    const wasLazy = isLazy;
    level = depth;
    isLazy = isLazyWalk(walk);

    try {
        return method.apply(value, args);
    } finally {
        level = outerLevel;
        isLazy = wasLazy;
    }
}

/**
 * Determine whether an object with a method has to wait until something reads it, as a method that is running may lead
 * from one object to the next without an end.
 *
 * @param walk - The walk that converts the object
 * @returns True in a second walk, while a method runs that a second walk has called
 *
 * @example
 * asksLater(walk) ? encodeLater(value, walk, "", 1, encodeJsonObject) : callAtLevel(walk, 1, method, value);
 */
/* @__NO_SIDE_EFFECTS__ */
export function asksLater(walk: JsonWalk): boolean {
    return isLazy && isLazyWalk(walk);
}

/**
 * Convert something without letting its own methods wait, although another method may be running.
 *
 * @param convert - Converts it
 * @returns What it is converted to
 */
function askNow(convert: () => unknown): unknown {
    const wasLazy = isLazy;
    isLazy = false;

    try {
        return convert();
    } finally {
        isLazy = wasLazy;
    }
}

/**
 * Determine whether a walk is a second one, which converts only what is read.
 *
 * @param walk - The walk
 * @returns True for a second walk
 */
function isLazyWalk(walk: JsonWalk): walk is LazyWalk {
    return !isUndefined(walk.copies);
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
 * walkJson({ asks: true }, (walk, depth) => encodeJson({ a: collect([1]) }, walk, "", depth)); -> { a: [1] }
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
 * walkJson({ asks: true }, (walk, depth) => encodeJsonRecord({ a: collect([1]) }, walk, "", depth)); -> { a: [1] }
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
 * @param asks - Whether this object is written through its methods, where the walk decides for those below it
 * @param asked - The toJSON() that gave the object, which JSON.stringify() does not call again
 * @returns The object itself when nothing in it needs a change, otherwise what is written in its place
 * @throws TypeError past 512 levels
 *
 * @example
 * walkJson({ asks: false }, (walk, depth) => encodeJsonObject(collect([1]), walk, "", depth, true)); -> [1]
 */
/* @__NO_SIDE_EFFECTS__ */
export function encodeJsonObject(
    value: object,
    walk: JsonWalk,
    key: PropertyKey,
    depth: number,
    asks = walk.asks,
    asked?: unknown,
): unknown {
    const isPlain = isPlainObject(value);
    const jsonSerialize = isPlain
        ? undefined
        : (value as JsonMethods).jsonSerialize;

    if (isFunction(jsonSerialize)) {
        const items = asks && walk.encodeCollection?.(value, walk, depth);

        if (items) {
            return items;
        }

        if (!asksToJSONFirst(value, asked)) {
            if (!asks) {
                return value;
            }

            if (asksLater(walk)) {
                return encodeLater(value, walk, key, depth, encodeJsonObject);
            }

            const serialized = callAtLevel(walk, depth, jsonSerialize, value);

            // json_encode() writes an object that serializes as itself by its public properties.
            if (serialized !== value || !walk.asks) {
                return encodeJsonAnswer(serialized, walk, key, depth);
            }
        }
    }

    const { toJSON } = value as JsonMethods;
    const hasToJSON = isFunction(toJSON);

    if (hasToJSON && toJSON !== asked) {
        if (!asks) {
            return value;
        }

        // The methods of a Date refuse a stand-in, and its toJSON() leads to no other object.
        if (asksLater(walk) && toJSON !== Date.prototype.toJSON) {
            return encodeLater(value, walk, key, depth, encodeJsonObject);
        }

        const answer = callAtLevel(walk, depth, toJSON, value, String(key));

        // JSON.stringify() asks the object again, so that a replacer finds it in what holds it. So it does for a boxed
        // value that has the same toJSON(), of which a copy would hold the fields alone.
        if (
            !isTruthyObject(answer) ||
            ((answer as JsonMethods).toJSON === toJSON &&
                [Boolean, Number, String].some((Box) => answer instanceof Box))
        ) {
            return walk.asks ? value : answer;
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
    return isPlain || hasToJSON || walk.asks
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
 * walkJson({ asks: true }, (walk, depth) => encodeJsonAnswer(new Map([[0, "a"]]), walk, "", depth)); -> ["a"]
 */
/* @__NO_SIDE_EFFECTS__ */
export function encodeJsonAnswer(
    answer: unknown,
    walk: JsonWalk,
    key: PropertyKey,
    depth: number,
    asked?: unknown,
): unknown {
    return isTruthyObject(answer)
        ? encodeJsonObject(answer, walk, key, depth, walk.asks, asked)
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
 * walkJson({ asks: true }, (walk, depth) =>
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
    if (isLazyWalk(walk)) {
        return copyEntriesLazily(source, readEntries, encodeItem, walk, depth);
    }

    enter(depth);
    const entries = readEntries(source);
    const array = jsonArray(entries);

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
 * Give a stand-in for an object with a method, which calls the method when something reads the stand-in.
 *
 * @param value - The object
 * @param walk - The walk, which is a second one
 * @param key - The key that the object is written under
 * @param depth - How many levels lie above the object
 * @param encode - Converts the object through its method
 * @returns A stand-in that reads like what the object is written as, and that JSON.stringify() writes as such
 *
 * @example
 * JSON.stringify(encodeLater(collect([1]), walk, "", 1, encodeJsonObject)); -> "[1]"
 */
/* @__NO_SIDE_EFFECTS__ */
export function encodeLater(
    value: object,
    walk: JsonWalk,
    key: PropertyKey,
    depth: number,
    encode: typeof encodeJsonObject,
): object {
    let read = () => {
        const encoded = askNow(() => encode(value, walk, key, depth, true));
        read = () => encoded;

        return encoded;
    };

    const standIn: StandIn = {
        open: () => Object(read()) as object,
        toJSON: (name) => {
            const encoded = read();
            const { toJSON } = Object(encoded) as JsonMethods;

            return isFunction(toJSON) ? toJSON.call(encoded, name) : encoded;
        },
    };

    return new Proxy(standIn, standInHandler);
}

/** Reads and changes what the object of a stand-in is written as. */
const standInHandler: ProxyHandler<StandIn> = {
    get: ({ open, toJSON }, key) => {
        if (key === "toJSON") {
            return toJSON;
        }

        const object = open();
        const value: unknown = Reflect.get(object, key);

        // A method that needs its own object, such as one with a private field, refuses the stand-in.
        return isFunction(value) && key !== "constructor"
            ? value.bind(object)
            : value;
    },
    getOwnPropertyDescriptor: ({ open }, key) => {
        const descriptor = Reflect.getOwnPropertyDescriptor(open(), key);

        // A Proxy may show no fixed property that its target does not have.
        return descriptor && { ...descriptor, configurable: true };
    },
    defineProperty: ({ open }, key, descriptor) =>
        Reflect.defineProperty(open(), key, descriptor),
    deleteProperty: ({ open }, key) => Reflect.deleteProperty(open(), key),
    getPrototypeOf: ({ open }) => Reflect.getPrototypeOf(open()),
    has: ({ open }, key) => Reflect.has(open(), key),
    ownKeys: ({ open }) => Reflect.ownKeys(open()),
    set: ({ open }, key, value) => Reflect.set(open(), key, value),
};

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
    if (isLazyWalk(walk)) {
        return copyKeysLazily(list, walk, depth, isAnswer);
    }

    enter(depth);
    let copy = isAnswer ? [...list] : undefined;

    // Faster than a loop over entries(), which is felt in small lists.
    for (let index = 0; index < list.length; index++) {
        const item = list[index];

        if (!isTruthyObject(item)) {
            continue;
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
    if (isLazyWalk(walk)) {
        return copyKeysLazily(source, walk, depth, isAnswer);
    }

    enter(depth);
    let copy = isAnswer ? copyFields(source) : undefined;

    // Faster than a loop over Object.keys(), but it lists an inherited key too, which JSON.stringify() does not write.
    for (const key in source) {
        const item = (source as Record<string, unknown>)[key];

        if (!isTruthyObject(item) || !Object.hasOwn(source, key)) {
            continue;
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

    hideToJSON(copy);

    return copy;
}

/**
 * Keep JSON.stringify() from calling the toJSON() of a copy, whose source has given its answer.
 *
 * @param copy - The copy
 */
function hideToJSON(copy: Record<string, unknown>): void {
    if (isFunction(copy["toJSON"])) {
        Object.defineProperty(copy, "toJSON", {
            value: undefined,
            enumerable: false,
        });
    }
}

/**
 * Go into a container that a first walk is about to convert.
 *
 * @param depth - How many levels lie above it
 * @throws TypeError when the first walks give up
 */
function enter(depth: number): void {
    // Not returned unconverted: an object down there would show the fields that its jsonSerialize() leaves out.
    // Once a walk has given up, it would follow every path past a method that catches the error.
    if (
        depth >= maxLevels ||
        walks > maxWalks ||
        ++visits > maxVisits ||
        isRefused
    ) {
        isRefused = walks > 0;

        throw new TypeError(limitMessage);
    }
}

/**
 * Get the copy that a second walk has made of a container, of which it makes one, as a circle has to stay a circle.
 *
 * @param source - The container
 * @param walk - The walk
 * @param depth - How many levels lie above the container
 * @returns The copy, or undefined for a container that the walk comes to for the first time
 * @throws TypeError past 512 levels, but not in a jsonSerialize(), which has no limit in Laravel
 */
function knownCopy(
    source: object,
    walk: LazyWalk,
    depth: number,
): object | undefined {
    const known = walk.copies.get(source);

    if (known) {
        known.state.depth = Math.min(known.state.depth, depth);

        return known.copy;
    }

    if (walk.asks && depth >= maxLevels) {
        throw new TypeError(limitMessage);
    }

    return undefined;
}

/**
 * Copy the entries of an object that stands for a PHP array for a second walk.
 *
 * @param source - The object
 * @param readEntries - Gives the entries of the object
 * @param encodeItem - Converts one item
 * @param walk - The walk
 * @param depth - How many levels lie above the object
 * @returns The list or the record that json_encode() writes, which converts each item when it is read
 * @throws TypeError past 512 levels
 */
function copyEntriesLazily<TSource extends object>(
    source: TSource,
    readEntries: (source: TSource) => JsonEntries,
    encodeItem: typeof encodeJson,
    walk: LazyWalk,
    depth: number,
): object {
    const known = knownCopy(source, walk, depth);

    if (known) {
        return known;
    }

    const entries = readEntries(source);
    const copy = jsonArray(entries);
    const state = { asks: walk.asks, depth };

    for (const [key, item] of entries) {
        if (isTruthyObject(item)) {
            convertOnRead(copy, key, state, (below) =>
                encodeItem(item, walk, key, below),
            );
        }
    }

    walk.copies.set(source, { copy, state });

    return copy;
}

/**
 * Copy a list or the fields of an object for a second walk.
 *
 * @param source - The list, without a missing index, or the object
 * @param walk - The walk
 * @param depth - How many levels lie above it
 * @param isAnswer - Whether its own toJSON() gave it, which only a copy can leave out
 * @returns The source itself when nothing in it can need a change, otherwise a copy that converts each value when it
 * is read
 * @throws TypeError past 512 levels
 */
function copyKeysLazily(
    source: object,
    walk: LazyWalk,
    depth: number,
    isAnswer: boolean,
): object {
    const known = knownCopy(source, walk, depth);

    if (known) {
        return known;
    }

    const keys = Object.keys(source);
    const state = { asks: walk.asks, depth };
    // A boxed number or a Set without a field of its own would be none in a copy.
    const converted = isAnswer
        ? undefined
        : convertedState(source, keys, state);

    if (converted) {
        // The walk that made it could not know what a method would put around it.
        converted.depth = depth;
        walk.copies.set(source, { copy: source, state: converted });

        return source;
    }

    const isList = isArray(source);
    const target: Record<string, unknown> = isList
        ? []
        : Object.create(Object.getPrototypeOf(source));

    for (const key of keys) {
        convertOnRead(target, key, state, (below) =>
            encodeJson(
                (source as Record<string, unknown>)[key],
                walk,
                key,
                below,
            ),
        );
    }

    hideToJSON(target);
    const copy = isList ? target : listInOrder(target, keys);
    walk.copies.set(source, { copy, state });

    return copy;
}

/**
 * Get the state of a container of which a second walk needs no copy: it holds scalars, and values that another such
 * walk converts when they are read.
 *
 * @param source - The container
 * @param keys - Its keys
 * @param state - What a copy of it would know
 * @returns What that other walk knows, or the given state for scalars alone; undefined when a value has to be converted
 */
function convertedState(
    source: object,
    keys: readonly string[],
    state: CopyState,
): CopyState | undefined {
    let converted = state;

    for (const key of keys) {
        const { get, value } = Object.getOwnPropertyDescriptor(
            source,
            key,
        ) as PropertyDescriptor;
        const other = get && unread.get(get);

        if (other ? state.asks && !other.asks : get || isTruthyObject(value)) {
            return undefined;
        }

        converted = other ?? converted;
    }

    return converted;
}

/**
 * Let a copy convert a value when it is read for the first time.
 *
 * @param copy - The copy
 * @param key - The key of the value
 * @param state - What the copy knows
 * @param convert - Converts the value, which lies below the given number of levels
 */
function convertOnRead(
    copy: object,
    key: PropertyKey,
    state: CopyState,
    convert: (depth: number) => unknown,
): void {
    const settle = (value: unknown) => {
        read = () => value;
        unread.delete(get);

        return value;
    };
    // After an error the next reader asks again.
    let read = () => settle(convert(state.depth + 1));
    const get = () => read();

    unread.set(get, state);
    Object.defineProperty(copy, key, {
        configurable: true,
        enumerable: true,
        get,
        set: settle,
    });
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
