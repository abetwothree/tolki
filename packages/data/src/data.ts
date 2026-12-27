import {
    add as arrAdd,
    arrayItem,
    boolean as arrBoolean,
    chunk as arrChunk,
    chunkBy as arrChunkBy,
    chunkWhile as arrChunkWhile,
    collapse as arrCollapse,
    combine as arrCombine,
    contains as arrContains,
    containsStrict as arrContainsStrict,
    crossJoin as arrCrossJoin,
    diff as arrDiff,
    diffAssoc as arrDiffAssoc,
    diffAssocUsing as arrDiffAssocUsing,
    diffKeys as arrDiffKeys,
    diffKeysUsing as arrDiffKeysUsing,
    diffUsing as arrDiffUsing,
    divide as arrDivide,
    dot as arrDot,
    every as arrEvery,
    except as arrExcept,
    exceptValues as arrExceptValues,
    exists as arrExists,
    filter as arrFilter,
    first as arrFirst,
    flatten as arrFlatten,
    flip as arrFlip,
    float as arrFloat,
    forget as arrForget,
    from as arrFrom,
    get as arrGet,
    has as arrHas,
    hasAll as arrHasAll,
    hasAny as arrHasAny,
    integer as arrInteger,
    intersect as arrIntersect,
    intersectAssoc as arrIntersectAssoc,
    intersectAssocUsing as arrIntersectAssocUsing,
    intersectByKeys as arrIntersectByKeys,
    intersectUsing as arrIntersectUsing,
    join as arrJoin,
    keyBy as arrKeyBy,
    keys as arrKeys,
    last as arrLast,
    map as arrMap,
    mapSpread as arrMapSpread,
    mapWithKeys as arrMapWithKeys,
    only as arrOnly,
    onlyValues as arrOnlyValues,
    pad as arrPad,
    partition as arrPartition,
    pluck as arrPluck,
    pop as arrPop,
    prepend as arrPrepend,
    prependKeysWith as arrPrependKeysWith,
    pull as arrPull,
    push as arrPush,
    query as arrQuery,
    random as arrRandom,
    reject as arrReject,
    reverse as arrReverse,
    select as arrSelect,
    set as arrSet,
    shift as arrShift,
    shuffle as arrShuffle,
    skipUntil as arrSkipUntil,
    skipWhile as arrSkipWhile,
    slice as arrSlice,
    sole as arrSole,
    some as arrSome,
    sort as arrSort,
    sortDesc as arrSortDesc,
    sortRecursive as arrSortRecursive,
    sortRecursiveDesc as arrSortRecursiveDesc,
    splice as arrSplice,
    string as arrString,
    take as arrTake,
    takeUntil as arrTakeUntil,
    takeWhile as arrTakeWhile,
    toCssClasses as arrToCssClasses,
    toCssStyles as arrToCssStyles,
    undot as arrUndot,
    unshift as arrUnshift,
    values as arrValues,
    where as arrWhere,
    whereNotNull as arrWhereNotNull,
} from "@tolki/arr";
import {
    add as objAdd,
    boolean as objBoolean,
    chunk as objChunk,
    chunkBy as objChunkBy,
    chunkWhile as objChunkWhile,
    collapse as objCollapse,
    combine as objCombine,
    contains as objContains,
    containsStrict as objContainsStrict,
    crossJoin as objCrossJoin,
    diff as objDiff,
    diffAssoc as objDiffAssoc,
    diffAssocUsing as objDiffAssocUsing,
    diffKeys as objDiffKeys,
    diffKeysUsing as objDiffKeysUsing,
    diffUsing as objDiffUsing,
    divide as objDivide,
    dot as objDot,
    every as objEvery,
    except as objExcept,
    exceptValues as objExceptValues,
    exists as objExists,
    filter as objFilter,
    first as objFirst,
    flatten as objFlatten,
    flip as objFlip,
    float as objFloat,
    forget as objForget,
    from as objFrom,
    get as objGet,
    has as objHas,
    hasAll as objHasAll,
    hasAny as objHasAny,
    integer as objInteger,
    intersect as objIntersect,
    intersectAssoc as objIntersectAssoc,
    intersectAssocUsing as objIntersectAssocUsing,
    intersectByKeys as objIntersectByKeys,
    intersectUsing as objIntersectUsing,
    join as objJoin,
    keyBy as objKeyBy,
    keys as objKeys,
    last as objLast,
    map as objMap,
    mapSpread as objMapSpread,
    mapWithKeys as objMapWithKeys,
    objectItem,
    only as objOnly,
    onlyValues as objOnlyValues,
    pad as objPad,
    partition as objPartition,
    pluck as objPluck,
    pop as objPop,
    prepend as objPrepend,
    prependKeysWith as objPrependKeysWith,
    pull as objPull,
    push as objPush,
    query as objQuery,
    random as objRandom,
    reject as objReject,
    replace as objReplace,
    replaceRecursive as objReplaceRecursive,
    reverse as objReverse,
    select as objSelect,
    set as objSet,
    shift as objShift,
    shuffle as objShuffle,
    skipUntil as objSkipUntil,
    skipWhile as objSkipWhile,
    slice as objSlice,
    sole as objSole,
    some as objSome,
    sort as objSort,
    sortDesc as objSortDesc,
    sortRecursive as objSortRecursive,
    sortRecursiveDesc as objSortRecursiveDesc,
    splice as objSplice,
    string as objString,
    take as objTake,
    takeUntil as objTakeUntil,
    takeWhile as objTakeWhile,
    toCssClasses as objToCssClasses,
    toCssStyles as objToCssStyles,
    undot as objUndot,
    union as objUnion,
    unshift as objUnshift,
    values as objValues,
    where as objWhere,
    whereNotNull as objWhereNotNull,
} from "@tolki/obj";
import {
    isKeyedCollection,
    readItemPath,
    rejectIllegalOffset,
    textOrSelf,
} from "@tolki/path";
import type {
    ArrayItems,
    DataItems,
    KeyedCollection,
    MapData,
    MapEntryKey,
    MapEntryValue,
    MappedItems,
    NotAny,
    PathKey,
    SpreadArgs,
    UndotArrayKey,
    UndotValue,
    WithCollection,
} from "@tolki/types";
import {
    isArray,
    isIllegalOffset,
    isIterable,
    isMap,
    isNull,
    isPhpAccessible,
    isPhpFalsy,
    isUndefined,
    keyedEntries,
    listItems,
    looseEqual,
    phpArrayKey,
    resolveDefault,
    strictEqual,
    useAsCallable,
} from "@tolki/utils";

import {
    copyKeyedData,
    type Dispatched,
    forwardData,
    isKeyedData,
    streamPositionalData,
    toKeyedData,
    toPositionalBacking,
} from "./dispatch.js";

/** What reading a list of names answers when the data does not hold the item. */
const absent = /* @__PURE__ */ Symbol("absent");

/**
 * A note on most of the `as` casts below: each function here dispatches a loose
 * `DataItems<TValue, TKey>` union to a stricter `@tolki/arr`/`@tolki/obj`
 * implementation via `isObject()`, which can't narrow the union's generics.
 * Widening happens at this dispatch boundary, not by loosening `obj`/`arr`'s own
 * return types. Some casts carry their own comment for a more specific reason.
 */

/**
 * Hand back a list backing's result as a list while PHP's keys run `0..n-1` in order, otherwise as the object.
 *
 * PHP appends each key the operand adds in the operand's own order, so `['a'] + [2 => 'c', 1 => 'b']` is keyed
 * although its keys are `0..2`: they run `0, 2, 1`.
 *
 * @param items - The result, keyed as obj's helpers key a list's copy.
 * @param list - The list the operand was added to.
 * @param operand - The operand added to it, as the caller passed it.
 * @returns The result's values when PHP's keys run `0..n-1` in order, otherwise the result itself.
 */
function listWhenIndexed<TValue>(
    items: Record<string, TValue>,
    list: object,
    operand: unknown,
): TValue[] | Record<string, TValue> {
    // PHP keeps the list's keys first and adds the operand's after them, so a key that fills a gap comes last.
    // Object.keys, not Object.hasOwn, which would count an array's "length" as a held key.
    const listKeys = Object.keys(list);
    const held = new Set(listKeys);
    // A list or record operand adds integer keys ascending, as the result lists them; a Map adds them in its own order.
    const operandKeys = isMap(operand)
        ? keyedEntries(operand).map(([key]) => key)
        : Object.keys(items);
    const keys = [...listKeys, ...operandKeys.filter((key) => !held.has(key))];

    return keys.every((key, index) => key === String(index))
        ? Object.values(items)
        : items;
}

/**
 * Key a list backing's items by their indexes, as obj's helpers read a backing.
 *
 * @param data - The backing, any that `isKeyedData` does not take.
 * @returns The items by index, without an index the list misses or a text key it holds.
 */
function itemsByIndex<TValue>(data: unknown): Record<string, TValue> {
    // slice() leaves behind a text key, such as "index" of a regex match, and the spread a missing index.
    const items = (toPositionalBacking(data) as TValue[]).slice();

    return { ...(items as object) } as Record<string, TValue>;
}

/** What `listWhenIndexed` can answer: the delegate's own record, or that record's values. */
type ListWhenIndexed<TRecord> = TRecord | TRecord[keyof TRecord][];

/** A read-only list resolves to `unknown[]`, which it is not assignable to, so `DataAdd` rejects it. */
type MutableBacking<T> = T extends readonly unknown[] ? unknown[] : unknown;

/** The backings `forwardData` wraps into a one-element list: everything that is not an object. */
type NonObjectBacking =
    | string
    | number
    | bigint
    | boolean
    | symbol
    | null
    | undefined;

/**
 * `dataAdd`'s rows, each answering with its delegate's own return type.
 *
 * One shape is turned away: a backing the compiler has **not narrowed** (`unknown`), which no
 * typed row can claim. Relaxing that has to be a deliberate widening, not a side effect.
 *
 * A read-only list is accepted, and answers `arr.add`'s own row: `arr.add` copies along the
 * written path instead of writing through, so the read-only rejection was only ever a shape of
 * `MutableBacking`, which now guards the `unknown` row alone.
 *
 * Every other backing every sibling write helper takes is accepted here: a Map, a Set, a list, a
 * record, an interface, a class instance, and a scalar, string or nullish value.
 */
interface DataAdd {
    (
        data: ReadonlyMap<PropertyKey, unknown>,
        key: PathKey,
        value: unknown,
    ): ReturnType<typeof objAdd>;
    (
        data: NonObjectBacking,
        key: PathKey,
        value: unknown,
    ): ReturnType<typeof objAdd>;
    // A Set is typed from obj's widest row, as it is on every sibling helper, even though
    // `forwardData` materializes it and answers from `arr.add`. Part B owns closing that gap.
    (
        data: ReadonlySet<unknown>,
        key: PathKey,
        value: unknown,
    ): ReturnType<typeof objAdd>;
    <TValue, TAddValue>(
        data: readonly TValue[],
        key: PathKey,
        value: TAddValue,
    ): ReturnType<typeof arrAdd<TValue, TAddValue>>;
    <TData extends object, TKey extends string | number, TAddValue>(
        data: TData & MutableBacking<TData>,
        key: TKey,
        value: TAddValue,
    ): ReturnType<typeof objAdd<TData, TKey, TAddValue>>;
}

/**
 * Add an element to data.
 *
 * @param data - The data to add to. A backing the compiler has not narrowed is rejected; see `DataAdd`
 * @param key - The key to add at
 * @param value - The value to add
 * @returns New data with the element added, matching the delegate's own result
 * @throws TypeError when the key is an array, a function, a `Date` or another object without its own `toString`.
 *
 * @example
 *
 * dataAdd([1, 2], 2, 3); -> [1, 2, 3]
 * dataAdd({a: 1}, 'b', 2); -> {a: 1, b: 2}
 */
export const dataAdd: DataAdd = dataAddImpl as unknown as Dispatched<
    typeof arrAdd,
    typeof objAdd
>;

/** Forwards `dataAdd` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataAddImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(
        arrAdd,
        objAdd,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Get an item from data or return default value.
 *
 * @param data - The data to get from
 * @param key - The key to get
 * @param defaultValue - Default value if key doesn't exist
 * @returns The item value or default
 *
 * @example
 *
 * dataItem([['a', 'b'], ['c', 'd']], 0); -> ['a', 'b']
 * dataItem({items: {x: 1, y: 2}}, 'items'); -> {x: 1, y: 2}
 */
export const dataItem = dataItemImpl as unknown as Dispatched<
    typeof arrayItem,
    typeof objectItem
>;

/** Forwards `dataItem` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataItemImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(
        arrayItem,
        objectItem,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Get a boolean value from data.
 *
 * @param data - The data to get from
 * @param key - The key to get
 * @param defaultValue - Default boolean value, `null` when omitted, as in PHP
 * @returns Boolean value or default
 *
 * @example
 *
 * dataBoolean([true, false], 0, false); -> true
 * dataBoolean({active: true}, 'active', false); -> true
 */
export const dataBoolean = dataBooleanImpl as unknown as Dispatched<
    typeof arrBoolean,
    typeof objBoolean
>;

/** Forwards `dataBoolean` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataBooleanImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(
        arrBoolean,
        objBoolean,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Chunk the data into chunks of the given size.
 *
 * A Map is chunked in its insertion order, so each chunk holds the entries PHP's would.
 *
 * @param data - The data to chunk
 * @param size - The size of each chunk
 * @param preserveKeys - Whether to keep each entry's own key instead of reindexing the chunk.
 *   The default follows the backing: `false` for a list, whose keys are already just indices,
 *   and `true` for a keyed backing, whose keys carry meaning.
 * @returns Chunked data
 *
 * @example
 *
 * dataChunk([1, 2, 3], 2); -> [[1, 2], [3]]
 * dataChunk(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), 2, false); -> { 0: { 0: 'c', 1: 'a' }, 1: { 0: 'b' } }
 */
export const dataChunk = dataChunkImpl as unknown as Dispatched<
    typeof arrChunk,
    typeof objChunk
>;

/** Forwards `dataChunk` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataChunkImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrChunk, objChunk, data, rest);
}

/**
 * Chunk the data into chunks with a callback.
 *
 * A Map is walked in its insertion order, so the callback sees its entries in PHP's order.
 *
 * @param data - The data to chunk
 * @param callback - Receives the value, its key and the chunk built so far; return true to keep appending
 * @returns Chunked data
 *
 * @remarks A Map backing widens the callback's value parameter to `unknown`. Its chunk is a plain object, integer keys
 * first, so `Object.values(chunk).at(-1)` is PHP's `$chunk->last()` only when the key added last is also listed last.
 *
 * @example
 *
 * dataChunkWhile([1, 1, 2], (value, index, chunk) => chunk.at(-1) === value); -> [[1, 1], [2]]
 * dataChunkWhile({ a: 1, b: 1, c: 2 }, (value, key, chunk) => Object.values(chunk).at(-1) === value);
 * -> { 0: { a: 1, b: 1 }, 1: { c: 2 } }
 * dataChunkWhile(new Map([[2, 'c'], [0, 'a']]), () => false); -> { 0: { 2: 'c' }, 1: { 0: 'a' } }
 */
export const dataChunkWhile = dataChunkWhileImpl as unknown as Dispatched<
    typeof arrChunkWhile,
    typeof objChunkWhile
>;

