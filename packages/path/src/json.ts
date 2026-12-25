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

/** What one conversion hands down to each value below the outermost one. */
interface JsonWalk {
    /** Undefined when each object of a class stays as it is, as in a jsonSerialize(). */
    readonly convertsItself: ConvertsItself | undefined;

    /** How many containers the first pass has gone into. */
    visits: number;
}

/** A container that the second pass has come to. */
interface Container {
    readonly source: object;

    /** Each object in it: a container, or what is written in the place of another one. */
    readonly items: Array<readonly [key: PropertyKey, item: object]>;

    /** The containers that hold it, which need a copy when it does. */
    readonly holders: Container[];
}

/** How many levels the first pass goes down, as it calls itself for each of them. */
const maxLevels = 512;

/** How many containers the first pass goes into: one that holds another twice at each level would keep it busy. */
const maxVisits = 2 ** 25;

/** How many containers the second pass goes into: data that makes a new object at each read would fill the memory. */
const maxContainers = 2 ** 20;

/** The objects that JSON.stringify() writes as the value that they hold, which a copy of their fields would lose. */
const boxes = [Boolean, Number, String];

/** The stand-in of each object that has one. */
const standIns = /* @__PURE__ */ new WeakMap<object, object>();

/** The object of each stand-in. */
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
 * @returns The value itself when nothing in it needs a change, otherwise a copy of what is around each change
 *
 * @example
 * encodeJson({ a: new Map([[0, "x"]]) }); -> { a: ["x"] }
 * JSON.stringify(encodeJson({ user }, () => false)); -> '{"user":{"id":1}}', as the user's jsonSerialize() gives
 */
/* @__NO_SIDE_EFFECTS__ */
export function encodeJson(
    value: unknown,
    convertsItself?: ConvertsItself,
): unknown {
    return isTruthyObject(value)
        ? convertInPasses(value, convertsItself, convert)
        : value;
}

/**
 * Convert what the jsonSerialize() of an object gave, for a toJSON() that writes the object.
 *
 * @param given - What the method gave
 * @param source - The object
 * @param key - The key that the object is written under
 * @param convertsItself - Tells whether an object can stay as it is, because its toJSON() converts what it holds
 * @returns What JSON.stringify() writes in the place of the object
 *
 * @example
 * encodeJsonAnswer(new Map([[0, "a"]]), user, "", () => false); -> ["a"]
 */
