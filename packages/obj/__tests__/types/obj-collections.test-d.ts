import * as Obj from "@tolki/obj";
import { describe, expectTypeOf, it } from "vitest";

/** The shape that a class shows its items in, which has no index signature. */
interface Shown {
    x: number;
    y?: string;
}

/** A class with a field of its own that shows other items, and gives none of them by key. */
class Source {
    x = "state";

    all(): Shown {
        return { x: 1 };
    }
}

/** A class that shows its items in a Map. */
class MapSource {
    all(): Map<"a" | "b", number> {
        return new Map([["a", 1]]);
    }
}

/** A class that shows a list. */
class ListSource {
    all(): number[] {
        return [1];
    }
}

/** A class whose items no type names. */
class UnknownSource {
    x = 1;

    all(): unknown {
        return {};
    }
}

/** A plain object, for which `all` is one more key. */
const plain = { all: () => 1, b: 2 };

/** A plain object whose `all` gives a list, as that of a class may. */
const plainList = { all: () => [1, 2], b: "x" };

/** What JSON.parse() is typed to give. */
const anything = JSON.parse("{}");

describe("from", () => {
    it("gives the items or the fields where the type may be that of either", () => {
        const items = Obj.from(new Source());

        // Runtime: { x: 1 }, as from() asks the class for all().
        expectTypeOf(items).toEqualTypeOf<Shown | Source>();
        expectTypeOf(items.x).toEqualTypeOf<string | number>();
        // @ts-expect-error -- the class shows a number under its field's name.
        items.x.toUpperCase();
    });

    it("reads a Map or a list that all() gives as a record", () => {
        expectTypeOf(Obj.from(new MapSource())).toEqualTypeOf<
            Record<"a" | "b", number> | MapSource
        >();
        expectTypeOf(Obj.from(new ListSource())).toEqualTypeOf<
            Record<number, number> | ListSource
        >();
        expectTypeOf(Obj.from(new UnknownSource())).toEqualTypeOf<
            Record<string, unknown> | UnknownSource
        >();
    });

    it("keeps a plain object whose all() gives no items", () => {
        // Runtime: a copy, all() included, as a plain object stands for a PHP array.
        expectTypeOf(Obj.from(plain)).toEqualTypeOf<typeof plain>();
        // @ts-expect-error -- the record is no number, which its all() gives.
        expectTypeOf(Obj.from(plain)).toEqualTypeOf<number>();
    });

    it("gives a caller with a type parameter what its constraint gives", () => {
        const ofList = <T extends { all(): number[] }>(
            data: T,
        ): Record<number, number> => Obj.from(data);
        const ofUnknown = <T extends { all(): unknown }>(
            data: T,
        ): Record<string, unknown> => Obj.from(data);

        expectTypeOf(ofList(new ListSource())[0]).toEqualTypeOf<
            number | undefined
        >();
        expectTypeOf(ofUnknown(new UnknownSource())["x"]).toBeUnknown();

        const refused = <T extends { all(): number[] }>(
            data: T,
        ): Record<number, string> =>
            // @ts-expect-error -- it holds numbers.
            Obj.from(data);

        expectTypeOf(refused).toBeFunction();
    });

    it("reads data of type any as a record", () => {
        expectTypeOf(Obj.from(anything)).toEqualTypeOf<Record<number, any>>();
        // @ts-expect-error -- the record names no such key.
        expectTypeOf(Obj.from(anything)).toHaveProperty("nope");
    });
});