/** Forwards `dataChunkWhile` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataChunkWhileImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(arrChunkWhile, objChunkWhile, data, rest);
}

/**
 * Chunk the data into chunks by comparing adjacent values using the given key or callback.
 *
 * A Map is walked in its insertion order, so the items compared as adjacent are PHP's.
 *
 * @param data - The data to chunk
 * @param key - A path into each item, or a callback receiving the value and its key
 * @returns Chunked data
 * @throws InvalidArgumentException when `{first}` or `{last}` meets a scalar or a null that is not an instance's field.
 *
 * @example
 *
 * dataChunkBy([1, 1, 2], (value) => value); -> [[1, 1], [2]]
 * dataChunkBy({ a: 1, b: 1, c: 2 }, (value) => value); -> { 0: { a: 1, b: 1 }, 1: { c: 2 } }
 * dataChunkBy(new Map([[2, 1], [0, 1], [1, 2]]), (value) => value); -> { 0: { 0: 1, 2: 1 }, 1: { 1: 2 } }
 */
export const dataChunkBy = dataChunkByImpl as unknown as Dispatched<
    typeof arrChunkBy,
    typeof objChunkBy
>;

/** Forwards `dataChunkBy` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataChunkByImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrChunkBy, objChunkBy, data, rest);
}

/**
 * Collapse nested data into a single level.
 *
 * A Map's items are merged in its insertion order, so the integer keys are renumbered and
 * the last string key wins as PHP's `array_merge` does. A Map among the items is skipped.
 *
 * @param data - The data to collapse
 * @returns Collapsed data
 *
 * @example
 *
 * dataCollapse([[1, 2], [3, 4]]); -> [1, 2, 3, 4]
 * dataCollapse({a: {x: 1, y: 2}, b: {z: 3}}); -> {x: 1, y: 2, z: 3}
 * dataCollapse(new Map([[2, ['c']], [0, ['a']]])); -> {0: 'c', 1: 'a'}
 */
export const dataCollapse = dataCollapseImpl as unknown as Dispatched<
    typeof arrCollapse,
    typeof objCollapse
>;

/** Forwards `dataCollapse` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataCollapseImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrCollapse, objCollapse, data, rest);
}

/** The value each delegate answers with for the call `dataCombine` actually makes it. */
type ArrCombineRow<TKeys, TValues> = ReturnType<
    typeof arrCombine<TKeys, TValues>
>;
/** obj is handed the backing's VALUES, never the backing, so its row is keyed on `TKeys[]`. */
type ObjCombineRow<TKeys, TValues> = ReturnType<
    typeof objCombine<TKeys[], DataItems<TValues>>
>;

/**
 * `dataCombine`'s keys backing. `undefined` is excluded: `toPositionalBacking` keeps it as a
 * one-element list — the difference from `streamPositionalData` that `dispatch.spec` pins — so
 * `array_combine` would reject every values set but a one-element one.
 */
type CombineKeysBacking = string | number | bigint | boolean | symbol | null;

/**
 * `dataUndot`'s positional backings — every shape `isKeyedData` sends to `Arr.undot`.
 * `undefined` belongs here too: `toPositionalBacking` keeps it as a one-element list.
 */
type UndotPositionalBacking = CombineKeysBacking | undefined;

/**
 * Combine two data sets: the first set's values become the keys, the second set's values the values.
 * Either set may be a list or an object, as `array_combine` takes any two arrays.
 *
 * A Map and a record go to `obj.combine`; a list, a Set, a generator and a scalar go to
 * `arr.combine`, which is where `isKeyedData` sends each of them at runtime.
 *
 * @param itemsA - The first data set
 * @param itemsB - The second data set
 * @returns Combined data set
 *
 * @example
 *
 * dataCombine(['a', 'b'], [1, 2]); -> {a: 1, b: 2}
 * dataCombine(new Map([[2, 'c'], [0, 'a']]), ['x', 'y']); -> {c: 'x', a: 'y'}
 */
export function dataCombine<TKeys, TValues>(
    itemsA: ReadonlyMap<PropertyKey, TKeys>,
    itemsB: DataItems<TValues>,
): ObjCombineRow<TKeys, TValues>;
export function dataCombine<TKeys, TValues>(
    itemsA: TKeys[],
    itemsB: DataItems<TValues>,
): ArrCombineRow<TKeys, TValues>;
export function dataCombine<TKeys, TValues>(
    itemsA: Record<PropertyKey, TKeys>,
    itemsB: DataItems<TValues>,
): ObjCombineRow<TKeys, TValues>;
export function dataCombine<TKeys, TValues>(
    itemsA: Iterable<TKeys> | CombineKeysBacking,
    itemsB: DataItems<TValues>,
): ArrCombineRow<TKeys, TValues>;
/* @__NO_SIDE_EFFECTS__ */
export function dataCombine<TKeys, TValues>(
    itemsA: DataItems<TKeys> | ReadonlyMap<PropertyKey, TKeys> | unknown,
    itemsB: DataItems<TValues>,
) {
    // No delegate pair serves this, so the keys backing is normalized as forwardData would.
    if (isKeyedData(itemsA)) {
        // Collection::combine keys by $this->all(), which never unwraps; handing obj a list keeps it from doing so.
        // keyedEntries keeps a Map's insertion order, which the record toKeyedData builds would lose.
        return objCombine(
            keyedEntries<TKeys>(itemsA as object).map(([, value]) => value),
            itemsB,
        );
    }

    return arrCombine(toPositionalBacking(itemsA) as TKeys[], itemsB);
}

/**
 * Count the number of items in data.
 *
 * @param data - the data to count
 * @returns The count of items in the object or array
 *
 * @example
 *
 * dataCount([1, 2, 3]); -> 3
 * dataCount({a: 1, b: 2}); -> 2
 */
/* @__NO_SIDE_EFFECTS__ */
export function dataCount<TValue, TKey extends PropertyKey = PropertyKey>(
    data: DataItems<TValue, TKey>,
): number {
    if (isKeyedData(data)) {
        return Object.values(toKeyedData<TKey, TValue>(data)).length;
    }

    // Object.values sees nothing on a Set or generator, so normalize first, exactly as
    // `forwardData` does for every sibling: a Set or generator is materialized to its elements.
    return listItems(toPositionalBacking(data) as unknown[]).length;
}

/**
 * Cross join data with other data.
 *
 * When `data` is keyed, every argument is read by key, a Map's keys as dimensions in its insertion order; each row
 * keeps its keys where PHP's spread renumbers integer ones `0..n-1`. When `data` is a list, every argument is one
 * dimension, so a later Map or record gives its values, not its keys.
 *
 * @param data - The data to cross join
 * @param others - Other data to join with
 * @returns Cross joined data
 *
 * @example
 *
 * dataCrossJoin([1, 2], [3, 4]); -> [[1, 3], [1, 4], [2, 3], [2, 4]]
 * dataCrossJoin(new Map([['b', [1, 2]]]), new Map([['a', ['x']]])); -> [{b: 1, a: 'x'}, {b: 2, a: 'x'}]
 * dataCrossJoin([1, 2], new Map([['a', ['x', 'y']]])); -> [[1, ['x', 'y']], [2, ['x', 'y']]]
 */
export const dataCrossJoin = dataCrossJoinImpl as unknown as Dispatched<
    typeof arrCrossJoin,
    typeof objCrossJoin
>;

/** Forwards `dataCrossJoin` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataCrossJoinImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(arrCrossJoin, objCrossJoin, data, rest);
}

/**
 * Divide data into keys and values.
 *
 * @param data - The data to divide
 * @returns Array with keys and values, matching the delegate's own result
 *
 * @remarks JS-only: a JS object hoists integer-like keys ahead of string ones, so a mixed-key
 * record divides into a different PAIR ORDER than PHP's, though the key types still match.
 * A Map keeps its insertion order, so it divides in PHP's order.
 *
 * @example
 *
 * dataDivide([1, 2, 3]); -> [[0, 1, 2], [1, 2, 3]]
 * dataDivide({a: 1, b: 2}); -> [['a', 'b'], [1, 2]]
 * dataDivide(new Map([['x', 1], [0, 2]])); -> [['x', 0], [1, 2]]
 */
export const dataDivide = dataDivideImpl as unknown as Dispatched<
    typeof arrDivide,
    typeof objDivide
>;

/** Forwards `dataDivide` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataDivideImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrDivide, objDivide, data, rest);
}

/**
 * Convert data to dot notation.
 *
 * A Map, at the root or nested, is flattened in its insertion order. The result is a plain object, so the integer-like
 * keys an empty or all-digit prefix can leave are listed first, ascending, not in PHP's order.
 *
 * @param data - The data to convert
 * @param prepend - String to prepend to keys
 * @param depth - Maximum depth to flatten. Defaults to Infinity.
 * @returns Data in dot notation, matching the delegate's own result
 *
 * @example
 *
 * dataDot({a: {b: 1, c: 2}}); -> {'a.b': 1, 'a.c': 2}
 * dataDot(new Map([[2, 'c'], [0, 'a']]), 'p.'); -> {'p.2': 'c', 'p.0': 'a'}
 * dataDot(new Map([[2, 'c'], [0, 'a']]), '1'); -> {10: 'a', 12: 'c'} (PHP: [12 => 'c', 10 => 'a'])
 */
export const dataDot = dataDotImpl as unknown as Dispatched<
    typeof arrDot,
    typeof objDot
>;

/** Forwards `dataDot` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataDotImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrDot, objDot, data, rest);
}

/**
 * Convert dot notation back to nested data.
 *
 * Read in insertion order, a Map's key written last wins; `asArray` skips a dotted key through an earlier scalar.
 *
 * @param data - The dot notation data object to convert
 * @param asArray - Force array-shaped rebuilding (`Arr.undot`) instead of the
 *   object-shaped one. JS-only ergonomics with no PHP counterpart; throws if any
 *   key's dot segments aren't all non-negative integers.
 * @returns Nested data structure, matching the delegate the chosen branch calls
 * @throws TypeError via `Arr.undot` when `asArray` is set and a key is not an index path.
 *
 * @example
 *
 * dataUndot({'a.b': 1, 'a.c': 2}); -> {a: {b: 1, c: 2}}
 * dataUndot(new Map<string | number, string>([['0.a', 'y'], [0, 'x']])); -> {0: 'x'}
 * dataUndot(new Map([[1, 'p'], ['1.0', 'y']]), true); -> [, 'p'] (PHP: [1 => ['y']])
 */
export function dataUndot(
    data: ReadonlyMap<unknown, unknown>,
    asArray?: false | undefined,
): ReturnType<typeof objUndot>;
// A number key holds no dot, so with asArray each of this Map's values lands whole in the list.
export function dataUndot<TValue>(
    data: ReadonlyMap<number, TValue>,
    asArray: true,
): TValue[];
export function dataUndot<TMap>(
    data: MapData<TMap>,
    asArray: true,
): UndotValue<MapEntryValue<TMap>>[];
export function dataUndot<TMap>(
    data: MapData<TMap>,
    asArray: boolean,
): ReturnType<typeof objUndot> | UndotValue<MapEntryValue<TMap>>[];
export function dataUndot<TValue>(
    data: readonly TValue[] | Iterable<TValue> | UndotPositionalBacking,
    asArray?: boolean,
): ReturnType<typeof arrUndot<TValue, number>>;
export function dataUndot<TData extends object>(
    data: TData,
    asArray?: false | undefined,
): ReturnType<typeof objUndot<TData>>;
export function dataUndot<TValue, TKey extends UndotArrayKey>(
    data: Record<TKey, TValue>,
    asArray: true | undefined,
): ReturnType<typeof arrUndot<TValue, TKey>>;
export function dataUndot(
    data: unknown,
    asArray?: boolean,
): ReturnType<typeof objUndot>;
/* @__NO_SIDE_EFFECTS__ */
export function dataUndot<TValue, TKey extends PropertyKey>(
    data: DataItems<TValue, TKey> | unknown,
    asArray: boolean = false,
): unknown {
    // No delegate pair serves this, so the backing is normalized as forwardData would: a Map or record goes on as it
    // arrived, and a scalar, string or Traversable becomes a list. isObject would send a Set or a generator down the
    // keyed branch, which reads them as empty.
    if (isKeyedData(data)) {
        // Widen: `asArray` routes object-backed data to `Arr.undot`, which rejects
        // non-numeric-first keys — `dataUndot`'s own contract is broader; `Arr.undot`'s
        // runtime guard is what catches a bad key instead.
        return asArray
            ? arrUndot(data as Record<UndotArrayKey, TValue>)
            : objUndot(data as Record<TKey, TValue>);
    }

    return arrUndot(toPositionalBacking(data) as Record<UndotArrayKey, TValue>);
}

/**
 * Union multiple objects or arrays items into one, the way PHP's `+` does.
 *
 * The first item that isn't nullish is the backing, and each other item may be a list or an object. A list backing
 * stays a list while every item extends its keys as `0..n-1` in order, and otherwise becomes an object, as PHP's is.
 * Not a delegate pair: `arr.union` drops a non-integer-like key and fills a gap with `undefined`, which `+` does not.
 *
 * @param items - the data items to union
 * @return A new object or array containing all values
 *
 * @example
 *
 * dataUnion(['a'], new Map([[1, 'b'], [2, 'c']])); -> ['a', 'b', 'c']
 * dataUnion(['a'], new Map([[2, 'c'], [1, 'b']])); -> {0: 'a', 1: 'b', 2: 'c'}
 */
/* @__NO_SIDE_EFFECTS__ */
export function dataUnion<TValue>(
    ...items: (
        | TValue[]
        | Record<PropertyKey, TValue>
        // `unknown`, not `TValue`: a Map matches BOTH rows (it is an `Iterable<[K, V]>`),
        // which left `TValue` ambiguous — tsc resolved it one way for the repo program and
        // another for vitest's. Both are materialized before use, so neither types the result.
        | ReadonlyMap<PropertyKey, unknown>
        | Iterable<unknown>
        | NonObjectBacking
    )[]
) {
    // A nullish operand is `(array) null` in PHP: empty, and no evidence about the backing.
    const [backing = [], ...operands] = items.filter(
        (item) => !isNull(item) && !isUndefined(item),
    ) as (TValue[] | Record<PropertyKey, TValue>)[];

    // No delegate pair serves this, so the backing is normalized here. A Map backing can become a record: `+` keeps
    // the same value for a key in any order, and the result is a record either way.
    if (isKeyedData(backing)) {
        return objUnion(toKeyedData<PropertyKey, TValue>(backing), ...operands);
    }

    const list = itemsByIndex<TValue>(backing);

    return operands.reduce<TValue[] | Record<PropertyKey, TValue>>(
        (result, operand) => {
            const merged = objUnion(result, operand);

            // Keys PHP inserted out of order or after a gap can't be a list, even once later operands fill it.
            return isArray(result)
                ? listWhenIndexed(merged, result, operand)
                : merged;
        },
        // A backing that misses an index is no list to PHP, so it starts out keyed.
        listWhenIndexed(list, list, []),
    );
}

/**
 * Get all data except specified keys.
 *
 * @param data - The source data
 * @param keys - Keys to exclude
 * @returns Data without specified keys, matching the delegate's own result
 *
 * @remarks JS-only: a list backing RENUMBERS, because a JS array cannot hold a sparse integer
 * key; the keys PHP preserves are observable on the object backing.
 *
 * @example
 *
 * dataExcept([1, 2, 3, 4], [1, 3]); -> [1, 3] (indices 0 and 2)
 * dataExcept({a: 1, b: 2, c: 3}, ['b']); -> {a: 1, c: 3}
 */
