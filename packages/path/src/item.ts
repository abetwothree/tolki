import {
    hasOwnToString,
    InvalidArgumentException,
    isArray,
    isBoolean,
    isFunction,
    isIllegalOffset,
    isIntegerLikeKey,
    isIterable,
    isMap,
    isNull,
    isNumber,
    isObject,
    isPhpAccessible,
    isPhpFalsy,
    isPlainObject,
    isUndefined,
    keyedEntries,
    phpArrayKey,
    phpStringCast,
    readMapKey,
    useAsCallable,
} from "@tolki/utils";

/** What reading a key answers when the target does not hold it. */
const absent = /* @__PURE__ */ Symbol("absent");

/** The plain name each escaped segment stands for. A plain object would also answer for a field named `toString`. */
const escapedNames = /* @__PURE__ */ new Map([
    ["\\*", "*"],
    ["\\{first}", "{first}"],
    ["\\{last}", "{last}"],
]);

/**
 * Get a value retrieving callback.
 *
 * @param value - A callback, or the path to read from each item
 * @returns The callback itself, or a function that reads the path from an item
 *
 * @example
 * itemReader((user) => user.name)({ name: "Ann" }); -> "Ann"
 * itemReader("address.city")({ address: { city: "Oslo" } }); -> "Oslo"
 */
/* @__NO_SIDE_EFFECTS__ */
export function itemReader(value: unknown): (...args: unknown[]) => unknown {
    return useAsCallable(value) ? value : itemPathReader(value);
}

/**
 * Get a function that reads one path from any item, as `data_get()` does.
 *
 * @param path - A dot-separated path, its segments, or null for the item itself
 * @param missing - The answer for an item that does not hold the path
 * @returns A function that gives the value at the path, or `missing` when the item does not hold it
 * @throws InvalidArgumentException from the returned function, when `{first}` or `{last}` meets a scalar or a null
 * that is not an instance's field.
 *
 * @example
 * itemPathReader("tags.*.id")({ tags: [{ id: 1 }, { id: 2 }] }); -> [1, 2]
 * itemPathReader("tags.{last}.id")({ tags: [{ id: 1 }, { id: 2 }] }); -> 2
 * itemPathReader("\\*")({ "*": 1 }); -> 1
 */
/* @__NO_SIDE_EFFECTS__ */
export function itemPathReader(
    path: unknown,
    missing: unknown = null,
): (item: unknown) => unknown {
    const segments = pathSegments(path);
    const end = segments.findIndex(
        (segment) => isNull(segment) || isUndefined(segment),
    );
    const reached = end === -1 ? segments : segments.slice(0, end);

    // Read as text, such a key would match a field that spells it.
    if (reached.some(isIllegalOffset)) {
        return () => missing;
    }

    const names = reached.map(segmentName);

    return (item) => readSegments(item, names, missing);
}

/**
 * Get an item from an array or object using "dot" notation.
 *
 * @param item - The item to read from
 * @param path - A dot-separated path, its segments, or null for the item itself
 * @param missing - The answer for an item that does not hold the path
 * @returns The value at the path, or `missing` when the item does not hold it
 * @throws InvalidArgumentException when `{first}` or `{last}` meets a scalar or a null that is not an instance's field.
 *
 * @example
 * readItemPath({ a: { b: 1 } }, "a.b"); -> 1
 * readItemPath({ a: 1 }, "b"); -> null
 */
/* @__NO_SIDE_EFFECTS__ */
export function readItemPath(
    item: unknown,
    path: unknown,
    missing: unknown = null,
): unknown {
    return itemPathReader(path, missing)(item);
}

/**
 * Determine if a key / property exists on an array or object using "dot" notation.
 *
 * @param item - The item to check
 * @param path - A dot-separated path or its segments, each read as a plain name
 * @returns True when the item holds the path, even when it holds null there
 *
 * @example
 * itemHasPath({ a: { b: null } }, "a.b"); -> true
 * itemHasPath({ a: [1] }, "a.*"); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function itemHasPath(item: unknown, path: unknown): boolean {
    const segments = pathSegments(path);

    if (segments.length === 0 || segments.some(isIllegalOffset)) {
        return false;
    }

    let target = item;

    for (const segment of segments) {
        // A null segment does not end the path here: PHP reads it as the key "".
        target = readKey(target, segmentName(segment));

        if (target === absent) {
            return false;
        }
    }

    return true;
}

/**
 * Read one key of a value, telling a key that holds null from a missing one.
 *
 * @param target - The value to read the key from
 * @param key - The key, always a plain name
 * @returns `[true, value]` when the target holds the key, else `[false, undefined]`
 *
 * @example
 * readItemKey({ a: null }, "a"); -> [true, null]
 * readItemKey({ a: null }, "b"); -> [false, undefined]
 */
