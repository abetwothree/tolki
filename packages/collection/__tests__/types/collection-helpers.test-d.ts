import * as Arr from "@tolki/arr";
import { collect, Collection } from "@tolki/collection";
import * as Data from "@tolki/data";
import * as Obj from "@tolki/obj";
import { describe, expectTypeOf, it } from "vitest";

import { listCollection, Named } from "./fixtures.js";

/** A collection of a record, whose items have the keys "a" and "b". */
const keyed = collect({ a: 1, b: 2 });

/** What filter() keeps of the collection above, which may have lost each key. */
const partial = keyed.filter((value) => value > 1);

/** A collection that may hold a list or a record, as generic code hands one over. */
declare const anyShape: Collection<number, string, "list" | "keyed">;

/** A collection whose keys are strings, or data that gives each item a position. */
declare const keyedOrSet: Collection<number, string, "keyed"> | Set<number>;
declare const anyShapeOrList: Collection<number, string> | number[];

/** A record of numbers or a list of strings, in a collection each. */
declare const eitherItems:
    | Collection<number, string, "keyed">
    | Collection<string, number, "list">;

/** A collection of a record, or data that gives a list. */
declare const keyedOrList:
    | Collection<number, string, "keyed">
    | readonly number[];
declare const anyData:
    | Collection<number, string, "keyed">
    | Set<string>
    | boolean[];

/** A collection whose `all()` gives another iterable than an array. */
declare const setShown: Iterable<number> & {
    all(): Set<number>;
    offsetExists(key: number): boolean;
    offsetGet(key: number): number;
};

/** A record and a list that hold a collection each. */
const holder = { user: collect({ name: "Ana" }), tags: collect(["x"]) };
const holders = [collect({ name: "Ana" })];

/** A record that holds a list of collections. */
const deep = { rows: [{ user: collect({ name: "Ana" }) }] };

/** What JSON.parse() is typed to give. */
const anything = JSON.parse("{}");

/** A plain object, for which `all` is one more key. */
const plainList = { all: () => [1, 2], b: "x" };

/** A class that is no collection, as a repository whose `all()` asks a server and whose walk gives what it holds. */
declare const repository: Iterable<number> & {
    find(id: number): string;
    all(): Promise<string[]>;
};