export const dataExcept = dataExceptImpl as unknown as Dispatched<
    typeof arrExcept,
    typeof objExcept
>;

/** Forwards `dataExcept` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataExceptImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(
        arrExcept,
        objExcept,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Get all data except for specified values.
 *
 * @param data - The data to filter
 * @param values - The values to exclude
 * @param strict - Whether to use strict comparison
 * @returns Data without specified values, matching the delegate's own result
 *
 * @remarks JS-only: a list backing RENUMBERS, because a JS array cannot hold a sparse integer
 * key; the keys PHP preserves are observable on the object backing.
 *
 * @example
 *
 * dataExceptValues(['foo', 'bar', 'baz'], ['foo', 'baz']); -> ['bar']
 * dataExceptValues({name: 'taylor', age: 26}, [26]); -> {name: 'taylor'}
 */
export const dataExceptValues = dataExceptValuesImpl as unknown as Dispatched<
    typeof arrExceptValues,
    typeof objExceptValues
>;

/** Forwards `dataExceptValues` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataExceptValuesImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(
        arrExceptValues,
        objExceptValues,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Check if a key exists in data.
 *
 * @param data - The data to check
 * @param key - The key to check for
 * @returns True if key exists, matching the delegate's own result
 *
 * @example
 *
 * dataExists([1, 2, 3], 1); -> true
 * dataExists({a: 1, b: 2}, 'c'); -> false
 */
export const dataExists = dataExistsImpl as unknown as Dispatched<
    typeof arrExists,
    typeof objExists
>;

/** Forwards `dataExists` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataExistsImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(
        arrExists,
        objExists,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Take a limited number of items from data.
 *
 * A Map is counted in its insertion order, so the items taken are the ones PHP's array takes.
 *
 * @param data - The data to take from
 * @param limit - Number of items to take
 * @returns Limited data
 *
 * @remarks JS-only: a list backing RENUMBERS, because a JS array cannot hold a sparse integer
 * key; the keys PHP preserves are observable on the object backing.
 *
 * @example
 *
 * dataTake([1, 2, 3, 4, 5], 3); -> [1, 2, 3]
 * dataTake({a: 1, b: 2, c: 3, d: 4}, 2); -> {a: 1, b: 2}
 * dataTake(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), 2); -> {2: 'c', 0: 'a'}
 */
export const dataTake = dataTakeImpl as unknown as Dispatched<
    typeof arrTake,
    typeof objTake
>;

/** Forwards `dataTake` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataTakeImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrTake, objTake, data, rest);
}

/**
 * Flatten nested data to a specified depth.
 *
 * A Map's values are read in its insertion order; a Map nested inside is kept as a value.
 *
 * @param data - The data to flatten
 * @param depth - The depth to flatten to
 * @returns Flattened data
 *
 * @example
 *
 * dataFlatten([[1, 2], [3, [4, 5]]], 1); -> [1, 2, 3, [4, 5]]
 * dataFlatten({a: {b: {c: 1}}}, 1); -> [{c: 1}]
 * dataFlatten(new Map([[2, ['c']], [0, 'a']])); -> ['c', 'a']
 */
export const dataFlatten = dataFlattenImpl as unknown as Dispatched<
    typeof arrFlatten,
    typeof objFlatten
>;

/** Forwards `dataFlatten` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataFlattenImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrFlatten, objFlatten, data, rest);
}

/**
 * Flip the keys and values of an object or array.
 *
 * A Map is flipped in its insertion order, so when two keys hold the same value, the key
 * PHP reaches last is the one kept.
 *
 * @param data - The data of items to flip
 * @return - the data items flipped, matching the delegate's own result
 *
 * @example
 *
 * dataFlip(['a', 'b']); -> {a: 0, b: 1}
 * dataFlip(new Map([[2, 'v'], [0, 'v']])); -> {v: 0}
 */
export const dataFlip = dataFlipImpl as unknown as Dispatched<
    typeof arrFlip,
    typeof objFlip
>;

/** Forwards `dataFlip` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataFlipImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrFlip, objFlip, data, rest);
}

/**
 * Get a float value from data.
 *
 * @param data - The data to get from
 * @param key - The key to get
 * @param defaultValue - Default float value, `null` when omitted, as in PHP
 * @returns Float value or default
 *
 * @example
 *
 * dataFloat([1.5, 2.7], 0, 0.0); -> 1.5
 * dataFloat({price: 9.99}, 'price', 0.0); -> 9.99
 */
export const dataFloat = dataFloatImpl as unknown as Dispatched<
    typeof arrFloat,
    typeof objFloat
>;

/** Forwards `dataFloat` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataFloatImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(
        arrFloat,
        objFloat,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Remove keys from data.
 *
 * @param data - The data to remove from
 * @param keys - Keys to remove. Without types, an object that has a text is read by that text
 * @returns Data with keys removed, matching the delegate's own result
 *
 * @example
 *
 * dataForget([1, 2, 3, 4], [1, 3]); -> [1, 3] (removes indices 1 and 3)
 * dataForget({a: 1, b: 2, c: 3}, ['b']); -> {a: 1, c: 3}
 */
export const dataForget = dataForgetImpl as unknown as Dispatched<
    typeof arrForget,
    typeof objForget
>;

/** Forwards `dataForget` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataForgetImpl(data: unknown, keys: unknown): unknown {
    return forwardData(
        arrForget,
        objForget,
        data,
        // data_forget() reads an object by its text, where Arr::forget() throws for one.
        [textOrSelf(keys)],
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Create data from various item types.
 *
 * @param items - The items to create data from
 * @returns Data created from items, matching the delegate's own result
 *
 * @example
 *
 * dataFrom([1, 2, 3]); -> [1, 2, 3]
 * dataFrom({a: 1, b: 2}); -> {a: 1, b: 2}
 * dataFrom(new Map([['a', 1]])); -> {a: 1}
 * dataFrom(new Set([1, 2])); -> [1, 2]
 */
// `arr.from` is itself the normalizer — it walks Maps, Sets and generators and rejects
// scalars — so normalizing before it would swallow its own guard.
export const dataFrom = dataFromImpl as unknown as Dispatched<
    typeof arrFrom,
    typeof objFrom
>;

/** Forwards `dataFrom` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataFromImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(
        arrFrom,
        objFrom,
        data,
        rest,
        (items) => items,
        toKeyedData,
    );
}

/**
 * Get a value from data by key.
 *
 * @param data - The data to get from
 * @param key - The key to get. Without types, an array is read as the names on the path to the value, one each, and an
 * object that has a text by that text
 * @param defaultValue - Default value if key doesn't exist
 * @returns The value or default, matching the delegate's own result
 * @throws TypeError when an array as the key holds an array, an object or a function, and the path reaches it or a `*`
 * comes before it. When the data is an object or a Map, also for an object without a text as the key.
 * @throws InvalidArgumentException when `{first}` or `{last}` in an array as the key meets a scalar or null.
 *
 * @example
 *
 * dataGet([1, 2, 3], 1, 'default'); -> 2
 * dataGet({a: 1, b: 2}, 'c', 'default'); -> 'default'
 */
export const dataGet = dataGetImpl as unknown as Dispatched<
    typeof arrGet,
    typeof objGet
>;

/** Reads a list as the key itself, and forwards any other `dataGet` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataGetImpl(
    data: unknown,
    key: unknown,
    defaultValue: unknown,
): unknown {
    if (isArray(key)) {
        const item = readNamedItem(data, key);

        return item === absent ? resolveDefault(defaultValue) : item;
    }

    return forwardData(
        arrGet,
        objGet,
        data,
        [textOrSelf(key), defaultValue],
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Get the item that a list of keys leads to, as `data_get()` reads a list, which `Arr::get()` refuses.
 *
 * @param data - The data to get from
 * @param names - The keys from the outside in, each one plain name. `*`, `{first}`, `{last}` and null mean more
 * @returns The item, or `absent` when the data does not hold it
 * @throws TypeError when the path has to read an array or an object as the key of an array or a collection.
 */
function readNamedItem(data: unknown, names: readonly unknown[]): unknown {
    // A null ends the path, so a list that starts with one, or with nothing, names the data itself.
    if (isNull(names[0] ?? null)) {
        return data;
    }

    const target =
        isIterable(data) && !isMap(data) ? toPositionalBacking(data) : data;
    const end = names.findIndex(
        (name) => isNull(name ?? null) || isIllegalOffset(name),
    );

    // No key is refused before the end of the list or its null. A generator gives its items once, so this reads once.
    if (isNull(names[end] ?? null)) {
        return readItemPath(target, names, absent);
    }

    const reached = readItemPath(target, names.slice(0, end), absent);

    // Laravel throws for a key that no array can hold only once the path is at an array.
    if (isPhpAccessible(reached) || isKeyedCollection(reached)) {
        rejectIllegalOffset(names[end]);
    }

    return absent;
}

/**
 * Check if data has specified keys.
 *
 * @param data - The data to check
 * @param keys - Keys to check for. Without types, an object that has a text is read by that text
 * @returns True if has keys
 *
 * @example
 *
 * dataHas([1, 2, 3], [0, 1]); -> true
 * dataHas({a: 1, b: 2}, ['a', 'c']); -> false
 */
export const dataHas = dataHasImpl as unknown as Dispatched<
    typeof arrHas,
    typeof objHas
>;

/** Forwards `dataHas` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataHasImpl(data: unknown, keys: unknown): unknown {
    return forwardData(
        arrHas,
        objHas,
        data,
        // data_has() reads a date by its text, where Arr::has() finds nothing.
        [textOrSelf(keys)],
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Check if data has all specified keys.
 *
 * @param data - The data to check
 * @param keys - Keys to check for
 * @returns True if has all keys
 *
 * @example
 *
 * dataHasAll([1, 2, 3], [0, 1]); -> true
 * dataHasAll({a: 1, b: 2}, ['a', 'c']); -> false
 */
export const dataHasAll = dataHasAllImpl as unknown as Dispatched<
    typeof arrHasAll,
    typeof objHasAll
>;

/** Forwards `dataHasAll` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataHasAllImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(
        arrHasAll,
        objHasAll,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Check if data has any of the specified keys.
 *
 * @param data - The data to check
 * @param keys - Keys to check for
 * @returns True if has any keys
 *
 * @example
 *
 * dataHasAny([1, 2, 3], [0, 5]); -> true
 * dataHasAny({a: 1, b: 2}, ['c', 'd']); -> false
 */
export const dataHasAny = dataHasAnyImpl as unknown as Dispatched<
    typeof arrHasAny,
    typeof objHasAny
>;

/** Forwards `dataHasAny` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataHasAnyImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(
        arrHasAny,
        objHasAny,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Test if every item in data passes a test.
 *
 * A Map's keys are cast as PHP casts an array key, so the keys PHP stores as one (`1` and `"1"`) are visited once.
 *
 * @param data - The data to test
 * @param callback - The test function
 * @returns True if every item passes
 *
 * @remarks A Map backing widens the callback's value parameter to `unknown`.
 *
 * @example
 *
 * dataEvery([2, 4, 6], (value) => value % 2 === 0); -> true
 * dataEvery({a: 2, b: 4}, (value) => value % 2 === 0); -> true
 * dataEvery(new Map([['a', 2]]), (value) => value % 2 === 0); -> true
 * dataEvery(new Map([['2', 'c'], ['0', 'a']]), (value, key) => typeof key === 'number'); -> true
 * dataEvery(new Set([2, 4]), (value) => value % 2 === 0); -> true
 */
// A Set or generator must reach `arrEvery` UNREAD, so an infinite generator still answers;
// this normalises with `streamPositionalData` rather than the materialising default.
export const dataEvery = dataEveryImpl as unknown as Dispatched<
    typeof arrEvery,
    typeof objEvery
>;

/** Forwards `dataEvery` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataEveryImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrEvery, objEvery, data, rest, streamPositionalData);
}

/**
 * Test if some items in data pass a test.
 *
 * A Map's keys are cast as PHP casts them, so the keys PHP stores as one (`1` and `"1"`) are one item, the last value.
 *
 * @param data - The data to test
 * @param callback - The test function
 * @returns True if some items pass
 *
 * @remarks A Map backing widens the callback's value parameter to `unknown`.
 *
 * @example
 *
 * dataSome([1, 2, 3], (value) => value > 2); -> true
 * dataSome({a: 1, b: 2}, (value) => value > 2); -> false
 * dataSome(new Map([['a', 1], ['b', 3]]), (value) => value > 2); -> true
 * dataSome(new Map([[1, 'a'], ['1', 'b']]), (value) => value === 'a'); -> false
 * dataSome(new Set([1, 3]), (value) => value > 2); -> true
 */
// A Set or generator must reach `arrSome` UNREAD, so an infinite generator still answers;
// this normalises with `streamPositionalData` rather than the materialising default.
export const dataSome = dataSomeImpl as unknown as Dispatched<
    typeof arrSome,
    typeof objSome
>;

/** Forwards `dataSome` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataSomeImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrSome, objSome, data, rest, streamPositionalData);
}

/**
 * Get an integer value from data.
 *
 * @param data - The data to get from
 * @param key - The key to get
 * @param defaultValue - Default integer value, `null` when omitted, as in PHP
 * @returns Integer value or default
 *
 * @example
 *
 * dataInteger([1, 2, 3], 0, 0); -> 1
 * dataInteger({count: 42}, 'count', 0); -> 42
 */
export const dataInteger = dataIntegerImpl as unknown as Dispatched<
    typeof arrInteger,
    typeof objInteger
>;

/** Forwards `dataInteger` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataIntegerImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(
        arrInteger,
        objInteger,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Join data elements with a glue string.
 *
 * A Map is joined in its insertion order, the order PHP's array was written in, which a record
 * loses once its integer keys are out of sequence.
 *
 * @param data - The data to join
 * @param glue - The glue string
 * @param finalGlue - The final glue string for the last item
 * @returns Joined string
 *
 * @example
 *
 * dataJoin([1, 2, 3], ', '); -> '1, 2, 3'
 * dataJoin(['a', 'b', 'c'], ', ', ' and '); -> 'a, b and c'
 * dataJoin(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), ', ', ' and '); -> 'c, a and b'
 */
export const dataJoin = dataJoinImpl as unknown as Dispatched<
    typeof arrJoin,
    typeof objJoin
>;

/** Forwards `dataJoin` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataJoinImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrJoin, objJoin, data, rest);
}

/**
 * Key data by a given key or callback.
 *
 * A Map is walked in its insertion order, so the callback sees its items in PHP's order, and
 * when two items resolve to the same key, the one PHP reaches last is the one kept.
 *
 * @param data - The data to key
 * @param keyBy - Path (dot-notated or its segments) or callback to key by; a callback receives each item and its key
 * @returns Keyed data, matching the delegate's own result
 * @throws TypeError for a key that is an array, a Map, or a plain object without its own `toString`, enum cases aside.
 * @throws Error when an item's key is a function or a class instance without its own `toString`.
 * @throws InvalidArgumentException when `{first}` or `{last}` meets a scalar or a null that is not an instance's field.
 *
 * @example
 *
 * dataKeyBy([{id: 1, name: 'John'}, {id: 2, name: 'Jane'}], 'id');
 * -> {1: {id: 1, name: 'John'}, 2: {id: 2, name: 'Jane'}}
 * dataKeyBy(new Map([[2, {id: 'r'}], [0, {id: 'p'}]]), 'id'); -> {r: {id: 'r'}, p: {id: 'p'}}
 * dataKeyBy([{user: {id: 7}}], ['user', 'id']); -> {7: {user: {id: 7}}}
 */
