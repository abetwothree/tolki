import * as Obj from "@tolki/obj";
import { describe, expectTypeOf, it } from "vitest";

import {
    ListSource,
    MapSource,
    type Row,
    RowSource,
    type Shown,
    Source,
    UnknownSource,
} from "./fixtures.js";

/** A class with a method that has the name alone, and a field. */
class Repository {
    id = 1;

    all(): Promise<string[]> {
        return Promise.resolve(["a"]);
    }
}

/** A plain object, for which `all` is one more key. */
const plain = { all: () => [1, 2], b: "x" };

/** What JSON.parse() is typed to give. */
const anything = JSON.parse("{}");

describe("from", () => {
    it("gives the items of a collection as a plain record", () => {
        const items = Obj.from(new Source());
        // A class or an interface is not assignable to this one.
        const record: Record<string, unknown> = items;

        expectTypeOf(record["x"]).toBeUnknown();
        expectTypeOf(items).toEqualTypeOf<Shown>();
        expectTypeOf(Obj.from(new MapSource())).toEqualTypeOf<
            Record<"a" | "b", number>
        >();
        expectTypeOf(Obj.from(new ListSource())).toEqualTypeOf<
            Record<number, number>
        >();
        expectTypeOf(Obj.from(new UnknownSource())).toEqualTypeOf<
            Record<string, unknown>
        >();
        // @ts-expect-error -- the collection shows a number under its field's name.
        items.x.toUpperCase();
    });

    it("gives the fields of a class with another all(), and of a plain object", () => {
        // Runtime: { id: 1 }, as nothing asks for the promise.
        expectTypeOf(Obj.from(new Repository())).toEqualTypeOf<Repository>();
        expectTypeOf(Obj.from(plain)).toEqualTypeOf<typeof plain>();
        // @ts-expect-error -- it is no record of the numbers that `all` gives.
        expectTypeOf(Obj.from(plain)).toEqualTypeOf<Record<number, number>>();
    });

    it("gives the entries of a Map in a union with a collection", () => {
        const either = (): ListSource | Map<string, string> =>
            new Map([["a", "x"]]);
        const result = Obj.from(either());

        expectTypeOf(result).toEqualTypeOf<
            Record<number, number> | Record<string, string>
        >();
        // @ts-expect-error -- the Map holds strings.
        expectTypeOf(result).toEqualTypeOf<Record<number, number>>();
    });

    it("gives a caller with a type parameter what its constraint gives", () => {
        const ofList = <T extends ListSource>(
            data: T,
        ): Record<number, number> => Obj.from(data);
        const ofUnknown = <T extends UnknownSource>(
            data: T,
        ): Record<string, unknown> => Obj.from(data);
        const ofFields = <T extends { all(): number[]; b: string }>(
            data: T,
        ): string => Obj.from(data).b;
        const ofRecord = <K extends string, V>(
            data: Record<K, V>,
        ): Record<string, V> => Obj.from(data);

        expectTypeOf(ofList(new ListSource())[0]).toEqualTypeOf<
            number | undefined
        >();
        expectTypeOf(ofUnknown(new UnknownSource())["x"]).toBeUnknown();
        expectTypeOf(ofFields(plain)).toBeString();
        expectTypeOf(ofRecord({ a: 1 })).toEqualTypeOf<
            Record<string, number>
        >();

        const refused = <T extends ListSource>(
            data: T,
        ): Record<number, string> =>
            // @ts-expect-error -- it holds numbers.
            Obj.from(data);
        const refusedRecord = <K extends string, V>(
            data: Record<K, V>,
        ): Record<string, string> =>
            // @ts-expect-error -- its values are of any type.
            Obj.from(data);

        expectTypeOf(refused).toBeFunction();
        expectTypeOf(refusedRecord).toBeFunction();
    });

    it("reads data of type any as a record", () => {
        expectTypeOf(Obj.from(anything)).toEqualTypeOf<Record<number, any>>();
        // @ts-expect-error -- the record names no such key.
        expectTypeOf(Obj.from(anything)).toHaveProperty("nope");
    });
});

