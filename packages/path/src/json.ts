import type { JsonSerializable } from "@tolki/types";
import {
    defineKey,
    hasGap,
    isArray,
    isFunction,
    isMap,
    isNumber,
    isPlainObject,
    isSymbol,
    isTruthyObject,
    listEntries,
    phpArrayKey,
} from "@tolki/utils";

/** The entries of a PHP array in its order, each key as PHP stores it, and none of them twice. */
type JsonEntries = ReadonlyArray<readonly [key: PropertyKey, item: unknown]>;

/** Tells whether the toJSON() of an object converts all that the object holds, so that it can stay as it is. */
type ConvertsItself = (value: object) => boolean;

/** The keys of a replacer that is a list, which are all that JSON.stringify() reads of an object then. */
type ListedKeys = readonly string[];

/**
 * What the walks of one result share: the first one, and those that its stand-ins start when JSON.stringify() asks
 * them. Nothing in it is given without reading the data again, as a method may change it between two walks. It is held
 * weakly, as a result may be written many times, with other objects each time.
 */
interface JsonResult {
    /** Undefined when each object of a class stays as it is, as in a jsonSerialize(). */
    readonly convertsItself: ConvertsItself | undefined;

    /** Undefined when a walk has to read each own key, as no replacer or a function gets what it gives. */
    readonly keys: ListedKeys | undefined;

    /** The same keys as a set, which is made once, when the first Map or list with a missing index is read. */
    listed: ReadonlySet<string> | undefined;

    /** The stand-in of each object that has one, so that a replacer finds one object for one object. */
    readonly standIns: WeakMap<object, object>;

    /** The former copy of each container, which is given again while the container converts to the same. */
    readonly copies: WeakMap<object, object>;
}

/** The part of a result that tells which keys are written. */
type Listing = Pick<JsonResult, "keys" | "listed">;

/** The first pass of one walk. */
interface JsonWalk {
    /** Apart from the visits, as a stand-in keeps the result for as long as it is kept itself. */
    readonly result: JsonResult;

    /** The visit of each container that the pass has gone into, but not of a short one that holds no object. */
    readonly visits: Map<object, Visit>;
}

/** The only visit of a container in the first pass. */
interface Visit {
    /** What is written in the place of the container, which is undefined while the visit lasts. */
    shown: object | undefined;
}

/** A container that the second pass has come to. */
interface Container {
    readonly source: object;

    /** How many containers lie above it, on the way that led to it first. */
    readonly level: number;

    /** The containers that hold it, which need a copy when it does. */
    readonly holders: Container[];

    /** Each object in it: a container, or what is written in the place of another one. */
    items: ReadonlyArray<readonly [key: PropertyKey, item: object]>;
}

/** The new copy of each container that needs one in the second pass. */
type ContainerCopies = Map<Container, Record<PropertyKey, unknown>>;

/** How many levels the first pass goes down: it calls itself for each of them, and Node's stack ends near 1600. */
const maxLevels = 1024;

/** How many levels the second pass goes down: data that makes a new object at each read would fill the memory. */
const maxGraphLevels = 2 ** 18;

/** From how many items on the first pass remembers a container that holds no object. */
const manyItems = 64;

/** The objects that JSON.stringify() writes as the value that they hold, which a copy of their fields would lose. */
const boxes = [Boolean, Number, String];

/** The object of each stand-in, of any result. */
const sources = /* @__PURE__ */ new WeakMap<object, object>();

/**
 * Convert the parts of a value that JSON.stringify() writes in another way than PHP's json_encode().
 *
 * A Map, or a list that misses an index, becomes the list or the record that it stands for as a PHP array. No method is
 * called, as JSON.stringify() asks each object itself.
 *
 * @param value - The value to convert, which is not changed
 * @param convertsItself - Tells whether an object can stay as it is, because its toJSON() converts what it holds. Any
 * other object gets a stand-in when its jsonSerialize() writes it, and its fields are converted when it has no method.
 * Without this function each object of a class stays as it is
 * @param keys - The keys of the list that JSON.stringify() gets as its replacer. No other key of an object is read
 * @returns The value itself when nothing in it needs a change, otherwise a copy of what is around each change, which
 * holds nothing but the listed keys
 *
 * @example
 * encodeJson({ a: new Map([[0, "x"]]) }); -> { a: ["x"] }
 * JSON.stringify(encodeJson({ user }, () => false)); -> '{"user":{"id":1}}', as the user's jsonSerialize() gives
 */
/* @__NO_SIDE_EFFECTS__ */
export function encodeJson(
    value: unknown,
    convertsItself?: ConvertsItself,
    keys?: ListedKeys,
): unknown {
    return isTruthyObject(value)
        ? convertInPasses(value, resultOf(convertsItself, keys), convert)
        : value;
}