export const dataKeyBy = dataKeyByImpl as unknown as Dispatched<
    typeof arrKeyBy,
    typeof objKeyBy
>;

/** Forwards `dataKeyBy` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataKeyByImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrKeyBy, objKeyBy, data, rest);
}

/**
 * Prepend keys with a given prefix.
 *
 * A Map is walked in its insertion order. The result is a plain object, so the integer-like keys an empty prefix or
 * one starting with a digit from 1 to 9 can leave are listed first, ascending, not in PHP's order.
 *
 * @param data - The data to prepend keys to
 * @param prependWith - The prefix to prepend
 * @returns Data with prepended keys, matching the delegate's own result
 * @throws Error `Object of class X could not be converted to string` for a prefix that is a function or a class
 * instance without its own `toString`.
 *
 * @example
 *
 * dataPrependKeysWith({name: 'John', age: 30}, 'user_');
 * -> {user_name: 'John', user_age: 30}
 * dataPrependKeysWith(new Map([[2, 'c'], [0, 'a']]), 'k'); -> {k2: 'c', k0: 'a'}
 * dataPrependKeysWith(new Map([['x', 1], [2, 'c'], [0, 'a']]), '1'); -> {10: 'a', 12: 'c', '1x': 1}
 */
export const dataPrependKeysWith =
    dataPrependKeysWithImpl as unknown as Dispatched<
        typeof arrPrependKeysWith,
        typeof objPrependKeysWith
    >;

/** Forwards `dataPrependKeysWith` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataPrependKeysWithImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(arrPrependKeysWith, objPrependKeysWith, data, rest);
}

/**
 * Get only specified keys from data.
 *
 * A keyed backing's items come back in its own order (a Map's insertion order), not in the order of `keys`.
 *
 * @param data - The data to get from
 * @param keys - Keys to include
 * @returns Data with only specified keys, matching the delegate's own result
 *
 * @remarks JS-only: a list backing RENUMBERS, because a JS array cannot hold a sparse integer
 * key; the keys PHP preserves are observable on the object backing.
 *
 * @example
 *
 * dataOnly([1, 2, 3, 4], [0, 2]); -> [1, 3]
 * dataOnly({a: 1, b: 2, c: 3}, ['a', 'c']); -> {a: 1, c: 3}
 * dataOnly(new Map([['b', 1], [0, 2], ['a', 3]]), ['a', 'b']); -> {b: 1, a: 3}
 */
export const dataOnly = dataOnlyImpl as unknown as Dispatched<
    typeof arrOnly,
    typeof objOnly
>;

/** Forwards `dataOnly` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataOnlyImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrOnly, objOnly, data, rest);
}

/**
 * Get only items with specified values from data.
 *
 * @param data - The data to filter
 * @param values - The values to include
 * @param strict - Whether to use strict comparison
 * @returns Data with only specified values, matching the delegate's own result
 *
 * @remarks JS-only: a list backing RENUMBERS, because a JS array cannot hold a sparse integer
 * key; the keys PHP preserves are observable on the object backing.
 *
 * @example
 *
 * dataOnlyValues(['foo', 'bar', 'baz'], ['foo', 'baz']); -> ['foo', 'baz']
 * dataOnlyValues({name: 'taylor', age: 26}, [26]); -> {age: 26}
 */
export const dataOnlyValues = dataOnlyValuesImpl as unknown as Dispatched<
    typeof arrOnlyValues,
    typeof objOnlyValues
>;

/** Forwards `dataOnlyValues` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataOnlyValuesImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(
        arrOnlyValues,
        objOnlyValues,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Select specific keys from data items.
 *
 * @param data - The data to select from
 * @param keys - Keys to select
 * @returns Selected data
 *
 * @example
 *
 * dataSelect([{a: 1, b: 2, c: 3}], ['a', 'c']); -> [{a: 1, c: 3}]
 */
export const dataSelect = dataSelectImpl as unknown as Dispatched<
    typeof arrSelect,
    typeof objSelect
>;

/** Forwards `dataSelect` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataSelectImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(
        arrSelect,
        objSelect,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Map data with keys using a callback.
 *
 * Not a delegate pair: the callback's tuple return has to be normalized to a single-pair
 * record before either delegate folds it, and `forwardData` passes its arguments on untouched.
 *
 * A Map is walked in its insertion order, which orders the string keys returned and decides who wins a shared key.
 *
 * @param data - The data to map
 * @param callback - The mapping callback
 * @returns Mapped data with keys
 *
 * @example
 *
 * dataMapWithKeys([1, 2], (value, index) => [`key_${String(index)}`, value * 2]);
 * -> {key_0: 2, key_1: 4}
 * dataMapWithKeys(new Map([[2, 'c'], [0, 'a']]), (value, key) => [`k${key}`, value]); -> {k2: 'c', k0: 'a'}
 */
// Each tuple row comes before its record row: one row taking `[K, V] | Record<K, V>` would read a tuple as a
// record too, and infer V as the union of every member the array has. A collection's row comes before it as well,
// or the record would hold the members of its class, where the runtime gives the collection's items.
export function dataMapWithKeys<
    TMap,
    TMapWithKeysKey extends PropertyKey,
    TMapWithKeysValue,
>(
    data: MapData<TMap>,
    callback: (
        value: MapEntryValue<TMap>,
        key: MapEntryKey<TMap>,
    ) => readonly [TMapWithKeysKey, TMapWithKeysValue],
): Record<TMapWithKeysKey, TMapWithKeysValue>;
// A collection's row has a type parameter for the key, so that two types that a caller names, the item's and the
// value's, skip it. It would widen a literal in the callback, and the record row would then refuse it.
export function dataMapWithKeys<TMap, TKey extends MapEntryKey<TMap>, TMapped>(
    data: MapData<TMap>,
    callback: (
        value: MapEntryValue<TMap>,
        key: NoInfer<TKey>,
    ) => NotAny<TMapped> & KeyedCollection,
): MappedItems<TMapped>;
export function dataMapWithKeys<
    TMap,
    TMapWithKeysKey extends PropertyKey,
    TMapWithKeysValue,
>(
    data: MapData<TMap>,
    callback: (
        value: MapEntryValue<TMap>,
        key: MapEntryKey<TMap>,
    ) => Record<TMapWithKeysKey, TMapWithKeysValue>,
): Record<TMapWithKeysKey, TMapWithKeysValue>;
// A list's rows answer as arr.mapWithKeys does, handing the callback an index; a keyed backing's, as obj's does.
export function dataMapWithKeys<
    TValue,
    TMapWithKeysKey extends PropertyKey,
    TMapWithKeysValue,
>(
    data: ArrayItems<TValue>,
    callback: (
        value: TValue,
        index: number,
    ) => readonly [TMapWithKeysKey, TMapWithKeysValue],
): Record<TMapWithKeysKey, TMapWithKeysValue>;
export function dataMapWithKeys<TValue, TKey extends number, TMapped>(
    data: ArrayItems<TValue>,
    callback: (value: TValue, index: TKey) => NotAny<TMapped> & KeyedCollection,
): MappedItems<TMapped>;
export function dataMapWithKeys<
    TValue,
    TMapWithKeysValue,
    TMapWithKeysKey extends string = string,
>(
    data: ArrayItems<TValue>,
    callback: (
        value: TValue,
        index: number,
    ) => Record<TMapWithKeysKey, TMapWithKeysValue>,
): Record<TMapWithKeysKey, TMapWithKeysValue>;
export function dataMapWithKeys<
    TValue,
    TMapWithKeysKey extends PropertyKey,
    TMapWithKeysValue,
    TKey extends PropertyKey = PropertyKey,
>(
    data: Record<TKey, TValue>,
    callback: (
        value: TValue,
        key: TKey,
    ) => readonly [TMapWithKeysKey, TMapWithKeysValue],
): Record<TMapWithKeysKey, TMapWithKeysValue>;
export function dataMapWithKeys<TValue, TKey extends PropertyKey, TMapped>(
    data: Record<TKey, TValue>,
    callback: (value: TValue, key: TKey) => NotAny<TMapped> & KeyedCollection,
): MappedItems<TMapped>;
export function dataMapWithKeys<
    TValue,
    TMapWithKeysValue,
    TKey extends PropertyKey = PropertyKey,
    TMapWithKeysKey extends PropertyKey = PropertyKey,
>(
    data: Record<TKey, TValue>,
    callback: (
        value: TValue,
        key: TKey,
    ) => Record<TMapWithKeysKey, TMapWithKeysValue>,
): Record<TMapWithKeysKey, TMapWithKeysValue>;
/* @__NO_SIDE_EFFECTS__ */
export function dataMapWithKeys<
    TValue,
    TMapWithKeysValue,
    TKey extends PropertyKey = PropertyKey,
    TMapWithKeysKey extends PropertyKey = PropertyKey,
>(
    data: DataItems<TValue, TKey>,
    callback: (
        value: TValue,
        key: TKey,
    ) =>
        | [TMapWithKeysKey, TMapWithKeysValue]
        | Record<TMapWithKeysKey, TMapWithKeysValue>,
): Record<TMapWithKeysKey, TMapWithKeysValue> {
    // The callback may return a `[key, value]` tuple or a `Record<K, V>`, but both delegates
    // fold with `Object.entries`, which reads a tuple as `{0: key, 1: value}`. A tuple is
    // normalized to a single-pair Record here, so the two branches cannot drift apart.
    const normalizedCallback = (
        value: TValue,
        key: TKey,
    ): Record<TMapWithKeysKey, TMapWithKeysValue> => {
        const mapped = callback(value, key);

        return isArray(mapped)
            ? ({ [textOrSelf(mapped[0])]: mapped[1] } as Record<
                  TMapWithKeysKey,
                  TMapWithKeysValue
              >)
            : mapped;
    };

    // isKeyedData, not isObject: a Set and a generator are objects but positional, and obj
    // would read no entries off either. A Map goes on as it arrived, for obj to read in insertion order.
    if (isKeyedData(data)) {
        return objMapWithKeys(
            data as Record<string, TValue>,
            // DataItems dispatch can't carry obj's per-shape type; the data type pass replaces this cast.
            normalizedCallback as (
                value: TValue,
                key: string | number,
            ) => Record<TMapWithKeysKey, TMapWithKeysValue>,
        );
    }

    return arrMapWithKeys(
        toPositionalBacking(data) as TValue[],
        (value: TValue, index: number) =>
            normalizedCallback(value, index as TKey),
    ) as Record<TMapWithKeysKey, TMapWithKeysValue>;
}

// A collection's items go to arr as a list, where obj's own row for a collection gives a record. The first row reads a
// type parameter by its constraint, and the second takes a union of collections, whose rows Iterable<TRow> can't join.
// A caller may also name a type for the data that is no list; the arguments are any then.
interface CollectionMapSpread {
    <TRow, TReturn>(
        data: Iterable<TRow> & KeyedCollection,
        callback: (...args: SpreadArgs<TRow, number>) => TReturn,
    ): TReturn[];
    <TItems, TReturn>(
        data: NotAny<TItems> & Iterable<unknown> & KeyedCollection,
        callback: (
            ...args: SpreadArgs<
                TItems extends Iterable<infer TRow> ? TRow : any,
                number
            >
        ) => TReturn,
    ): TReturn[];
    // A union of a collection and a list or null, which obj's rows would type as a record. A Map is left to them, as it
    // does give one.
    <TItems, TReturn>(
        data: TItems &
            (
                | readonly unknown[]
                | (Iterable<unknown> & KeyedCollection)
                | null
            ) &
            WithCollection<TItems>,
        callback: (
            ...args: SpreadArgs<
                NonNullable<TItems> extends Iterable<infer TRow> ? TRow : any,
                number
            >
        ) => TReturn,
    ): TReturn[];
}

/**
 * Map data by spreading array items to callback.
 *
 * A Map is walked in its insertion order, so the callback sees its rows in PHP's order.
 *
 * @param data - The data to map
 * @param callback - The mapping callback
 * @returns Mapped data, matching the delegate's own result
 *
 * @example
 *
 * dataMapSpread([[1, 2], [3, 4]], (a, b) => a + b); -> [3, 7]
 * dataMapSpread(new Map([[2, ['c', 1]], [0, ['a', 2]]]), (x) => x + ++calls); -> {2: 'c1', 0: 'a2'}
 */
export const dataMapSpread = dataMapSpreadImpl as unknown as Dispatched<
    typeof arrMapSpread & CollectionMapSpread,
    typeof objMapSpread
>;

/** Forwards `dataMapSpread` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataMapSpreadImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(arrMapSpread, objMapSpread, data, rest);
}

/**
 * Prepend a value to data.
 *
 * A Map is read in its insertion order, and without a key its integer keys are renumbered in that order, as
 * `array_unshift` renumbers PHP's.
 *
 * @param data - The data to prepend to
 * @param value - The value to prepend
 * @param key - The key; omit it to unshift under key 0, as `Arr::prepend` does with two arguments.
 * A list given any key but 0 comes back as an object, as PHP's `[$key => $value] + $list` is keyed
 * @returns Data with prepended value, matching the delegate's own result
 * @throws TypeError when the key is an array, an object or a function that is no class, which no array can hold.
 *
 * @example
 *
 * dataPrepend([2, 3], 1); -> [1, 2, 3]
 * dataPrepend({b: 2, c: 3}, 1, 'a'); -> {a: 1, b: 2, c: 3}
 * dataPrepend(new Map([[2, 'c'], [0, 'a']]), 'z'); -> {0: 'z', 1: 'c', 2: 'a'}
 */
export const dataPrepend = dataPrependImpl as unknown as Dispatched<
    typeof arrPrepend,
    typeof objPrepend
>;

/** Forwards `dataPrepend` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataPrependImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrPrepend, objPrepend, data, rest);
}

/**
 * Pull and remove a value from data.
 *
 * @param data - The data to pull from
 * @param key - The key to pull
 * @param defaultValue - Default value if key doesn't exist
 * @returns Object with the pulled value and modified data, matching the delegate's own result
 * @throws TypeError when the key is an array, an object or a function that is no class, which no array can hold.
 *
 * @example
 *
 * dataPull([1, 2, 3], 1, 'default'); -> {value: 2, data: [1, 3]}
 * dataPull({a: 1, b: 2}, 'b', 'default'); -> {value: 2, data: {a: 1}}
 */
export const dataPull = dataPullImpl as unknown as Dispatched<
    typeof arrPull,
    typeof objPull
>;

/** Forwards `dataPull` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataPullImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(
        arrPull,
        objPull,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Convert data to a query string.
 *
 * A Map is read in its insertion order, so its pairs come out in the order PHP's
 * `http_build_query` writes them. A Map nested inside keyed data is read the same way.
 *
 * @param data - The data to convert
 * @returns Query string representation
 *
 * @example
 *
 * dataQuery({name: 'John', age: 30}); -> 'name=John&age=30'
 * dataQuery([1, 2, 3]); -> '0=1&1=2&2=3'
 * dataQuery(new Map([[2, 'c'], [0, 'a'], [1, 'b']])); -> '2=c&0=a&1=b'
 */