/* @__NO_SIDE_EFFECTS__ */
export function encodeJsonAnswer(
    given: unknown,
    source: object,
    key: string,
    convertsItself: ConvertsItself,
): unknown {
    if (!isTruthyObject(given)) {
        return given;
    }

    // json_encode() writes an object that serializes as itself by its public properties.
    if (given === source) {
        return encodeFields(source, convertsItself);
    }

    if (!isPlainObject(given) && usesJsonSerialize(given)) {
        return encodeJsonAnswer(
            given.jsonSerialize(),
            given,
            key,
            convertsItself,
        );
    }

    // JSON.stringify() asks the answer of a toJSON() for no other one.
    return hasToJSON(given)
        ? given.toJSON(key)
        : encodeJson(given, convertsItself);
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
export function usesJsonSerialize(
    value: object,
): value is object & JsonSerializable {
    if (!isFunction((value as Partial<JsonSerializable>).jsonSerialize)) {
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
 * Determine whether JSON.stringify() asks an object for its JSON.
 *
 * @param value - The object
 * @returns True when it has a toJSON() that can be called
 */
function hasToJSON(value: object): value is { toJSON(key: string): unknown } {
    return isFunction((value as { toJSON?: unknown }).toJSON);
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
 * Get the stand-in of an object that its jsonSerialize() writes, which JSON.stringify() does not call.
 *
 * @param source - The object, or its stand-in
 * @param convertsItself - Tells whether an object can stay as it is, because its toJSON() converts what it holds
 * @returns A Proxy that reads and changes the object itself, and whose toJSON() gives what the object is written as.
 * It is the same one each time
 */
function standInFor(
    source: object & JsonSerializable,
    convertsItself: ConvertsItself,
): object {
    const known = sources.has(source) ? source : standIns.get(source);

    if (known) {
        return known;
    }

    const toJSON = (key: string) => {
        return encodeJsonAnswer(
            source.jsonSerialize(),
            source,
            key,
            convertsItself,
        );
    };
    const fixed = Object.getOwnPropertyDescriptor(source, "toJSON");
    // A Proxy may show no other value for a property that is fixed on its target.
    const target: object =
        fixed?.configurable === false ? Object.create(source) : source;
    const standIn: object = new Proxy(target, {
        get: (_, key) => {
            return key === "toJSON" ? toJSON : readFor(standIn, source, key);
        },
        set: (_, key, value) => {
            return Reflect.set(source, key, sourceOf(value));
        },
    });

    standIns.set(source, standIn);
    sources.set(standIn, source);

    return standIn;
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
 * Convert the fields of an object whose jsonSerialize() gives the object itself.
 *
 * @param source - The object
 * @param convertsItself - Tells whether an object can stay as it is, because its toJSON() converts what it holds
 * @returns The object, or a copy without its toJSON(), which would be asked again in what an override puts around it
 */
function encodeFields(source: object, convertsItself: ConvertsItself): object {
    const encoded = convertInPasses(source, convertsItself, convertContainer);

    if (!hasToJSON(encoded)) {
        return encoded;
    }

    return Object.defineProperty(
        encoded === source ? copyOf(source) : encoded,
        "toJSON",
        { value: undefined, enumerable: false },
    );
}

/**
 * Convert an object in one pass that keeps nothing, and in another one where that gives up.
 *
 * @param value - The object
 * @param convertsItself - Tells whether an object can stay as it is, because its toJSON() converts what it holds
 * @param convertFirst - The first pass
 * @returns The object itself when nothing in it needs a change, otherwise what is written in its place
 */
function convertInPasses(
    value: object,
    convertsItself: ConvertsItself | undefined,
    convertFirst: typeof convert,
): object {
    const walk: JsonWalk = { convertsItself, visits: 0 };

    try {
        return convertFirst(value, walk, 0);
    } catch {
        // Circular or very deep data, or a getter that throws, which a replacer may leave out.
        return convertGraph(value, walk);
    }
}

/**
 * Get what is written in the place of an object that is not a container.
 *
 * @param value - The object
 * @param walk - The walk
 * @returns The object itself or its stand-in, or undefined for a container, whose items are converted
 */
function leafOf(value: object, walk: JsonWalk): object | undefined {
    if (isPlainObject(value)) {
        return hasToJSON(value) ? value : undefined;
    }

    const { convertsItself } = walk;

    if (convertsItself?.(value)) {
        return value;
    }

    if (usesJsonSerialize(value)) {
        return convertsItself ? standInFor(value, convertsItself) : value;
    }

    if (hasToJSON(value)) {
        return value;
    }

    if (isArray(value) || isMap(value)) {
        return undefined;
    }

    return !convertsItself || boxes.some((Box) => value instanceof Box)
        ? value
        : undefined;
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
    return leafOf(value, walk) ?? convertContainer(value, walk, depth);
}

/**
 * Convert what a container holds in the first pass.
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
    if (depth >= maxLevels || ++walk.visits > maxVisits) {
        throw new RangeError("Too many levels or containers for one pass.");
    }

    if (isArray(source) && !hasGap(source)) {
        return convertList(source, walk, depth);
    }

    return isArray(source) || isMap(source)
        ? convertEntries(entriesOf(source), walk, depth)
        : convertFields(source, walk, depth);
}

/**
 * Convert the entries of a PHP array in the first pass.
 *
 * @param entries - The entries
 * @param walk - The walk
 * @param depth - How many levels lie above the array
 * @returns The list or the record that json_encode() writes
 */
function convertEntries(
    entries: JsonEntries,
    walk: JsonWalk,
    depth: number,
): object {
    const array = jsonArray(entries) as Record<PropertyKey, unknown>;

    for (const [key, item] of entries) {
        if (isTruthyObject(item)) {
            // The array holds every key itself, so this runs no setter, not even that of __proto__.
            array[key] = convert(item, walk, depth + 1);
        }
    }

    return array;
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

    // Faster than a loop over entries(), which is felt in small lists.
    for (let index = 0; index < list.length; index++) {
        const item = list[index];

        if (!isTruthyObject(item)) {
            continue;
        }

        const converted = convert(item, walk, depth + 1);

        if (converted !== item) {
            copy ??= [...list];
            copy[index] = converted;
        }
    }

    return copy ?? list;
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

    for (const key of Object.keys(source)) {
        const item = (source as Record<string, unknown>)[key];

        if (!isTruthyObject(item)) {
            continue;
        }

        const converted = convert(item, walk, depth + 1);

        if (converted !== item) {
            copy ??= copyFields(source);
            copy[key] = converted;
        }
    }

    return copy ?? source;
}

/**
 * Convert a container in the second pass, which goes into each one once, however deep it lies and however often it is
 * held.
 *
 * @param root - The container
 * @param walk - The walk
 * @returns The container itself when nothing in it needs a change, otherwise a copy, in which a circle is one of copies
 * @throws RangeError for data without an end
 */
function convertGraph(root: object, walk: JsonWalk): object {
    const top: Container = { source: root, items: [], holders: [] };
    const containers = new Map([[root, top]]);
    const copies = new Map<Container, Record<PropertyKey, unknown>>();

    // The first two loops also walk what they add to their Map.
    for (const container of containers.values()) {
        if (containers.size > maxContainers) {
            throw new RangeError("Too many objects to convert to JSON.");
        }

        if (readItems(container, containers, walk)) {
            copies.set(container, copyOf(container.source));
        }
    }

    for (const { holders } of copies.keys()) {
        for (const holder of holders) {
            if (!copies.has(holder)) {
                copies.set(holder, copyOf(holder.source));
            }
        }
    }

    for (const [{ items }, copy] of copies) {
        for (const [key, item] of items) {
            const container = containers.get(item);
            copy[key] = (container && copies.get(container)) ?? item;
        }
    }

    return copies.get(top) ?? root;
}

/**
 * Read what a container holds in the second pass.
 *
 * @param container - The container, which gets its items
 * @param containers - The container of each object that the pass has come to, which gets those that are new
 * @param walk - The walk
 * @returns Whether the container needs a copy, whatever the containers in it need
 */
function readItems(
    container: Container,
    containers: Map<object, Container>,
    walk: JsonWalk,
): boolean {
    const { source, items } = container;
    let needsCopy = isMap(source) || (isArray(source) && hasGap(source));

    for (const [key, item] of entriesOf(source)) {
        if (!isTruthyObject(item)) {
            continue;
        }

        const leaf = leafOf(item, walk);
        items.push([key, leaf ?? item]);

        if (leaf) {
            needsCopy ||= leaf !== item;

            continue;
        }

        const held = containers.get(item) ?? {
            source: item,
            items: [],
            holders: [],
        };
        held.holders.push(container);
        containers.set(item, held);
    }

    return needsCopy;
}

/**
 * Get the entries that JSON.stringify() writes of a container.
 *
 * @param source - The container
 * @returns The entries, without a field whose getter throws
 */
function entriesOf(source: object): JsonEntries {
    if (isMap(source)) {
        return phpEntries(source);
    }

    if (isArray(source)) {
        return listEntries(source);
    }

    const entries: Array<[string, unknown]> = [];

    for (const key of Object.keys(source)) {
        try {
            entries.push([key, (source as Record<string, unknown>)[key]]);
        } catch {
            // copyFields() keeps the getter.
        }
    }

    return entries;
}

/**
 * Copy a container.
 *
 * @param source - The container
 * @returns The list or the record that json_encode() writes, or an object of the same class with the same fields
 */
function copyOf(source: object): Record<PropertyKey, unknown> {
    return isMap(source) || isArray(source)
        ? (jsonArray(entriesOf(source)) as Record<PropertyKey, unknown>)
        : copyFields(source);
}

/**
 * Copy the fields of an object.
 *
 * @param source - The object
 * @returns An object of the same class that lists the same keys in the same order. It holds each key itself, so that
 * setting one runs no setter, not even that of __proto__
 */
function copyFields(source: object): Record<string, unknown> {
    let copy: Record<string, unknown>;

    try {
        copy = { ...source };
    } catch {
        copy = copyEachField(source);
    }

    // A replacer may ask for the class, and for what its prototype gives.
    return listInOrder(
        Object.setPrototypeOf(copy, Object.getPrototypeOf(source)),
        Object.keys(source),
    );
}

/**
 * Copy the fields of an object one by one, where a getter throws.
 *
 * @param source - The object
 * @returns A plain object, in which such a field throws too when something reads it, as a replacer may leave it out
 */
function copyEachField(source: object): Record<string, unknown> {
    const copy: Record<string, unknown> = {};

    for (const key of Object.keys(source)) {
        const get = () => {
            return (source as Record<string, unknown>)[key];
        };

        try {
            defineKey(copy, key, get());
        } catch {
            Object.defineProperty(copy, key, {
                configurable: true,
                enumerable: true,
                get,
            });
        }
    }

    return copy;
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
