import {
    defineKey,
    hasGap,
    isArray,
    isFunction,
    isMap,
    isPlainObject,
    isSymbol,
    isTruthyObject,
    listEntries,
    phpArrayKey,
    toJsonSerializable,
} from "@tolki/utils";

/** The levels of arrays and objects that PHP's json_encode() writes, the outermost one included. */
const maxLevels = 512;

/**
 * Convert the parts of a value that JSON.stringify() writes in another way than PHP's json_encode().
 *
 * A Map, or a list that misses an index, becomes the list or the record that it stands for as a PHP array. An object
 * with a toJSON() stays as it is, for JSON.stringify() to call.
 *
 * @param value - The value to convert, which is not changed
 * @param callsJsonSerialize - Whether each object is written through its jsonSerialize(), or its fields without one, as
 * json_encode() does; otherwise an object of a class stays as it is, and so does a Map that it holds
 * @param depth - How many levels lie above the value
 * @returns The value itself when nothing in it needs a change, otherwise a copy of what is around each change
 * @throws TypeError past 512 levels, which a circular structure always reaches
 *
 * @example
 * jsonEncodable({ a: new Map([[0, "x"]]) }, false); -> { a: ["x"] }
 * jsonEncodable([collect({ a: 1 })], true); -> [{ a: 1 }]
 */
/* @__NO_SIDE_EFFECTS__ */
export function jsonEncodable(
    value: unknown,
    callsJsonSerialize: boolean,
    depth: number = 0,
): unknown {
    if (!isTruthyObject(value)) {
        return value;
    }

    // Both stand for a PHP array, so a jsonSerialize member of theirs is data.
    const isData = isArray(value) || isPlainObject(value);

    if (!isData && toJsonSerializable(value)) {
        // A Map of such a class too, as a later walk could not call the method of what this one gave.
        if (!callsJsonSerialize) {
            return value;
        }

        const serialized = value.jsonSerialize();

        // json_encode() writes an object that serializes as itself by its public properties.
        if (serialized !== value) {
            return jsonEncodable(serialized, true, depth);
        }
    }

    // JSON.stringify() calls it on the object itself, where a copy would hand it converted fields.
    if (isFunction((value as { toJSON?: unknown }).toJSON)) {
        return value;
    }

    if (isMap(value)) {
        return jsonArray(
            phpEntries(value),
            (item, level) => jsonEncodable(item, callsJsonSerialize, level),
            depth,
        );
    }

    if (!isData && !callsJsonSerialize) {
        return value;
    }

    refuseLevel(depth);

    return isArray(value)
        ? encodableList(value, callsJsonSerialize, depth)
        : encodableFields(value, callsJsonSerialize, depth);
}

/**
 * Convert the entries of a PHP array to what json_encode() writes: a list when the keys run from 0, else an object.
 *
 * @param entries - The entries in PHP's order, each key as PHP stores it, and none of them twice
 * @param encodeItem - Converts one item, which lies at the depth it is given
 * @param depth - How many levels lie above the array
 * @returns The converted items as a list, or a record that lists them in the order of the entries
 * @throws TypeError past 512 levels
 *
 * @example
 * jsonArray([[0, "a"], [1, "b"]], (item) => item); -> ["a", "b"]
 * jsonArray([[2, "c"], [0, "a"]], (item) => item); -> { "2": "c", "0": "a" }
 */
/* @__NO_SIDE_EFFECTS__ */
export function jsonArray(
    entries: ReadonlyArray<readonly [key: PropertyKey, item: unknown]>,
    encodeItem: (item: unknown, depth: number) => unknown,
    depth: number = 0,
): unknown[] | Record<PropertyKey, unknown> {
    refuseLevel(depth);

    const items = entries.map(([, item]) => encodeItem(item, depth + 1));

    if (entries.every(([key], index) => key === index)) {
        return items;
    }

    return listInOrder(
        Object.fromEntries(
            entries.map(([key], index) => [key, items[index]] as const),
        ),
        entries.map(([key]) => String(key)),
    );
}

/**
 * Refuse a level that json_encode() does not write, for which Laravel's toJson() gives false.
 *
 * @param depth - How many levels lie above it
 * @throws TypeError past 512 levels
 */
function refuseLevel(depth: number): void {
    // Not returned unconverted: an object down there would show the fields that its jsonSerialize() leaves out.
    if (depth >= maxLevels) {
        throw new TypeError(
            `Maximum stack depth exceeded: JSON holds at most ${maxLevels} levels, and no value that holds itself.`,
        );
    }
}

/**
 * Convert the items of a list.
 *
 * @param list - The list
 * @param callsJsonSerialize - Whether each object is written through its jsonSerialize()
 * @param depth - How many levels lie above the list
 * @returns The list itself when no item needs a change, a copy, or a record when the list misses an index
 */
function encodableList(
    list: unknown[],
    callsJsonSerialize: boolean,
    depth: number,
): unknown {
    if (hasGap(list)) {
        return jsonArray(
            listEntries(list),
            (item, level) => jsonEncodable(item, callsJsonSerialize, level),
            depth,
        );
    }

    let copy: unknown[] | undefined;

    for (const [index, item] of list.entries()) {
        if (!isTruthyObject(item)) {
            continue;
        }

        const encoded = jsonEncodable(item, callsJsonSerialize, depth + 1);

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
 * @param callsJsonSerialize - Whether each object in it is written through its jsonSerialize()
 * @param depth - How many levels lie above the object
 * @returns The object itself when no field needs a change, otherwise a copy of its class that lists its keys in order
 */
function encodableFields(
    source: object,
    callsJsonSerialize: boolean,
    depth: number,
): object {
    let copy: Record<string, unknown> | undefined;

    // Faster than a loop over Object.keys(), but it lists an inherited key too, which JSON.stringify() does not write.
    for (const key in source) {
        const item = (source as Record<string, unknown>)[key];

        if (!isTruthyObject(item) || !Object.hasOwn(source, key)) {
            continue;
        }

        const encoded = jsonEncodable(item, callsJsonSerialize, depth + 1);

        if (encoded !== item) {
            // A replacer may ask for the class, and for what its prototype gives.
            copy ??= Object.setPrototypeOf(
                { ...source },
                Object.getPrototypeOf(source),
            ) as Record<string, unknown>;
            defineKey(copy, key, encoded);
        }
    }

    return copy ? listInOrder(copy, Object.keys(source)) : source;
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