/**
 * Convert what the jsonSerialize() of an object gave into what is written in the place of the object.
 *
 * @param given - What the method gave
 * @param source - The object
 * @param convertsItself - Tells whether an object can stay as it is, because its toJSON() converts what it holds
 * @param isToJSON - Whether the toJSON() of the object is what writes it, so that it is not asked again when the object
 * gives itself
 * @param keys - The keys of the list that JSON.stringify() gets as its replacer. No other key of an object is read
 * @returns What JSON.stringify() writes in the place of the object
 *
 * @example
 * encodeJsonAnswer(new Map([[0, "a"]]), user, () => false, true); -> ["a"]
 */
/* @__NO_SIDE_EFFECTS__ */
export function encodeJsonAnswer(
    given: unknown,
    source: object,
    convertsItself: ConvertsItself,
    isToJSON: boolean,
    keys?: ListedKeys,
): unknown {
    const result = resultOf(convertsItself, keys);

    return isToJSON && given === source
        ? encodeFields(source, result)
        : answerOf(given, source, "", result);
}

/**
 * Keep what the toJSON() of an object gave from being asked for its JSON, as JSON.stringify() asks an object once.
 *
 * @param given - What the method gave
 * @param keys - The keys of the list that JSON.stringify() gets as its replacer. The copy holds no other key
 * @returns The value itself when nothing would ask it, otherwise the value of a boxed one or a copy without the methods
 *
 * @example
 * JSON.stringify([withoutJsonMethods(new Date(0))]); -> "[{}]"
 */
/* @__NO_SIDE_EFFECTS__ */
export function withoutJsonMethods(given: unknown, keys?: ListedKeys): unknown {
    if (!isTruthyObject(given) || !isAskedForJson(given)) {
        return given;
    }

    return isBoxed(given)
        ? given.valueOf()
        : copyOf(given, { keys, listed: undefined });
}

/**
 * Determine whether an object of a class is written through its jsonSerialize(), as the class that overrides one of the
 * two methods decides what is shown.
 *
 * @param value - The object, but not a plain one, which stands for a PHP array, so that a method in it is data
 * @returns False without a jsonSerialize(), and when a toJSON() is nearer on the prototype chain; true on a tie
 *
 * @example
 * usesJsonSerialize(collect([1])); -> true
 * usesJsonSerialize(new Date()); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function usesJsonSerialize(value: object): boolean {
    // No type guard: a false answer would leave out of the type each class that has the method.
    if (!hasJsonSerialize(value)) {
        return false;
    }

    let owner: object | null = value;

    while (owner && !Object.hasOwn(owner, "jsonSerialize")) {
        if (Object.hasOwn(owner, "toJSON")) {
            return !hasToJSON(value);
        }

        owner = Object.getPrototypeOf(owner) as object | null;
    }

    return true;
}

/**
 * Ask an object for its JSON, when usesJsonSerialize() has told that this method writes it.
 *
 * @param value - The object, which has a jsonSerialize()
 * @returns What its jsonSerialize() gives
 * @throws What the method throws
 *
 * @example
 * jsonSerialized(collect([1])); -> [1]
 */
/* @__NO_SIDE_EFFECTS__ */
export function jsonSerialized(value: object): unknown {
    // usesJsonSerialize() is no type guard, as a false answer would leave no type of a class that has the method.
    return (value as JsonSerializable).jsonSerialize();
}

/**
 * Make the list or the record that json_encode() writes for a PHP array.
 *
 * @param entries - The entries of the array
 * @param isList - Whether to make a list, which the keys tell unless some entries are left out
 * @returns The items as a list when the keys run from 0, else a record that lists them in the order of the entries
 *
 * @example
 * jsonArray([[0, "a"], [1, "b"]]); -> ["a", "b"]
 * jsonArray([[2, "c"], [0, "a"]]); -> { "2": "c", "0": "a" }
 */
/* @__NO_SIDE_EFFECTS__ */
export function jsonArray(
    entries: JsonEntries,
    isList: boolean = isListOf(entries),
): unknown[] | Record<PropertyKey, unknown> {
    if (isList) {
        return entries.map(([, item]) => item);
    }

    const record: Record<PropertyKey, unknown> = {};

    for (const [key, item] of entries) {
        if (key === "__proto__") {
            defineKey(record, key, item);
        } else {
            // Much faster than defineKey(), which only the setter of __proto__ calls for.
            record[key] = item;
        }
    }

    // A plain object moves nothing but its integer keys, which PHP stores as numbers.
    return entries.some(([key]) => isNumber(key))
        ? listInOrder(
              record,
              entries.map(([key]) => String(key)),
          )
        : record;
}