/* @__NO_SIDE_EFFECTS__ */
export function readItemKey(
    target: unknown,
    key: string,
): [found: boolean, value: unknown] {
    const value = readKey(target, key);

    return value === absent ? [false, undefined] : [true, value];
}

/**
 * Determine whether a value reads its entries through `offsetExists` and `offsetGet`, as PHP's ArrayAccess does.
 *
 * @param value - The value to test
 * @returns True for an object other than a plain one with both methods; a plain object is data
 */
/* @__NO_SIDE_EFFECTS__ */
export function isArrayAccess(value: unknown): value is {
    offsetExists(offset: string): unknown;
    offsetGet(offset: string): unknown;
} {
    return (
        isObject(value) &&
        !isDataObject(value) &&
        isFunction(value["offsetExists"]) &&
        isFunction(value["offsetGet"])
    );
}

/**
 * Determine whether a value hands out its items through `all()`, as a PHP Enumerable such as a Collection does.
 *
 * @param value - The value to test
 * @returns True for an object other than a plain one with an `all` method; a plain object is data
 */
/* @__NO_SIDE_EFFECTS__ */
export function isEnumerable(value: unknown): value is { all(): unknown } {
    return isObject(value) && !isDataObject(value) && isFunction(value["all"]);
}

/**
 * Split a path into its segments.
 *
 * @param path - A dot-separated path, its segments, or null for no path
 * @returns The segments; none for no path
 */
function pathSegments(path: unknown): readonly unknown[] {
    if (isNull(path) || isUndefined(path)) {
        return [];
    }

    if (isArray(path)) {
        return path;
    }

    // Such a key is one illegal segment: read as text, it would match a field that spells it.
    if (isFunction(path) || (isObject(path) && !hasOwnToString(path))) {
        return [path];
    }

    return (isBoolean(path) ? phpStringCast(path) : String(path)).split(".");
}

/**
 * Get the plain name a path's segment reads.
 *
 * @param segment - The segment
 * @returns The name: "" for a null one, "1" or "0" for a boolean
 */
function segmentName(segment: unknown): string {
    // PHP casts a boolean array key to an integer, where String() would spell it out.
    return String(isBoolean(segment) ? phpArrayKey(segment) : (segment ?? ""));
}

/**
 * Read the value at a path's segments.
 *
 * @param item - The value to read from
 * @param segments - The segments, wildcards and escapes included
 * @param missing - The answer when a segment names nothing
 * @returns The value, or `missing` when a segment names nothing
 */
function readSegments(
    item: unknown,
    segments: readonly string[],
    missing: unknown,
): unknown {
    let target = item;

    for (const segment of segments) {
        if (segment === "*") {
            // The loop ends at the first `*`, so that is the one it is at.
            return readEach(
                target,
                segments.slice(segments.indexOf("*") + 1),
                missing,
            );
        }

        const key = segmentKey(target, segment);
        const value = isUndefined(key) ? absent : readKey(target, key);

        if (value === absent || isUndefined(value)) {
            return missing;
        }

        // data_get() steps into a property with isset(), so a null one is missing; a null array item is not.
        if (
            isNull(value) &&
            !isDataObject(target) &&
            !isPhpAccessible(target) &&
            !isArrayAccess(target)
        ) {
            return missing;
        }

        target = value;
    }

    return target;
}

/**
 * Read the rest of a path from each value a `*` expands.
 *
 * @param target - The value under the `*`
 * @param segments - The segments after the `*`
 * @param missing - The answer when nothing expands
 * @returns What each value gives, collapsed one level when another `*` follows; `missing` when nothing expands
 */
function readEach(
    target: unknown,
    segments: readonly string[],
    missing: unknown,
): unknown {
    const values = expandedValues(target);

    if (isNull(values)) {
        return missing;
    }

    // data_get() reads under a * without its default, so only the outermost miss answers with it.
    const results = values.map((value) => readSegments(value, segments, null));

    return segments.includes("*") ? results.filter(isArray).flat() : results;
}

/**
 * Get the values a `*` expands, for what PHP's `is_iterable()` accepts.
 *
 * @param target - The value under the `*`
 * @returns The values, or null when the target does not expand
 */
function expandedValues(target: unknown): unknown[] | null {
    if (isEnumerable(target)) {
        const items = target.all();
        const entries = storedEntries(target, items);

        return entries?.map(([, value]) => value) ?? expandedValues(items);
    }

    // A Map stands in for a PHP array, so it gives one value for each key PHP would store.
    if (isMap(target)) {
        return keyedEntries(target).map(([, value]) => value);
    }

    if (isDataObject(target)) {
        return Object.values(target);
    }

    return isIterable(target) ? Array.from(target) : null;
}

/**
 * Get an Enumerable's entries in their stored order, which a plain object from `all()` loses for integer keys.
 *
 * @param target - The Enumerable
 * @param items - What its `all()` gave
 * @returns The `[key, value]` pairs of `items`, or null when it holds its own order or there is no `entriesInOrder()`
 */
