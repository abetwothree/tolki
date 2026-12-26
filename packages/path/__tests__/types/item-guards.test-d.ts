import { isKeyedCollection } from "@tolki/path";
import { describe, expectTypeOf, it } from "vitest";

describe("isKeyedCollection", () => {
    it("keeps an object that is no collection after a false answer", () => {
        const read = (value: { a: number } | string) => {
            if (isKeyedCollection(value)) {
                return null;
            }

            expectTypeOf(value).toEqualTypeOf<{ a: number } | string>();
            // @ts-expect-error -- the object is still there, so the value is no string yet.
            const text: string = value;

            return text;
        };

        expectTypeOf(read).returns.toEqualTypeOf<string | null>();
    });

    it("gives a value of any type the members that it looks for", () => {
        const read = (value: unknown) => {
            if (!isKeyedCollection(value)) {
                return;
            }

            expectTypeOf(value.all()).toBeUnknown();
            expectTypeOf(value.offsetExists("a")).toBeUnknown();
            expectTypeOf(value.offsetGet(0)).toBeUnknown();
            // @ts-expect-error -- it looks for no has(), which a collection of another copy may lack.
            value.has("a");
        };

        expectTypeOf(read).returns.toEqualTypeOf<void>();
    });
});