describe("from", () => {
    it("types what all() of a collection gives", () => {
        expectTypeOf(Arr.from(keyed)).toEqualTypeOf<
            Record<"a" | "b", number>
        >();
        expectTypeOf(Data.dataFrom(keyed)).toEqualTypeOf<
            Record<"a" | "b", number>
        >();
        expectTypeOf(Arr.from(partial)).toEqualTypeOf<
            Partial<Record<"a" | "b", number>>
        >();
        expectTypeOf(Arr.from(new Named())).toEqualTypeOf<
            Record<number, string>
        >();
        // @ts-expect-error -- a record has no map(), which the call used to be typed with.
        expectTypeOf(Arr.from(keyed).map).not.toBeNever();
        // @ts-expect-error -- nor has it one through data.
        expectTypeOf(Data.dataFrom(keyed).map).not.toBeNever();
    });

    it("types a list collection as a list, and any other iterable too", () => {
        expectTypeOf(Arr.from(listCollection)).toEqualTypeOf<number[]>();
        expectTypeOf(Data.dataFrom(listCollection)).toEqualTypeOf<number[]>();
        expectTypeOf(Arr.from(new Set([1]))).toEqualTypeOf<number[]>();
        expectTypeOf(Arr.from(anyShape)).toEqualTypeOf<
            number[] | Partial<Record<string, number>>
        >();
    });

    it("types what each member of a union gives", () => {
        expectTypeOf(Arr.from(eitherItems)).toEqualTypeOf<
            Record<string, number> | string[]
        >();
        expectTypeOf(Data.dataFrom(eitherItems)).toEqualTypeOf<
            Record<string, number> | string[]
        >();
        // @ts-expect-error -- the record has no map().
        Arr.from(eitherItems).map((item) => item);
    });

    it("types what a list or another iterable in a union with a collection gives", () => {
        type Either = Record<string, number> | number[];

        expectTypeOf(Arr.from(keyedOrList)).toEqualTypeOf<Either>();
        expectTypeOf(Data.dataFrom(keyedOrList)).toEqualTypeOf<Either>();
        expectTypeOf(Arr.from(keyedOrSet)).toEqualTypeOf<Either>();
        expectTypeOf(Data.dataFrom(keyedOrSet)).toEqualTypeOf<Either>();
        expectTypeOf(Arr.from(anyData)).toEqualTypeOf<
            Record<string, number> | (string | boolean)[]
        >();
        // @ts-expect-error -- the record has no map().
        Arr.from(keyedOrList).map((item) => item);
        // @ts-expect-error -- nor has it one through data.
        Data.dataFrom(keyedOrSet).map((item) => item);
    });

    it("types one list when each member of a union gives a list", () => {
        const listOrSet = (): typeof listCollection | Set<string> =>
            listCollection;
        const lists = ():
            | typeof listCollection
            | Collection<string, number, "list"> => listCollection;

        // A list of either item takes both, where a union of two lists refuses each push().
        expectTypeOf(Arr.from(listOrSet())).toEqualTypeOf<
            (number | string)[]
        >();
        expectTypeOf(Data.dataFrom(listOrSet())).toEqualTypeOf<
            (number | string)[]
        >();
        expectTypeOf(Arr.from(lists())).toEqualTypeOf<(number | string)[]>();
        expectTypeOf(Arr.from(listOrSet()).push("a", 1)).toBeNumber();
        // @ts-expect-error -- it holds no boolean.
        Arr.from(listOrSet()).push(true);
    });

    it("types a Map in a union with a collection as a record", () => {
        const either = (): typeof keyed | Map<string, string> => keyed;

        expectTypeOf(Arr.from(either())).toEqualTypeOf<
            Record<"a" | "b", number> | Record<PropertyKey, string>
        >();
        // @ts-expect-error -- neither gives a list of pairs.
        expectTypeOf(Arr.from(either())).toExtend<unknown[]>();
    });

    it("types a list where all() gives another iterable", () => {
        expectTypeOf(Arr.from(setShown)).toEqualTypeOf<number[]>();
        expectTypeOf(Data.dataFrom(setShown)).toEqualTypeOf<number[]>();
        // @ts-expect-error -- it never is the Set.
        expectTypeOf(Arr.from(setShown)).toEqualTypeOf<Set<number>>();
    });

    it("types a list for a caller that names the type of an item", () => {
        expectTypeOf(Arr.from<number>(listCollection)).toEqualTypeOf<
            number[]
        >();
        expectTypeOf(Arr.from<unknown>(listCollection)).toEqualTypeOf<
            unknown[]
        >();
        expectTypeOf(Arr.from<any>(new Set([1]))).toEqualTypeOf<any[]>();
        expectTypeOf(Arr.from<any>(listCollection)).toEqualTypeOf<any[]>();
        expectTypeOf(Data.dataFrom<any>(listCollection)).toEqualTypeOf<any[]>();
        // @ts-expect-error -- the collection holds no string.
        Arr.from<string>(listCollection);
    });

    it("types a record for each collection in obj", () => {
        expectTypeOf(Obj.from(keyed)).toEqualTypeOf<
            Record<"a" | "b", number>
        >();
        expectTypeOf(Obj.from(listCollection)).toEqualTypeOf<
            Record<number, number>
        >();
        // @ts-expect-error -- the record has none of the collection's methods.
        Obj.from(keyed).count();
    });

    it("types a record for a collection in a union in obj", () => {
        type Given = typeof keyed | { c: string };
        const either = (): Given => keyed;

        expectTypeOf(Obj.from(either())).toEqualTypeOf<
            Record<"a" | "b", number> | { c: string }
        >();
        expectTypeOf(Obj.from(keyedOrList)).toEqualTypeOf<
            Record<string, number> | Record<number, number>
        >();
        expectTypeOf(Data.dataFrom(either())).toEqualTypeOf<
            Record<"a" | "b", number> | { c: string }
        >();
        // @ts-expect-error -- it never is the collection.
        expectTypeOf(Obj.from(either())).toEqualTypeOf<Given>();
    });

    it("types what a list or a record gives for data of type any", () => {
        expectTypeOf(Arr.from(anything)).toEqualTypeOf<unknown[]>();
        expectTypeOf(Data.dataFrom(anything)).toEqualTypeOf<
            Record<number, any>
        >();
        // @ts-expect-error -- a list has no such member.
        expectTypeOf(Arr.from(anything)).toHaveProperty("nope");
        // @ts-expect-error -- nor does the record name one.
        expectTypeOf(Data.dataFrom(anything)).toHaveProperty("nope");
    });

    it("types a walk of any other value that has an all()", () => {
        const walked = {
            all: () => ["x"],
            [Symbol.iterator]: () => [1].values(),
        };

        expectTypeOf(Arr.from(walked)).toEqualTypeOf<number[]>();
        expectTypeOf(Arr.from(repository)).toEqualTypeOf<number[]>();
        expectTypeOf(Data.dataFrom(repository)).toEqualTypeOf<number[]>();
        // @ts-expect-error -- what all() gives is not read.
        expectTypeOf(Arr.from(walked)).toEqualTypeOf<string[]>();
        // @ts-expect-error -- nor is it for a class.
        expectTypeOf(Arr.from(repository)).toEqualTypeOf<Promise<string[]>>();
    });

    it("gives a caller with a type parameter what its constraint gives", () => {
        const ofRecord = <T extends Collection<number, string, "keyed">>(
            data: T,
        ): Record<string, number> => Arr.from(data);
        const ofList = <T extends Collection<number>>(
            data: T,
        ): Record<number, number> => Obj.from(data);

        const ofSet = <T extends Set<number>>(data: T): number[] =>
            Arr.from(data);

        expectTypeOf(ofRecord).returns.toEqualTypeOf<Record<string, number>>();
        expectTypeOf(ofSet).returns.toEqualTypeOf<number[]>();
        expectTypeOf(ofList(listCollection)[0]).toEqualTypeOf<
            number | undefined
        >();

        const refused = <T extends Collection<number, string, "keyed">>(
            data: T,
        ): number[] =>
            // @ts-expect-error -- a keyed collection gives a record.
            Arr.from(data);

        expectTypeOf(refused).toBeFunction();
    });
});