export const dataQuery = dataQueryImpl as unknown as Dispatched<
    typeof arrQuery,
    typeof objQuery
>;

/** Forwards `dataQuery` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataQueryImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    // http_build_query() writes nothing for a collection, so arr gets one as it is, and not a list of its values.
    return forwardData(arrQuery, objQuery, data, rest, (items) =>
        isKeyedCollection(items) ? items : toPositionalBacking(items),
    );
}

/**
 * Get random elements from data.
 *
 * Which elements are picked is random, but they come back in the data's own order, as PHP's
 * picks do. A Map's order is its insertion order.
 *
 * @param data - The data to get random elements from
 * @param number - Number of elements to get
 * @param preserveKeys - Whether to preserve keys
 * @returns Random elements
 *
 * @example
 *
 * dataRandom([1, 2, 3, 4], 2); -> [2, 4] (random selection, in the list's order)
 * dataRandom({a: 1, b: 2, c: 3}, 1); -> {0: 2} (random, reindexed)
 * dataRandom({a: 1, b: 2, c: 3}, 1, true); -> {b: 2} (random, keys kept)
 * dataRandom(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), 3); -> {0: 'c', 1: 'a', 2: 'b'}
 */
export const dataRandom = dataRandomImpl as unknown as Dispatched<
    typeof arrRandom,
    typeof objRandom
>;

/** Forwards `dataRandom` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataRandomImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrRandom, objRandom, data, rest);
}

/**
 * Read the entries `dataSearch`, `dataBefore` and `dataAfter` walk, in the order PHP walks the array.
 *
 * A Map keeps its insertion order, which a record cannot; the keys PHP stores as one (`1` and `"1"`) become one entry,
 * where the first stood, holding the last value.
 *
 * @param items - The data to read.
 * @returns Its `[key, value]` pairs in order, each key a string as `Object.entries` reports one.
 */
function searchableEntries<TValue>(items: unknown): [string, TValue][] {
    return isKeyedData(items)
        ? keyedEntries<TValue>(items as object)
        : Object.entries(toPositionalBacking(items) as TValue[]);
}

/**
 * Find the key of the first entry that matches, the way `Collection::search` does.
 *
 * @param entries - The entries to walk, in order.
 * @param value - The value or callback to search for.
 * @param strict - Whether to use strict comparison.
 * @returns The key PHP stores for the first match, or false.
 */
function searchEntries<TValue, TKey extends PropertyKey>(
    entries: readonly [string, TValue][],
    value: TValue | string | number | ((item: TValue, key: TKey) => unknown),
    strict: boolean,
): TKey | number | false {
    // PHP's array_search compares arrays by value with ===/==, where JavaScript's compare by reference.
    const equals = strict ? strictEqual : looseEqual;
    // A class check reads a property descriptor, so the matcher is chosen once, not per entry.
    const matches: (item: TValue, key: TKey) => boolean = useAsCallable(value)
        ? (item, key) => !isPhpFalsy(value(item, key))
        : (item) => equals(item, value);

    for (const [key, item] of entries) {
        const actualKey = phpArrayKey(key) as TKey;

        if (matches(item, actualKey)) {
            return actualKey;
        }
    }

    return false;
}

/**
 * Search for a value in data and return its key.
 *
 * No `Arr::` counterpart or delegate pair, so it is written out after `Collection::search`. A Map is searched in its
 * insertion order, so the first match and the keys a callback is handed follow PHP's order.
 *
 * @param items - The data items to search
 * @param value - The value or callback to search for
 * @param strict - Whether to use strict comparison
 * @returns The found item's key, the index for a list or a numeric-string-keyed record, or false
 *
 * @remarks Comparison follows PHP's `===`/`==`, so an array or object needle matches by value.
 *
 * @example
 *
 * dataSearch([1, 2, 3], 2); -> 1
 * dataSearch({a: 1, b: 2}, 2); -> 'b'
 * dataSearch(new Map([[2, 'x'], [0, 'x'], [1, 'y']]), 'x'); -> 2
 * dataSearch(new Map<string | number, number>([['x', 1], [0, 2], ['y', 3]]), () => true); -> 'x'
 */
// Overload: a Map, whose callback is handed its values and the keys PHP stores
export function dataSearch<TMap>(
    items: MapData<TMap>,
    value:
        | MapEntryValue<TMap>
        | string
        | number
        | ((item: MapEntryValue<TMap>, key: MapEntryKey<TMap>) => unknown),
    strict?: boolean,
): MapEntryKey<TMap> | false;
// Overload: list backing, whose key is the index
export function dataSearch<TValue>(
    items: readonly TValue[],
    value: TValue | string | number | ((item: TValue, key: number) => unknown),
    strict?: boolean,
): number | false;
// Overload: keyed backing, whose numeric-string key comes back as a number
export function dataSearch<TValue, TKey extends PropertyKey>(
    items: Record<TKey, TValue>,
    value: TValue | string | number | ((item: TValue, key: TKey) => unknown),
    strict?: boolean,
): TKey | number | false;
// Overload: the package's own canonical input, whose list half answers an index
export function dataSearch<TValue, TKey extends PropertyKey>(
    items: DataItems<TValue, TKey>,
    value: TValue | string | number | ((item: TValue, key: TKey) => unknown),
    strict?: boolean,
): TKey | number | false;
// Implementation
/* @__NO_SIDE_EFFECTS__ */
export function dataSearch<TValue, TKey extends PropertyKey = PropertyKey>(
    items: DataItems<TValue, TKey>,
    value: TValue | string | number | ((item: TValue, key: TKey) => unknown),
    strict: boolean = false,
): TKey | number | false {
    return searchEntries(searchableEntries<TValue>(items), value, strict);
}

/**
 * Get the item before a specified value in data.
 *
 * No `Arr::` counterpart or delegate pair, so it is written out after `Collection::before`. A Map is read in its
 * insertion order, and the match's key is found with PHP's LOOSE `$keys->search($key)` whatever `strict` says, so
 * an earlier key loosely equal to it (`'01'` and `1`) is the one whose neighbour is returned.
 *
 * @param items - The data items to search
 * @param value - The value or callback to search for
 * @param strict - Whether to use strict comparison
 * @returns The item before the first key loosely equal to the found item's key, or null
 *
 * @example
 *
 * dataBefore([1, 2, 3], 2); -> 1
 * dataBefore(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), 'a'); -> 'c'
 * dataBefore(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), 'c'); -> null
 * dataBefore(new Map([['01', 'a'], [1, 'b']]), 'b'); -> null
 */
// Overload: a Map, whose callback is handed its values and the keys PHP stores
export function dataBefore<TMap>(
    items: MapData<TMap>,
    value:
        | MapEntryValue<TMap>
        | string
        | number
        | ((item: MapEntryValue<TMap>, key: MapEntryKey<TMap>) => unknown),
    strict?: boolean,
): MapEntryValue<TMap> | null;
// Overload: list backing, whose key is the index
export function dataBefore<TValue>(
    items: readonly TValue[],
    value: TValue | string | number | ((item: TValue, key: number) => unknown),
    strict?: boolean,
): TValue | null;
// Overload: keyed backing, whose key is the record's own
export function dataBefore<TValue, TKey extends PropertyKey>(
    items: Record<TKey, TValue>,
    value: TValue | string | number | ((item: TValue, key: TKey) => unknown),
    strict?: boolean,
): TValue | null;
// Overload: the package's own canonical input, which either half satisfies
export function dataBefore<TValue, TKey extends PropertyKey>(
    items: DataItems<TValue, TKey>,
    value: TValue | string | number | ((item: TValue, key: TKey) => unknown),
    strict?: boolean,
): TValue | null;
// Implementation
/* @__NO_SIDE_EFFECTS__ */
export function dataBefore<TValue, TKey extends PropertyKey = PropertyKey>(
    items: DataItems<TValue, TKey>,
    value: TValue | string | number | ((item: TValue, key: TKey) => unknown),
    strict: boolean = false,
): TValue | null {
    // Read ONCE: a generator is single-use, and the search and the position lookup must walk the same entries.
    const entries = searchableEntries<TValue>(items);
    const key = searchEntries(entries, value, strict);

    if (key === false) {
        return null;
    }

    // PHP finds that key's position with a LOOSE `$keys->search($key)`, whatever `$strict` says,
    // so the key 1 is found at an earlier key '01' that `==` holds equal to it.
    const position = entries.findIndex(([entryKey]) =>
        looseEqual(phpArrayKey(entryKey), key),
    );

    if (position === 0) {
        return null;
    }

    return (entries[position - 1] as [string, TValue])[1];
}

/**
 * Get the item after a specified value in data.
 *
 * No `Arr::` counterpart or delegate pair, so it is written out after `Collection::after`. A Map is read in its
 * insertion order, and the match's key is found with PHP's LOOSE `$keys->search($key)` whatever `strict` says, so
 * an earlier key loosely equal to it (`'01'` and `1`) is the one whose neighbour is returned.
 *
 * @param items - The data items to search
 * @param value - The value or callback to search for
 * @param strict - Whether to use strict comparison
 * @returns The item after the first key loosely equal to the found item's key, or null
 *
 * @example
 *
 * dataAfter([1, 2, 3], 2); -> 3
 * dataAfter(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), 'c'); -> 'a'
 * dataAfter(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), 'b'); -> null
 * dataAfter(new Map([['01', 'a'], [1, 'b']]), 'b'); -> 'b'
 */
// Overload: a Map, whose callback is handed its values and the keys PHP stores
export function dataAfter<TMap>(
    items: MapData<TMap>,
    value:
        | MapEntryValue<TMap>
        | string
        | number
        | ((item: MapEntryValue<TMap>, key: MapEntryKey<TMap>) => unknown),
    strict?: boolean,
): MapEntryValue<TMap> | null;
// Overload: list backing, whose key is the index
export function dataAfter<TValue>(
    items: readonly TValue[],
    value: TValue | string | number | ((item: TValue, key: number) => unknown),
    strict?: boolean,
): TValue | null;
// Overload: keyed backing, whose key is the record's own
export function dataAfter<TValue, TKey extends PropertyKey>(
    items: Record<TKey, TValue>,
    value: TValue | string | number | ((item: TValue, key: TKey) => unknown),
    strict?: boolean,
): TValue | null;
// Overload: the package's own canonical input, which either half satisfies
export function dataAfter<TValue, TKey extends PropertyKey>(
    items: DataItems<TValue, TKey>,
    value: TValue | string | number | ((item: TValue, key: TKey) => unknown),
    strict?: boolean,
): TValue | null;
// Implementation
/* @__NO_SIDE_EFFECTS__ */
export function dataAfter<TValue, TKey extends PropertyKey = PropertyKey>(
    items: DataItems<TValue, TKey>,
    value: TValue | string | number | ((item: TValue, key: TKey) => unknown),
    strict: boolean = false,
): TValue | null {
    // Read ONCE: a generator is single-use, and the search and the position lookup must walk the same entries.
    const entries = searchableEntries<TValue>(items);
    const key = searchEntries(entries, value, strict);

    if (key === false) {
        return null;
    }

    // PHP finds that key's position with a LOOSE `$keys->search($key)`, whatever `$strict` says,
    // so the key 1 is found at an earlier key '01' that `==` holds equal to it.
    const position = entries.findIndex(([entryKey]) =>
        looseEqual(phpArrayKey(entryKey), key),
    );

    if (position === entries.length - 1) {
        return null;
    }

    return (entries[position + 1] as [string, TValue])[1];
}

/**
 * Get and remove the first N items from the data, mutating it in place.
 *
 * A count of zero returns an empty array. An empty source returns null for a count of 1 and an empty array for any
 * other. A Map is shifted from the start of its insertion order.
 *
 * @sideEffects mutates - Removes the shifted items from a given array or record.
 * @param items - The data to shift from. Mutated in place for an array or record backing; a Map,
 * Set or generator backing is copied first, so the write lands on the copy and is discarded.
 * @param count - Number of items to shift; a fraction is dropped, and NAN shifts every item
 * @returns The shifted item when count is 1, or null if there was none; an array of the shifted items otherwise.
 * @throws InvalidArgumentException if count is negative.
 * @throws Error for a fraction below 2 that the items do not cap, as PHP's range() throws its ValueError.
 *
 * @example
 *
 * dataShift([1, 2, 3]); -> 1
 * dataShift(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), 2); -> ['c', 'a'], the Map left as it was
 */
export const dataShift = dataShiftImpl as unknown as Dispatched<
    typeof arrShift,
    typeof objShift
>;

/** Forwards `dataShift` to its delegate. */
function dataShiftImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(
        arrShift,
        objShift,
        data,
        rest,
        toPositionalBacking,
        copyKeyedData,
    );
}

/**
 * Set a value in data by key.
 *
 * @param data - The data to set value in
 * @param key - The key to set
 * @param value - The value to set
 * @returns Data with the value set, matching the delegate's own result
 * @throws TypeError when the key is an array, a function or an object without its own `toString`, unless the data is a
 * non-iterable class instance, such as a Date, which gives `{}`.
 *
 * @example
 *
 * dataSet([1, 2, 3], 1, 'new'); -> [1, 'new', 3]
 * dataSet({a: 1, b: 2}, 'c', 3); -> {a: 1, b: 2, c: 3}
 */
export const dataSet = dataSetImpl as unknown as Dispatched<
    typeof arrSet,
    typeof objSet
>;

/** Forwards `dataSet` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataSetImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(
        arrSet,
        objSet,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Push values to data.
 *
 * @param data - The data to push to
 * @param key - The key to push to (for objects)
 * @param values - The values to push
 * @returns Data with pushed values, matching the delegate's own result
 * @throws TypeError when the key is an array, a function or an object without its own `toString`.
 *
 * @example
 *
 * dataPush([1, 2], null, 3, 4); -> [1, 2, 3, 4]
 * dataPush({a: [1, 2]}, 'a', 3, 4); -> {a: [1, 2, 3, 4]}
 */
export const dataPush = dataPushImpl as unknown as Dispatched<
    typeof arrPush,
    typeof objPush
>;

/** Forwards `dataPush` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataPushImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(
        arrPush,
        objPush,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Prepend one or more items to the beginning of the data items, mutating it in place.
 *
 * A Map's integer keys are renumbered in its insertion order, so each value lands on the key PHP's unshift gives it.
 *
 * @sideEffects mutates - Writes the new items into a given array or record.
 * @param data - The data to unshift to. Mutated in place for an array or record backing; a Map,
 * Set or generator backing is copied first, so the write lands on the copy and is discarded.
 * @param items - The items to prepend
 * @returns The same data reference, mutated; for a Set or generator the copy, and for a Map a record built from it.
 *
 * @example
 *
 * dataUnshift([2, 3], 1); -> [1, 2, 3]
 * dataUnshift(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), 'U'); -> {0: 'U', 1: 'c', 2: 'a', 3: 'b'}
 */
export const dataUnshift = dataUnshiftImpl as unknown as Dispatched<
    typeof arrUnshift,
    typeof objUnshift
>;