/**
 * Determine whether json_encode() writes a PHP array as a list.
 *
 * @param entries - The entries of the array
 * @returns True when the keys run from 0, and when there are none
 */
function isListOf(entries: JsonEntries): boolean {
    return entries.every(([key], index) => key === index);
}

/**
 * Determine whether JSON.stringify() asks a value for its JSON.
 *
 * @param value - An object or a BigInt, as no other value is asked
 * @returns True when it has a toJSON() that can be called
 */
function hasToJSON<TValue extends object | bigint>(
    value: TValue,
): value is TValue & { toJSON(key: string): unknown } {
    const { toJSON } = value as { toJSON?: unknown };

    // Most objects have none, which is told without a call for each of them.
    return toJSON !== undefined && isFunction(toJSON);
}

/**
 * Determine whether an object has a jsonSerialize() that can be called.
 *
 * @param value - The object
 * @returns True also for a plain object, in which the method is data
 */
function hasJsonSerialize(value: object): value is object & JsonSerializable {
    const { jsonSerialize } = value as Partial<JsonSerializable>;

    return jsonSerialize !== undefined && isFunction(jsonSerialize);
}

/**
 * Determine whether an object is written through one of its methods.
 *
 * @param value - The object
 * @returns True when JSON.stringify(), or a walk for it, would ask the object for its JSON
 */
function isAskedForJson(value: object): boolean {
    return (
        hasToJSON(value) || (!isPlainObject(value) && usesJsonSerialize(value))
    );
}

/**
 * Determine whether JSON.stringify() writes an object as the value that it holds.
 *
 * @param value - The object
 * @returns True for a boxed boolean, number or string, also for one of a subclass
 */
function isBoxed(value: object): boolean {
    return boxes.some((Box) => value instanceof Box);
}

/**
 * Make what the walks of a new result share.
 *
 * @param convertsItself - Tells whether an object can stay as it is, because its toJSON() converts what it holds
 * @param keys - The keys of a replacer that is a list
 * @returns The state of the result
 */
function resultOf(
    convertsItself: ConvertsItself | undefined,
    keys: ListedKeys | undefined,
): JsonResult {
    return {
        convertsItself,
        keys,
        listed: undefined,
        standIns: new WeakMap(),
        copies: new WeakMap(),
    };
}

/**
 * Get what is written in the place of an object that is written through its jsonSerialize().
 *
 * @param given - What the method gave
 * @param source - The object
 * @param key - The key that the object is written under
 * @param result - The result that it is written in
 * @returns What JSON.stringify() writes in the place of the object
 */
function answerOf(
    given: unknown,
    source: object,
    key: string,
    result: JsonResult,
): unknown {
    const answer = sourceOf(given);

    if (!isTruthyObject(answer)) {
        // JSON.stringify() asks a BigInt for its toJSON() too, but asks nothing of what a stand-in gives.
        return typeof answer === "bigint" && hasToJSON(answer)
            ? answer.toJSON(key)
            : answer;
    }

    // JSON.stringify() would ask the object for its toJSON() next, which may leave out a field.
    if (answer === source) {
        const own = hasToJSON(source) ? source.toJSON(key) : source;

        return own === source ? encodeFields(source, result) : own;
    }

    if (!isPlainObject(answer) && usesJsonSerialize(answer)) {
        return answerOf(jsonSerialized(answer), answer, key, result);
    }

    // JSON.stringify() asks the answer of a toJSON() for no other one, so a stand-in would show its raw fields.
    return hasToJSON(answer)
        ? answer.toJSON(key)
        : encodeFields(answer, result);
}

/**
 * Get the object that a stand-in reads.
 *
 * @param value - Any value
 * @returns The object of a stand-in, and any other value as it is
 */
function sourceOf(value: unknown): unknown {
    return isTruthyObject(value) ? (sources.get(value) ?? value) : value;
}

/**
 * Get what an object is written as, through the method that is the nearest now, as another one may have changed that.
 *
 * @param source - The object
 * @param key - The key that the object is written under
 * @param result - The result that it is written in
 * @returns What JSON.stringify() writes in the place of the object
 */
function shownOf(source: object, key: string, result: JsonResult): unknown {
    if (usesJsonSerialize(source)) {
        return answerOf(jsonSerialized(source), source, key, result);
    }

    return hasToJSON(source)
        ? source.toJSON(key)
        : encodeFields(source, result);
}

/**
 * Make the stand-in of an object that its jsonSerialize() writes, which JSON.stringify() does not call.
 *
 * @param source - The object
 * @param result - The result that the stand-in is for, which keeps it
 * @returns A Proxy that reads and changes the object itself, and whose toJSON() gives what the object is written as
 */
