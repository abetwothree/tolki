import * as Arr from "@tolki/arr";
import * as Data from "@tolki/data";
import * as Obj from "@tolki/obj";
import { describe, expectTypeOf, it } from "vitest";

import {
    abc,
    box,
    looseItems,
    nestedRecord,
    nestedRowList,
    numberList,
    numberMap,
    opaque,
    readonlyNumberList,
    rowsById,
    settings,
    stringList,
    unionItems,
} from "./fixtures.js";

/** The key list a caller builds with `as const`, which a mutable `PathKeys` would reject. */
const readonlyKeys = ["a", "b"] as const;
const readonlyIndices = [0, 1] as const;

describe("data subsets type tests", () => {
    describe("dataGet", () => {
        it("matches arr.get for a list", () => {
            expectTypeOf(Data.dataGet(numberList, 0)).toEqualTypeOf(
                Arr.get(numberList, 0),
            );
        });

        it("matches obj.get for a record", () => {
            expectTypeOf(Data.dataGet(abc, "a")).toEqualTypeOf(
                Obj.get(abc, "a"),
            );
        });

        it("matches each backing for a dot path", () => {
            expectTypeOf(
                Data.dataGet(nestedRowList, "0.user.name"),
            ).toEqualTypeOf(Arr.get(nestedRowList, "0.user.name"));
            expectTypeOf(Data.dataGet(nestedRecord, "a.x")).toEqualTypeOf(
                Obj.get(nestedRecord, "a.x"),
            );
        });

        it("matches each backing for a missing key with a default", () => {
            // Hoisted: written inline, obj.get infers TDefault from toEqualTypeOf's own
            // Mismatch parameter rather than from the argument, so the delegate side is
            // only its real answer once it is bound to a const first.
            const listAnswer = Arr.get(numberList, 9, "none");
            const recordAnswer = Obj.get(abc, "z", "none");
            expectTypeOf(Data.dataGet(numberList, 9, "none")).toEqualTypeOf(
                listAnswer,
            );
            expectTypeOf(Data.dataGet(abc, "z", "none")).toEqualTypeOf(
                recordAnswer,
            );
        });

        it("matches each backing for a missing key with a closure default", () => {
            const fallback = (): string => "none";
            expectTypeOf(Data.dataGet(numberList, 9, fallback)).toEqualTypeOf(
                Arr.get(numberList, 9, fallback),
            );
            expectTypeOf(Data.dataGet(abc, "z", fallback)).toEqualTypeOf(
                Obj.get(abc, "z", fallback),
            );
        });

        it("gives the type of the default for a path that ends at any", () => {
            const rows: { tags: any }[] = [{ tags: ["a"] }];
            const lists: any[] = [[1, 2]];
            const none: string[] = [];

            expectTypeOf(Data.dataGet(rows, "0.tags", none)).toEqualTypeOf<
                string[]
            >();
            expectTypeOf(Data.dataGet(lists, 0, none)).toEqualTypeOf<
                string[]
            >();
            expectTypeOf(Data.dataGet(looseItems, 0, none)).toEqualTypeOf<
                string[]
            >();
            expectTypeOf(Data.dataGet(rows, "0.tags")).toBeAny();
            expectTypeOf(Data.dataGet(looseItems, 0)).toBeAny();
            // @ts-expect-error -- the default names a list, which has no title.
            expectTypeOf(Data.dataGet(rows, "0.tags", none).title).toBeAny();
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
                const cell = Data.dataGet(rows, `0.${column}`, "");

                expectTypeOf(cell).toEqualTypeOf<string | number>();
                expectTypeOf(cell === 1).toBeBoolean();
                expectTypeOf(
                    Data.dataGet(rows, flag ? "0.name" : "0.raw.count", 0),
                ).toEqualTypeOf<string | number>();
                // Negative control: no member ends at any.
                expectTypeOf(
                    Data.dataGet(plain, flag ? "0.id" : "0.name", false),
                ).toEqualTypeOf<number | string>();
            };

            expectTypeOf(read).toBeFunction();
        });

        it("gives the item of a caller's own type, whatever a default of type any holds", () => {
            type Entity = { id: number };
            const first = <T extends Entity>(rows: T[], fallback: any): T =>
                Data.dataGet(rows, 0, fallback);
            const id = <T extends Entity>(rows: T[], fallback: any): number =>
                Data.dataGet(rows, "0.id", fallback);
            const use = <T extends Entity>(rows: T[], take: (row: T) => void) =>
                take(Data.dataGet(rows, 0, JSON.parse("{}")));
            class Repo<T extends Entity> {
                rows: T[] = [];

                first(fallback?: any): T | undefined {
                    return Data.dataGet(this.rows, 0, fallback);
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
                Data.dataGet(rows, 0, "none");
            expectTypeOf(wrong).toBeFunction();
        });

        it("gives a default of a caller's own type for a path below an item of type unknown", () => {
            const read = <T>(rows: unknown[], fallback: T): T =>
                Data.dataGet(rows, "0.name", fallback);

            expectTypeOf(read([], 7)).toEqualTypeOf<number>();
            const wrong = <T>(rows: unknown[], fallback: T): T =>
                // @ts-expect-error -- the item itself is there, and it is unknown.
                Data.dataGet(rows, 0, fallback);
            expectTypeOf(wrong).toBeFunction();
        });

        it("lets a class with a caller's own items stand for the class with their base type", () => {
            type Entity = { id: number };
            type Named = { id: number; name: string };
            class Repo<T extends Entity> {
                rows: T[] = [];

                first() {
                    return Data.dataGet(this.rows, 0, null);
                }
            }
            // A class of its own: one class with both methods did not show the difference.
            class Page<T extends Entity> {
                rows: T[] = [];
                fallback?: T;

                first() {
                    return Data.dataGet(this.rows, 0, this.fallback);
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

        it("names no type for a key that a caller's own type of object does not declare", () => {
            const named = <T extends { id: number }>(row: T) => {
                const name = Data.dataGet(row, "name");

                return name as string;
            };
            const size = <T extends { id: number }>(row: T): number => {
                const name = Data.dataGet(row, "name");

                return typeof name === "string" ? name.length : 0;
            };

            expectTypeOf(named({ id: 1 })).toEqualTypeOf<string>();
            expectTypeOf(size({ id: 1 })).toEqualTypeOf<number>();
            const wrong = <T extends { id: number }>(row: T): string =>
                // @ts-expect-error -- the object may hold anything there.
                Data.dataGet(row, "name");
            expectTypeOf(wrong).toBeFunction();
        });

        it("takes a read-only list", () => {
            expectTypeOf(Data.dataGet(readonlyNumberList, 0)).toEqualTypeOf(
                Arr.get(readonlyNumberList, 0),
            );
        });

        it("matches obj.get for a dot path through a Map", () => {
            // docs/php-parity/Arr/get.json, "get-nested-out-of-order-keys": the Map stands for the nested array.
            const nested = { m: new Map<string, number>() };

            expectTypeOf(Data.dataGet(nested, "m.n")).toEqualTypeOf(
                Obj.get(nested, "m.n"),
            );
            expectTypeOf(Data.dataGet(nested, "m.n")).toEqualTypeOf<
                number | null
            >();
        });
    });

    describe("dataOnly", () => {
        it("matches arr.only for a list", () => {
            expectTypeOf(Data.dataOnly(numberList, [0, 2])).toEqualTypeOf(
                Arr.only(numberList, [0, 2]),
            );
        });

        it("matches obj.only for a record", () => {
            expectTypeOf(Data.dataOnly(abc, ["a", "c"])).toEqualTypeOf(
                Obj.only(abc, ["a", "c"]),
            );
        });

        it("matches obj.only for a read-only key list", () => {
            expectTypeOf(Data.dataOnly(abc, readonlyKeys)).toEqualTypeOf(
                Obj.only(abc, readonlyKeys),
            );
        });
    });

    describe("dataExcept", () => {
        it("matches arr.except for a list", () => {
            expectTypeOf(Data.dataExcept(numberList, [1])).toEqualTypeOf(
                Arr.except(numberList, [1]),
            );
        });

        it("matches obj.except for a record", () => {
            expectTypeOf(Data.dataExcept(abc, ["b"])).toEqualTypeOf(
                Obj.except(abc, ["b"]),
            );
        });

        it("matches obj.except for a read-only key list", () => {
            expectTypeOf(Data.dataExcept(abc, readonlyKeys)).toEqualTypeOf(
                Obj.except(abc, readonlyKeys),
            );
        });

        it("takes a read-only list", () => {
            expectTypeOf(
                Data.dataExcept(readonlyNumberList, [1]),
            ).toEqualTypeOf(Arr.except(readonlyNumberList, [1]));
        });

        it("matches obj.except for a Map given as the data", () => {
            expectTypeOf(Data.dataExcept(numberMap, "a")).toEqualTypeOf(
                Obj.except(numberMap, "a"),
            );
            expectTypeOf(Data.dataExcept(numberMap, "a")).toEqualTypeOf<
                Record<string, unknown>
            >();
        });
    });

    describe("dataForget", () => {
        it("matches arr.forget for a list", () => {
            expectTypeOf(Data.dataForget(numberList, [1])).toEqualTypeOf(
                Arr.forget(numberList, [1]),
            );
        });

        it("matches obj.forget for a record", () => {
            expectTypeOf(Data.dataForget(abc, ["b"])).toEqualTypeOf(
                Obj.forget(abc, ["b"]),
            );
        });

        it("matches obj.forget for a read-only key list", () => {
            expectTypeOf(Data.dataForget(abc, readonlyKeys)).toEqualTypeOf(
                Obj.forget(abc, readonlyKeys),
            );
        });
    });

    describe("dataHas, whose read-only key list arrived with the rest", () => {
        it("matches obj.has for a read-only key list", () => {
            expectTypeOf(Data.dataHas(abc, readonlyKeys)).toEqualTypeOf(
                Obj.has(abc, readonlyKeys),
            );
        });

        it("takes a read-only key list on a list backing", () => {
            // Both delegates answer boolean, so the pin cannot say which one ran. The control
            // is that `arr.has` takes the read-only tuple at all: `PathKeys` carries a
            // read-only array half, and this line stops compiling if that is undone.
            expectTypeOf(
                Data.dataHas(numberList, readonlyIndices),
            ).toEqualTypeOf(Arr.has(numberList, readonlyIndices));
        });
    });

    describe("a read-only key list on a list backing", () => {
        // `PathKeys` carries a read-only array, so a read-only tuple reaches arr's list
        // rows instead of falling through to obj.
        it("types dataExcept from arr's list row", () => {
            expectTypeOf(
                Data.dataExcept(numberList, readonlyIndices),
            ).toEqualTypeOf(Arr.except(numberList, readonlyIndices));
        });

        it("types dataForget the same way", () => {
            expectTypeOf(
                Data.dataForget(numberList, readonlyIndices),
            ).toEqualTypeOf(Arr.forget(numberList, readonlyIndices));
        });

        // Standing control: `Arr.only` declares `number | number[] | null`, not `PathKeys`, so a
        // read-only tuple still skips every arr row and lands on obj's NonObjectItems row, where
        // the runtime answers arr's list. Widening that one signature is its own change.
        it("still types dataOnly from obj's array-rejecting row", () => {
            expectTypeOf(
                Data.dataOnly(numberList, readonlyIndices),
            ).toEqualTypeOf(Obj.only(numberList, readonlyIndices));
        });
    });

    describe("dataOnlyValues", () => {
        it("matches arr.onlyValues for a list", () => {
            expectTypeOf(
                Data.dataOnlyValues(stringList, ["Ada"]),
            ).toEqualTypeOf(Arr.onlyValues(stringList, ["Ada"]));
        });

        it("matches obj.onlyValues for a record", () => {
            expectTypeOf(Data.dataOnlyValues(abc, [1])).toEqualTypeOf(
                Obj.onlyValues(abc, [1]),
            );
        });

        it("matches each backing under strict comparison", () => {
            expectTypeOf(
                Data.dataOnlyValues(stringList, ["Ada"], true),
            ).toEqualTypeOf(Arr.onlyValues(stringList, ["Ada"], true));
            expectTypeOf(Data.dataOnlyValues(abc, [1], true)).toEqualTypeOf(
                Obj.onlyValues(abc, [1], true),
            );
        });
    });

    describe("dataExceptValues", () => {
        it("matches arr.exceptValues for a list", () => {
            expectTypeOf(
                Data.dataExceptValues(stringList, ["Ada"]),
            ).toEqualTypeOf(Arr.exceptValues(stringList, ["Ada"]));
        });

        it("matches obj.exceptValues for a record", () => {
            expectTypeOf(Data.dataExceptValues(abc, [1])).toEqualTypeOf(
                Obj.exceptValues(abc, [1]),
            );
        });

        it("matches each backing under strict comparison", () => {
            expectTypeOf(
                Data.dataExceptValues(stringList, ["Ada"], true),
            ).toEqualTypeOf(Arr.exceptValues(stringList, ["Ada"], true));
            expectTypeOf(Data.dataExceptValues(abc, [1], true)).toEqualTypeOf(
                Obj.exceptValues(abc, [1], true),
            );
        });
    });

    describe("the DataItems union, the package's own canonical input", () => {
        it("answers each subset helper from obj, and still covers the list half", () => {
            // Assignability, not equality on the onlyValues row below: obj answers the
            // whole union, so the arr row is only a lower bound on it and cannot equal it.
            const only = Data.dataOnly(unionItems, ["a"]);
            expectTypeOf(only).toEqualTypeOf(Obj.only(unionItems, ["a"]));

            const except = Data.dataExcept(unionItems, ["a"]);
            expectTypeOf(except).toEqualTypeOf(Obj.except(unionItems, ["a"]));

            const forgotten = Data.dataForget(unionItems, ["a"]);
            expectTypeOf(forgotten).toEqualTypeOf(
                Obj.forget(unionItems, ["a"]),
            );

            const onlyValues = Data.dataOnlyValues(unionItems, [1]);
            expectTypeOf(onlyValues).toEqualTypeOf(
                Obj.onlyValues(unionItems, [1]),
            );
            expectTypeOf(Arr.onlyValues(numberList, [1])).toExtend<
                typeof onlyValues
            >();

            const exceptValues = Data.dataExceptValues(unionItems, [1]);
            expectTypeOf(exceptValues).toEqualTypeOf(
                Obj.exceptValues(unionItems, [1]),
            );
        });

        it("answers dataGet from obj", () => {
            expectTypeOf(Data.dataGet(unionItems, "a")).toEqualTypeOf(
                Obj.get(unionItems, "a"),
            );
        });
    });

    describe("Map backing agreement sweep, at the type level", () => {
        // JS-only: PHP has no Map. `dispatch`'s Map row is inferred from the last of obj's overloads,
        // so a Map gets obj's widest row, not obj's own Map row.

        it("types a Map on dataGet from obj's widest row", () => {
            const widest = Obj.get(opaque, "a");
            expectTypeOf(Data.dataGet(numberMap, "a")).toEqualTypeOf<
                typeof widest
            >();
        });

        it("types a Map on dataOnly from obj's widest row", () => {
            const widest = Obj.only(opaque, ["a"]);
            expectTypeOf(Data.dataOnly(numberMap, ["a"])).toEqualTypeOf<
                typeof widest
            >();
        });

        it("types a Map on dataExcept from obj's widest row", () => {
            const widest = Obj.except(opaque, ["a"]);
            expectTypeOf(Data.dataExcept(numberMap, ["a"])).toEqualTypeOf<
                typeof widest
            >();
        });

        it("types a Map on dataForget from obj's widest row", () => {
            const widest = Obj.forget(opaque, ["a"]);
            expectTypeOf(Data.dataForget(numberMap, ["a"])).toEqualTypeOf<
                typeof widest
            >();
        });

        it("types a Map on dataOnlyValues from obj's widest row", () => {
            const widest = Obj.onlyValues(opaque, [1]);
            expectTypeOf(Data.dataOnlyValues(numberMap, [1])).toEqualTypeOf<
                typeof widest
            >();
        });

        it("types a Map on dataExceptValues from obj's widest row", () => {
            const widest = Obj.exceptValues(opaque, [1]);
            expectTypeOf(Data.dataExceptValues(numberMap, [1])).toEqualTypeOf<
                typeof widest
            >();
        });
    });

    describe("inputs a Record<PropertyKey, unknown> constraint would reject", () => {
        it("accepts an interface-typed record", () => {
            expectTypeOf(Data.dataGet(settings, "a")).toEqualTypeOf(
                Obj.get(settings, "a"),
            );
            expectTypeOf(Data.dataOnly(settings, ["a"])).toEqualTypeOf(
                Obj.only(settings, ["a"]),
            );
            expectTypeOf(Data.dataExcept(settings, ["a"])).toEqualTypeOf(
                Obj.except(settings, ["a"]),
            );
            expectTypeOf(Data.dataForget(settings, ["a"])).toEqualTypeOf(
                Obj.forget(settings, ["a"]),
            );
            expectTypeOf(Data.dataOnlyValues(settings, [1])).toEqualTypeOf(
                Obj.onlyValues(settings, [1]),
            );
            expectTypeOf(Data.dataExceptValues(settings, [1])).toEqualTypeOf(
                Obj.exceptValues(settings, [1]),
            );
        });

        it("accepts a class instance", () => {
            expectTypeOf(Data.dataGet(box, "a")).toEqualTypeOf(
                Obj.get(box, "a"),
            );
            expectTypeOf(Data.dataExcept(box, ["a"])).toEqualTypeOf(
                Obj.except(box, ["a"]),
            );
        });

        it("keeps a record of rows' own shape through dataOnly", () => {
            expectTypeOf(Data.dataOnly(rowsById, ["r1"])).toEqualTypeOf(
                Obj.only(rowsById, ["r1"]),
            );
        });
    });
});