describe("get", () => {
    it("reads through a collection that a record holds", () => {
        expectTypeOf(Obj.get(holder, "user.name")).toEqualTypeOf<
            string | null
        >();
        expectTypeOf(Data.dataGet(holder, "user.name")).toEqualTypeOf<
            string | null
        >();
        expectTypeOf(Obj.get(holder, "tags.0")).toEqualTypeOf<string | null>();
        expectTypeOf(Obj.get(deep, "rows.0.user.name")).toEqualTypeOf<
            string | null
        >();
        // @ts-expect-error -- the collection may hold no such key.
        expectTypeOf(Obj.get(holder, "user.name")).toEqualTypeOf<string>();
    });

    it("reads through a collection that a list holds", () => {
        expectTypeOf(Arr.get(holders, "0.name")).toEqualTypeOf<string | null>();
        expectTypeOf(Data.dataGet(holders, "0.name")).toEqualTypeOf<
            string | null
        >();
        // @ts-expect-error -- the path ends at an item, not at the collection.
        Arr.get(holders, "0.name")?.count();
    });

    it("gives a missing key the default, and never a member of the class", () => {
        expectTypeOf(Obj.get(holder, "user.missing", 7)).toEqualTypeOf<
            string | number
        >();
        expectTypeOf(Data.dataGet(holder, "user.missing", 7)).toEqualTypeOf<
            string | number
        >();
        expectTypeOf(Arr.get(holders, "0.missing", 7)).toEqualTypeOf<
            string | number
        >();
        expectTypeOf(Obj.get(holder, "user.count")).toEqualTypeOf<
            string | null
        >();
        // @ts-expect-error -- count() is a method of the class, no item.
        Obj.get(holder, "user.count")?.();
    });

    it("reads a key of the collection it is given", () => {
        expectTypeOf(Obj.get(keyed, "a")).toEqualTypeOf<number | null>();
        expectTypeOf(Obj.get(collect({ "a.b": 1 }), "a.b")).toEqualTypeOf<
            number | null
        >();
        expectTypeOf(Obj.get(listCollection, 0)).toEqualTypeOf<number | null>();
        // @ts-expect-error -- a key may be missing from any collection.
        expectTypeOf(Obj.get(keyed, "a")).toEqualTypeOf<number>();
    });

    it("gives the type of the default for an item without a type of a collection in an object", () => {
        const loose = { rows: collect(JSON.parse("[]") as any[]) };
        const unknowns = { rows: collect([] as unknown[]) };
        const none: string[] = [];
        const plain: { tags: unknown } = { tags: [] };

        expectTypeOf(Obj.get(loose, "rows.0.tags", none)).toEqualTypeOf<
            string[]
        >();
        expectTypeOf(Obj.get(unknowns, "rows.0.tags", none)).toEqualTypeOf<
            string[]
        >();
        expectTypeOf(Data.dataGet(loose, "rows.0.tags", none)).toEqualTypeOf<
            string[]
        >();
        expectTypeOf(Arr.get([unknowns], "0.rows.0", none)).toEqualTypeOf<
            string[]
        >();
        expectTypeOf(Data.dataGet([unknowns], "0.rows.0", none)).toEqualTypeOf<
            string[]
        >();
        expectTypeOf(Obj.get(loose, "rows.0")).toBeAny();
        expectTypeOf(Data.dataGet(loose, "rows.0")).toBeAny();
        // @ts-expect-error -- a field of a plain object keeps its own type.
        expectTypeOf(Obj.get(plain, "tags", none)).toEqualTypeOf<string[]>();
    });

    it("reads no dotted key of a collection of a list", () => {
        const rows = [{ name: "Ana" }];

        expectTypeOf(
            Data.dataGet(collect(rows), "0.name", ""),
        ).toEqualTypeOf<string>();
        expectTypeOf(
            Obj.get(collect(rows), "0.name", ""),
        ).toEqualTypeOf<string>();
        expectTypeOf(Data.dataGet(collect([] as any[]), "0.name")).toBeAny();
        // Text keys may have a dot, so the item under the whole key is among the values.
        expectTypeOf(
            Data.dataGet(collect({} as Record<string, Date>), "0.name", ""),
        ).toEqualTypeOf<string | Date>();
        // @ts-expect-error -- a list has no key "0.name".
        Data.dataGet(collect(rows), "0.name", "").name?.trim();
    });

    it("lists each value that a path of any text may end at", () => {
        const path: string = "user.name";

        expectTypeOf(
            Obj.get({ user: collect({ name: { first: "Ana" } }) }, path),
        ).toEqualTypeOf<
            | Collection<{ first: string }, "name", "keyed">
            | { first: string }
            | string
            | null
        >();
    });
});

describe("pull", () => {
    it("types the item that a path into a collection ends at", () => {
        const nested = [{ user: collect({ name: "Ana" }) }];

        expectTypeOf(Arr.pull(holders, "0.name").value).toEqualTypeOf<
            string | null
        >();
        expectTypeOf(Arr.pull(holders, "0.name", 7).value).toEqualTypeOf<
            string | number
        >();
        expectTypeOf(Arr.pull(nested, "0.user.name").value).toEqualTypeOf<
            string | null
        >();
        expectTypeOf(Data.dataPull(holders, "0.name").value).toEqualTypeOf<
            string | null
        >();
        // @ts-expect-error -- the value is the item, not the collection.
        Arr.pull(holders, "0.name").value?.count();
    });

    it("types the collection itself for its own index", () => {
        expectTypeOf(Arr.pull(holders, 0).value?.count()).toEqualTypeOf<
            number | undefined
        >();
        expectTypeOf(Arr.pull(holders, "0").value?.count()).toEqualTypeOf<
            number | undefined
        >();
        // @ts-expect-error -- it is the collection, not an item of it.
        expectTypeOf(Arr.pull(holders, 0).value).toEqualTypeOf<string | null>();
    });

    it("types an item of a collection that a record holds", () => {
        expectTypeOf(Obj.pull(holder, "user.name").value).toEqualTypeOf<
            string | null
        >();
        expectTypeOf(Data.dataPull(holder, "user.name").value).toEqualTypeOf<
            string | null
        >();
        // @ts-expect-error -- the collection may hold no such key.
        expectTypeOf(Obj.pull(holder, "user.name").value).toBeString();
    });

    it("gives the type of the default for an item without a type", () => {
        const loose = { rows: collect(JSON.parse("[]") as any[]) };
        const none: string[] = [];

        expectTypeOf(Obj.pull(loose, "rows.0.tags", none).value).toEqualTypeOf<
            string[]
        >();
        expectTypeOf(
            Data.dataPull(loose, "rows.0.tags", none).value,
        ).toEqualTypeOf<string[]>();
        expectTypeOf(Obj.pull(loose, "rows.0").value).toBeAny();
        const { value } = Obj.pull(loose, "rows.0.tags", none);
        // @ts-expect-error -- the default names a list, which has no title.
        expectTypeOf(value.title).toBeAny();
    });
});