/** Forwards `dataUnshift` to its delegate. */
function dataUnshiftImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    const result = forwardData(
        arrUnshift,
        objUnshift,
        data,
        rest,
        toPositionalBacking,
        copyKeyedData,
    );

    // obj.unshift hands back the Map copy it rewrote; every other keyed answer here is a record.
    return isMap(result) ? objFrom(result) : result;
}

/**
 * Shuffle data randomly.
 *
 * @param data - The data to shuffle
 * @returns Shuffled data
 *
 * @example
 *
 * dataShuffle([1, 2, 3, 4]); -> [3, 1, 4, 2] (random order)
 * dataShuffle({a: 1, b: 2, c: 3}); -> {0: 3, 1: 1, 2: 2} (random order, reindexed 0..n-1)
 */
export const dataShuffle = dataShuffleImpl as unknown as Dispatched<
    typeof arrShuffle,
    typeof objShuffle
>;

/** Forwards `dataShuffle` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataShuffleImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(
        arrShuffle,
        objShuffle,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Skip items in the data until the given condition is met.
 *
 * A value is compared with PHP's `===`; a callback is handed each value and key, and PHP truthiness judges its answer.
 * A Map is walked in its insertion order.
 *
 * @param data - The data to skip items of
 * @param value - The value to skip until, or a callback answering whether an item meets the condition
 * @returns The items from the first that meets the condition on, matching the delegate's own result
 *
 * @example
 *
 * dataSkipUntil([1, 2, 3, 4], 3); -> [3, 4]
 * dataSkipUntil({a: 1, b: 2, c: 3}, (value, key) => key === 'b'); -> {b: 2, c: 3}
 * dataSkipUntil(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), 'a'); -> {0: 'a', 1: 'b'}
 */
export const dataSkipUntil = dataSkipUntilImpl as unknown as Dispatched<
    typeof arrSkipUntil,
    typeof objSkipUntil
>;

/** Forwards `dataSkipUntil` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataSkipUntilImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(arrSkipUntil, objSkipUntil, data, rest);
}

/**
 * Skip items in the data while the given condition is met.
 *
 * A value is compared with PHP's `===`; a callback is handed each value and key, and PHP truthiness judges its answer.
 * A Map is walked in its insertion order.
 *
 * @param data - The data to skip items of
 * @param value - The value to skip while items equal it, or a callback answering whether an item meets the condition
 * @returns The items from the first that fails the condition on, matching the delegate's own result
 *
 * @example
 *
 * dataSkipWhile([1, 1, 2, 1], 1); -> [2, 1]
 * dataSkipWhile({a: 1, b: 2, c: 1}, 1); -> {b: 2, c: 1}
 * dataSkipWhile(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), 'c'); -> {0: 'a', 1: 'b'}
 */
export const dataSkipWhile = dataSkipWhileImpl as unknown as Dispatched<
    typeof arrSkipWhile,
    typeof objSkipWhile
>;

/** Forwards `dataSkipWhile` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataSkipWhileImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(arrSkipWhile, objSkipWhile, data, rest);
}

/**
 * Slice the underlying data items
 *
 * A Map is sliced by its insertion order, so the offset and length count the items PHP's
 * array holds in that order.
 *
 * @param data - The data to slice
 * @param offset - The starting index
 * @param length - The number of items to include
 * @returns Sliced data
 *
 * @example
 *
 * dataSlice([1, 2, 3, 4], 1, 2); -> [2, 3]
 * dataSlice(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), 1); -> {0: 'a', 1: 'b'}
 */
export const dataSlice = dataSliceImpl as unknown as Dispatched<
    typeof arrSlice,
    typeof objSlice
>;

/** Forwards `dataSlice` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataSliceImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrSlice, objSlice, data, rest);
}

/**
 * Get the sole item that passes a test.
 *
 * A Map is read in its insertion order, and the keys PHP stores as one (`1` and `"1"`) count as one item.
 *
 * @param data - The data to search
 * @param callback - The test function
 * @returns The sole matching item
 * @throws Error if more than one or no items match
 *
 * @remarks JS-only: PHP's `ItemNotFoundException`/`MultipleItemsFoundException` have no JS
 * analogue, so `@tolki/utils` ships same-named `Error` subclasses in their place.
 *
 * @example
 *
 * dataSole([1, 2, 3], (value) => value > 2); -> 3
 * dataSole({a: 1, b: 2, c: 3}, (value) => value === 2); -> 2
 * dataSole(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), (value) => value === 'c'); -> 'c' (keys seen: 2, 0, 1)
 * dataSole(new Map([[1, 'a'], ['1', 'b']])); -> 'b'
 */
export const dataSole = dataSoleImpl as unknown as Dispatched<
    typeof arrSole,
    typeof objSole
>;

/** Forwards `dataSole` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataSoleImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrSole, objSole, data, rest);
}

/**
 * Sort data using a callback.
 *
 * A Map is read in its insertion order, so ties and the callback's keys follow PHP's order; its integer keys are then
 * renumbered over the sorted sequence, as a record's are.
 *
 * @param data - The data to sort
 * @param callback - The value extractor callback or key to sort by
 * @returns Sorted data, matching the delegate's own result
 * @throws InvalidArgumentException when `{first}` or `{last}` meets a scalar or a null that is not an instance's field.
 *
 * @example
 *
 * dataSort([3, 1, 4, 2]); -> [1, 2, 3, 4]
 * dataSort({c: 3, a: 1, b: 2}); -> {a: 1, b: 2, c: 3}
 * dataSort(new Map([[2, {n: 1, id: 'p'}], [0, {n: 1, id: 'q'}], [1, {n: 0, id: 'r'}]]), 'n');
 * -> {0: {n: 0, id: 'r'}, 1: {n: 1, id: 'p'}, 2: {n: 1, id: 'q'}}
 */
export const dataSort = dataSortImpl as unknown as Dispatched<
    typeof arrSort,
    typeof objSort
>;

/** Forwards `dataSort` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataSortImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrSort, objSort, data, rest);
}

/**
 * Sort data in descending order using a callback.
 *
 * A Map is read in its insertion order, so ties and the callback's keys follow PHP's order; its integer keys are then
 * renumbered over the sorted sequence, as a record's are.
 *
 * @param data - The data to sort
 * @param callback - The comparison callback or key to sort by
 * @returns Sorted data in descending order, matching the delegate's own result
 * @throws InvalidArgumentException when `{first}` or `{last}` meets a scalar or a null that is not an instance's field.
 *
 * @example
 *
 * dataSortDesc([1, 3, 2, 4]); -> [4, 3, 2, 1]
 * dataSortDesc({a: 1, c: 3, b: 2}); -> {c: 3, b: 2, a: 1}
 * dataSortDesc(new Map([[2, {n: 1, id: 'p'}], [0, {n: 1, id: 'q'}], [1, {n: 0, id: 'r'}]]), 'n');
 * -> {0: {n: 1, id: 'p'}, 1: {n: 1, id: 'q'}, 2: {n: 0, id: 'r'}}
 */
export const dataSortDesc = dataSortDescImpl as unknown as Dispatched<
    typeof arrSortDesc,
    typeof objSortDesc
>;

/** Forwards `dataSortDesc` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataSortDescImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrSortDesc, objSortDesc, data, rest);
}

/**
 * Sort data recursively.
 *
 * A Map backing is read in its insertion order, the order `array_is_list` walks, so a Map keyed
 * `1, 0` is not a list and is sorted by key, each key keeping its own value. A Map inside the
 * data is a value like any other object that is not a plain one, and is kept as it is.
 *
 * @param data - The data to sort recursively
 * @param descending - Whether to sort in descending order
 * @returns Recursively sorted data, matching the delegate's own result
 *
 * @example
 *
 * dataSortRecursive({b: {y: 2, x: 1}, a: {z: 3, w: 4}}); -> {a: {w: 4, z: 3}, b: {x: 1, y: 2}}
 * dataSortRecursive(new Map([[1, 'a'], [0, 'b']])); -> {0: 'b', 1: 'a'}
 */
export const dataSortRecursive = dataSortRecursiveImpl as unknown as Dispatched<
    typeof arrSortRecursive,
    typeof objSortRecursive
>;

/** Forwards `dataSortRecursive` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataSortRecursiveImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(arrSortRecursive, objSortRecursive, data, rest);
}

/**
 * Sort data recursively in descending order.
 *
 * A Map backing is read in its insertion order, so one keyed `2, 0, 1` is not a list and is sorted by key.
 *
 * @param data - The data to sort recursively
 * @returns Recursively sorted data in descending order, matching the delegate's own result
 *
 * @remarks JS-only: a JS object lists integer-like keys first, ascending, whatever the sort produced, so only the
 * string keys' relative order, and which value each key holds, match PHP's.
 *
 * @example
 *
 * dataSortRecursiveDesc({a: {w: 4, z: 3}, b: {x: 1, y: 2}}); -> {b: {y: 2, x: 1}, a: {z: 3, w: 4}}
 * dataSortRecursiveDesc(new Map([[2, 'c'], [0, 'a'], [1, 'b']])); -> {0: 'a', 1: 'b', 2: 'c'}
 */
export const dataSortRecursiveDesc =
    dataSortRecursiveDescImpl as unknown as Dispatched<
        typeof arrSortRecursiveDesc,
        typeof objSortRecursiveDesc
    >;

/** Forwards `dataSortRecursiveDesc` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataSortRecursiveDescImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(arrSortRecursiveDesc, objSortRecursiveDesc, data, rest);
}

/**
 * Splice a portion of the data items, mutating it in place, and return only what was removed.
 *
 * A Map is spliced in its insertion order. What is removed keeps its string keys and renumbers integer keys from 0.
 *
 * @sideEffects mutates - Removes the spliced range from a given array or record.
 * @param data - The data to splice. Mutated in place for an array or record backing; a Map, Set
 * or generator backing is copied first, so the write lands on the copy and is discarded.
 * @param offset - The starting index; a fraction is dropped
 * @param length - The number of items to remove, a fraction dropped. Null or none removes everything
 * from offset to the end, as array_splice()'s ?int length reads null.
 * @param replacement - The items to insert
 * @returns The removed items.
 * @throws TypeError when the offset or the length is NAN, infinite or outside PHP's int range, which array_splice()
 * refuses.
 *
 * @example
 *
 * dataSplice([1, 2, 3, 4], 1, 2); -> [2, 3]
 * dataSplice(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), 1); -> {0: 'a', 1: 'b'}
 */
export const dataSplice = dataSpliceImpl as unknown as Dispatched<
    typeof arrSplice,
    typeof objSplice
>;

/** Forwards `dataSplice` to its delegate. */
function dataSpliceImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(
        arrSplice,
        objSplice,
        data,
        rest,
        toPositionalBacking,
        copyKeyedData,
    );
}

/**
 * Take items in the data until the given condition is met.
 *
 * A value is compared with PHP's `===`; a callback is handed each value and key, and PHP truthiness judges its answer.
 * A Map is walked in its insertion order.
 *
 * @param data - The data to take items from
 * @param value - The value to take until, or a callback answering whether an item meets the condition
 * @returns The items before the first that meets the condition, matching the delegate's own result
 *
 * @example
 *
 * dataTakeUntil([1, 2, 3, 4], 3); -> [1, 2]
 * dataTakeUntil({a: 1, b: 2, c: 3}, (value, key) => key === 'c'); -> {a: 1, b: 2}
 * dataTakeUntil(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), 'a'); -> {2: 'c'}
 */
export const dataTakeUntil = dataTakeUntilImpl as unknown as Dispatched<
    typeof arrTakeUntil,
    typeof objTakeUntil
>;

/** Forwards `dataTakeUntil` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataTakeUntilImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(arrTakeUntil, objTakeUntil, data, rest);
}

/**
 * Take items in the data while the given condition is met.
 *
 * A value is compared with PHP's `===`; a callback is handed each value and key, and PHP truthiness judges its answer.
 * A Map is walked in its insertion order.
 *
 * @param data - The data to take items from
 * @param value - The value to take while items equal it, or a callback answering whether an item meets the condition
 * @returns The items before the first that fails the condition, matching the delegate's own result
 *
 * @example
 *
 * dataTakeWhile([1, 1, 2, 2, 3, 3], 1); -> [1, 1]
 * dataTakeWhile({a: 1, b: 1, c: 2, d: 1}, 1); -> {a: 1, b: 1}
 * dataTakeWhile(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), 'c'); -> {2: 'c'}
 */
export const dataTakeWhile = dataTakeWhileImpl as unknown as Dispatched<
    typeof arrTakeWhile,
    typeof objTakeWhile
>;

/** Forwards `dataTakeWhile` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataTakeWhileImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(arrTakeWhile, objTakeWhile, data, rest);
}

/**
 * Get a string value from data.
 *
 * @param data - The data to get from
 * @param key - The key to get
 * @param defaultValue - Default string value, `null` when omitted, as in PHP
 * @returns String value or default
 *
 * @example
 *
 * dataString(['hello', 'world'], 0, ''); -> 'hello'
 * dataString({name: 'John'}, 'name', ''); -> 'John'
 */
export const dataString = dataStringImpl as unknown as Dispatched<
    typeof arrString,
    typeof objString
>;

/** Forwards `dataString` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataStringImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(
        arrString,
        objString,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Convert data to CSS classes string.
 *
 * A Map is read in its insertion order, so its classes come out in the order PHP's array
 * lists them, integer keys and string keys interleaved as they were written.
 *
 * @param data - The data to convert
 * @returns CSS classes string
 *
 * @example
 *
 * dataToCssClasses(['btn', 'btn-primary']); -> 'btn btn-primary'
 * dataToCssClasses({btn: true, 'btn-primary': true, disabled: false}); -> 'btn btn-primary'
 * dataToCssClasses(new Map([[2, 'c2'], ['x', true], [0, 'c0']])); -> 'c2 x c0'
 */
export const dataToCssClasses = dataToCssClassesImpl as unknown as Dispatched<
    typeof arrToCssClasses,
    typeof objToCssClasses
>;

/** Forwards `dataToCssClasses` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataToCssClassesImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(arrToCssClasses, objToCssClasses, data, rest);
}

/**
 * Convert data to CSS styles string.
 *
 * A Map is read in its insertion order, so its styles come out in the order PHP's array
 * lists them, integer keys and string keys interleaved as they were written.
 *
 * @param data - The data to convert
 * @returns CSS styles string
 *
 * @example
 *
 * dataToCssStyles(['color:red', 'font-size:14px']); -> 'color:red; font-size:14px;'
 * dataToCssStyles({'color:red': true, 'display:none': false}); -> 'color:red;'
 * dataToCssStyles(new Map([['x:1', true], [0, 'z:0'], ['y:1', true]])); -> 'x:1; z:0; y:1;'
 */
export const dataToCssStyles = dataToCssStylesImpl as unknown as Dispatched<
    typeof arrToCssStyles,
    typeof objToCssStyles
>;

/** Forwards `dataToCssStyles` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataToCssStylesImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(arrToCssStyles, objToCssStyles, data, rest);
}

/**
 * Filter data where callback returns true.
 *
 * A Map is walked in its insertion order, so a callback that counts its calls keeps the items PHP keeps.
 *
 * @param data - The data to filter
 * @param callback - The test function
 * @returns Filtered data, matching the delegate's own result
 *
 * @remarks JS-only: a list backing RENUMBERS, because a JS array cannot hold a sparse integer
 * key; the keys PHP preserves are observable on the object backing.
 *
 * @example
 *
 * dataWhere([1, 2, 3, 4], (value) => value > 2); -> [3, 4]
 * dataWhere({a: 1, b: 2, c: 3}, (value) => value > 1); -> {b: 2, c: 3}
 * dataWhere(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), () => ++calls <= 2); -> {2: 'c', 0: 'a'}
 */