function standInFor(source: object, result: JsonResult): object {
    const toJSON = (key: string) => {
        return shownOf(source, key, result);
    };
    const handler: ProxyHandler<object> = {
        get: (_, key) => {
            return key === "toJSON" ? toJSON : readFor(standIn, source, key);
        },
        set: (_, key, value) => {
            return Reflect.set(source, key, sourceOf(value));
        },
    };
    // A Proxy may show no other value for a property that is fixed on its target, and the object may be frozen later.
    const standIn: object = Object.hasOwn(source, "toJSON")
        ? new Proxy(Object.create(Object.getPrototypeOf(source)), {
              ...keyTrapsOf(source),
              ...handler,
          })
        : new Proxy(source, handler);

    result.standIns.set(source, standIn);
    sources.set(standIn, source);

    return standIn;
}

/**
 * Get the traps of a Proxy for the keys of an object that is not its target.
 *
 * @param source - The object
 * @returns The traps that list, define and delete the keys of the object
 */
function keyTrapsOf(source: object): ProxyHandler<object> {
    return {
        has: (_, key) => Reflect.has(source, key),
        ownKeys: () => Reflect.ownKeys(source),
        getOwnPropertyDescriptor: (_, key) => {
            const descriptor = Reflect.getOwnPropertyDescriptor(source, key);

            // A Proxy may show no fixed key that its target has not.
            return descriptor && { ...descriptor, configurable: true };
        },
        defineProperty: (_, key, descriptor) => {
            return Reflect.defineProperty(source, key, descriptor);
        },
        deleteProperty: (_, key) => Reflect.deleteProperty(source, key),
    };
}

/**
 * Read a property of an object for its stand-in.
 *
 * @param standIn - The stand-in
 * @param source - The object
 * @param key - The key of the property
 * @returns The value. An inherited method is called on the object itself, as one that reads a private field refuses a
 * stand-in, also as an argument
 */
function readFor(standIn: object, source: object, key: PropertyKey): unknown {
    const value: unknown = Reflect.get(source, key);

    if (
        !isFunction(value) ||
        key === "constructor" ||
        Object.hasOwn(source, key)
    ) {
        return value;
    }

    return (...args: unknown[]) => {
        const given = Reflect.apply(value, source, args.map(sourceOf));

        return given === source ? standIn : given;
    };
}

/**
 * Convert the fields of an object that is not asked for its JSON, or not again.
 *
 * @param source - The object
 * @param result - The result that it is written in
 * @returns The object, or a copy without its toJSON(), which would be asked again in what an override puts around it
 */
function encodeFields(source: object, result: JsonResult): object {
    if (isBoxed(source)) {
        return source;
    }

    const encoded = convertInPasses(source, result, convertContainer);

    return hasToJSON(encoded)
        ? formerOr(source, copyOf(source, result), result)
        : encoded;
}

/**
 * Convert an object in one pass that is quick, and in another one where that gives up.
 *
 * @param value - The object
 * @param result - The result that it is written in
 * @param convertFirst - The first pass
 * @returns The object itself when nothing in it needs a change, otherwise what is written in its place
 */
function convertInPasses(
    value: object,
    result: JsonResult,
    convertFirst: typeof convert,
): object {
    try {
        return convertFirst(value, { result, visits: new Map() }, 0);
    } catch {
        // Circular or very deep data, or a getter that throws, which a replacer may leave out.
        return convertGraph(value, result);
    }
}

/**
 * Get the former copy of a container while the container converts to the same.
 *
 * @param source - The container
 * @param copy - The copy that was made now
 * @param result - The result that keeps the copies
 * @returns The former copy when it holds the same entries now, else the new one, which takes its place
 */
function formerOr(source: object, copy: object, result: JsonResult): object {
    const former = result.copies.get(source);

    // An override or a replacer may have changed the former one, which is for one place then.
    if (former && holdsTheSame(former, copy)) {
        return former;
    }

    result.copies.set(source, copy);

    return copy;
}

/**
 * Determine whether a replacer and JSON.stringify() find the same in two copies.
 *
 * @param former - The former copy
 * @param copy - The new one
 * @returns True when both have one class and list the same keys in the same order, with one value for each of them
 */