/** A callback that takes a number for the key, which only the items of a list have. */
const isLater = (value: number, key: number) => key < value;

/** A function that asks a callback about each number of an iterable, and gives it a key. */
type Walk<TKey> = (
    data: Iterable<number>,
    callback: (value: number, key: TKey) => boolean,
) => boolean;

describe("every", () => {
    it("hands over an item and its key in arr", () => {
        Arr.every(keyed, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Arr.every(anyShape, (_value, key) => {
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Arr.every(listCollection, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<number>();

            return true;
        });
        Arr.every(listCollection, isLater);
        // @ts-expect-error -- a key such as "a" is no number.
        Arr.every(keyed, isLater);
        // @ts-expect-error -- nor need it be one when the type names no shape.
        Arr.every(anyShape, isLater);
    });

    it("hands over an item and its key in obj", () => {
        Obj.every(keyed, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Obj.every(partial, (value) => {
            expectTypeOf(value).toEqualTypeOf<number>();

            return true;
        });
        Obj.every(anyShape, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Obj.every(listCollection, isLater);
        // @ts-expect-error -- a key such as "a" is no number.
        Obj.every(keyed, isLater);
    });

    it("hands over an item and its key in data", () => {
        Data.dataEvery(keyed, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Data.dataEvery(listCollection, isLater);
        // @ts-expect-error -- a key such as "a" is no number.
        Data.dataEvery(keyed, isLater);
    });

    it("hands over a key of either kind for a union", () => {
        Arr.every(keyedOrSet, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Data.dataEvery(anyShapeOrList, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        // @ts-expect-error -- a key of the collection is no number.
        Arr.every(keyedOrSet, isLater);
        // @ts-expect-error -- nor need it be one beside a list.
        Arr.every(anyShapeOrList, isLater);
        // @ts-expect-error -- nor through data.
        Data.dataEvery(anyShapeOrList, isLater);
    });

    it("hands over a position where a plain object may have an all() that gives no items", () => {
        const walked = {
            all: () => "x",
            [Symbol.iterator]: () => [1].values(),
        };

        // Runtime: 0 as the key of 1, while a class whose all() gives a string has no items.
        Arr.every(walked, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<number>();

            return true;
        });
        // @ts-expect-error -- the position of an item is no string.
        Arr.every(walked, (_value, key: string) => key);
    });

    it("hands over a number as the key of data of type any in arr", () => {
        Arr.every(anything, (value, key) => {
            expectTypeOf(value).toBeUnknown();
            expectTypeOf(key).toEqualTypeOf<number>();

            return key % 2 === 0;
        });
        // @ts-expect-error -- the position of an item is no string.
        Arr.every(anything, (_value, key: string) => key);
    });

    it("hands over a position for any other class with an all() in arr", () => {
        Arr.every(repository, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<number>();

            return true;
        });
        // @ts-expect-error -- the position of an item is no string.
        Arr.every(repository, (_value, key: string) => key);
    });

    it("hands over any value and its key for data of type any in data", () => {
        Data.dataEvery(anything, (value, key) => {
            expectTypeOf(value).toBeAny();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        // @ts-expect-error -- a key is no boolean.
        Data.dataEvery(anything, (_value, key: boolean) => key);
    });

    it("hands over the fields of a plain object with an all() in data", () => {
        Data.dataEvery(plainList, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<string | (() => number[])>();
            expectTypeOf(key).toEqualTypeOf<"all" | "b">();

            return true;
        });
        // @ts-expect-error -- it holds a string and a function.
        Data.dataEvery(plainList, (value) => value.toFixed(0));
    });

    it("fits a function type that takes an iterable and a position in arr", () => {
        // Assigned, as toEqualTypeOf() compares one overload only.
        const ofNumbers: Walk<number> = Arr.every;

        expectTypeOf(ofNumbers).returns.toBeBoolean();

        // @ts-expect-error -- the callback is given a number, not a string, as the key.
        const byText: Walk<string> = Arr.every;

        expectTypeOf(byText).returns.toBeBoolean();
    });
});

describe("some", () => {
    it("hands over an item and its key in arr", () => {
        Arr.some(keyed, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Arr.some(listCollection, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<number>();

            return true;
        });
        Arr.some(listCollection, isLater);
        // @ts-expect-error -- a key such as "a" is no number.
        Arr.some(keyed, isLater);
        // @ts-expect-error -- nor need it be one when the type names no shape.
        Arr.some(anyShape, isLater);
    });

    it("hands over an item and its key in obj", () => {
        Obj.some(keyed, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Obj.some(partial, (value) => {
            expectTypeOf(value).toEqualTypeOf<number>();

            return true;
        });
        Obj.some(anyShape, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Obj.some(listCollection, isLater);
        // @ts-expect-error -- a key such as "a" is no number.
        Obj.some(keyed, isLater);
    });

    it("hands over an item and its key in data", () => {
        Data.dataSome(keyed, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Data.dataSome(listCollection, isLater);
        // @ts-expect-error -- a key such as "a" is no number.
        Data.dataSome(keyed, isLater);
    });

    it("hands over a key of either kind for a union", () => {
        Arr.some(keyedOrSet, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Data.dataSome(anyShapeOrList, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        // @ts-expect-error -- a key of the collection is no number.
        Arr.some(keyedOrSet, isLater);
        // @ts-expect-error -- nor need it be one beside a list.
        Arr.some(anyShapeOrList, isLater);
        // @ts-expect-error -- nor through data.
        Data.dataSome(anyShapeOrList, isLater);
    });

    it("hands over a position where a plain object may have an all() that gives no items", () => {
        const walked = {
            all: () => "x",
            [Symbol.iterator]: () => [1].values(),
        };

        // Runtime: 0 as the key of 1, while a class whose all() gives a string has no items.
        Arr.some(walked, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<number>();

            return true;
        });
        // @ts-expect-error -- the position of an item is no string.
        Arr.some(walked, (_value, key: string) => key);
    });

    it("hands over a number as the key of data of type any in arr", () => {
        Arr.some(anything, (value, key) => {
            expectTypeOf(value).toBeUnknown();
            expectTypeOf(key).toEqualTypeOf<number>();

            return key % 2 === 0;
        });
        // @ts-expect-error -- the position of an item is no string.
        Arr.some(anything, (_value, key: string) => key);
    });

    it("hands over a position for any other class with an all() in arr", () => {
        Arr.some(repository, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<number>();

            return true;
        });
        // @ts-expect-error -- the position of an item is no string.
        Arr.some(repository, (_value, key: string) => key);
    });

    it("hands over any value and its key for data of type any in data", () => {
        Data.dataSome(anything, (value, key) => {
            expectTypeOf(value).toBeAny();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        // @ts-expect-error -- a key is no boolean.
        Data.dataSome(anything, (_value, key: boolean) => key);
    });

    it("hands over the fields of a plain object with an all() in data", () => {
        Data.dataSome(plainList, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<string | (() => number[])>();
            expectTypeOf(key).toEqualTypeOf<"all" | "b">();

            return true;
        });
        // @ts-expect-error -- it holds a string and a function.
        Data.dataSome(plainList, (value) => value.toFixed(0));
    });

    it("fits a function type that takes an iterable and a position in arr", () => {
        // Assigned, as toEqualTypeOf() compares one overload only.
        const ofNumbers: Walk<number> = Arr.some;

        expectTypeOf(ofNumbers).returns.toBeBoolean();

        // @ts-expect-error -- the callback is given a number, not a string, as the key.
        const byText: Walk<string> = Arr.some;

        expectTypeOf(byText).returns.toBeBoolean();
    });
});

describe("flatten", () => {
    it("types the items of a collection, not the members of its class", () => {
        expectTypeOf(Obj.flatten(keyed)).toEqualTypeOf<number[]>();
        expectTypeOf(Obj.flatten(collect([[1], ["x"]]))).toEqualTypeOf<
            (string | number)[]
        >();
        expectTypeOf(Obj.flatten(anyShape)).toEqualTypeOf<number[]>();
        expectTypeOf(
            Obj.flatten(collect({ a: [1], b: [collect(["x"])] })),
        ).toEqualTypeOf<(string | number)[]>();
        // @ts-expect-error -- it holds numbers only.
        expectTypeOf(Obj.flatten(keyed)).toEqualTypeOf<string[]>();
    });

    it("types each value that a depth may leave", () => {
        expectTypeOf(Obj.flatten(collect({ a: [1, [2]] }), 1)).toEqualTypeOf<
            (number | number[] | (number | number[])[])[]
        >();
        expectTypeOf(Obj.flatten(keyed, 1)).toEqualTypeOf<number[]>();
        // @ts-expect-error -- it holds numbers only.
        expectTypeOf(Obj.flatten(keyed, 1)).toEqualTypeOf<string[]>();
    });

    it("types the fields of a plain object with an all() in data", () => {
        expectTypeOf(Data.dataFlatten(plainList)).toEqualTypeOf<
            (string | (() => number[]))[]
        >();
        // @ts-expect-error -- it holds a string and a function.
        expectTypeOf(Data.dataFlatten(plainList)).toEqualTypeOf<number[]>();
    });
});

describe("pluck", () => {
    const people = collect([{ id: 1, name: "Ana" }]);
    const peopleByKey = collect({ ana: { id: 1, name: "Ana" } });

    it("gives a value of each item of a collection, not of a member of its class", () => {
        expectTypeOf(Obj.pluck(people, "name")).toEqualTypeOf<string[]>();
        expectTypeOf(Data.dataPluck(people, "name")).toEqualTypeOf<string[]>();
        expectTypeOf(Obj.pluck(peopleByKey, "name", "id")).toEqualTypeOf<
            Record<string | number, string>
        >();
        expectTypeOf(Data.dataPluck(peopleByKey, "name", "id")).toEqualTypeOf<
            Record<string | number, string>
        >();
        expectTypeOf(Data.dataPluck(people, null)).toEqualTypeOf<
            { id: number; name: string }[]
        >();
        // @ts-expect-error -- the id of a person is a number.
        Data.dataPluck(people, "id")[0]?.trim();
    });

    it("hands over an item of a collection", () => {
        const nameOf = (person: { name: string }): string => person.name;

        expectTypeOf(
            Obj.pluck(peopleByKey, (person) => person.id),
        ).toEqualTypeOf<number[]>();
        expectTypeOf(
            Data.dataPluck(people, (person) => person.id, nameOf),
        ).toEqualTypeOf<Record<string | number, number>>();
        expectTypeOf(Data.dataPluck(people, nameOf)).toEqualTypeOf<string[]>();
        // @ts-expect-error -- count() is a method of the collection, not of a person.
        Obj.pluck(people, (person) => person.count());
        // @ts-expect-error -- nor is it one through data.
        Data.dataPluck(people, (person) => person.count());
    });
});

describe("collapse", () => {
    it("merges the items of a collection into a record in obj", () => {
        expectTypeOf(Obj.collapse(collect([{ a: 1 }]))).toEqualTypeOf<{
            a?: number;
        }>();
        expectTypeOf(Obj.collapse(collect({ x: [1] }))).toEqualTypeOf<
            Record<number, number>
        >();
        expectTypeOf(
            Obj.collapse(collect([collect({ b: "x" })])),
        ).toEqualTypeOf<{ b?: string }>();
        // Runtime: { 0: 1, a: "x" } for a list and a record.
        expectTypeOf(
            Obj.collapse(collect([] as (number[] | { a: string })[])),
        ).toEqualTypeOf<
            Record<number, number> | Record<string | number, unknown>
        >();
        // @ts-expect-error -- the record has none of the collection's methods.
        Obj.collapse(collect([{ a: 1 }])).count();
    });

    it("types the values of the joined lists, or of the merged records, in data", () => {
        const joined = Data.dataCollapse(collect([[1], [2]]));

        // Runtime: the list [1, 2], where obj gives { 0: 1, 1: 2 }. The type is true of both.
        expectTypeOf(joined).toEqualTypeOf<Record<number, number>>();
        expectTypeOf(joined as number[]).toEqualTypeOf<number[]>();
        expectTypeOf(
            Data.dataCollapse(collect([collect(["a"])])),
        ).toEqualTypeOf<Record<number, string>>();
        expectTypeOf(Data.dataCollapse(collect([{ a: 1 }]))).toEqualTypeOf<{
            a?: number;
        }>();
        // @ts-expect-error -- the lists hold numbers.
        joined[0]?.trim();
    });

    it("gives any value for the items of a collection that are of type any", () => {
        const loose = collect(anything as any[]);

        expectTypeOf(Obj.collapse(loose)).toEqualTypeOf<Record<string, any>>();
        expectTypeOf(Data.dataCollapse(loose)["x"]).toBeAny();
        // @ts-expect-error -- it is not typed as a list, which it is for a list of lists only.
        const list: number[] = Data.dataCollapse(loose);
        expectTypeOf(list).toBeArray();
    });

    it("gives the lists and records of data that is no collection", () => {
        expectTypeOf(Data.dataCollapse([[1], [2]])).toEqualTypeOf<number[]>();
        expectTypeOf(Data.dataCollapse({ x: { a: 1 } })).toEqualTypeOf<{
            a: number;
        }>();
        expectTypeOf(Data.dataCollapse(anything)).toEqualTypeOf<unknown[]>();
        // @ts-expect-error -- it is not typed as a record.
        expectTypeOf(Data.dataCollapse(anything)).toHaveProperty("nope");
    });
});

describe("mapSpread", () => {
    it("spreads a row of a collection and hands over its key", () => {
        const pairs = collect({ x: [1, "a"] as [number, string] });
        const listed = collect([[1, "a"] as [number, string]]);

        expectTypeOf(
            Obj.mapSpread(pairs, (id, name, key) => {
                expectTypeOf(id).toEqualTypeOf<number>();
                expectTypeOf(name).toEqualTypeOf<string>();
                expectTypeOf(key).toEqualTypeOf<string | number>();

                return true;
            }),
        ).toEqualTypeOf<Record<string, boolean>>();
        expectTypeOf(
            Obj.mapSpread(listed, (id, name, key) => {
                expectTypeOf(id).toEqualTypeOf<number>();
                expectTypeOf(name).toEqualTypeOf<string>();
                expectTypeOf(key).toEqualTypeOf<number>();

                return true;
            }),
        ).toEqualTypeOf<Record<string, boolean>>();
        // @ts-expect-error -- the row starts with a number.
        Obj.mapSpread(pairs, (id: string) => id);
    });

    it("gives a list for a collection in data, and hands over each row's position", () => {
        const pairs = collect({ x: [1, "a"] as [number, string] });
        const listed = collect([[1, "a"] as [number, string]]);

        expectTypeOf(
            Data.dataMapSpread(pairs, (id, name, key) => {
                expectTypeOf(id).toEqualTypeOf<number>();
                expectTypeOf(name).toEqualTypeOf<string>();
                expectTypeOf(key).toEqualTypeOf<number>();

                return true;
            }),
        ).toEqualTypeOf<boolean[]>();
        expectTypeOf(Data.dataMapSpread(listed, (id) => id)).toEqualTypeOf<
            number[]
        >();
        // @ts-expect-error -- the row starts with a number.
        Data.dataMapSpread(pairs, (id: string) => id);
        // @ts-expect-error -- a list has no such key.
        expectTypeOf(Data.dataMapSpread(pairs, () => 1).x).toBeNumber();
    });

    it("gives a list for each collection of a union in data", () => {
        const either = (): Collection<[number]> | Collection<[string]> =>
            collect([[1] as [number]]);

        expectTypeOf(
            Data.dataMapSpread(either(), (first) => {
                expectTypeOf(first).toEqualTypeOf<number | string>();

                return true;
            }),
        ).toEqualTypeOf<boolean[]>();
        // @ts-expect-error -- a row may start with a string.
        Data.dataMapSpread(either(), (first: number) => first);
    });

    it("gives a list for a union of a list and a collection in data", () => {
        const either = (): [number, string][] | Collection<[number, string]> =>
            collect([[1, "a"] as [number, string]]);
        const mixed = ():
            | readonly [number][]
            | Collection<[string]>
            | Collection<[boolean], string, "keyed"> => [[1]];

        expectTypeOf(
            Data.dataMapSpread(either(), (id, name, index) => {
                expectTypeOf(id).toEqualTypeOf<number>();
                expectTypeOf(name).toEqualTypeOf<string>();
                expectTypeOf(index).toEqualTypeOf<number>();

                return `${name}${id}`;
            }),
        ).toEqualTypeOf<string[]>();
        expectTypeOf(
            Data.dataMapSpread(mixed(), (first) => first),
        ).toEqualTypeOf<Array<number | string | boolean>>();
        // @ts-expect-error -- each row starts with a number.
        Data.dataMapSpread(either(), (id: string) => id);
        // @ts-expect-error -- a list has no such key.
        expectTypeOf(Data.dataMapSpread(either(), () => 1).all).toBeNumber();
    });

    it("gives a list for a collection that may be null in data", () => {
        const rows = (): Collection<[number, string]> | null => null;
        const either = ():
            | Collection<[number, string]>
            | [number, string][]
            | null => null;

        expectTypeOf(
            Data.dataMapSpread(rows(), (id, name, index) => {
                expectTypeOf(id).toEqualTypeOf<number>();
                expectTypeOf(name).toEqualTypeOf<string>();
                expectTypeOf(index).toEqualTypeOf<number>();

                return `${name}${id}`;
            }),
        ).toEqualTypeOf<string[]>();
        expectTypeOf(
            Data.dataMapSpread(either(), (first) => first),
        ).toEqualTypeOf<number[]>();
        // @ts-expect-error -- each row starts with a number.
        Data.dataMapSpread(rows(), (id: string) => id);
    });

    it("gives no list for a union with a Map in data, whose rows are keyed", () => {
        const either = (): Map<string, [number]> | Collection<[number]> =>
            new Map([["a", [1]]]);

        // @ts-expect-error -- a Map gives a record.
        const list: number[] = Data.dataMapSpread(either(), () => 1);
        expectTypeOf(list).toBeArray();
    });

    it("gives a caller with a type parameter a list in data", () => {
        const ofRows = <T extends Collection<[number], string, "keyed">>(
            data: T,
        ): number[] => Data.dataMapSpread(data, (first) => first);

        expectTypeOf(ofRows).returns.toEqualTypeOf<number[]>();

        const refused = <T extends Collection<[number], string, "keyed">>(
            data: T,
        ): Record<string, number> =>
            // @ts-expect-error -- the helper gives a list.
            Data.dataMapSpread(data, (first) => first);

        expectTypeOf(refused).toBeFunction();
    });

    it("hands over a row of type any as any, and one of type unknown as unknown", () => {
        const anyRows = collect(anything as any[]);
        const unknownRows = collect([] as unknown[]);

        expectTypeOf(
            Data.dataMapSpread(anyRows, (a, b) => a + b),
        ).toEqualTypeOf<any[]>();
        expectTypeOf(Obj.mapSpread(anyRows, (a, b) => a + b)).toEqualTypeOf<
            Record<string, any>
        >();
        expectTypeOf(
            Data.dataMapSpread(unknownRows, (...row) => row),
        ).toEqualTypeOf<unknown[][]>();
        // @ts-expect-error -- a row of type unknown may hold anything.
        Data.dataMapSpread(unknownRows, (a) => a.id);
        // @ts-expect-error -- so may it in obj.
        Obj.mapSpread(unknownRows, (a) => a.id);
    });

    it("spreads a collection for a caller that names the row type as no list", () => {
        const rows = collect([1] as any[]);
        const result = Data.dataMapSpread<Record<string, any>, number>(
            rows,
            (a, b) => {
                expectTypeOf(a).toBeAny();
                expectTypeOf(b).toBeAny();

                return 1;
            },
        );

        expectTypeOf(result).toEqualTypeOf<number[]>();
        // @ts-expect-error -- it is a list, where data that holds keys of its own gives a record.
        const record: Record<string, number> = result;
        expectTypeOf(record).toBeObject();
    });

    it("types data of type any as the type that the caller names", () => {
        type Pair = { a: number; b: number };
        const result = Obj.mapSpread<Pair, string>(anything, (a, b) => a + b);

        expectTypeOf(result).toEqualTypeOf<{ a: string; b: string }>();
        // @ts-expect-error -- the named object has no other key.
        expectTypeOf(result).toHaveProperty("c");
    });

    it("types data of type any in data as before", () => {
        expectTypeOf(Data.dataMapSpread(anything, () => 1)).toEqualTypeOf<{
            [x: string]: number;
        }>();
        // @ts-expect-error -- it is not typed as a collection's list.
        Data.dataMapSpread(anything, () => 1).push(1);
    });

    it("spreads the fields of a plain object with an all() in data", () => {
        const rows = { all: () => [[1, 2]], b: ["x"] as [string] };

        Data.dataMapSpread(rows, (first) => {
            expectTypeOf(first).toEqualTypeOf<string | (() => number[][])>();

            return true;
        });
        // @ts-expect-error -- the plain object's own row starts with a string.
        Data.dataMapSpread(rows, (first: number) => first);
    });
});

describe("mapWithKeys", () => {
    it("types the items of a collection that the callback returns", () => {
        expectTypeOf(
            Obj.mapWithKeys({ id: 1 }, (value, key) => {
                expectTypeOf(value).toEqualTypeOf<number>();
                expectTypeOf(key).toEqualTypeOf<"id">();

                return collect({ a: value });
            }),
        ).toEqualTypeOf<Record<"a", number>>();
        expectTypeOf(
            Obj.mapWithKeys(new Map([["id", 1]]), (value, key) => {
                expectTypeOf(value).toEqualTypeOf<number>();
                expectTypeOf(key).toEqualTypeOf<string | number>();

                return collect({ a: value });
            }),
        ).toEqualTypeOf<Record<"a", number>>();
        expectTypeOf(
            Obj.mapWithKeys({ id: 1 }, () => listCollection),
        ).toEqualTypeOf<Record<number, number>>();
        // @ts-expect-error -- the record has none of the collection's methods.
        Obj.mapWithKeys({ id: 1 }, () => keyed).count();
    });

    it("gives a caller with a type parameter the items of its constraint", () => {
        const ofRow = <T extends Collection<number, string, "keyed">>(
            row: T,
        ): Record<string, number> => Obj.mapWithKeys({ id: 1 }, () => row);

        expectTypeOf(ofRow).returns.toEqualTypeOf<Record<string, number>>();

        const refused = <T extends Collection<number>>(
            row: T,
        ): Record<string, string> =>
            // @ts-expect-error -- the collection holds numbers.
            Obj.mapWithKeys({ id: 1 }, () => row);

        expectTypeOf(refused).toBeFunction();
    });

    it("types the items of a collection that a list's callback returns in arr", () => {
        const names: readonly string[] = ["x"];

        expectTypeOf(
            Arr.mapWithKeys(names, (value, index) => {
                expectTypeOf(value).toEqualTypeOf<string>();
                expectTypeOf(index).toEqualTypeOf<number>();

                return collect({ a: index });
            }),
        ).toEqualTypeOf<Record<"a", number>>();
        expectTypeOf(Arr.mapWithKeys([1], () => listCollection)).toEqualTypeOf<
            Record<number, number>
        >();
        expectTypeOf(Arr.mapWithKeys(null, () => keyed)).toEqualTypeOf<
            Record<"a" | "b", number>
        >();
        // @ts-expect-error -- the record has none of the collection's methods.
        Arr.mapWithKeys([1], () => keyed).count();
    });

    it("types the items of a collection for each kind of data in data", () => {
        expectTypeOf(
            Data.dataMapWithKeys([1], (value, index) => {
                expectTypeOf(value).toEqualTypeOf<number>();
                expectTypeOf(index).toEqualTypeOf<number>();

                return collect({ a: "x" });
            }),
        ).toEqualTypeOf<Record<"a", string>>();
        expectTypeOf(
            Data.dataMapWithKeys({ id: 1 }, (value, key) => {
                expectTypeOf(value).toEqualTypeOf<number>();
                expectTypeOf(key).toEqualTypeOf<"id">();

                return collect({ a: "x" });
            }),
        ).toEqualTypeOf<Record<"a", string>>();
        expectTypeOf(
            Data.dataMapWithKeys(new Map([["id", 1]]), (value, key) => {
                expectTypeOf(value).toEqualTypeOf<number>();
                expectTypeOf(key).toEqualTypeOf<string | number>();

                return collect({ a: "x" });
            }),
        ).toEqualTypeOf<Record<"a", string>>();
        // @ts-expect-error -- the record has none of the collection's methods.
        Data.dataMapWithKeys([1], () => keyed).count();
        // @ts-expect-error -- nor has it for a record.
        Data.dataMapWithKeys({ id: 1 }, () => keyed).count();
        // @ts-expect-error -- nor for a Map.
        Data.dataMapWithKeys(new Map([["id", 1]]), () => keyed).count();
        const ones = new Map([["1", 1]]);
        // @ts-expect-error -- the key "1" of a Map arrives as the number 1.
        Data.dataMapWithKeys(ones, (_, key: string) => collect([key]));
    });

    it("types the items of each collection that a callback may return", () => {
        type Either = Record<string, number> | Record<number, string>;

        expectTypeOf(
            Arr.mapWithKeys([1], () => eitherItems),
        ).toEqualTypeOf<Either>();
        expectTypeOf(
            Obj.mapWithKeys({ id: 1 }, () => eitherItems),
        ).toEqualTypeOf<Either>();
        expectTypeOf(
            Data.dataMapWithKeys([1], () => eitherItems),
        ).toEqualTypeOf<Either>();

        const either = Arr.mapWithKeys([1], () => eitherItems);

        // @ts-expect-error -- the callback may give the list, whose items are strings.
        expectTypeOf(either).toExtend<Record<string, number>>();
    });

    it("gives a caller with a type parameter those items in arr and data too", () => {
        type Row = Collection<number, string, "keyed">;

        const ofArr = <T extends Row>(row: T): Record<string, number> =>
            Arr.mapWithKeys([1], () => row);
        const ofData = <T extends Row>(row: T): Record<string, number> =>
            Data.dataMapWithKeys({ id: 1 }, () => row);

        expectTypeOf(ofArr).returns.toEqualTypeOf<Record<string, number>>();
        expectTypeOf(ofData).returns.toEqualTypeOf<Record<string, number>>();

        const refused = <T extends Row>(row: T): Record<string, string> =>
            // @ts-expect-error -- the collection holds numbers.
            Arr.mapWithKeys([1], () => row);

        expectTypeOf(refused).toBeFunction();
    });

    it("types the items of a collection of a list's own row in data", () => {
        // A callback that takes no index still reaches the row for a list, whose key is a number.
        expectTypeOf(
            Data.dataMapWithKeys([{ id: 1 }], (row) => collect([row.id])),
        ).toEqualTypeOf<Record<number, number>>();
        // @ts-expect-error -- the collection holds numbers.
        Data.dataMapWithKeys([{ id: 1 }], (row) => collect([row.id]))[0]?.at(0);
    });

    it("types a record of any values for a callback of type any", () => {
        expectTypeOf(Arr.mapWithKeys([1], () => anything)).toEqualTypeOf<
            Record<string, unknown>
        >();
        expectTypeOf(Data.dataMapWithKeys([1], () => anything)).toEqualTypeOf<
            Record<PropertyKey, unknown>
        >();
        // @ts-expect-error -- a value of any key may be missing, and is no number.
        Arr.mapWithKeys([1], () => anything).a.toFixed(0);
    });

    it("types a record of the value that the caller names for a callback of type any", () => {
        expectTypeOf(
            Data.dataMapWithKeys<number, string>([1], () => anything),
        ).toEqualTypeOf<Record<string, string>>();
        expectTypeOf(
            Obj.mapWithKeys<any, "a", string>(anything, () => anything),
        ).toEqualTypeOf<Record<"a", string>>();
        // @ts-expect-error -- the named value is a string.
        Data.dataMapWithKeys<number, string>([1], () => anything).a?.toFixed(0);
    });
});
