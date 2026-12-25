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
});

describe("every", () => {
    it("hands over what all() shows, whatever holds it", () => {
        Obj.every(new Source(), (value, key) => {
            expectTypeOf(value).toEqualTypeOf<string | number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        Obj.every(new MapSource(), (value) => {
            expectTypeOf(value).toEqualTypeOf<number>();

            return true;
        });
        Obj.every(new ListSource(), (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<number>();

            return true;
        });
        // @ts-expect-error -- each item is a number.
        Obj.every(new MapSource(), (value: string) => value);
    });
});

describe("some", () => {
    it("hands over what all() shows, whatever holds it", () => {
        Obj.some(new MapSource(), (value, key) => {
            expectTypeOf(value).toEqualTypeOf<number>();
            expectTypeOf(key).toEqualTypeOf<string | number>();

            return true;
        });
        // @ts-expect-error -- each item is a number.
        Obj.some(new MapSource(), (value: string) => value);
    });
});

describe("flatten", () => {
    it("gives what all() shows, whatever holds it", () => {
        expectTypeOf(Obj.flatten(new Source())).toEqualTypeOf<
            (string | number)[]
        >();
        expectTypeOf(Obj.flatten(new MapSource(), 1)).toEqualTypeOf<number[]>();
        // @ts-expect-error -- each item is a number, which has no length.
        expectTypeOf(Obj.flatten(new MapSource())[0]?.length).toBeNever();
    });
});