function holdsTheSame(former: object, copy: object): boolean {
    if (Object.getPrototypeOf(former) !== Object.getPrototypeOf(copy)) {
        return false;
    }

    // Faster than a list of the keys. JSON.stringify() writes none of a list but its indexes.
    if (isArray(copy)) {
        return (
            isArray(former) && !hasToJSON(former) && isSameList(copy, former)
        );
    }

    const keys = Reflect.ownKeys(copy);

    try {
        // JSON.stringify() writes the enumerable keys alone, and a replacer may have hidden one.
        return (
            isSameList(Object.keys(copy), Object.keys(former)) &&
            isSameList(keys, Reflect.ownKeys(former)) &&
            keys.every((key) => {
                return Object.is(
                    Reflect.get(copy, key),
                    Reflect.get(former, key),
                );
            })
        );
    } catch {
        // A getter that throws, whose field a list of keys may leave out.
        return false;
    }
}

/**
 * Determine whether two lists hold the same items in the same order.
 *
 * @param list - A list without a missing index
 * @param other - The other list
 * @returns True when both have the same length and one item at each index
 */
function isSameList(
    list: readonly unknown[],
    other: readonly unknown[],
): boolean {
    return (
        list.length === other.length &&
        list.every((item, index) => Object.is(item, other[index]))
    );
}

/**
 * Get what is written in the place of an object that is not a container.
 *
 * @param value - The object
 * @param result - The result that it is written in
 * @returns The object itself or its stand-in, or undefined for a container, whose items are converted
 */
function leafOf(value: object, result: JsonResult): object | undefined {
    const { convertsItself, standIns } = result;
    // Looked up before all else, as each object of a long list may lead to that list again.
    const known = convertsItself && standIns.get(value);

    if (known) {
        return known;
    }

    if (isPlainObject(value)) {
        return hasToJSON(value) ? value : undefined;
    }

    if (hasJsonSerialize(value)) {
        // A stand-in of another result stays, as a method that ran in between may have given it.
        return convertsItself &&
            !sources.has(value) &&
            !convertsItself(value) &&
            usesJsonSerialize(value)
            ? standInFor(value, result)
            : value;
    }

    if (hasToJSON(value) || convertsItself?.(value)) {
        return value;
    }

    if (isArray(value) || isMap(value)) {
        return undefined;
    }

    return !convertsItself || isBoxed(value) ? value : undefined;
}

/**
 * Convert an object, and what lies below it, in the first pass.
 *
 * @param value - The object
 * @param walk - The walk
 * @param depth - How many levels lie above it
 * @returns The object itself when nothing in it needs a change, otherwise what is written in its place
 * @throws RangeError when the pass gives up
 */
function convert(value: object, walk: JsonWalk, depth: number): object {
    return leafOf(value, walk.result) ?? convertContainer(value, walk, depth);
}

/**
 * Convert what a container holds in the first pass, which goes into it once.
 *
 * @param source - The container
 * @param walk - The walk
 * @param depth - How many levels lie above it
 * @returns The container itself when nothing in it needs a change, otherwise a copy
 * @throws RangeError when the pass gives up
 */
function convertContainer(
    source: object,
    walk: JsonWalk,
    depth: number,
): object {
    const visit = walk.visits.get(source);

    if (visit?.shown) {
        return visit.shown;
    }

    // A visit that still lasts is one of a container that holds itself.
    if (visit || depth >= maxLevels) {
        throw new RangeError("Too many levels for one pass.");
    }

    if (isArray(source)) {
        return hasGap(source)
            ? convertEntries(source, walk, depth)
            : convertList(source, walk, depth);
    }

    if (isMap(source)) {
        return convertEntries(source, walk, depth);
    }

    return walk.result.keys
        ? convertListed(source, walk.result.keys, walk, depth)
        : convertFields(source, walk, depth);
}

/**
 * Start the visit of a container.
 *
 * @param source - The container
 * @param walk - The walk, which finds the visit when it comes to the container again
 * @returns The visit
 */
function startVisit(source: object, walk: JsonWalk): Visit {
    const visit: Visit = { shown: undefined };
    walk.visits.set(source, visit);

    return visit;
}

/**
 * End the visit of a container.
 *
 * @param source - The container
 * @param copy - The copy that was made of it, if something in it needs a change
 * @param visit - The visit, if the walk remembers it
 * @param walk - The walk
 * @returns What is written in the place of the container: itself, its former copy while that is the same, or the copy
 */
function endVisit(
    source: object,
    copy: object | undefined,
    visit: Visit | undefined,
    walk: JsonWalk,
): object {
    const shown = copy ? formerOr(source, copy, walk.result) : source;

    if (visit) {
        visit.shown = shown;
    }

    return shown;
}

/**
 * Convert the entries of a PHP array in the first pass.
 *
 * @param source - The Map, or the list that misses an index
 * @param walk - The walk
 * @param depth - How many levels lie above it
 * @returns The list or the record that json_encode() writes
 */