export const dataWhere = dataWhereImpl as unknown as Dispatched<
    typeof arrWhere,
    typeof objWhere
>;

/** Forwards `dataWhere` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataWhereImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrWhere, objWhere, data, rest);
}

/**
 * Replace the data items with the given items.
 *
 * `replacerData` may be a list or an object on either backing. A list backing stays a list while the result's keys run
 * `0..n-1` in order; a string key, a gap or a Map adding `2` before `1` makes it an object, as PHP's result is keyed.
 * Not a delegate pair: `arr.replace` returns `TValue[]`, which drops a string key and fills a gap with `undefined`.
 *
 * @param data - The original data
 * @param replacerData - The items to replace with. `null`/`undefined` is a no-op.
 * @returns The replaced data, matching the delegate's own result
 *
 * @example
 *
 * dataReplace(['a', 'b'], new Map([[2, 'c'], [3, 'd']])); -> ['a', 'b', 'c', 'd']
 * dataReplace(['a', 'b'], new Map([[3, 'd'], [2, 'c']])); -> {0: 'a', 1: 'b', 2: 'c', 3: 'd'}
 */
export function dataReplace<TValue, TReplacer extends object = object>(
    data: readonly TValue[],
    replacerData: TReplacer | null | undefined,
): ListWhenIndexed<
    ReturnType<typeof objReplace<Record<string, TValue>, TReplacer>>
>;
export function dataReplace<TReplacer extends object = object>(
    data: ReadonlyMap<PropertyKey, unknown>,
    replacerData: TReplacer | null | undefined,
): ReturnType<typeof objReplace>;
export function dataReplace<
    TData extends object,
    TReplacer extends object = object,
>(
    data: TData,
    replacerData: TReplacer | null | undefined,
): ReturnType<typeof objReplace<TData, TReplacer>>;
export function dataReplace(
    data: unknown,
    replacerData: unknown,
): ReturnType<typeof objReplace>;
/* @__NO_SIDE_EFFECTS__ */
export function dataReplace<
    TValue,
    TKey extends PropertyKey = PropertyKey,
    TReplacerKey extends PropertyKey = PropertyKey,
>(
    data: DataItems<TValue, TKey> | unknown,
    replacerData: DataItems<TValue, TReplacerKey> | null | undefined | unknown,
): unknown {
    // A Map backing can become a record: array_replace keeps the same value for a key in any order, and the
    // result is a record either way.
    if (isKeyedData(data)) {
        return objReplace(toKeyedData<TKey, TValue>(data), replacerData);
    }

    const list = itemsByIndex(data);

    // array_replace keeps a list only while the replacer's keys extend it as 0..n-1 in order; otherwise it is keyed.
    return listWhenIndexed(objReplace(list, replacerData), list, replacerData);
}

/**
 * Recursively replace the data items with the given items recursively.
 *
 * `replacerData` may take either shape, and a list backing becomes an object for a keyed result, as for `dataReplace`.
 * Not a delegate pair for the same reason: `arr.replaceRecursive` returns `TValue[]`, which cannot hold PHP's keys.
 *
 * @param data - The original data
 * @param replacerData - The items to replace with. `null`/`undefined` is a no-op.
 * @returns The replaced data, matching the delegate's own result
 *
 * @example
 *
 * dataReplaceRecursive(['a'], new Map([[1, 'b'], [2, 'c']])); -> ['a', 'b', 'c']
 * dataReplaceRecursive(['a'], new Map([[2, 'c'], [1, 'b']])); -> {0: 'a', 1: 'b', 2: 'c'}
 */
export function dataReplaceRecursive<TValue, TReplacer extends object = object>(
    data: readonly TValue[],
    replacerData: TReplacer | null | undefined,
): ListWhenIndexed<
    ReturnType<typeof objReplaceRecursive<Record<string, TValue>, TReplacer>>
>;
export function dataReplaceRecursive<TReplacer extends object = object>(
    data: ReadonlyMap<PropertyKey, unknown>,
    replacerData: TReplacer | null | undefined,
): ReturnType<typeof objReplaceRecursive>;
export function dataReplaceRecursive<
    TData extends object,
    TReplacer extends object = object,
>(
    data: TData,
    replacerData: TReplacer | null | undefined,
): ReturnType<typeof objReplaceRecursive<TData, TReplacer>>;
export function dataReplaceRecursive(
    data: unknown,
    replacerData: unknown,
): ReturnType<typeof objReplaceRecursive>;
/* @__NO_SIDE_EFFECTS__ */
export function dataReplaceRecursive<
    TValue,
    TKey extends PropertyKey = PropertyKey,
>(
    data: DataItems<TValue, TKey> | unknown,
    replacerData: DataItems<TValue, TKey> | null | undefined | unknown,
): unknown {
    // A Map backing becomes a record, for the reason dataReplace gives.
    if (isKeyedData(data)) {
        return objReplaceRecursive(
            toKeyedData<TKey, TValue>(data),
            replacerData,
        );
    }

    const list = itemsByIndex(data);

    // As in dataReplace, a replacer key that leaves the keys other than 0..n-1 in order makes PHP's result keyed.
    return listWhenIndexed(
        objReplaceRecursive(list, replacerData),
        list,
        replacerData,
    );
}

/**
 * Filter data where callback returns false.
 *
 * A Map is walked in its insertion order, so a callback that counts its calls drops the items PHP drops.
 *
 * @param data - The data to filter
 * @param callback - The test function
 * @returns Filtered data (rejected items), matching the delegate's own result
 *
 * @remarks JS-only: the callback is REQUIRED — PHP's no-argument form drops every truthy value,
 * which no typed row expresses — and a list backing renumbers, since JS has no sparse key.
 *
 * @example
 *
 * dataReject([1, 2, 3, 4], (value) => value > 2); -> [1, 2]
 * dataReject({a: 1, b: 2, c: 3}, (value) => value > 1); -> {a: 1}
 * dataReject(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), () => ++calls <= 1); -> {0: 'a', 1: 'b'}
 */
export const dataReject = dataRejectImpl as unknown as Dispatched<
    typeof arrReject,
    typeof objReject
>;

/** Forwards `dataReject` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataRejectImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrReject, objReject, data, rest);
}

/**
 * Reverse the data items.
 *
 * A Map is reversed from its insertion order, so its values come out in the order PHP's reversed array holds them.
 *
 * @param data - The data to reverse
 * @returns Reversed data
 *
 * @remarks JS-only: PHP keeps each value on its original integer key; a JS object cannot hold
 * a descending integer order, so an integer-keyed backing is reversed AND renumbered.
 *
 * @example
 *
 * dataReverse([1, 2, 3]); -> [3, 2, 1]
 * dataReverse(new Map([[2, 'c'], [0, 'a'], [1, 'b']])); -> {0: 'b', 1: 'a', 2: 'c'}
 */
export const dataReverse = dataReverseImpl as unknown as Dispatched<
    typeof arrReverse,
    typeof objReverse
>;

/** Forwards `dataReverse` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataReverseImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrReverse, objReverse, data, rest);
}

/**
 * Pad data to the specified length with a value.
 *
 * A Map is read in its insertion order, so its integer keys are renumbered in that order and
 * each value lands on the key PHP's padded array gives it.
 *
 * @param data - The data to pad
 * @param size - The desired size; a fraction is dropped
 * @param value - The value to pad with
 * @returns Padded data
 * @throws TypeError when the size is NAN, infinite or outside PHP's int range, as array_pad() refuses it.
 * @throws Error when the size is past PHP's maximum array size, as array_pad()'s ValueError.
 *
 * @example
 *
 * dataPad([1, 2], 4, 0); -> [1, 2, 0, 0]
 * dataPad(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), 4, 'P'); -> {0: 'c', 1: 'a', 2: 'b', 3: 'P'}
 */
export const dataPad = dataPadImpl as unknown as Dispatched<
    typeof arrPad,
    typeof objPad
>;

/** Forwards `dataPad` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataPadImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrPad, objPad, data, rest);
}

/**
 * Partition data into two groups based on callback.
 *
 * A Map is walked in its insertion order, so a callback that counts its calls puts each item on PHP's side.
 *
 * @param data - The data to partition
 * @param callback - The test function
 * @returns Array with two groups: [passing, failing], matching the delegate's own result
 *
 * @remarks JS-only: a list backing RENUMBERS, because a JS array cannot hold a sparse integer
 * key; the keys PHP preserves are observable on the object backing.
 *
 * @example
 *
 * dataPartition([1, 2, 3, 4], (value) => value > 2); -> [[3, 4], [1, 2]]
 * dataPartition({a: 1, b: 2, c: 3}, (value) => value > 1); -> [{b: 2, c: 3}, {a: 1}]
 * dataPartition(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), () => ++calls <= 1); -> [{2: 'c'}, {0: 'a', 1: 'b'}]
 */
export const dataPartition = dataPartitionImpl as unknown as Dispatched<
    typeof arrPartition,
    typeof objPartition
>;

/** Forwards `dataPartition` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataPartitionImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(arrPartition, objPartition, data, rest);
}

/**
 * Filter out null values from data.
 *
 * Of the Map keys PHP stores as one (`1` and `"1"`), only the last value is tested, so a `null` written last drops it.
 *
 * @param data - The data to filter
 * @returns Data with null values removed, matching the delegate's own result
 *
 * @remarks JS-only: PHP has one null, so the check matches `null` alone and an `undefined` value
 * survives; a list backing also renumbers, since a JS array has no sparse integer key.
 *
 * @example
 *
 * dataWhereNotNull([1, null, 2, null, 3]); -> [1, 2, 3]
 * dataWhereNotNull({a: 1, b: null, c: 2}); -> {a: 1, c: 2}
 * dataWhereNotNull(new Map([[1, 'a'], ['x', 'm'], ['1', null]])); -> {x: 'm'}
 */
export const dataWhereNotNull = dataWhereNotNullImpl as unknown as Dispatched<
    typeof arrWhereNotNull,
    typeof objWhereNotNull
>;

/** Forwards `dataWhereNotNull` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataWhereNotNullImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(arrWhereNotNull, objWhereNotNull, data, rest);
}

/**
 * Get all values from data (array or object).
 *
 * A Map's values come back in its insertion order, the order `array_values` lists them in.
 *
 * @param data - The data to get values from
 * @returns Array of all values, matching the delegate's own result
 *
 * @example
 *
 * dataValues([1, 2, 3]); -> [1, 2, 3]
 * dataValues({a: 1, b: 2, c: 3}); -> [1, 2, 3]
 * dataValues(new Map([[2, 'c'], [0, 'a'], [1, 'b']])); -> ['c', 'a', 'b']
 */
export const dataValues = dataValuesImpl as unknown as Dispatched<
    typeof arrValues,
    typeof objValues
>;

/** Forwards `dataValues` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataValuesImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrValues, objValues, data, rest);
}

/**
 * Get all keys from data (array or object).
 *
 * A Map's keys come back in its insertion order, each the key PHP stores for it, where a
 * record would list its integer keys ascending.
 *
 * @param data - The data to get keys from
 * @returns Array of all keys, matching the delegate's own result
 *
 * @example
 *
 * dataKeys([1, 2, 3]); -> [0, 1, 2]
 * dataKeys({a: 1, b: 2, c: 3}); -> ['a', 'b', 'c']
 * dataKeys(new Map([[2, 'c'], [0, 'a'], [1, 'b']])); -> [2, 0, 1]
 */
export const dataKeys = dataKeysImpl as unknown as Dispatched<
    typeof arrKeys,
    typeof objKeys
>;

/** Forwards `dataKeys` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataKeysImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrKeys, objKeys, data, rest);
}

/**
 * Filter data using a callback function.
 *
 * A Map is walked in its insertion order, so a callback that counts its calls keeps the items PHP keeps.
 *
 * @param data - The data to filter
 * @param callback - The callback function to test each value
 * @returns Filtered data, matching the delegate's own result
 *
 * @example
 *
 * dataFilter([1, 2, 3, 4], (value) => value > 2); -> [3, 4]
 * dataFilter({a: 1, b: 2, c: 3, d: 4}, (value) => value > 2); -> {c: 3, d: 4}
 * dataFilter(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), () => ++calls <= 2); -> {2: 'c', 0: 'a'}
 */
export const dataFilter = dataFilterImpl as unknown as Dispatched<
    typeof arrFilter,
    typeof objFilter
>;

/** Forwards `dataFilter` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataFilterImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrFilter, objFilter, data, rest);
}

/**
 * Transform data using a callback function.
 *
 * A Map is walked in its insertion order, so the callback sees its items in PHP's order.
 *
 * @param data - The data to map
 * @param callback - The callback function to transform each value
 * @returns Transformed data, matching the delegate's own result
 *
 * @example
 *
 * dataMap([1, 2, 3], (value) => value * 2); -> [2, 4, 6]
 * dataMap({a: 1, b: 2}, (value) => value * 2); -> {a: 2, b: 4}
 * dataMap(new Map([[2, 'c'], [0, 'a']]), (value) => value + ++calls); -> {2: 'c1', 0: 'a2'}
 */
export const dataMap = dataMapImpl as unknown as Dispatched<
    typeof arrMap,
    typeof objMap
>;

/** Forwards `dataMap` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataMapImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrMap, objMap, data, rest);
}

/**
 * Get the first value from data that passes a test.
 *
 * A Map is read in its insertion order, and the keys PHP stores as one (`1` and `"1"`) are one item, the last value.
 *
 * @param data - The data to search
 * @param callback - The callback function to test each value
 * @param defaultValue - The default value to return if no match found
 * @returns The first matching value or default value
 *
 * @remarks A Map backing widens the callback's value parameter to `unknown`.
 *
 * @example
 *
 * dataFirst([1, 2, 3, 4], (value) => value > 2); -> 3
 * dataFirst({a: 1, b: 2, c: 3}, (value) => value > 1); -> 2
 * dataFirst(new Map([['a', 1], ['b', 2]])); -> 1
 * dataFirst(new Map([[2, 'c'], [0, 'a'], [1, 'b']])); -> 'c'
 * dataFirst(new Map([[1, 'a'], ['1', 'b']])); -> 'b'
 */
// A Set or generator reaches `arrFirst` UNREAD via `streamPositionalData`, and `arrFirst` stops at the first match,
// so an endless generator answers with or without a callback.
export const dataFirst = dataFirstImpl as unknown as Dispatched<
    typeof arrFirst,
    typeof objFirst
>;

/** Forwards `dataFirst` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataFirstImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrFirst, objFirst, data, rest, streamPositionalData);
}

/**
 * Get the last value from data that passes a test.
 *
 * A Map is read in its insertion order, and a `"1"` after a `1` changes that item's value but not its place.
 *
 * @param data - The data to search
 * @param callback - The callback function to test each value
 * @param defaultValue - The default value to return if no match found
 * @returns The last matching value or default value
 *
 * @remarks A Map backing widens the callback's value parameter to `unknown`.
 *
 * @example
 *
 * dataLast([1, 2, 3, 4], (value) => value < 4); -> 3
 * dataLast({a: 1, b: 2, c: 3}, (value) => value > 1); -> 3
 * dataLast(new Map([['a', 1], ['b', 2]])); -> 2
 * dataLast(new Map([[2, 'c'], [0, 'a'], [1, 'b']])); -> 'b'
 * dataLast(new Map([[1, 'a'], [0, 'z'], ['1', 'b']])); -> 'z'
 */
