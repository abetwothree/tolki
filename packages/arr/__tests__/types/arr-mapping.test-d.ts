import * as Arr from "@tolki/arr";
import { describe, expectTypeOf, it } from "vitest";

import {
    ListSource,
    type Shown,
    Source,
} from "../../../obj/__tests__/types/fixtures.js";
import {
    readonlyNumbers,
    readonlyStrings,
    unionElements,
    users,
} from "./fixtures.js";

describe("arr mapping type tests", () => {
    describe("map", () => {
        it("returns the callback return type as an array", () => {
            const result = Arr.map([1, 2, 3], (value, index) => {
                expectTypeOf(value).toEqualTypeOf<number>();
                expectTypeOf(index).toEqualTypeOf<number>();
                return String(value);
            });
            expectTypeOf(result).toEqualTypeOf<string[]>();
        });

        it("returns object arrays when the callback returns objects", () => {
            const result = Arr.map([1, 2], (v) => ({ value: v }));
            expectTypeOf(result).toEqualTypeOf<{ value: number }[]>();
        });

        it("infers callback params for object element arrays", () => {
            const result = Arr.map(users, (item) => {
                expectTypeOf(item).toEqualTypeOf<{
                    id: number;
                    name: string;
                }>();
                return item.name;
            });
            expectTypeOf(result).toEqualTypeOf<string[]>();
        });

        it("infers callback params for union element arrays", () => {
            Arr.map(unionElements, (value) => {
                expectTypeOf(value).toEqualTypeOf<string | number>();
                return value;
            });
        });

        it("returns a union array when the callback returns a union", () => {
            const result = Arr.map([1, 2], (v) => (v > 1 ? v : String(v)));
            expectTypeOf(result).toEqualTypeOf<(string | number)[]>();
        });

        it("returns nested arrays when the callback returns arrays", () => {
            const result = Arr.map([1, 2], (v) => [v, v]);
            expectTypeOf(result).toEqualTypeOf<number[][]>();
        });

        it("accepts a readonly array", () => {
            expectTypeOf(Arr.map(readonlyNumbers, (v) => v)).toEqualTypeOf<
                number[]
            >();
        });

        it("returns never[] for an empty array literal", () => {
            expectTypeOf(Arr.map([], (v) => v)).toEqualTypeOf<never[]>();
        });
    });

    describe("mapWithKeys", () => {
        it("returns a Record keyed by the callback keys", () => {
            const result = Arr.mapWithKeys(["a", "b"], (value, index) => ({
                [value]: index,
            }));
            expectTypeOf(result).toEqualTypeOf<Record<string, number>>();
        });

        it("infers callback params", () => {
            Arr.mapWithKeys([{ id: 1, name: "John" }], (item, index) => {
                expectTypeOf(item).toEqualTypeOf<{
                    id: number;
                    name: string;
                }>();
                expectTypeOf(index).toEqualTypeOf<number>();
                return { [item.name]: item.id };
            });
        });

        it("carries the value type through to the Record", () => {
            const result = Arr.mapWithKeys([1, 2], (v) => ({
                [`k${v}`]: v * 2,
            }));
            expectTypeOf(result).toEqualTypeOf<Record<string, number>>();
        });

        it("carries object value types through to the Record", () => {
            const result = Arr.mapWithKeys(users, (item) => ({
                [item.name]: item,
            }));
            expectTypeOf(result).toEqualTypeOf<
                Record<string, { id: number; name: string }>
            >();
        });

        it("accepts a readonly array", () => {
            const result = Arr.mapWithKeys(readonlyStrings, (v, i) => ({
                [v]: i,
            }));
            expectTypeOf(result).toEqualTypeOf<Record<string, number>>();
        });

        it("returns the items of a collection whose class has no symbol member", () => {
            const result = Arr.mapWithKeys(users, (user, index) => {
                expectTypeOf(user.name).toEqualTypeOf<string>();
                expectTypeOf(index).toEqualTypeOf<number>();

                return new Source();
            });

            expectTypeOf(result).toEqualTypeOf<Shown>();
            expectTypeOf(
                Arr.mapWithKeys([1], () => new ListSource()),
            ).toEqualTypeOf<Record<number, number>>();
            expectTypeOf(
                Arr.mapWithKeys(null, () => new Source()),
            ).toEqualTypeOf<Shown>();
            // @ts-expect-error -- the collection shows a number under its field's name.
            result.x.toUpperCase();
        });

        it("returns the items of a collection that has a member of type any", () => {
            // The private members of a published Collection have type any too.
            class Loose extends Source {
                note: any;
                readonly [Symbol.toStringTag] = "Loose";
            }

            const result = Arr.mapWithKeys([1], () => new Loose());

            expectTypeOf(result).toEqualTypeOf<Shown>();
            // @ts-expect-error -- the record has no field of the class.
            expectTypeOf(result.note).toBeAny();
        });

        it("returns a record of functions, and a record of values of type any", () => {
            const readers = Arr.mapWithKeys(users, (user) => ({
                all: () => [user],
                names: () => [user],
            }));
            const loose = Arr.mapWithKeys(users, (user) => {
                expectTypeOf(user.name).toEqualTypeOf<string>();

                return { [user.name]: JSON.parse("1") };
            });

            expectTypeOf(readers.all()).toEqualTypeOf<
                { id: number; name: string }[]
            >();
            expectTypeOf(loose).toEqualTypeOf<Record<string, any>>();
            // @ts-expect-error -- it is a record of two keys.
            expectTypeOf(readers.x).toBeFunction();
        });

        it("returns the items of a collection or the record that a callback may return", () => {
            const result = Arr.mapWithKeys([1, 2], (v) =>
                v > 1 ? new Source() : { b: v },
            );

            expectTypeOf(result).toEqualTypeOf<Shown | { b: number }>();
            // @ts-expect-error -- the callback may have returned the collection.
            expectTypeOf(result.b).toBeNumber();
            // @ts-expect-error -- null has no pairs, and the runtime throws for it.
            Arr.mapWithKeys([1, 2], (v) => (v > 1 ? new Source() : null));
        });

        it("returns a record for a callback that throws, or returns any", () => {
            const fail = (): never => {
                throw new Error("no pairs");
            };
            const anything = (): any => JSON.parse("{}");
            type Pairs = Record<string, unknown>;

            expectTypeOf(Arr.mapWithKeys([1], fail)).toEqualTypeOf<Pairs>();
            expectTypeOf(Arr.mapWithKeys([1], anything)).toEqualTypeOf<Pairs>();
            // A caller that names the types gets a record of the value that it names.
            expectTypeOf(
                Arr.mapWithKeys<number, string>([1], fail),
            ).toEqualTypeOf<Record<string, string>>();
            expectTypeOf(
                Arr.mapWithKeys<number, string>([1], anything),
            ).toEqualTypeOf<Record<string, string>>();
            // @ts-expect-error -- the named value is a string.
            Arr.mapWithKeys<number, string>([1], anything).a?.toFixed(0);
        });

        it("returns that record too for data that may be null", () => {
            const rows = [1] as number[] | null;
            const fail = (): never => {
                throw new Error("no pairs");
            };
            const result = Arr.mapWithKeys(rows, fail);

            expectTypeOf(result).toEqualTypeOf<Record<string, unknown>>();
            expectTypeOf(
                Arr.mapWithKeys<number, string>(rows, fail),
            ).toEqualTypeOf<Record<string, string>>();
            // @ts-expect-error -- no type says that the values are numbers.
            const counts: Record<string, number> = result;
            expectTypeOf(counts).toBeObject();
        });

        it("checks a literal against the type that the caller names for the values", () => {
            type Kind = "a" | "b";
            const rows = [1] as number[] | null;
            const result = Arr.mapWithKeys<number, Kind>(rows, () => ({
                x: "a",
            }));

            expectTypeOf(result).toEqualTypeOf<Record<string, Kind>>();
            expectTypeOf(
                Arr.mapWithKeys<number, Kind>([1], () => ({ x: "a" })),
            ).toEqualTypeOf<Record<string, Kind>>();
            // @ts-expect-error -- the caller names no "c".
            Arr.mapWithKeys<number, Kind>(rows, () => ({ x: "c" }));
        });

        it("checks a literal against the type that the result is assigned to", () => {
            type Kind = "a" | "b";
            type Tagged = { id: number; kind: Kind };
            const rows = [1] as number[] | null;

            const tagged: Record<string, Tagged> = Arr.mapWithKeys([1], () => ({
                x: { id: 1, kind: "a" },
            }));
            const typed: Record<string, Kind> = Arr.mapWithKeys(
                rows,
                (value) => ({ x: value > 1 ? "a" : "b" }),
            );
            const pair: { x: [number, Kind] } = Arr.mapWithKeys(
                rows,
                (value) => ({
                    x: [value, "a"],
                }),
            );

            expectTypeOf(tagged).toBeObject();
            expectTypeOf(typed).toBeObject();
            expectTypeOf(pair).toBeObject();
            // @ts-expect-error -- "c" is no kind.
            const wrong: Record<string, Kind> = Arr.mapWithKeys(rows, () => ({
                x: "c",
            }));
            expectTypeOf(wrong).toBeObject();
        });

        it("takes a generic callback that is passed by name", () => {
            type Entity = { id: number };
            const byId = <T extends Entity>(row: T) => ({ [row.id]: row });
            const byIndex = <T>(row: T, index: number): Record<string, T> => ({
                [index]: row,
            });
            const loose: any[] = [];
            const indexed = <T extends Entity>(rows: T[]): Record<string, T> =>
                Arr.mapWithKeys(rows, byId);
            const listed = <T>(rows: T[]) => Arr.mapWithKeys(rows, byIndex);

            expectTypeOf(Arr.mapWithKeys(loose, byId)).toEqualTypeOf<
                Record<string, any>
            >();
            expectTypeOf(Arr.mapWithKeys(loose, byIndex)).toEqualTypeOf<
                Record<string, any>
            >();
            expectTypeOf(indexed([{ id: 1 }])).toEqualTypeOf<
                Record<string, Entity>
            >();
            expectTypeOf(listed(["a"])).toEqualTypeOf<Record<string, string>>();
            // @ts-expect-error -- a string has no id.
            Arr.mapWithKeys(["a"], byId);
        });

        it("checks a literal against a type parameter that the caller names", () => {
            type Kind = "a" | "b";
            const flagged = <T extends { id: number }>(rows: T[]) =>
                Arr.mapWithKeys<T, T | Kind>(rows, (row) => ({
                    [row.id]: row.id ? row : "a",
                }));

            expectTypeOf(flagged([{ id: 1 }])).toEqualTypeOf<
                Record<string, { id: number } | Kind>
            >();
            const wrong = <T extends { id: number }>(rows: T[]) =>
                // @ts-expect-error -- the caller names no "c".
                Arr.mapWithKeys<T, T | Kind>(rows, () => ({ x: "c" }));
            expectTypeOf(wrong).toBeFunction();
        });

        it("takes a callback whose parameter is typed more narrowly than the items", () => {
            type Row = { id: number };
            const rows: (Row | null)[] = [{ id: 1 }];
            const result = Arr.mapWithKeys(rows, (row: Row) => ({
                [row.id]: row,
            }));

            expectTypeOf(result).toEqualTypeOf<Record<string, Row>>();
            // @ts-expect-error -- the record holds rows.
            expectTypeOf(result).toEqualTypeOf<Record<string, number>>();
        });

        it("takes a union of lists", () => {
            type Row = { id: number };
            const rows = [{ id: 1 }] as Row[] | string[];
            const result = Arr.mapWithKeys(rows, (row) => ({ x: row }));

            expectTypeOf(result).toEqualTypeOf<{ x: unknown }>();
            // @ts-expect-error -- the callback gets the item as unknown.
            Arr.mapWithKeys(rows, (row) => ({ x: row.id }));
        });
    });

    describe("mapSpread", () => {
        it("spreads a 2-tuple into two typed callback params", () => {
            const data: [number, string][] = [
                [1, "a"],
                [2, "b"],
            ];
            const result = Arr.mapSpread(data, (num, str, index) => {
                expectTypeOf(num).toEqualTypeOf<number>();
                expectTypeOf(str).toEqualTypeOf<string>();
                expectTypeOf(index).toEqualTypeOf<number>();
                return `${num}-${str}`;
            });
            expectTypeOf(result).toEqualTypeOf<string[]>();
        });

        it("spreads a 1-tuple", () => {
            const data: [number][] = [[1], [2]];
            const result = Arr.mapSpread(data, (num, index) => {
                expectTypeOf(num).toEqualTypeOf<number>();
                expectTypeOf(index).toEqualTypeOf<number>();
                return num;
            });
            expectTypeOf(result).toEqualTypeOf<number[]>();
        });

        it("spreads a 3-tuple", () => {
            const data: [number, string, boolean][] = [[1, "a", true]];
            const result = Arr.mapSpread(data, (a, b, c) => {
                expectTypeOf(a).toEqualTypeOf<number>();
                expectTypeOf(b).toEqualTypeOf<string>();
                expectTypeOf(c).toEqualTypeOf<boolean>();
                return c;
            });
            expectTypeOf(result).toEqualTypeOf<boolean[]>();
        });

        it("spreads a 4-tuple", () => {
            const data: [number, string, boolean, null][] = [
                [1, "a", true, null],
            ];
            const result = Arr.mapSpread(data, (a, b, c, d) => {
                expectTypeOf(d).toEqualTypeOf<null>();
                return [a, b, c, d] as const;
            });
            // `readonly [number, string, boolean, null][]` (without the extra
            // parens) parses as `readonly ([number, string, boolean, null][])`
            // — a readonly *array* of mutable tuples. mapSpread's overload
            // always returns `TMapReturn[]`, a mutable array; with the
            // callback's `as const` return, TMapReturn is inferred as the
            // readonly tuple type itself, so the only type this call can ever
            // produce is a mutable array of readonly tuples — the parenthesized
            // form below. Confirmed independently with `tsc`: the two forms are
            // not assignable to each other (one lacks `push`, the other allows
            // writes into its tuple elements).
            expectTypeOf(result).toEqualTypeOf<
                (readonly [number, string, boolean, null])[]
            >();
        });

        it("spreads a 5-tuple", () => {
            const data: [1, 2, 3, 4, 5][] = [[1, 2, 3, 4, 5]];
            const result = Arr.mapSpread(
                data,
                (a, b, c, d, e) => a + b + c + d + e,
            );
            expectTypeOf(result).toEqualTypeOf<number[]>();
        });

        it("returns the callback return type for object results", () => {
            const data: [string, number][] = [["a", 1]];
            const result = Arr.mapSpread(data, (name, age) => ({ name, age }));
            expectTypeOf(result).toEqualTypeOf<
                { name: string; age: number }[]
            >();
        });

        it("types each argument as any item or the index for rows of open length", () => {
            const data: number[][] = [
                [1, 2],
                [3, 4],
            ];
            const result = Arr.mapSpread(data, (first, second, index) => {
                expectTypeOf(first).toEqualTypeOf<number>();
                expectTypeOf(second).toEqualTypeOf<number>();
                expectTypeOf(index).toEqualTypeOf<number>();
                return first;
            });
            expectTypeOf(result).toEqualTypeOf<number[]>();

            const words: string[][] = [["a", "b"]];
            Arr.mapSpread(words, (first, second) => {
                expectTypeOf(first).toEqualTypeOf<string | number>();
                expectTypeOf(second).toEqualTypeOf<string | number>();
                return first;
            });
        });

        it("types each argument as any item or the index for rows of differing lengths", () => {
            const data: ([number] | [number, string])[] = [[1], [2, "b"]];
            Arr.mapSpread(data, (first, second) => {
                expectTypeOf(first).toEqualTypeOf<number | string>();
                expectTypeOf(second).toEqualTypeOf<number | string>();
                return first;
            });
        });

        it("falls back to the variadic overload beyond five elements", () => {
            const data: number[][] = [[1, 2, 3, 4, 5, 6]];
            const result = Arr.mapSpread(
                data,
                (...args: unknown[]) => args.length,
            );
            expectTypeOf(result).toEqualTypeOf<number[]>();
        });

        it("spreads readonly tuples from an as const array", () => {
            const data = [
                [1, "a"],
                [2, "b"],
            ] as const;
            const result = Arr.mapSpread(data, (num, str, index) => {
                expectTypeOf(num).toEqualTypeOf<1 | 2>();
                expectTypeOf(str).toEqualTypeOf<"a" | "b">();
                expectTypeOf(index).toEqualTypeOf<number>();
                return `${num}-${str}`;
            });
            expectTypeOf(result).toEqualTypeOf<string[]>();
        });

        it("spreads a readonly array of readonly 2-tuples", () => {
            const data: readonly (readonly [number, string])[] = [[1, "a"]];
            const result = Arr.mapSpread(data, (num, str) => {
                expectTypeOf(num).toEqualTypeOf<number>();
                expectTypeOf(str).toEqualTypeOf<string>();
                return num;
            });
            expectTypeOf(result).toEqualTypeOf<number[]>();
        });
    });
});