function convertEntries(source: object, walk: JsonWalk, depth: number): object {
    const [entries, isList] = arrayEntriesOf(source, walk.result);
    const array = jsonArray(entries, isList) as Record<PropertyKey, unknown>;
    const visit = startVisit(source, walk);

    for (const [key, item] of entries) {
        if (isTruthyObject(item)) {
            // The array holds every key itself, so this runs no setter, not even that of __proto__.
            array[key] = convert(item, walk, depth + 1);
        }
    }

    return endVisit(source, array, visit, walk);
}

/**
 * Convert the items of a list without a missing index in the first pass.
 *
 * @param list - The list
 * @param walk - The walk
 * @param depth - How many levels lie above it
 * @returns The list itself when no item needs a change, otherwise a copy
 */
function convertList(list: unknown[], walk: JsonWalk, depth: number): object {
    let copy: unknown[] | undefined;
    let visit = list.length > manyItems ? startVisit(list, walk) : undefined;

    // Faster than a loop over entries(), which is felt in small lists.
    for (let index = 0; index < list.length; index++) {
        const item = list[index];

        if (!isTruthyObject(item)) {
            continue;
        }

        visit ??= startVisit(list, walk);
        const converted = convert(item, walk, depth + 1);

        if (converted !== item) {
            copy ??= [...list];
            copy[index] = converted;
        }
    }

    return endVisit(list, copy, visit, walk);
}

/**
 * Convert the fields that JSON.stringify() writes of an object in the first pass.
 *
 * @param source - The object
 * @param walk - The walk
 * @param depth - How many levels lie above it
 * @returns The object itself when no field needs a change, otherwise a copy
 */
function convertFields(source: object, walk: JsonWalk, depth: number): object {
    let copy: Record<string, unknown> | undefined;
    let visit: Visit | undefined;
    let size = 0;

    // Faster than a loop over Object.keys(), which is felt in small objects, as V8 knows hasOwnProperty() in it.
    for (const key in source) {
        if (!Object.prototype.hasOwnProperty.call(source, key)) {
            continue;
        }

        if (++size > manyItems) {
            visit ??= startVisit(source, walk);
        }

        const item = (source as Record<string, unknown>)[key];

        if (!isTruthyObject(item)) {
            continue;
        }

        visit ??= startVisit(source, walk);
        copy = convertField(source, key, item, copy, walk, depth);
    }

    return endVisit(source, copy, visit, walk);
}

/**
 * Convert the listed keys of an object in the first pass, inherited ones too, as JSON.stringify() reads these alone.
 *
 * @param source - The object, on which a getter of its class runs, so that it finds each private field
 * @param keys - The keys
 * @param walk - The walk
 * @param depth - How many levels lie above it
 * @returns The object itself when no listed key needs a change, otherwise a copy
 */
function convertListed(
    source: object,
    keys: ListedKeys,
    walk: JsonWalk,
    depth: number,
): object {
    let copy: Record<string, unknown> | undefined;
    let visit: Visit | undefined;

    for (const key of keys) {
        const item = (source as Record<string, unknown>)[key];

        if (isTruthyObject(item)) {
            visit ??= startVisit(source, walk);
            copy = convertField(source, key, item, copy, walk, depth);
        }
    }

    return endVisit(source, copy, visit, walk);
}

/**
 * Convert an object that a field holds in the first pass.
 *
 * @param source - The object that has the field
 * @param key - The key of the field
 * @param item - The object in the field
 * @param copy - The copy of the object that has the field, if another field has needed one
 * @param walk - The walk
 * @param depth - How many levels lie above the object that has the field
 * @returns The copy, which is made now when this is the first field that needs a change, or undefined without a change
 */
function convertField(
    source: object,
    key: string,
    item: object,
    copy: Record<string, unknown> | undefined,
    walk: JsonWalk,
    depth: number,
): Record<string, unknown> | undefined {
    const converted = convert(item, walk, depth + 1);

    if (converted === item) {
        return copy;
    }

    const changed = copy ?? copyFields(source, walk.result.keys);
    changed[key] = converted;

    return changed;
}

/**
 * Convert a container in the second pass, which goes into each one once, however deep it lies and however often it is
 * held.
 *
 * @param root - The container
 * @param result - The result that it is written in
 * @returns The container itself when nothing in it needs a change, otherwise a copy, in which a circle is one of copies
 * @throws RangeError for data without an end
 */
