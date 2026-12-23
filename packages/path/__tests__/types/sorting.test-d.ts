import { sortSpecsComparator } from "@tolki/path";
import { describe, expectTypeOf, it } from "vitest";

describe("sortSpecsComparator", () => {
    it("types the comparator it gives as one for Array.prototype.sort", () => {
        expectTypeOf(
            sortSpecsComparator<number>([(a, b) => a > b]),
        ).toEqualTypeOf<(a: number, b: number) => number>();
        expectTypeOf(
            sortSpecsComparator<{ age: number }>(["age"], true),
        ).toEqualTypeOf<(a: { age: number }, b: { age: number }) => number>();
    });

    it("rejects a descriptor that is no key or comparator", () => {
        // @ts-expect-error a number is no sort descriptor
        sortSpecsComparator<number>([1]);
    });
});
