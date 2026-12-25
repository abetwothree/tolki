import * as Arr from "@tolki/arr";
import * as Data from "@tolki/data";
import * as Obj from "@tolki/obj";
import { describe, expectTypeOf, it } from "vitest";

import {
    abc,
    box,
    nestedRecord,
    numberList,
    numberMap,
    opaque,
    readonlyNumberList,
    settings,
    unionItems,
} from "./fixtures.js";

/** A record whose value is a list, so push has something to append to. */
const listValued = { a: [1, 2] };

/** Not a fixture: the Set keeps its own type here, since the point is that a row takes one. */
const numberSet = new Set([7, 8]);

/** The nested read-only backing no `dataAdd` row claims, since none takes a read-only list. */
const deepReadonlyList: readonly (string | readonly string[])[] = [
    "products",
    ["desk"],
];

describe("data writes type tests", () => {
    describe("dataSet", () => {
        it("matches arr.set for a list", () => {
            expectTypeOf(Data.dataSet(numberList, 0, 9)).toEqualTypeOf(
                Arr.set(numberList, 0, 9),
            );
        });

        it("matches obj.set for a record", () => {
            expectTypeOf(Data.dataSet(abc, "a", 9)).toEqualTypeOf(
                Obj.set(abc, "a", 9),
            );
        });

        it("matches each backing for a dot path", () => {
            expectTypeOf(Data.dataSet(nestedRecord, "a.x", 9)).toEqualTypeOf(
                Obj.set(nestedRecord, "a.x", 9),
            );
        });

        it("matches obj.set for a dot path through a Map", () => {
            // docs/php-parity/Arr/set.json, "set-nested-append-keeps-key-order": the Map stands for the nested array.
            const nested = { m: new Map<string, number>() };

            expectTypeOf(Data.dataSet(nested, "m.n", 1)).toEqualTypeOf(
                Obj.set(nested, "m.n", 1),
            );
            expectTypeOf(Data.dataSet(nested, "m.n", 1)).toEqualTypeOf<{
                m: Map<string | number, number>;
            }>();
        });

        it("matches obj.set for a null key", () => {
            // The old hand-written row typed this as DataItems; obj answers the value
            // itself, because PHP's `$data[null] = $v` replaces the whole array.

            expectTypeOf(Data.dataSet(abc, null, 9)).toEqualTypeOf(
                Obj.set(abc, null, 9),
            );
            expectTypeOf(Data.dataSet(numberList, null, 9)).toEqualTypeOf(
                Arr.set(numberList, null, 9),
            );
        });
    });

    describe("dataAdd", () => {
        it("matches arr.add for a list", () => {
            expectTypeOf(Data.dataAdd(numberList, 3, 9)).toEqualTypeOf(
                Arr.add(numberList, 3, 9),
            );
        });

        it("matches obj.add for a record", () => {
            expectTypeOf(Data.dataAdd(abc, "d", 9)).toEqualTypeOf(
                Obj.add(abc, "d", 9),
            );
        });

        it("matches obj.add for a Set, whose type does not follow its runtime", () => {
            // Observed: dispatch materializes the Set and arr.add answers [7, 8], while
            // obj.add answers {"0": 9}. Typed from obj here, as every sibling is; Part B owns it.
            expectTypeOf(Data.dataAdd(numberSet, 0, 9)).toEqualTypeOf(
                Obj.add(numberSet, 0, 9),
            );
            expectTypeOf(Data.dataAdd(numberSet, 0, 9)).not.toEqualTypeOf(
                Arr.add([...numberSet], 0, 9),
            );
        });

        it("matches obj's widest row for a scalar, string or nullish backing", () => {
            // The delegate that runs is arr.add, on the wrapped backing, but arr.add takes
            // no such input, so the row answers obj's widest — as the Map row does.
            const widest = Obj.add(opaque, "b", 9);
            expectTypeOf(Data.dataAdd("abc", "b", 9)).toEqualTypeOf(widest);
            expectTypeOf(Data.dataAdd(7, "b", 9)).toEqualTypeOf(widest);
            expectTypeOf(Data.dataAdd(true, "b", 9)).toEqualTypeOf(widest);
            expectTypeOf(Data.dataAdd(null, "b", 9)).toEqualTypeOf(widest);
            expectTypeOf(Data.dataAdd(undefined, "b", 9)).toEqualTypeOf(widest);
        });

        it("matches arr.add for a read-only list", () => {
            // `arr.add` copies along the written path rather than writing through, so a
            // read-only list is safe to accept; nothing in the overloads rejects one.
            expectTypeOf(Data.dataAdd(readonlyNumberList, 3, 9)).toEqualTypeOf(
                Arr.add(readonlyNumberList, 3, 9),
            );
            expectTypeOf(
                Data.dataAdd(deepReadonlyList, "1.1", 200),
            ).toEqualTypeOf(Arr.add(deepReadonlyList, "1.1", 200));
        });

        it("rejects a backing the compiler has not narrowed", () => {
            // Still turned away: no typed row can claim `unknown`, and the read-only rows
            // above no longer depend on that staying true.
            // @ts-expect-error an unnarrowed backing matches no row
            Data.dataAdd(opaque, "b", 9);
        });
    });

    describe("dataPush", () => {
        it("matches arr.push for a list", () => {
            expectTypeOf(Data.dataPush(numberList, null, 9)).toEqualTypeOf(
                Arr.push(numberList, null, 9),
            );
        });

        it("matches obj.push for a record", () => {
            expectTypeOf(Data.dataPush(listValued, "a", 3)).toEqualTypeOf(
                Obj.push(listValued, "a", 3),
            );
        });

        it("matches each backing for several values at once", () => {
            expectTypeOf(Data.dataPush(numberList, null, 9, 10)).toEqualTypeOf(
                Arr.push(numberList, null, 9, 10),
            );
            expectTypeOf(Data.dataPush(listValued, "a", 3, 4)).toEqualTypeOf(
                Obj.push(listValued, "a", 3, 4),
            );
        });
    });

    describe("dataPrepend", () => {
        it("matches arr.prepend for a list", () => {
            expectTypeOf(Data.dataPrepend(numberList, 9)).toEqualTypeOf(
                Arr.prepend(numberList, 9),
            );
        });

        it("widens a list's element type by a value of another type, as arr.prepend does", () => {
            // Hoisted: written inline, the delegate infers its value from toEqualTypeOf's Mismatch parameter instead.
            const widened = Arr.prepend(numberList, "a");
            expectTypeOf(Data.dataPrepend(numberList, "a")).toEqualTypeOf(
                widened,
            );
            const prepended = Data.dataPrepend(numberList, "a");
            expectTypeOf(prepended).toEqualTypeOf<(number | string)[]>();
            // @ts-expect-error - the list's own numbers stay among its items
            expectTypeOf(prepended).toEqualTypeOf<string[]>();
        });

        it("matches arr.prepend for a list given a key, which makes it keyed unless the key is 0", () => {
            // docs/php-parity/Arr/prepend.json, "prepend-list-with-key". Hoisted: written inline,
            // the delegate infers its value and key from toEqualTypeOf's Mismatch parameter instead.
            const keyed = Arr.prepend(["b", "c"], "a", "k");
            expectTypeOf(Data.dataPrepend(["b", "c"], "a", "k")).toEqualTypeOf(
                keyed,
            );
            // Stated too: the pin above would still hold if both sides answered the same wrong shape.
            expectTypeOf(Data.dataPrepend(["b", "c"], "a", "k")).toEqualTypeOf<{
                [x: number]: string;
                k: string;
            }>();
            expectTypeOf(Data.dataPrepend(["b", "c"], "a", 0)).toEqualTypeOf<
                string[]
            >();
        });

        it("matches obj.prepend for a record", () => {
            expectTypeOf(Data.dataPrepend(abc, 9, "z")).toEqualTypeOf(
                Obj.prepend(abc, 9, "z"),
            );
            expectTypeOf(Data.dataPrepend(abc, 9)).toEqualTypeOf(
                Obj.prepend(abc, 9),
            );
            // Stated too: the pins above would still hold if both sides answered the same wrong record.
            expectTypeOf(Data.dataPrepend(abc, 9, "z")).toEqualTypeOf<{
                z: number;
                a: number;
                b: number;
                c: number;
            }>();
            expectTypeOf(Data.dataPrepend(abc, 9)).toEqualTypeOf<
                { a: number; b: number; c: number } & Record<number, number>
            >();
        });

        it("types a Map from obj's widest row", () => {
            // JS-only: PHP has no Map. As for every forwarded helper, dispatch types a Map from obj's widest row.
            const widest = Obj.prepend(opaque, 9);

            expectTypeOf(Data.dataPrepend(numberMap, 9)).toEqualTypeOf<
                typeof widest
            >();
            expectTypeOf(Data.dataPrepend(numberMap, "z", "k")).toEqualTypeOf<
                typeof widest
            >();
            expectTypeOf(Data.dataPrepend(numberMap, 9)).toEqualTypeOf<
                Record<string | number, unknown>
            >();
        });
    });

    describe("dataPull", () => {
        it("matches arr.pull for a list", () => {
            expectTypeOf(Data.dataPull(numberList, 0)).toEqualTypeOf(
                Arr.pull(numberList, 0),
            );
        });

        it("matches obj.pull for a record", () => {
            expectTypeOf(Data.dataPull(abc, "a")).toEqualTypeOf(
                Obj.pull(abc, "a"),
            );
        });

        it("matches each backing given a default", () => {
            // Hoisted for the same reason as dataGet's default row: written inline, the
            // delegate infers TDefault from toEqualTypeOf's Mismatch parameter instead.
            const listAnswer = Arr.pull(numberList, 9, "none");
            const recordAnswer = Obj.pull(abc, "z", "none");
            expectTypeOf(Data.dataPull(numberList, 9, "none")).toEqualTypeOf(
                listAnswer,
            );
            expectTypeOf(Data.dataPull(abc, "z", "none")).toEqualTypeOf(
                recordAnswer,
            );
        });

        it("names no type for a key that a caller's own type of object does not declare", () => {
            const named = <T extends { id: number }>(row: T) => {
                const name = Data.dataPull(row, "name").value;

                return name as string;
            };
            const size = <T extends { id: number }>(row: T): number => {
                const name = Data.dataPull(row, "name").value;

                return typeof name === "string" ? name.length : 0;
            };

            expectTypeOf(named({ id: 1 })).toEqualTypeOf<string>();
            expectTypeOf(size({ id: 1 })).toEqualTypeOf<number>();
            const wrong = <T extends { id: number }>(row: T): string =>
                // @ts-expect-error -- the object may hold anything there.
                Data.dataPull(row, "name").value;
            expectTypeOf(wrong).toBeFunction();
        });
    });

    describe("a read-only list backing", () => {
        it("takes a read-only list", () => {
            // dataAdd is absent on purpose: no row of its claims a read-only list, which is
            // a limit of the row shapes rather than a mutation risk (arr.add copies).
            expectTypeOf(Data.dataSet(readonlyNumberList, 0, 9)).toEqualTypeOf(
                Arr.set(readonlyNumberList, 0, 9),
            );
            expectTypeOf(
                Data.dataPush(readonlyNumberList, null, 9),
            ).toEqualTypeOf(Arr.push(readonlyNumberList, null, 9));
            expectTypeOf(Data.dataPull(readonlyNumberList, 0)).toEqualTypeOf(
                Arr.pull(readonlyNumberList, 0),
            );

            expectTypeOf(Data.dataPrepend(readonlyNumberList, 9)).toEqualTypeOf(
                Arr.prepend(readonlyNumberList, 9),
            );
        });
    });

    describe("the DataItems union, the package's own canonical input", () => {
        it("answers each converted write from obj", () => {
            expectTypeOf(Data.dataSet(unionItems, "a", 9)).toEqualTypeOf(
                Obj.set(unionItems, "a", 9),
            );
            expectTypeOf(Data.dataAdd(unionItems, "d", 9)).toEqualTypeOf(
                Obj.add(unionItems, "d", 9),
            );
            expectTypeOf(Data.dataPush(unionItems, null, 9)).toEqualTypeOf(
                Obj.push(unionItems, null, 9),
            );
            expectTypeOf(Data.dataPull(unionItems, "a")).toEqualTypeOf(
                Obj.pull(unionItems, "a"),
            );
        });
    });

    describe("Map backing agreement sweep, at the type level", () => {
        // JS-only: PHP has no Map. `dispatch`'s Map row stands in for what `toKeyedData`
        // does at runtime, and a conditional over an overloaded delegate resolves only its
        // last signature, so the answer is obj's widest row, not the record's exact one.

        it("types a Map on dataSet from obj's widest row", () => {
            // `dispatch`'s KeyedMapRow resolves objFn's widest overload, whose answer unions
            // a record with NullishKeyValue at an unresolved key, so the union widens to
            // unknown. The fix belongs in dispatch.ts's KeyedMapRow, not in obj.set.
            expectTypeOf(Data.dataSet(numberMap, "a", 9)).toEqualTypeOf<
                ReturnType<typeof Obj.set>
            >();
        });

        it("types a Map on dataAdd from obj's widest row", () => {
            const widest = Obj.add(opaque, "d", 9);
            expectTypeOf(Data.dataAdd(numberMap, "d", 9)).toEqualTypeOf<
                typeof widest
            >();
        });

        it("types a Map on dataPush from obj's widest row", () => {
            const widest = Obj.push(opaque, "a", 9);
            expectTypeOf(Data.dataPush(numberMap, "a", 9)).toEqualTypeOf<
                typeof widest
            >();
        });

        it("types a Map on dataPull from obj's widest row", () => {
            const widest = Obj.pull(opaque, "a");
            expectTypeOf(Data.dataPull(numberMap, "a")).toEqualTypeOf<
                typeof widest
            >();
        });
    });

    describe("inputs a Record<PropertyKey, unknown> constraint would reject", () => {
        it("accepts an interface-typed record", () => {
            expectTypeOf(Data.dataSet(settings, "a", 9)).toEqualTypeOf(
                Obj.set(settings, "a", 9),
            );
            expectTypeOf(Data.dataAdd(settings, "c", 9)).toEqualTypeOf(
                Obj.add(settings, "c", 9),
            );
            expectTypeOf(Data.dataPull(settings, "a")).toEqualTypeOf(
                Obj.pull(settings, "a"),
            );
        });

        it("accepts a class instance", () => {
            expectTypeOf(Data.dataSet(box, "a", 9)).toEqualTypeOf(
                Obj.set(box, "a", 9),
            );
            expectTypeOf(Data.dataPull(box, "a")).toEqualTypeOf(
                Obj.pull(box, "a"),
            );
        });
    });
});