function convertGraph(root: object, result: JsonResult): object {
    const top: Container = { source: root, level: 0, holders: [], items: [] };
    const containers = new Map([[root, top]]);
    const copied = new Set<Container>();
    const open = [top];

    // The last one first, so that data without an end soon gets to its last level.
    for (let next = open.pop(); next; next = open.pop()) {
        if (next.level > maxGraphLevels) {
            throw new RangeError("Too many levels to convert to JSON.");
        }

        if (readItems(next, containers, open, result)) {
            copied.add(next);
        }
    }

    addHolders(copied);

    return copyGraph(copied, result).get(root) ?? root;
}

/**
 * Add each container that holds one of the given ones, at any depth.
 *
 * @param containers - The containers, which get those that hold them
 */
function addHolders(containers: Set<Container>): void {
    // It also walks what it adds to the Set.
    for (const { holders } of containers) {
        for (const holder of holders) {
            containers.add(holder);
        }
    }
}

/**
 * Copy the containers that the second pass has found to need it.
 *
 * @param containers - The containers, with all that hold one of them
 * @param result - The result that keeps the copies
 * @returns What is written in the place of each container: its former copy while the container, and all that it leads
 * to, converts to the same, else a new one, which takes the place of the former one
 */
function copyGraph(
    containers: ReadonlySet<Container>,
    result: JsonResult,
): Map<object, object> {
    const copies: ContainerCopies = new Map();
    const shown = new Map<object, object>();

    for (const container of containers) {
        const former = result.copies.get(container.source);
        copies.set(container, copyOf(container.source, result));

        if (former) {
            shown.set(container.source, former);
        }
    }

    const changed = changedIn(copies, shown);
    const renewed = [...copies].filter(([container]) => changed.has(container));

    for (const [{ source }, copy] of renewed) {
        shown.set(source, copy);
        result.copies.set(source, copy);
    }

    for (const [container, copy] of renewed) {
        fillCopy(copy, container, shown);
    }

    return shown;
}

/**
 * Find the containers whose former copy cannot be given again.
 *
 * @param copies - The new copy of each container, which gets the former copies of what it holds
 * @param formers - The former copy of each container that has one
 * @returns The containers that hold another thing now, or that lead to one of these
 */
function changedIn(
    copies: ContainerCopies,
    formers: ReadonlyMap<object, object>,
): ReadonlySet<Container> {
    const changed = new Set<Container>();

    for (const [container, copy] of copies) {
        const former = formers.get(container.source);

        if (former) {
            fillCopy(copy, container, formers);
        }

        if (!former || !holdsTheSame(former, copy)) {
            changed.add(container);
        }
    }

    // The others hold nothing but former copies that stay, also in a circle.
    addHolders(changed);

    return changed;
}

/**
 * Put what is written in the place of each object into the copy of a container.
 *
 * @param copy - The copy, which is changed
 * @param container - The container
 * @param shown - What is written in the place of each container that needs a copy
 */
function fillCopy(
    copy: Record<PropertyKey, unknown>,
    { items }: Container,
    shown: ReadonlyMap<object, object>,
): void {
    for (const [key, item] of items) {
        copy[key] = shown.get(item) ?? item;
    }
}

/**
 * Read what a container holds in the second pass.
 *
 * @param container - The container, which gets its items
 * @param containers - The container of each object that the pass has come to, which gets those that are new
 * @param open - The containers to read, which gets those that are new
 * @param result - The result that the container is written in
 * @returns Whether the container needs a copy, whatever the containers in it need
 */
function readItems(
    container: Container,
    containers: Map<object, Container>,
    open: Container[],
    result: JsonResult,
): boolean {
    const { source } = container;
    let needsCopy = isMap(source) || (isArray(source) && hasGap(source));

    container.items = entriesOf(source, result)
        .filter((entry): entry is [PropertyKey, object] =>
            isTruthyObject(entry[1]),
        )
        .map(([key, item]) => {
            const leaf = leafOf(item, result);

            if (leaf) {
                needsCopy ||= leaf !== item;

                return [key, leaf];
            }

            const held = containers.get(item);

            if (held) {
                held.holders.push(container);
            } else {
                const found: Container = {
                    source: item,
                    level: container.level + 1,
                    holders: [container],
                    items: [],
                };
                containers.set(item, found);
                open.push(found);
            }

            return [key, item];
        });

    return needsCopy;
}

/**
 * Get the entries that JSON.stringify() writes of a container.
 *
 * @param source - The container
 * @param listing - The keys that are written
 * @returns The entries, without a field whose getter throws
 */
function entriesOf(source: object, listing: Listing): JsonEntries {
    if (isMap(source) || isArray(source)) {
        return arrayEntriesOf(source, listing)[0];
    }

    const entries: Array<[string, unknown]> = [];

    for (const key of listing.keys ?? Object.keys(source)) {
        try {
            entries.push([key, (source as Record<string, unknown>)[key]]);
        } catch {
            // copyFields() keeps the getter.
        }
    }

    return entries;
}

