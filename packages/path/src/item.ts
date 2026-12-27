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
    isString,
    isUndefined,
    keyedEntries,
    listItems,
    objectText,
    phpArrayKey,
    phpStringCast,
    readMapKey,
    useAsCallable,
} from "@tolki/utils";

/** What reading a key answers when the target does not hold it. */
const absent = /* @__PURE__ */ Symbol("absent");

/** A JavaScript object moves only array indexes, the integer keys below this, ahead of its other keys. */
const arrayIndexLimit = 2 ** 32 - 1;

/** The plain name each escaped segment stands for. A plain object would also answer for a field named `toString`. */
const escapedNames = /* @__PURE__ */ new Map<unknown, string>([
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
    // Always a copy: an array path is the caller's, and a later change to it would skip the checks.
    const reached = segments.slice(0, end === -1 ? undefined : end);

    // Read as text, such a key would match a field that spells it.
    if (reached.some(isIllegalOffset)) {
        return () => missing;
    }

    return (item) => readSegments(item, reached, missing);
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
        // A null segment does not end the path here: PHP looks for it as a key, the key "" of an array.
        target = readKey(target, isUndefined(segment) ? null : segment);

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
    offsetExists(offset: unknown): unknown;
    offsetGet(offset: unknown): unknown;
} {
    return (
        isObject(value) &&
        !isPlainObject(value) &&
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
    return isObject(value) && !isPlainObject(value) && isFunction(value["all"]);
}

/**
 * Determine whether a value is a collection, an Enumerable with an ArrayAccess, which Arr::get() reads by key.
 *
 * @param value - The value to test
 * @returns True for a collection, whose keys readItemKey() finds; its class's own fields are no keys
 *
 * @example
 * isKeyedCollection(collect({ x: 1 })); -> true
 * isKeyedCollection({ x: 1 }); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isKeyedCollection(value: unknown): value is {
    all(): unknown;
    offsetExists(offset: unknown): unknown;
    offsetGet(offset: unknown): unknown;
} {
    // Most values are plain data, for which `in` costs less than a look at the prototype, and it runs no getter.
    return (
        isObject(value) &&
        "offsetGet" in value &&
        !isPlainObject(value) &&
        isFunction(value["all"]) &&
        isFunction(value["offsetExists"]) &&
        isFunction(value["offsetGet"])
    );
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

    if (hasOwnToString(path)) {
        return objectText(path).split(".");
    }

    // Such a key is one illegal segment: read as text, it would match a field that spells it.
    if (isFunction(path) || isObject(path)) {
        return [path];
    }

    return (isBoolean(path) ? phpStringCast(path) : String(path)).split(".");
}

/**
 * Get the plain name a path's segment reads.
 *
 * @param segment - The segment
 * @returns The segment itself when it is a string; "" for a null one, "1" or "0" for a boolean, else its text
 */
function segmentName(segment: unknown): string {
    if (isString(segment)) {
        return segment;
    }

    // PHP casts a boolean array key to an integer, where String() would spell it out.
    return String(isBoolean(segment) ? phpArrayKey(segment) : (segment ?? ""));
}

/**
 * Read the value at a path's segments.
 *
 * @param item - The value to read from
 * @param segments - The segments as given, wildcards and escapes included
 * @param missing - The answer when a segment names nothing
 * @returns The value, or `missing` when a segment names nothing
 */
function readSegments(
    item: unknown,
    segments: readonly unknown[],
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

        const value = segmentValue(target, segment);

        if (value === absent || isUndefined(value)) {
            return missing;
        }

        // data_get() steps into a property with isset(), so a null one is missing; a null array item is not.
        if (
            isNull(value) &&
            !isPlainObject(target) &&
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
    segments: readonly unknown[],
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
        return expandedValues(enumerableItems(target));
    }

    // A Map stands in for a PHP array, so it gives one value for each key PHP would store.
    if (isMap(target)) {
        return keyedEntries(target).map(([, value]) => value);
    }

    if (isPlainObject(target)) {
        return Object.values(target);
    }

    if (isArray(target)) {
        // A copy, as PHP walks one: a getter of an item may shorten the list while the wildcard reads it.
        return listItems(target).slice();
    }

    return isIterable(target) ? Array.from(target) : null;
}

/**
 * Get the items of a collection held inside other data, in their stored order.
 *
 * @param value - The value to read; anything but an Enumerable is its own items
 * @returns What `all()` gives, or a Map in stored order when `all()` gives a plain object with an array index for a key
 *
 * @example
 * enumerableItems(collect(["a"])); -> ["a"]
 * enumerableItems(collect(new Map([[1, "b"], [0, "a"]]))); -> Map { "1" => "b", "0" => "a" }
 * enumerableItems({ x: 1 }); -> { x: 1 }
 */
/* @__NO_SIDE_EFFECTS__ */
export function enumerableItems(value: unknown): unknown {
    return isEnumerable(value) ? shownItems(value) : value;
}

/**
 * Get what the `all()` of an Enumerable gives, in the stored order.
 *
 * @param collection - The Enumerable to read
 * @returns What `all()` gives, or a Map in stored order when `all()` gives a plain object with an array index for a key
 */
function shownItems(collection: { all(): unknown }): unknown {
    const items = collection.all();
    const entries = storedEntries(collection, items);

    return isNull(entries) ? items : new Map(entries);
}

/**
 * Get the items that a loop over a collection sees, with those that a subclass's own `all()` leaves out.
 *
 * Laravel walks a collection by its stored items and hands it out through `all()`: use this one for a `foreach`, and
 * enumerableItems() where Laravel calls `all()`.
 *
 * @param value - The value to read; anything but an Enumerable is its own items
 * @returns The stored items: a list when their keys run from 0, else a Map. When no class has an `all()` of its own, or
 * the collection does not list its entries, what enumerableItems() gives, which copies less
 *
 * @example
 * storedItems(collect(["a"])); -> ["a"]
 * storedItems(new PublicUser({ id: 1, secret: "x" })); -> Map { "id" => 1, "secret" => "x" }
 * storedItems({ x: 1 }); -> { x: 1 }
 */
/* @__NO_SIDE_EFFECTS__ */
export function storedItems(value: unknown): unknown {
    return isKeyedCollection(value)
        ? loopedItems(value)
        : enumerableItems(value);
}

/**
 * Get what a loop over the data of a function walks.
 *
 * Another class may have an `all()` that has nothing to do with Laravel's, so only that of a collection is asked.
 *
 * @param data - The data the function was given
 * @returns What storedItems() gives for a collection, or any other data as it is
 *
 * @example
 * walkedItems(collect(["a"])); -> ["a"]
 * walkedItems({ x: 1 }); -> { x: 1 }
 */
/* @__NO_SIDE_EFFECTS__ */
export function walkedItems(data: unknown): unknown {
    return isKeyedCollection(data) ? loopedItems(data) : data;
}

/**
 * Get the items that a loop over a collection sees.
 *
 * @param collection - The collection to read
 * @returns Its stored items, or what its `all()` gives when that is the same or the collection does not list them
 */
function loopedItems(collection: { all(): unknown }): unknown {
    if (
        !("entriesInOrder" in collection) ||
        !isFunction(collection.entriesInOrder) ||
        !hasOwnAll(collection)
    ) {
        return shownItems(collection);
    }

    const stored: unknown = collection.entriesInOrder();

    // A class of another kind may use the name for data of its own.
    if (!isPairList(stored)) {
        return shownItems(collection);
    }

    return stored.every(([key], index) => key === index)
        ? stored.map(([, item]) => item)
        : new Map(stored);
}

/**
 * Determine whether a collection's `all()` is another one than that of the class that lists its stored entries.
 *
 * @param collection - A collection of any copy of the package, with an `entriesInOrder()`
 * @returns True when a subclass, or the instance itself, has an `all()` that may show other items than the stored ones
 */
function hasOwnAll(collection: { all(): unknown }): boolean {
    let base: unknown;
    let link: unknown = collection;

    // The class is found by its method, as a collection may come from another copy of the package. The last one found
    // is the collection's own, where a class nearer by may wrap that method for a subclass.
    while (isObject(link)) {
        if (Object.hasOwn(link, "entriesInOrder")) {
            base = link;
        }

        link = Object.getPrototypeOf(link);
    }

    return !isObject(base) || base["all"] !== collection.all;
}

/**
 * Determine whether a value lists entries, as a collection's `orderedEntries()` and `entriesInOrder()` do.
 *
 * @param value - What the method gave
 * @returns True for a list that holds nothing but lists and misses no index
 */
function isPairList(value: unknown): value is [key: unknown, item: unknown][] {
    // findIndex() reads a missing index as undefined, where every() would pass over it.
    return isArray(value) && value.findIndex((entry) => !isArray(entry)) === -1;
}

/**
 * Determine whether an item inside other data stands for a PHP array, which `Arr::flatten` and `Arr::collapse` walk.
 *
 * @param items - What enumerableItems() gave for the item, so that its `all()` runs once
 * @param item - The item itself
 * @returns True for an array, a plain object or a collection's Map; an item that is itself a Map is an object
 *
 * @example
 * isNestedArray({ x: 1 }, { x: 1 }); -> true
 * isNestedArray(new Date(), new Date()); -> false
 */
/* @__NO_SIDE_EFFECTS__ */
export function isNestedArray(items: unknown, item: unknown): items is object {
    // The comparison comes before isMap(), as it spares flatten() a call for each plain value.
    return (
        isArray(items) ||
        isPlainObject(items) ||
        (items !== item && isMap(items))
    );
}

/**
 * Get an Enumerable's entries in their stored order, which a plain object from `all()` loses for integer keys.
 *
 * @param target - The Enumerable
 * @param items - What its `all()` gave
 * @returns The `[key, value]` pairs of `items`, or null when it holds its own order or `orderedEntries()` lists none
 */
function storedEntries(
    target: object,
    items: unknown,
): [key: string, value: unknown][] | null {
    // With no array index among them, the keys of items are still in the order all() gave.
    if (
        !isPlainObject(items) ||
        !Object.keys(items).some(
            (key) => isIntegerLikeKey(key) && Number(key) < arrayIndexLimit,
        ) ||
        !("orderedEntries" in target) ||
        !isFunction(target.orderedEntries)
    ) {
        return null;
    }

    // keys() and values() build a new instance, so a subclass's constructor would run again on what they list.
    const stored: unknown = target.orderedEntries();

    // A Collection gives undefined when its items hold the order, and a class of another kind may give anything.
    if (!isPairList(stored)) {
        return null;
    }

    const held = items as Record<string, unknown>;

    // Only the order comes from the stored entries: a subclass's all() may hide, change or add items. An order all()
    // gives to array indexes is lost, as a plain object lists them ascending either way.
    const keys = new Set([
        ...stored.map(([key]) => String(key)),
        ...Object.keys(held),
    ]);

    return Array.from(keys)
        .filter((key) => Object.hasOwn(held, key))
        .map((key) => [key, held[key]]);
}

/**
 * Read the value a segment names.
 *
 * @param target - The value the segment is read from
 * @param segment - The segment, not a `*`
 * @returns The value, or `absent` or undefined when the target does not hold it
 * @throws InvalidArgumentException when `{first}` or `{last}` meets a scalar or null.
 */
function segmentValue(target: unknown, segment: unknown): unknown {
    // By entry, not by key: a Map key PHP cannot store, such as an object, has no name to look up.
    if (isMap(target) && (segment === "{first}" || segment === "{last}")) {
        return keyedEntries(target).at(segment === "{first}" ? 0 : -1)?.[1];
    }

    const key = segmentKey(target, segment);

    return isUndefined(key) ? absent : readKey(target, key);
}

/**
 * Get the key a segment names in a value.
 *
 * @param target - The value the segment is read from
 * @param segment - The segment, not a `*`
 * @returns The key, or undefined for the `{first}` or `{last}` of a value without keys
 * @throws InvalidArgumentException when `{first}` or `{last}` meets a scalar or null.
 */
function segmentKey(target: unknown, segment: unknown): unknown {
    if (segment === "{first}" || segment === "{last}") {
        const key = storedKeys(target).at(segment === "{first}" ? 0 : -1);

        // array_key_first() gives an integer for an integer key, which only an ArrayAccess is handed as it is.
        return isUndefined(key) || !isArrayAccess(target)
            ? key
            : phpArrayKey(key);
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
        return storedKeys(enumerableItems(target));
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
    if (!isPlainObject(target) && isObject(target) && isIterable(target)) {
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
 * @param segment - The key or path segment; only an ArrayAccess gets it as given, any other target reads its name
 * @returns The value under the key, or `absent` when the target does not hold it
 */
function readKey(target: unknown, segment: unknown): unknown {
    if (isArray(target)) {
        const index = phpArrayKey(segmentName(segment));

        return isNumber(index) && Object.hasOwn(target, index)
            ? target[index]
            : absent;
    }

    if (!isObject(target)) {
        return absent;
    }

    // A Map stands in for a PHP array, so its key is cast as PHP casts one, and a stored null still exists.
    if (isMap(target)) {
        const entry = readMapKey(target, segmentName(segment));

        return entry.found ? entry.value : absent;
    }

    // A miss reads no property, unlike data_get: JS cannot tell a public one from state such as a Collection's items.
    if (isArrayAccess(target)) {
        // Arr::exists() asks an Enumerable's has(), which finds a stored null, and an item that its all() hides.
        const exists = !isEnumerable(target)
            ? !isPhpFalsy(target.offsetExists(segment))
            : "has" in target && isFunction(target.has)
              ? !isPhpFalsy(target.has(segment))
              : readKey(target.all(), segment) !== absent;

        return exists ? target.offsetGet(segment) : absent;
    }

    const name = segmentName(segment);

    return Object.hasOwn(target, name) ? target[name] : absent;
}