describe("every", () => {
    // Runtime: a class is asked for all(), and a plain object is walked, which the type cannot tell apart.
    it("hands over an item or a field where the type may be that of either", () => {
        Obj.every(new MapSource(), (value, key) => {
            expectTypeOf(value).toEqualTypeOf<
                number | (() => Map<"a" | "b", number>)
            >();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Obj.every(new ListSource(), (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number | (() => number[])>();
            expectTypeOf(key).toEqualTypeOf<number | "all">();

            return true;
        });
        Obj.every(plainList, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<
                number | string | (() => number[])
            >();
            expectTypeOf(key).toEqualTypeOf<number | "all" | "b">();

            return true;
        });
        // @ts-expect-error -- the plain object holds a string and a function too.
        Obj.every(plainList, (value) => value.toFixed(0));
        // @ts-expect-error -- nor is each item of the class a string.
        Obj.every(new MapSource(), (value: string) => value);
    });

    it("hands over the fields alone where all() gives no items", () => {
        Obj.every(plain, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number | (() => number)>();
            expectTypeOf(key).toEqualTypeOf<"all" | "b">();

            return true;
        });
        // @ts-expect-error -- `all` is a function.
        Obj.every(plain, (value: number) => value);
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
    it("hands over an item or a field where the type may be that of either", () => {
        Obj.some(new MapSource(), (value, key) => {
            expectTypeOf(value).toEqualTypeOf<
                number | (() => Map<"a" | "b", number>)
            >();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Obj.some(plainList, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<
                number | string | (() => number[])
            >();
            expectTypeOf(key).toEqualTypeOf<number | "all" | "b">();

            return true;
        });
        // @ts-expect-error -- the plain object holds a string and a function too.
        Obj.some(plainList, (value) => value.toFixed(0));
        // @ts-expect-error -- nor is each item of the class a string.
        Obj.some(new MapSource(), (value: string) => value);
    });

    it("hands over the fields alone where all() gives no items", () => {
        Obj.some(plain, (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number | (() => number)>();
            expectTypeOf(key).toEqualTypeOf<"all" | "b">();

            return true;
        });
        // @ts-expect-error -- `all` is a function.
        Obj.some(plain, (value: number) => value);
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
    it("gives the items or the fields where the type may be that of either", () => {
        expectTypeOf(Obj.flatten(new MapSource(), 1)).toEqualTypeOf<
            (number | (() => Map<"a" | "b", number>))[]
        >();
        expectTypeOf(Obj.flatten(plainList)).toEqualTypeOf<
            (number | string | (() => number[]))[]
        >();
        expectTypeOf(Obj.flatten(plainList, 1)).toEqualTypeOf<
            (number | string | (() => number[]))[]
        >();
        // @ts-expect-error -- the plain object holds a string and a function too.
        expectTypeOf(Obj.flatten(plainList)).toEqualTypeOf<number[]>();
    });

    it("gives the fields alone where all() gives no items", () => {
        expectTypeOf(Obj.flatten(plain)).toEqualTypeOf<
            (number | (() => number))[]
        >();
        // @ts-expect-error -- `all` is a function.
        expectTypeOf(Obj.flatten(plain)).toEqualTypeOf<number[]>();
    });

    it("gives any value for data of type any", () => {
        expectTypeOf(Obj.flatten(anything)).toEqualTypeOf<any[]>();
        expectTypeOf(Obj.flatten(anything, 1)).toEqualTypeOf<any[]>();
        // @ts-expect-error -- a list of any value is no list of numbers.
        expectTypeOf(Obj.flatten(anything)).toEqualTypeOf<number[]>();
    });
});

describe("mapSpread", () => {
    it("spreads a row of either where the type may be that of either", () => {
        const rows = { all: () => [[1] as [number]], b: ["x"] as [string] };
        const result = Obj.mapSpread(rows, (first, second) => {
            // Runtime: the function under "all", then "x" under "b", as the object is a plain one.
            expectTypeOf(first).toEqualTypeOf<
                number | string | (() => [number][])
            >();
            expectTypeOf(second).toEqualTypeOf<number | "all" | "b">();

            return true;
        });

        expectTypeOf(result).toEqualTypeOf<
            Record<string, boolean> | { all: boolean; b: boolean }
        >();
        // @ts-expect-error -- the plain object's own row starts with a string.
        Obj.mapSpread(rows, (first: number) => first);
    });

    it("keeps the keys where all() gives no items", () => {
        const result = Obj.mapSpread(plain, (first) => {
            expectTypeOf(first).toEqualTypeOf<number | (() => number)>();

            return true;
        });

        expectTypeOf(result).toEqualTypeOf<{ all: boolean; b: boolean }>();
        // @ts-expect-error -- it names no other key.
        expectTypeOf(result).toHaveProperty("nope");
    });

    it("gives a record for data of type any", () => {
        const result = Obj.mapSpread(anything, (...args) => args);

        expectTypeOf(result).toEqualTypeOf<Record<string, unknown[]>>();
        // @ts-expect-error -- it gives what the callback gives.
        expectTypeOf(result).toEqualTypeOf<Record<string, number>>();
    });
});

describe("mapWithKeys", () => {
    it("gives a record of the fields where a class may be read by its own", () => {
        const result = Obj.mapWithKeys({ id: 1 }, () => new Source());
        // Runtime: { x: 1 }, a plain record, which a class is not assignable to.
        const items: Record<string, unknown> = result;

        expectTypeOf(items["x"]).toBeUnknown();
        expectTypeOf(result.x).toEqualTypeOf<string | number>();
        expectTypeOf(Obj.mapWithKeys({ id: 1 }, () => plain)).toEqualTypeOf<
            typeof plain
        >();
        // @ts-expect-error -- the class shows a number under its field's name.
        result.x.toUpperCase();
    });

    it("gives a caller with a type parameter what its constraint gives", () => {
        const ofList = <T extends { all(): number[] }>(
            row: T,
        ): Record<number, number> => Obj.mapWithKeys({ id: 1 }, () => row);

        expectTypeOf(ofList(new ListSource())[0]).toEqualTypeOf<
            number | undefined
        >();

        const refused = <T extends { all(): number[] }>(
            row: T,
        ): Record<number, string> =>
            // @ts-expect-error -- it holds numbers.
            Obj.mapWithKeys({ id: 1 }, () => row);

        expectTypeOf(refused).toBeFunction();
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