/**
 * Get the entries that JSON.stringify() writes of the PHP array that a Map or a list stands for.
 *
 * @param source - The Map or the list
 * @param listing - The keys that are written, which gets their set
 * @returns The entries, and whether they are those of a list. All keys tell that, before the listed ones are picked, as
 * JSON.stringify() writes each item of a list
 */
function arrayEntriesOf(
    source: object,
    listing: Listing,
): [entries: JsonEntries, isList: boolean] {
    const entries = isMap(source)
        ? phpEntries(source)
        : listEntries(source as readonly unknown[]);
    const isList = isListOf(entries);

    if (!listing.keys || isList) {
        return [entries, isList];
    }

    // The time of includes() would grow with the entries times the keys, and that of a new set with the Maps.
    const listed = (listing.listed ??= new Set(listing.keys));

    return [entries.filter(([key]) => listed.has(String(key))), isList];
}

/**
 * Copy a container.
 *
 * @param source - The container
 * @param listing - The keys that are written
 * @returns The list or the record that json_encode() writes, or what copyFields() gives for another object
 */
function copyOf(
    source: object,
    listing: Listing,
): Record<PropertyKey, unknown> {
    return isMap(source) || isArray(source)
        ? (jsonArray(...arrayEntriesOf(source, listing)) as Record<
              PropertyKey,
              unknown
          >)
        : copyFields(source, listing.keys);
}

/**
 * Copy the fields of an object.
 *
 * @param source - The object
 * @param keys - The keys of a replacer that is a list
 * @returns An object of the same class that lists the same keys in the same order. It holds each key itself, so that
 * setting one runs no setter, not even that of __proto__. With a list of keys it is a record of these alone, inherited
 * ones too, which JSON.stringify() would read of the object
 */
function copyFields(
    source: object,
    keys?: ListedKeys,
): Record<string, unknown> {
    if (keys) {
        return pickFields(source, keys);
    }

    let copy: Record<string, unknown>;

    try {
        copy = { ...source };
    } catch {
        copy = copyEachField(source);
    }

    // A replacer may ask for the class. A getter of the class finds no private field here, which only the object has.
    Object.setPrototypeOf(copy, Object.getPrototypeOf(source));

    if (isAskedForJson(copy)) {
        silence(copy);
    }

    return listInOrder(copy, Object.keys(source));
}

/**
 * Keep a copy from being asked for its JSON, so that its fields are written wherever an override puts it.
 *
 * @param copy - The copy, which is changed. A field that has the name of a method, but is none, stays
 */
function silence(copy: object): void {
    for (const method of ["toJSON", "jsonSerialize"]) {
        if (isFunction(Reflect.get(copy, method))) {
            Object.defineProperty(copy, method, {
                value: undefined,
                enumerable: false,
            });
        }
    }
}

/**
 * Copy the fields of an object one by one, where a getter throws.
 *
 * @param source - The object
 * @returns A plain object with the enumerable keys, symbols too, as a spread gives it. Such a field throws in it too
 * when something reads it, as a replacer may leave it out
 */
function copyEachField(source: object): Record<string, unknown> {
    const copy: Record<string, unknown> = {};

    for (const key of Reflect.ownKeys(source)) {
        if (!Object.prototype.propertyIsEnumerable.call(source, key)) {
            continue;
        }

        try {
            defineKey(copy, key, Reflect.get(source, key));
        } catch {
            throwLater(copy, key, source);
        }
    }

    return copy;
}

/**
 * Copy the listed keys of an object, inherited ones too, as JSON.stringify() would read them of the object.
 *
 * @param source - The object
 * @param keys - The keys
 * @returns A record without a prototype, so that a key that the object has not is not found in the copy either
 */
function pickFields(source: object, keys: ListedKeys): Record<string, unknown> {
    const copy = Object.create(null) as Record<string, unknown>;

    for (const key of keys) {
        try {
            const item = (source as Record<string, unknown>)[key];

            // A copy is not asked for its JSON, and undefined is not written.
            if (item !== undefined && !(key === "toJSON" && isFunction(item))) {
                copy[key] = item;
            }
        } catch {
            throwLater(copy, key, source);
        }
    }

    return copy;
}

/**
 * Give a copy a field that throws what the getter of the object throws, as JSON.stringify() may come to another error
 * first.
 *
 * @param copy - The copy, which is changed
 * @param key - The key of the field
 * @param source - The object
 */
function throwLater(copy: object, key: PropertyKey, source: object): void {
    Object.defineProperty(copy, key, {
        configurable: true,
        enumerable: true,
        get: () => Reflect.get(source, key) as unknown,
    });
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