function storedEntries(
    target: object,
    items: unknown,
): [key: string, value: unknown][] | null {
    // A JavaScript object moves only integer-like keys, so any other keys are already in order.
    if (
        !isDataObject(items) ||
        !Object.keys(items).some(isIntegerLikeKey) ||
        !("entriesInOrder" in target) ||
        !isFunction(target.entriesInOrder)
    ) {
        return null;
    }

    // keys() and values() build a new instance, so a subclass's constructor would run again on what they list.
    const stored = target.entriesInOrder() as [unknown, unknown][];
    const held = items as Record<string, unknown>;

    // Only the order comes from the stored entries: a subclass's all() may hide, change or add items.
    const keys = new Set([
        ...stored.map(([key]) => String(key)),
        ...Object.keys(held),
    ]);

    return Array.from(keys)
        .filter((key) => Object.hasOwn(held, key))
        .map((key) => [key, held[key]]);
}

/**
 * Determine whether a value is a plain object, one made in another realm too.
 *
 * @param value - The value to test
 * @returns True when the prototype is null or the `Object.prototype` of any realm
 */
function isDataObject(value: unknown): value is object {
    if (isPlainObject(value)) {
        return true;
    }

    if (!isObject(value)) {
        return false;
    }

    // Another realm's Object.prototype owns isPrototypeOf; the prototype of a class that extends null does not.
    const prototype = Object.getPrototypeOf(value) as object;

    return (
        isNull(Object.getPrototypeOf(prototype)) &&
        Object.hasOwn(prototype, "isPrototypeOf")
    );
}

/**
 * Get the key a segment names in a value.
 *
 * @param target - The value the segment is read from
 * @param segment - The segment, not a `*`
 * @returns The key, or undefined for the `{first}` or `{last}` of a value without keys
 * @throws InvalidArgumentException when `{first}` or `{last}` meets a scalar or null.
 */
function segmentKey(target: unknown, segment: string): string | undefined {
    if (segment === "{first}") {
        return storedKeys(target).at(0);
    }

    if (segment === "{last}") {
        return storedKeys(target).at(-1);
    }

    return escapedNames.get(segment) ?? segment;
}

/**
 * Get the keys of a value in order, as `Arr::from()` would store them.
 *
 * @param target - The value to list the keys of
 * @returns The keys; for an array only its first and last, the two a path can ask for
 * @throws InvalidArgumentException when the value is a scalar or null.
 */
function storedKeys(target: unknown): string[] {
    if (isEnumerable(target)) {
        const items = target.all();
        const entries = storedEntries(target, items);

        return entries?.map(([key]) => key) ?? storedKeys(items);
    }

    // A plain object would list integer keys in ascending order; PHP keeps the order they were stored in.
    if (isMap(target)) {
        return keyedEntries(target).map(([key]) => key);
    }

    // Only the two ends are read: a long list is not walked, and a match array's `groups` is not a key.
    if (isArray(target)) {
        const held = (_: unknown, index: number) =>
            Object.hasOwn(target, index);
        const first = target.findIndex(held);

        return first === -1
            ? []
            : [String(first), String(target.findLastIndex(held))];
    }

    // Arr::from() lists what an iterable yields, not its fields. A JS iterator carries no keys, so these are indexes.
    if (!isDataObject(target) && isObject(target) && isIterable(target)) {
        return Array.from(target, (_, index) => String(index));
    }

    if (isObject(target) || isFunction(target)) {
        return Object.keys(target);
    }

    throw new InvalidArgumentException(
        "Items cannot be represented by a scalar value.",
    );
}

/**
 * Read one key of a value.
 *
 * @param target - The value to read the key from
 * @param key - The key, always a plain name
 * @returns The value under the key, or `absent` when the target does not hold it
 */
function readKey(target: unknown, key: string): unknown {
    if (isArray(target)) {
        const index = phpArrayKey(key);

        return isNumber(index) && Object.hasOwn(target, index)
            ? target[index]
            : absent;
    }

    if (!isObject(target)) {
        return absent;
    }

    // A Map stands in for a PHP array, so its key is cast as PHP casts one, and a stored null still exists.
    if (isMap(target)) {
        const entry = readMapKey(target, key);

        return entry.found ? entry.value : absent;
    }

    // A miss reads no property, unlike data_get: JS cannot tell a public one from state such as a Collection's items.
    if (isArrayAccess(target)) {
        // An Enumerable answers with array_key_exists over its items, so an item holding null still exists.
        const exists = isEnumerable(target)
            ? readKey(target.all(), key) !== absent
            : !isPhpFalsy(target.offsetExists(key));

        return exists ? target.offsetGet(key) : absent;
    }

    return Object.hasOwn(target, key) ? target[key] : absent;
}