// A Set or generator reaches `arrLast` UNREAD via `streamPositionalData`, but `last` has to walk to
// the end whatever it is handed, so the backing must still be finite.
export const dataLast = dataLastImpl as unknown as Dispatched<
    typeof arrLast,
    typeof objLast
>;

/** Forwards `dataLast` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataLastImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrLast, objLast, data, rest, streamPositionalData);
}

/**
 * Determine if data contains a value.
 *
 * A Map is read in its insertion order, so a callback is handed its keys in the order PHP
 * walks the array, and the keys PHP stores as one (`1` and `"1"`) hold only the last value.
 *
 * @param data - The data to search
 * @param value - The value to search for or callback function
 * @returns True if the value exists, false otherwise
 * @throws InvalidArgumentException when `{first}` or `{last}` meets a scalar or a null that is not an instance's field.
 *
 * @example
 *
 * dataContains([1, 2, 3], 2); -> true
 * dataContains({a: 1, b: 2}, (value) => value > 1); -> true
 * dataContains(new Map([[2, null], [0, 'a']]), () => true, true); -> true (a match holding null counts)
 * dataContains(new Map([[1, 'a'], ['1', 'b']]), 'a'); -> false
 */
export const dataContains = dataContainsImpl as unknown as Dispatched<
    typeof arrContains,
    typeof objContains
>;

/** Forwards `dataContains` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataContainsImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrContains, objContains, data, rest);
}

/**
 * Determine if data contains a value, using strict comparison.
 *
 * A Map is read in its insertion order, so a callback is handed its keys in the order PHP
 * walks the array, and the keys PHP stores as one (`1` and `"1"`) hold only the last value.
 *
 * @param data - The data to search
 * @param key - The value to search for, a callback, or the dot path to compare when `value` is given; the path
 * reads `*`, `{first}` and `{last}`, as PHP's `data_get` does
 * @param value - The value the path must strictly equal
 * @returns True if a match is found, false otherwise
 * @throws InvalidArgumentException when `{first}` or `{last}` meets a scalar or a null that is not an instance's field.
 *
 * @example
 *
 * dataContainsStrict([1, 3, 5, '02'], '02'); -> true
 * dataContainsStrict([1, 3, 5, '02'], 2); -> false
 * dataContainsStrict({ a: 1, b: null }, (value) => value === null); -> true
 * dataContainsStrict([{ tags: ['a', 'b'] }], 'tags', ['a', 'b']); -> true
 * dataContainsStrict([{ user: { id: 2 } }], 'user.id', 2); -> true
 */
export const dataContainsStrict =
    dataContainsStrictImpl as unknown as Dispatched<
        typeof arrContainsStrict,
        typeof objContainsStrict
    >;

/** Forwards `dataContainsStrict` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataContainsStrictImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(arrContainsStrict, objContainsStrict, data, rest);
}

/**
 * Get the differences between data collections.
 *
 * Both backings normalize `other` through `arrayableValues`, so a mismatched
 * shape, a scalar, and `null`/`undefined` are all defined behaviour rather than
 * an error.
 *
 * @param data - The source data
 * @param other - The data to compare against
 * @returns Data with differences, preserving structure
 *
 * @example
 *
 * dataDiff([1, 2, 3, 4], [2, 4]); -> [1, 3]
 */
export const dataDiff = dataDiffImpl as unknown as Dispatched<
    typeof arrDiff,
    typeof objDiff
>;

/** Forwards `dataDiff` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataDiffImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(
        arrDiff,
        objDiff,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Get the items whose key and value are not both present in the given other data.
 *
 * Unlike `dataDiff`, this doesn't normalize `other` through `arrayableValues` —
 * a key on `other` with a different value is what keeps the item, so `other`'s
 * own keys matter here, not just its values.
 *
 * @param data - The source data
 * @param other - The data to compare against
 * @returns Data with differences, preserving structure
 *
 * @example
 *
 * dataDiffAssoc({a: 1, b: 2, c: 3}, {b: 2}); -> {a: 1, c: 3}
 */
export const dataDiffAssoc = dataDiffAssocImpl as unknown as Dispatched<
    typeof arrDiffAssoc,
    typeof objDiffAssoc
>;

/** Forwards `dataDiffAssoc` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataDiffAssocImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(
        arrDiffAssoc,
        objDiffAssoc,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Get the items whose keys are not present in the given other data.
 *
 * `other` is read by its own keys, so a list holds its indexes and never its `length`. A list's survivors renumber.
 *
 * @param data - The source data
 * @param other - The data whose keys to diff against
 * @returns Data holding the items whose key `other` lacks, matching the delegate's own result
 *
 * @example
 *
 * dataDiffKeys({id: 1, first_word: 'Hello'}, {id: 123, foo_bar: 'Hello'}); -> {first_word: 'Hello'}
 * dataDiffKeys([1, 2, 3], [9, 9]); -> [3]
 */
export const dataDiffKeys = dataDiffKeysImpl as unknown as Dispatched<
    typeof arrDiffKeys,
    typeof objDiffKeys
>;

/** Forwards `dataDiffKeys` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataDiffKeysImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(
        arrDiffKeys,
        objDiffKeys,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Get the items whose value is not present in the given other data, comparing with the callback.
 *
 * The callback reports whether two values are equal. A list's survivors renumber.
 *
 * @param data - The source data
 * @param other - The data to diff against
 * @param callback - Function that reports whether a value of `data` equals a value of `other`
 * @returns Data holding the items no value of `other` equals, matching the delegate's own result
 *
 * @example
 *
 * const strcasecmp = (a: unknown, b: unknown) => String(a).toLowerCase() === String(b).toLowerCase();
 * dataDiffUsing(['green', 'brown', 'blue'], ['GREEN', 'yellow'], strcasecmp); -> ['brown', 'blue']
 */
export const dataDiffUsing = dataDiffUsingImpl as unknown as Dispatched<
    typeof arrDiffUsing,
    typeof objDiffUsing
>;

/** Forwards `dataDiffUsing` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataDiffUsingImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(
        arrDiffUsing,
        objDiffUsing,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Diff data with the given other data using a callback for key comparison.
 * Compares keys using the callback and values using PHP's `(string)` cast rule.
 * A list's keys are its indices, so `other` is read through `arrayableItems` on
 * both backings and a list's survivors are reindexed.
 *
 * @param data - The data to diff
 * @param other - The data to diff against
 * @param callback - Function to compare keys (returns true if keys match)
 * @returns Diff result maintaining appropriate structure
 *
 * @example
 *
 * const strcasecmp = (a: unknown, b: unknown) => String(a).toLowerCase() === String(b).toLowerCase();
 * dataDiffAssocUsing({a: 'green', b: 'brown'}, {A: 'green', c: 'blue'}, strcasecmp); -> {b: 'brown'}
 */
export const dataDiffAssocUsing =
    dataDiffAssocUsingImpl as unknown as Dispatched<
        typeof arrDiffAssocUsing,
        typeof objDiffAssocUsing
    >;

/** Forwards `dataDiffAssocUsing` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataDiffAssocUsingImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(
        arrDiffAssocUsing,
        objDiffAssocUsing,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Diff data keys with the given other data using a callback for key comparison only.
 * Compares keys using the callback and ignores values completely.
 * A list's keys are its indices, so `other` is read through `arrayableItems` on
 * both backings and a list's survivors are reindexed.
 *
 * @param data - The data to diff
 * @param other - The data to diff against
 * @param callback - Function to compare keys (returns true if keys match)
 * @returns Diff result maintaining appropriate structure
 *
 * @example
 *
 * const strcasecmp = (a: unknown, b: unknown) => String(a).toLowerCase() === String(b).toLowerCase();
 * dataDiffKeysUsing({id: 1, first_word: 'Hello'}, {ID: 123, foo_bar: 'Hello'}, strcasecmp); -> {first_word: 'Hello'}
 */
export const dataDiffKeysUsing = dataDiffKeysUsingImpl as unknown as Dispatched<
    typeof arrDiffKeysUsing,
    typeof objDiffKeysUsing
>;

/** Forwards `dataDiffKeysUsing` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataDiffKeysUsingImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(
        arrDiffKeysUsing,
        objDiffKeysUsing,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Pluck values from data by a key path.
 *
 * A Map is walked in its insertion order, so the list and both callbacks follow PHP's order, and of two items that
 * resolve to one key the last is kept. A keyed result is still a plain object, whose integer keys list ascending.
 *
 * @param data - The data to pluck from
 * @param value - The key path to pluck
 * @param key - Optional key path to use as keys in result
 * @returns Plucked values maintaining appropriate structure
 * @throws InvalidArgumentException when `{first}` or `{last}` meets a scalar or a null that is not an instance's field.
 *
 * @example
 *
 * dataPluck([{name: 'John'}, {name: 'Jane'}], 'name'); -> ['John', 'Jane']
 * dataPluck({a: {name: 'John'}, b: {name: 'Jane'}}, 'name'); -> ['John', 'Jane']
 * dataPluck(new Map([[2, {n: 'c'}], [0, {n: 'a'}], [1, {n: 'b'}]]), 'n'); -> ['c', 'a', 'b']
 */
export const dataPluck = dataPluckImpl as unknown as Dispatched<
    typeof arrPluck,
    typeof objPluck
>;

/** Forwards `dataPluck` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataPluckImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(arrPluck, objPluck, data, rest);
}

/**
 * Get and remove the last N items from the data, mutating it in place.
 *
 * A count above one returns the items in reverse order. A Map is popped from the end of its insertion order.
 *
 * @sideEffects mutates - Removes the popped items from a given array or record.
 * @param data - The data to pop from. Mutated in place for an array or record backing; a Map, Set
 * or generator backing is copied first, so the write lands on the copy and is discarded.
 * @param count - The number of items to pop; a fraction is dropped, and NAN pops every item
 * @returns The popped item(s), or null if the source had nothing to pop.
 * @throws Error for a fraction between 1 and 2 that the items do not cap, as PHP's range() throws its ValueError.
 *
 * @example
 *
 * dataPop([1, 2, 3]); -> 3
 * dataPop(new Map([[2, 'c'], [0, 'a'], [1, 'b']]), 2); -> ['b', 'a'], the Map left as it was
 */
export const dataPop = dataPopImpl as unknown as Dispatched<
    typeof arrPop,
    typeof objPop
>;

/** Forwards `dataPop` to its delegate. */
function dataPopImpl(data: unknown, ...rest: readonly unknown[]): unknown {
    return forwardData(
        arrPop,
        objPop,
        data,
        rest,
        toPositionalBacking,
        copyKeyedData,
    );
}

/**
 * Intersect the data with the given items.
 *
 * Like `dataDiff`, both backings normalize `other` through `arrayableValues`,
 * so a mismatched shape, a scalar and `null`/`undefined` are all defined
 * behaviour — `array_intersect` compares by value only. The key-aware
 * `intersectAssoc*`/`intersectByKeys` siblings still require matching shapes.
 *
 * @param data - The original data
 * @param items - The items to intersect with
 * @param callable - Optional comparison function
 * @returns The intersected data
 */
export const dataIntersect = dataIntersectImpl as unknown as Dispatched<
    typeof arrIntersect,
    typeof objIntersect
>;

/** Forwards `dataIntersect` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataIntersectImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(
        arrIntersect,
        objIntersect,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Intersect the data with the given items, comparing values with the callback.
 *
 * The callback reports whether two values are equal.
 *
 * @param data - The original data
 * @param items - The items to intersect with
 * @param callback - Function that reports whether a value of `data` equals a value of `items`
 * @returns Data holding the items some value of `items` equals, matching the delegate's own result
 *
 * @example
 *
 * const strcasecmp = (a: unknown, b: unknown) => String(a).toLowerCase() === String(b).toLowerCase();
 * dataIntersectUsing({a: 'green', b: 'brown'}, {A: 'GREEN'}, strcasecmp); -> {a: 'green'}
 */
export const dataIntersectUsing =
    dataIntersectUsingImpl as unknown as Dispatched<
        typeof arrIntersectUsing,
        typeof objIntersectUsing
    >;

/** Forwards `dataIntersectUsing` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataIntersectUsingImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(
        arrIntersectUsing,
        objIntersectUsing,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Intersect the data with the given items with additional key check.
 * Returns items where both the key AND value match.
 *
 * `data`'s backing picks the helper, and `other` may be a list or an object on either backing,
 * as `array_intersect_assoc` takes any two arrays. A `null`/`undefined` `other` is treated as empty.
 *
 * @param data - The original data
 * @param items - The items to intersect with
 * @returns The intersected data
 *
 * @example
 *
 * dataIntersectAssoc({a: 'green', b: 'brown'}, {a: 'green', b: 'yellow'}); -> {a: 'green'}
 * dataIntersectAssoc([1, 2, 3], [2, 3, 4]); -> []
 */
export const dataIntersectAssoc =
    dataIntersectAssocImpl as unknown as Dispatched<
        typeof arrIntersectAssoc,
        typeof objIntersectAssoc
    >;

/** Forwards `dataIntersectAssoc` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataIntersectAssocImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(
        arrIntersectAssoc,
        objIntersectAssoc,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Intersect the data with the given items with additional key check, using the callback.
 * The callback is used to compare keys, while values are compared by PHP's `(string)` cast rule.
 * `other` may be a list or an object on either backing.
 *
 * @param data - The original data
 * @param items - The items to intersect with
 * @param callback - The callback function to compare keys (returns true if keys match)
 * @returns The intersected data
 *
 * @example
 *
 * const strcasecmpKeys = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
 * dataIntersectAssocUsing({a: 'green', b: 'brown'}, {A: 'GREEN', B: 'brown'}, strcasecmpKeys); -> {b: 'brown'}
 */
export const dataIntersectAssocUsing =
    dataIntersectAssocUsingImpl as unknown as Dispatched<
        typeof arrIntersectAssocUsing,
        typeof objIntersectAssocUsing
    >;

/** Forwards `dataIntersectAssocUsing` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataIntersectAssocUsingImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(
        arrIntersectAssocUsing,
        objIntersectAssocUsing,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}

/**
 * Intersect the data with the given items by key.
 * `other` may be a list or an object on either backing, as `array_intersect_key` takes any two arrays.
 *
 * @param data - The original data
 * @param items - The items to intersect with
 * @returns The intersected data
 */
export const dataIntersectByKeys =
    dataIntersectByKeysImpl as unknown as Dispatched<
        typeof arrIntersectByKeys,
        typeof objIntersectByKeys
    >;

/** Forwards `dataIntersectByKeys` to its delegate. */
/* @__NO_SIDE_EFFECTS__ */
function dataIntersectByKeysImpl(
    data: unknown,
    ...rest: readonly unknown[]
): unknown {
    return forwardData(
        arrIntersectByKeys,
        objIntersectByKeys,
        data,
        rest,
        toPositionalBacking,
        toKeyedData,
    );
}
