/**
 * The rows for the operators of `where()`, which `@tolki/utils` and `@tolki/collection` answer alike. This file matches
 * neither Vitest include pattern, so it is never collected as a test.
 */

import { listOf } from "../../arr/__tests__/missing-index-rows.js";

/** An object without a text, as PHP's stdClass. */
class Textless {}

/** What each operator is asked about: the items, and the value they are compared with. */
export type OperatorRow = [
    label: string,
    spelling: string,
    items: unknown[],
    value: unknown,
];

const scalars = [5, "x", null, () => 1];
const others = [NaN, 5, new Textless()];

const items = [{ a: 1 }, [1, 2], [], ...scalars];
const uncomparable = [{ a: 1 }, { b: 1 }, [], ...others];
const missingIndex = [listOf({ 1: 1 }), [null, 1]];

// JS-only: a Map and a Set stand for the same arrays as the plain objects and the lists.
const itemMaps = [new Map([["a", 1]]), new Set([1, 2]), new Map(), ...scalars];
const uncomparableMaps = [
    new Map([["a", 1]]),
    new Map([["b", 1]]),
    new Set(),
    ...others,
];

// docs/php-parity/Collection/loose-equality.json, each row under its label
export const operatorRows: OperatorRow[] = [
    ["where-operators-array", "objects", items, { a: 1 }],
    ["where-operators-array", "Maps", itemMaps, new Map([["a", 1]])],
    ["where-operators-5", "objects", items, 5],
    ["where-operators-5", "Maps", itemMaps, 5],
    ["where-operators-uncomparable-array", "objects", uncomparable, { a: 1 }],
    [
        "where-operators-uncomparable-array",
        "Maps",
        uncomparableMaps,
        new Map([["a", 1]]),
    ],
    [
        "where-operators-uncomparable-array-swapped",
        "objects",
        uncomparable,
        { b: 1 },
    ],
    [
        "where-operators-uncomparable-array-swapped",
        "Maps",
        uncomparableMaps,
        new Map([["b", 1]]),
    ],
    // Without Maps, as the row holds === too, which equates a Map with itself only.
    ["where-operators-missing-index", "lists", missingIndex, listOf({ 1: 1 })],
    ["where-operators-null", "lists", missingIndex, [null, 1]],
    ["where-operators-NAN", "objects", uncomparable, NaN],
    ["where-operators-NAN", "Maps", uncomparableMaps, NaN],
];
