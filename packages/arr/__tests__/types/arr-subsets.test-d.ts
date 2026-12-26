import * as Arr from "@tolki/arr";
import { describe, expectTypeOf, it } from "vitest";

import {
    idObjects,
    nullableElements,
    numberGrid,
    readonlyNumbers,
    readonlyStrings,
    unionElements,
    unknownArray,
} from "./fixtures.js";

/** An interface-typed row: no implicit index signature, so a `Record` constraint rejects it. */
interface InterfaceRow {
    id: number;
    name: string;
}

/** A list of interface-typed rows, the shape the row constraint used to reject. */
const interfaceRows: InterfaceRow[] = [
    { id: 1, name: "Ada" },
    { id: 2, name: "Grace" },
];

declare const scalarUnion: string | number;
declare const nullableString: string | null;

describe("arr subsets type tests", () => {
    describe("only", () => {
        it("preserves string element type", () => {
            expectTypeOf(Arr.only(["a", "b", "c"], [0, 2])).toEqualTypeOf<
                string[]
            >();
        });

        it("preserves number element type", () => {
            expectTypeOf(Arr.only([1, 2, 3], [1])).toEqualTypeOf<number[]>();
        });

        it("preserves object element type", () => {
            expectTypeOf(Arr.only(idObjects, [0])).toEqualTypeOf<
                { id: number }[]
            >();
        });

        it("preserves nested array element type", () => {
            expectTypeOf(Arr.only(numberGrid, [0])).toEqualTypeOf<number[][]>();
        });

        it("preserves a union element type", () => {
            expectTypeOf(Arr.only(unionElements, [0])).toEqualTypeOf<
                (string | number)[]
            >();
        });

        it("accepts a readonly array", () => {
            expectTypeOf(Arr.only(readonlyStrings, [0])).toEqualTypeOf<
                string[]
            >();
        });

        it("rejects unknown data and returns unknown[] once narrowed", () => {
            // @ts-expect-error - arr's rows are array-shaped; bare `unknown` belongs to obj/data.
            Arr.only(unknownArray, [0]);
            expectTypeOf(
                Arr.only(unknownArray as unknown[], [0]),
            ).toEqualTypeOf<unknown[]>();
        });

        it("resolves to never[] for an empty array", () => {
            // Kept inline: the empty array is the value under test — no
            // fixture can stand in for "no elements" without losing the
            // point of the assertion.
            expectTypeOf(Arr.only([], [0])).toEqualTypeOf<never[]>();
        });
    });

    describe("onlyValues", () => {
        it("filters by a value array, preserving number element type", () => {
            // Kept inline: needs five elements so indices 3 and 4 both
            // exist — no shared fixture has five elements.
            expectTypeOf(Arr.onlyValues([1, 2, 3, 4, 5], [3, 4])).toEqualTypeOf<
                number[]
            >();
        });

        it("filters by a single value, preserving string element type", () => {
            expectTypeOf(Arr.onlyValues(["a", "b"], "a")).toEqualTypeOf<
                string[]
            >();
        });

        it("accepts a strict-comparison flag", () => {
            expectTypeOf(Arr.onlyValues([1, 2], [1], true)).toEqualTypeOf<
                number[]
            >();
        });

        it("preserves object element type", () => {
            expectTypeOf(Arr.onlyValues(idObjects, [{ id: 1 }])).toEqualTypeOf<
                { id: number }[]
            >();
        });

        it("accepts a readonly array for data", () => {
            expectTypeOf(Arr.onlyValues(readonlyStrings, ["a"])).toEqualTypeOf<
                string[]
            >();
        });

        it("preserves a nullable element type", () => {
            expectTypeOf(
                Arr.onlyValues(nullableElements, [null]),
            ).toEqualTypeOf<(string | null)[]>();
        });
    });

    describe("keys", () => {
        it("returns number[] for a number array", () => {
            expectTypeOf(Arr.keys([1, 2, 3])).toEqualTypeOf<number[]>();
        });

        it("returns number[] for a string array", () => {
            expectTypeOf(Arr.keys(["a"])).toEqualTypeOf<number[]>();
        });

        it("returns number[] for an empty array", () => {
            expectTypeOf(Arr.keys([])).toEqualTypeOf<number[]>();
        });

        it("rejects unknown data and returns number[] once narrowed", () => {
            // @ts-expect-error - arr's rows are array-shaped; bare `unknown` belongs to obj/data.
            Arr.keys(unknownArray);
            expectTypeOf(Arr.keys(unknownArray as unknown[])).toEqualTypeOf<
                number[]
            >();
        });
    });

    describe("values", () => {
        it("preserves number element type", () => {
            expectTypeOf(Arr.values([1, 2, 3])).toEqualTypeOf<number[]>();
        });

        it("preserves object element type", () => {
            expectTypeOf(Arr.values(idObjects)).toEqualTypeOf<
                { id: number }[]
            >();
        });

        it("preserves nested array element type", () => {
            expectTypeOf(Arr.values(numberGrid)).toEqualTypeOf<number[][]>();
        });

        it("accepts a readonly array", () => {
            expectTypeOf(Arr.values(readonlyStrings)).toEqualTypeOf<string[]>();
        });

        it("rejects unknown data and returns unknown[] once narrowed", () => {
            // @ts-expect-error - arr's rows are array-shaped; bare `unknown` belongs to obj/data.
            Arr.values(unknownArray);
            expectTypeOf(Arr.values(unknownArray as unknown[])).toEqualTypeOf<
                unknown[]
            >();
        });
    });

    describe("wrap", () => {
        it("wraps null into an empty tuple", () => {
            expectTypeOf(Arr.wrap(null)).toEqualTypeOf<[]>();
        });

        it("wraps a string into a one-tuple", () => {
            expectTypeOf(Arr.wrap("hello")).toEqualTypeOf<[string]>();
        });

        it("wraps a number into a one-tuple", () => {
            expectTypeOf(Arr.wrap(42)).toEqualTypeOf<[number]>();
        });

        it("passes an array through unchanged", () => {
            expectTypeOf(Arr.wrap(["a", "b"])).toEqualTypeOf<string[]>();
        });

        it("wraps an object into a one-tuple", () => {
            // Kept inline: wrap takes a single value, not an array of
            // values, so the array fixtures don't fit — this needs one
            // bare `{ id: number }` object.
            expectTypeOf(Arr.wrap({ id: 1 })).toEqualTypeOf<[{ id: number }]>();
        });

        it("wraps undefined into a one-tuple", () => {
            expectTypeOf(Arr.wrap(undefined)).toEqualTypeOf<[undefined]>();
        });

        it("passes a nested array through unchanged", () => {
            expectTypeOf(Arr.wrap(numberGrid)).toEqualTypeOf<number[][]>();
        });

        it("distributes over a union rather than holding it in one tuple", () => {
            // `[TValue]` once answered `[string | number]`, a tuple wrap can never
            // build — it holds exactly one member, so the answer is a union of one-tuples.
            expectTypeOf(Arr.wrap(scalarUnion)).toEqualTypeOf<
                [string] | [number]
            >();
        });

        it("distributes a nullable union member into its own one-tuple", () => {
            // The fallback row distributes; it does not re-run the dedicated null and array
            // rows per member, so a null member is still tupled rather than dropped.
            expectTypeOf(Arr.wrap(nullableString)).toEqualTypeOf<
                [string] | [null]
            >();
        });

        it("passes a readonly array through unchanged, rather than wrapping it as a single value", () => {
            // The readonly overload must sit above the scalar overload (which
            // would otherwise match any readonly array as a single value to
            // wrap in a one-tuple) — and it must return `readonly string[]`,
            // not `string[]`: wrap is the one Arr function that returns its
            // input array by reference, so a mutable return type would let
            // callers mutate a readonly array through the alias.
            expectTypeOf(Arr.wrap(readonlyStrings)).toEqualTypeOf<
                readonly string[]
            >();
        });
    });

    describe("flatten", () => {
        it("flattens a mutable 2D array by one level", () => {
            expectTypeOf(Arr.flatten(numberGrid)).toEqualTypeOf<number[]>();
        });

        it("flattens an array of readonly arrays, rather than leaving it un-flattened", () => {
            // Regression: without an `ArrayItems<ArrayItems<TValue>>`
            // overload, `[readonlyNumbers, readonlyNumbers]` only matched
            // the single-level `TValue[]` overload (with TValue inferred as
            // the inner `readonly number[]` itself), resolving to
            // `(readonly number[])[]` instead of the flattened `number[]`.
            expectTypeOf(
                Arr.flatten([readonlyNumbers, readonlyNumbers]),
            ).toEqualTypeOf<number[]>();
        });

        it("rejects unknown data and returns unknown[] once narrowed", () => {
            // @ts-expect-error - arr's rows are array-shaped; bare `unknown` belongs to obj/data.
            Arr.flatten(unknownArray);
            expectTypeOf(Arr.flatten(unknownArray as unknown[])).toEqualTypeOf<
                unknown[]
            >();
        });
    });

    describe("reverse", () => {
        it("preserves number element type", () => {
            expectTypeOf(Arr.reverse([1, 2, 3])).toEqualTypeOf<number[]>();
        });

        it("preserves string element type", () => {
            expectTypeOf(Arr.reverse(["a"])).toEqualTypeOf<string[]>();
        });

        it("preserves object element type", () => {
            expectTypeOf(Arr.reverse(idObjects)).toEqualTypeOf<
                { id: number }[]
            >();
        });

        it("accepts a readonly array", () => {
            expectTypeOf(Arr.reverse(readonlyNumbers)).toEqualTypeOf<
                number[]
            >();
        });

        it("rejects unknown data and returns unknown[] once narrowed", () => {
            // @ts-expect-error - arr's rows are array-shaped; bare `unknown` belongs to obj/data.
            Arr.reverse(unknownArray);
            expectTypeOf(Arr.reverse(unknownArray as unknown[])).toEqualTypeOf<
                unknown[]
            >();
        });
    });

    describe("shuffle", () => {
        it("preserves number element type", () => {
            expectTypeOf(Arr.shuffle([1, 2, 3])).toEqualTypeOf<number[]>();
        });

        it("preserves string element type", () => {
            expectTypeOf(Arr.shuffle(["a"])).toEqualTypeOf<string[]>();
        });

        it("preserves object element type", () => {
            expectTypeOf(Arr.shuffle(idObjects)).toEqualTypeOf<
                { id: number }[]
            >();
        });

        it("accepts a readonly array", () => {
            expectTypeOf(Arr.shuffle(readonlyStrings)).toEqualTypeOf<
                string[]
            >();
        });

        it("rejects unknown data and returns unknown[] once narrowed", () => {
            // @ts-expect-error - arr's rows are array-shaped; bare `unknown` belongs to obj/data.
            Arr.shuffle(unknownArray);
            expectTypeOf(Arr.shuffle(unknownArray as unknown[])).toEqualTypeOf<
                unknown[]
            >();
        });
    });

    describe("random", () => {
        it("returns TValue | null without a count", () => {
            expectTypeOf(Arr.random([1, 2, 3])).toEqualTypeOf<number | null>();
        });

        it("returns TValue[] with a count", () => {
            expectTypeOf(Arr.random([1, 2, 3], 2)).toEqualTypeOf<number[]>();
        });

        it("returns a keyed Record when preserveKeys is true", () => {
            expectTypeOf(Arr.random(["a", "b"], 2, true)).toEqualTypeOf<
                Record<number, string>
            >();
        });

        it("returns TValue[] when preserveKeys is explicitly false", () => {
            expectTypeOf(Arr.random(["a", "b"], 2, false)).toEqualTypeOf<
                string[]
            >();
        });

        it("preserves object element type", () => {
            expectTypeOf(Arr.random(idObjects)).toEqualTypeOf<{
                id: number;
            } | null>();
        });

        it("accepts a readonly array", () => {
            expectTypeOf(Arr.random(readonlyNumbers)).toEqualTypeOf<
                number | null
            >();
        });
    });

    describe("sole", () => {
        it("returns the element type for a single-item array", () => {
            expectTypeOf(Arr.sole([42])).toEqualTypeOf<number>();
        });

        it("returns the element type for a single string item", () => {
            expectTypeOf(Arr.sole(["single"])).toEqualTypeOf<string>();
        });

        it("returns the element type with a filtering callback", () => {
            expectTypeOf(
                Arr.sole([1, 2, 3], (v) => v > 2),
            ).toEqualTypeOf<number>();
        });

        it("preserves object element type", () => {
            // Type-only check: `sole` throws at runtime when more than one
            // item matches, but this file never executes — only the
            // resolved type is under test, so `idObjects`'s two elements
            // are harmless here.
            expectTypeOf(Arr.sole(idObjects)).toEqualTypeOf<{
                id: number;
            }>();
        });

        it("accepts a readonly array", () => {
            expectTypeOf(Arr.sole(readonlyStrings)).toEqualTypeOf<string>();
        });

        it("accepts a readonly array with a callback, without widening the callback parameter to unknown", () => {
            // Regression: the callback overload used to declare `data:
            // TValue[]` (mutable-only), so a readonly array fell through
            // to the `unknown` fallback overload and `v` below resolved to
            // `unknown` instead of `number`.
            expectTypeOf(
                Arr.sole(readonlyNumbers, (v) => v > 0),
            ).toEqualTypeOf<number>();
        });

        it("infers the callback's value and index parameter types", () => {
            Arr.sole([1, 2], (value, index) => {
                expectTypeOf(value).toEqualTypeOf<number>();
                expectTypeOf(index).toEqualTypeOf<number>();
                return value > 1;
            });
        });
    });

    describe("get", () => {
        it("gives the item of a caller's own type, whatever a default of type any holds", () => {
            type Entity = { id: number };
            const first = <T extends Entity>(rows: T[], fallback: any): T =>
                Arr.get(rows, 0, fallback);
            const id = <T extends Entity>(rows: T[], fallback: any): number =>
                Arr.get(rows, "0.id", fallback);
            const use = <T extends Entity>(rows: T[], take: (row: T) => void) =>
                take(Arr.get(rows, 0, JSON.parse("{}")));
            class Repo<T extends Entity> {
                rows: T[] = [];

                first(fallback?: any): T | undefined {
                    return Arr.get(this.rows, 0, fallback);
                }
            }

            expectTypeOf(first([{ id: 1 }], null)).toEqualTypeOf<Entity>();
            expectTypeOf(id([{ id: 1 }], null)).toEqualTypeOf<number>();
            expectTypeOf(use).toBeFunction();
            expectTypeOf(new Repo<Entity>().first()).toEqualTypeOf<
                Entity | undefined
            >();
            const wrong = <T extends Entity>(rows: T[]): T =>
                // @ts-expect-error -- a default of another type may be what it gives.
                Arr.get(rows, 0, "none");
            expectTypeOf(wrong).toBeFunction();
        });

        it("asks each member of a path that is a union, so one that ends at any hides no other", () => {
            interface Row {
                id: number;
                name: string;
                raw: any;
            }
            const rows: Row[] = [{ id: 1, name: "Ada", raw: null }];
            const plain: Pick<Row, "id" | "name">[] = rows;
            const read = (column: keyof Row, flag: boolean) => {
                const cell = Arr.get(rows, `0.${column}`, "");

                expectTypeOf(cell).toEqualTypeOf<string | number>();
                expectTypeOf(cell === 1).toBeBoolean();
                expectTypeOf(
                    Arr.get(rows, flag ? "0.name" : "0.raw.count", 0),
                ).toEqualTypeOf<string | number>();
                // Negative control: no member ends at any.
                expectTypeOf(
                    Arr.get(plain, flag ? "0.id" : "0.name", false),
                ).toEqualTypeOf<number | string>();
            };

            expectTypeOf(read).toBeFunction();
        });

        it("gives a default of a caller's own type for a path below an item of type unknown", () => {
            const read = <T>(rows: unknown[], fallback: T): T =>
                Arr.get(rows, "0.name", fallback);

            expectTypeOf(read([], 7)).toEqualTypeOf<number>();
            const wrong = <T>(rows: unknown[], fallback: T): T =>
                // @ts-expect-error -- the item itself is there, and it is unknown.
                Arr.get(rows, 0, fallback);
            expectTypeOf(wrong).toBeFunction();
        });

        it("lets a class with a caller's own items stand for the class with their base type", () => {
            type Entity = { id: number };
            type Named = { id: number; name: string };
            class Repo<T extends Entity> {
                rows: T[] = [];

                first() {
                    return Arr.get(this.rows, 0, null);
                }
            }
            // A class of its own: one class with both methods did not show the difference.
            class Page<T extends Entity> {
                rows: T[] = [];
                fallback?: T;

                first() {
                    return Arr.get(this.rows, 0, this.fallback);
                }
            }
            const show = (repo: Repo<Entity>) => repo.first();
            const page: Page<Entity> = new Page<Named>();

            expectTypeOf(show(new Repo<Named>())).toEqualTypeOf<Entity>();
            expectTypeOf(page).toEqualTypeOf<Page<Entity>>();
            // @ts-expect-error -- the items of the base type have no name.
            const wrong: Repo<Named> = new Repo<Entity>();
            expectTypeOf(wrong).toEqualTypeOf<Repo<Named>>();
        });
    });

    // pluck, select and keyBy once constrained their row type on
    // `Record<string, unknown>`, which an interface does not satisfy — it has no
    // implicit index signature — so interface-typed rows widened or failed outright.
    describe("interface-typed rows", () => {
        it("keys an interface-typed row list by its own row type", () => {
            expectTypeOf(Arr.keyBy(interfaceRows, "id")).toEqualTypeOf<
                Record<number, InterfaceRow>
            >();
        });

        it("keys an interface-typed row list with a callback", () => {
            expectTypeOf(
                Arr.keyBy(interfaceRows, (row) => row.name),
            ).toEqualTypeOf<Record<string | number, InterfaceRow>>();
        });

        it("plucks a literal path off interface-typed rows", () => {
            expectTypeOf(Arr.pluck(interfaceRows, "name")).toEqualTypeOf<
                string[]
            >();
        });

        it("plucks a closure off interface-typed rows", () => {
            expectTypeOf(
                Arr.pluck(interfaceRows, (row) => row.name),
            ).toEqualTypeOf<string[]>();
        });

        it("plucks a keyed record off interface-typed rows", () => {
            expectTypeOf(Arr.pluck(interfaceRows, "name", "id")).toEqualTypeOf<
                Record<string | number, string>
            >();
        });

        it("selects a literal key off interface-typed rows", () => {
            expectTypeOf(Arr.select(interfaceRows, "name")).toEqualTypeOf<
                Pick<InterfaceRow, "name">[]
            >();
        });

        it("selects a literal key list off interface-typed rows", () => {
            expectTypeOf(
                Arr.select(interfaceRows, ["id", "name"]),
            ).toEqualTypeOf<Pick<InterfaceRow, "id" | "name">[]>();
        });

        it("still turns away a backing the compiler has not narrowed", () => {
            // Negative control: widening the row constraint must not widen the data row.
            // @ts-expect-error - arr's rows are array-shaped; bare `unknown` belongs to obj/data.
            Arr.keyBy(unknownArray, "id");
            // @ts-expect-error - same for pluck
            Arr.pluck(unknownArray, "name");
            // @ts-expect-error - and for select
            Arr.select(unknownArray, "name");
        });
    });
});