describe("every", () => {
    it("hands over an item of a collection and its key", () => {
        Obj.every(new MapSource(), (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Obj.every(new ListSource(), (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<number>();

            return true;
        });
        // @ts-expect-error -- no item is a string.
        Obj.every(new MapSource(), (value: string) => value);
    });

    it("hands over a field of a class with another all(), and of a plain object", () => {
        Obj.every(new Repository(), (value, key) => {
            expectTypeOf(value).toEqualTypeOf<
                number | (() => Promise<string[]>)
            >();
            expectTypeOf(key).toEqualTypeOf<"all" | "id">();

            return true;
        });
        Obj.every(plain, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<string | (() => number[])>();
            expectTypeOf(key).toEqualTypeOf<"all" | "b">();

            return true;
        });
        // @ts-expect-error -- `all` is a function, and none of its numbers is a value.
        Obj.every(plain, (value: string | number) => value);
    });

    it("hands over a string or a number as the key of data of type any", () => {
        Obj.every(anything, (value, key) => {
            expectTypeOf(value).toBeAny();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        // @ts-expect-error -- a key is no boolean.
        Obj.every(anything, (_value, key: boolean) => key);
    });
});

describe("some", () => {
    it("hands over an item of a collection and its key", () => {
        Obj.some(new MapSource(), (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Obj.some(new ListSource(), (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<number>();

            return true;
        });
        // @ts-expect-error -- no item is a string.
        Obj.some(new MapSource(), (value: string) => value);
    });

    it("hands over a field of a class with another all(), and of a plain object", () => {
        Obj.some(new Repository(), (value, key) => {
            expectTypeOf(value).toEqualTypeOf<
                number | (() => Promise<string[]>)
            >();
            expectTypeOf(key).toEqualTypeOf<"all" | "id">();

            return true;
        });
        Obj.some(plain, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<string | (() => number[])>();
            expectTypeOf(key).toEqualTypeOf<"all" | "b">();

            return true;
        });
        // @ts-expect-error -- `all` is a function, and none of its numbers is a value.
        Obj.some(plain, (value: string | number) => value);
    });

    it("hands over a string or a number as the key of data of type any", () => {
        Obj.some(anything, (value, key) => {
            expectTypeOf(value).toBeAny();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        // @ts-expect-error -- a key is no boolean.
        Obj.some(anything, (_value, key: boolean) => key);
    });
});

describe("flatten", () => {
    it("gives the items of a collection", () => {
        expectTypeOf(Obj.flatten(new MapSource())).toEqualTypeOf<number[]>();
        expectTypeOf(Obj.flatten(new MapSource(), 1)).toEqualTypeOf<number[]>();
        // @ts-expect-error -- no item is a string.
        expectTypeOf(Obj.flatten(new MapSource())).toEqualTypeOf<string[]>();
    });

    it("gives the fields of a plain object with an all()", () => {
        expectTypeOf(Obj.flatten(plain)).toEqualTypeOf<
            (string | (() => number[]))[]
        >();
        expectTypeOf(Obj.flatten(plain, 1)).toEqualTypeOf<
            (string | (() => number[]))[]
        >();
        // @ts-expect-error -- `all` is a function, and none of its numbers is a value.
        expectTypeOf(Obj.flatten(plain)).toEqualTypeOf<(string | number)[]>();
    });

    it("gives any value for data of type any", () => {
        expectTypeOf(Obj.flatten(anything)).toEqualTypeOf<any[]>();
        expectTypeOf(Obj.flatten(anything, 1)).toEqualTypeOf<any[]>();
        // @ts-expect-error -- a list of any value is no list of numbers.
        expectTypeOf(Obj.flatten(anything)).toEqualTypeOf<number[]>();
    });
});

describe("pluck", () => {
    it("gives a value of each item of a collection, not of a field of its class", () => {
        const maybeKey = "id" as "id" | null;

        expectTypeOf(Obj.pluck(new RowSource(), "name")).toEqualTypeOf<
            string[]
        >();
        expectTypeOf(Obj.pluck(new RowSource(), "name", "id")).toEqualTypeOf<
            Record<string | number, string>
        >();
        expectTypeOf(
            Obj.pluck(new RowSource(), "name", maybeKey),
        ).toEqualTypeOf<Record<string | number, string> | string[]>();
        expectTypeOf(Obj.pluck(new RowSource(), null)).toEqualTypeOf<Row[]>();
        expectTypeOf(Obj.pluck(new RowSource(), null, "id")).toEqualTypeOf<
            Record<string | number, Row>
        >();
        // @ts-expect-error -- the name of a row is no number.
        Obj.pluck(new RowSource(), "name")[0]?.toFixed(0);
    });

    it("hands over an item of a collection", () => {
        const idOf = (row: Row): number => row.id;

        expectTypeOf(
            Obj.pluck(new RowSource(), (row) => {
                expectTypeOf(row).toEqualTypeOf<Row>();

                return row.id;
            }),
        ).toEqualTypeOf<number[]>();
        expectTypeOf(
            Obj.pluck(new RowSource(), idOf, (row) => {
                expectTypeOf(row).toEqualTypeOf<Row>();

                return row.name;
            }),
        ).toEqualTypeOf<Record<string | number, number>>();
        expectTypeOf(Obj.pluck(new ListSource(), (item) => item)).toEqualTypeOf<
            number[]
        >();
        // @ts-expect-error -- a row has no such field, where the class's own field has one.
        Obj.pluck(new RowSource(), (row) => row.extra);
    });

    it("hands over a field of a class with another all(), and of a plain object", () => {
        Obj.pluck(new Repository(), (value) => {
            expectTypeOf(value).toEqualTypeOf<
                number | (() => Promise<string[]>)
            >();

            return true;
        });
        expectTypeOf(Obj.pluck(plain, null)).toEqualTypeOf<
            (string | (() => number[]))[]
        >();
        // @ts-expect-error -- `all` is a function, and none of its numbers is a value.
        Obj.pluck(plain, (value: string | number) => value);
    });

    it("gives a caller with a type parameter what its constraint gives", () => {
        const idsOf = <T extends RowSource>(data: T): number[] =>
            Obj.pluck(data, (row) => row.id);

        expectTypeOf(idsOf(new RowSource())).toEqualTypeOf<number[]>();

        const refused = <T extends RowSource>(data: T): string[] =>
            // @ts-expect-error -- the id of a row is a number.
            Obj.pluck(data, (row) => row.id);

        expectTypeOf(refused).toBeFunction();
    });

    it("gives any value for data of type any", () => {
        expectTypeOf(Obj.pluck(anything, null)).toEqualTypeOf<any[]>();
        Obj.pluck(anything, (value) => {
            expectTypeOf(value).toBeAny();

            return true;
        });
        // @ts-expect-error -- a list of any value is no list of numbers.
        expectTypeOf(Obj.pluck(anything, null)).toEqualTypeOf<number[]>();
    });
});

describe("collapse", () => {
    it("merges the items of a collection, not the fields of its class", () => {
        // Runtime: { id: 1, name: "Ada" }, and no item is sure to be there.
        expectTypeOf(Obj.collapse(new RowSource())).toEqualTypeOf<{
            id?: number;
            name?: string;
        }>();
        // @ts-expect-error -- no row has the key of the class's own field.
        expectTypeOf(Obj.collapse(new RowSource())).toHaveProperty("extra");
    });

    it("merges the fields of a class with another all(), and of a plain object", () => {
        const holder = { all: () => [1], b: { x: 1 } };

        // oxlint-disable-next-line typescript/no-empty-object-type -- the type that a class without records gets
        expectTypeOf(Obj.collapse(new Repository())).toEqualTypeOf<{}>();
        expectTypeOf(Obj.collapse(holder)).toEqualTypeOf<{ x: number }>();
        // @ts-expect-error -- `all` is a function, and none of its numbers is merged.
        expectTypeOf(Obj.collapse(holder)).toHaveProperty(0);
    });

    it("gives a caller with a type parameter what its constraint gives", () => {
        const merged = <T extends RowSource>(data: T) => Obj.collapse(data);

        expectTypeOf(merged(new RowSource())).toEqualTypeOf<{
            id?: number;
            name?: string;
        }>();
        // @ts-expect-error -- the id of a row is a number.
        merged(new RowSource()).id?.trim();
    });
});

describe("mapSpread", () => {
    it("gives a record of any key for a collection", () => {
        const result = Obj.mapSpread(new MapSource(), (first, second) => {
            expectTypeOf(first).toEqualTypeOf<number>();
            expectTypeOf(second).toEqualTypeOf<string | number>();

            return true;
        });

        expectTypeOf(result).toEqualTypeOf<Record<string, boolean>>();
        // @ts-expect-error -- no item is a string.
        Obj.mapSpread(new MapSource(), (first: string) => first);
    });

    it("keeps the keys of a plain object with an all()", () => {
        const rows = { all: () => [[1] as [number]], b: ["x"] as [string] };
        const result = Obj.mapSpread(rows, (first, second) => {
            // Runtime: the function under "all", then "x" under "b".
            expectTypeOf(first).toEqualTypeOf<string | (() => [number][])>();
            expectTypeOf(second).toEqualTypeOf<"all" | "b">();

            return true;
        });

        expectTypeOf(result).toEqualTypeOf<{ all: boolean; b: boolean }>();
        // @ts-expect-error -- it names no other key.
        expectTypeOf(result).toHaveProperty("nope");
    });

    it("gives a record for data of type any", () => {
        const result = Obj.mapSpread(anything, (...args) => args);

        expectTypeOf(result).toEqualTypeOf<Record<string, any[]>>();
        // @ts-expect-error -- it gives what the callback gives.
        expectTypeOf(result).toEqualTypeOf<Record<string, number>>();
    });
});

describe("mapWithKeys", () => {
    it("gives the items of a collection that the callback returns", () => {
        const result = Obj.mapWithKeys({ id: 1 }, () => new Source());

        expectTypeOf(result).toEqualTypeOf<Shown>();
        // @ts-expect-error -- the collection shows a number under its field's name.
        result.x.toUpperCase();
    });

    it("gives the fields of a plain object with an all()", () => {
        const result = Obj.mapWithKeys({ id: 1 }, () => plain);

        expectTypeOf(result).toEqualTypeOf<
            Record<"all" | "b", string | (() => number[])>
        >();
        // @ts-expect-error -- it names no other key.
        expectTypeOf(result).toHaveProperty("nope");
    });

    it("gives a caller with a type parameter what its constraint gives", () => {
        const ofList = <T extends ListSource>(row: T): Record<number, number> =>
            Obj.mapWithKeys({ id: 1 }, () => row);

        expectTypeOf(ofList(new ListSource())[0]).toEqualTypeOf<
            number | undefined
        >();

        const refused = <T extends ListSource>(
            row: T,
        ): Record<number, string> =>
            // @ts-expect-error -- it holds numbers.
            Obj.mapWithKeys({ id: 1 }, () => row);

        expectTypeOf(refused).toBeFunction();
    });

    it("gives the items of a collection for each kind of Map", () => {
        const maps = new Map() as Map<string, number> | Map<number, string>;
        const result = Obj.mapWithKeys(maps, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<string | number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return new MapSource();
        });

        expectTypeOf(result).toEqualTypeOf<Record<"a" | "b", number>>();
        expectTypeOf(
            Obj.mapWithKeys(new Map([["id", 1]]), () => new MapSource()),
        ).toEqualTypeOf<Record<"a" | "b", number>>();
        // @ts-expect-error -- the record has none of the collection's methods.
        expectTypeOf(result).toHaveProperty("all");
    });

    it("gives an unknown value for a callback that gives any", () => {
        expectTypeOf(Obj.mapWithKeys({ id: 1 }, () => anything)).toEqualTypeOf<
            Record<number, unknown>
        >();
        expectTypeOf(
            Obj.mapWithKeys(new Map([["id", 1]]), () => anything),
        ).toEqualTypeOf<Record<number, unknown>>();
        expectTypeOf(
            Obj.mapWithKeys(
                new Map() as Map<string, number> | Map<number, string>,
                () => anything,
            ),
        ).toEqualTypeOf<Record<number, unknown>>();
        expectTypeOf(Obj.mapWithKeys(anything, () => anything)).toEqualTypeOf<
            Record<number, unknown>
        >();

        const result = Obj.mapWithKeys({ id: 1 }, () => anything);

        // @ts-expect-error -- the record names no such key.
        expectTypeOf(result).toHaveProperty("nope");
    });
});
