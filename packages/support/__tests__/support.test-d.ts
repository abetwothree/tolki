import type { Blank, Filled } from "@tolki/types";
import { describe, expectTypeOf, it } from "vitest";

import { blank, filled } from "../src/index.js";

declare const s: string | null;
declare const m: string | number | boolean | null;
declare const n: number | null;
declare const o: string | null | undefined;
declare const u: unknown;

describe("filled", () => {
    it("narrows a nullable string to a branded string", () => {
        if (filled(s)) {
            expectTypeOf(s).toEqualTypeOf<string & Filled>();
            expectTypeOf(s).not.toEqualTypeOf<string>();
        } else {
            expectTypeOf(s).toEqualTypeOf<string | null>();
            expectTypeOf(s).not.toEqualTypeOf<null>();
        }
    });

    it("keeps numbers and booleans whole", () => {
        if (filled(m)) {
            expectTypeOf(m).toEqualTypeOf<
                number | boolean | (string & Filled)
            >();
            expectTypeOf(m).not.toEqualTypeOf<string | number | boolean>();
        } else {
            expectTypeOf(m).toEqualTypeOf<string | null>();
            expectTypeOf(m).not.toEqualTypeOf<null>();
        }
    });
});

describe("blank", () => {
    it("never narrows a number to blank", () => {
        if (blank(n)) {
            expectTypeOf(n).toEqualTypeOf<null>();
            expectTypeOf(n).not.toEqualTypeOf<number | null>();
        } else {
            expectTypeOf(n).toEqualTypeOf<number>();
            expectTypeOf(n).not.toEqualTypeOf<number | null>();
        }
    });

    it("narrows a nullable string to a branded string or nothing", () => {
        if (blank(o)) {
            expectTypeOf(o).toEqualTypeOf<
                (string & Blank) | null | undefined
            >();
            expectTypeOf(o).not.toEqualTypeOf<string | null | undefined>();
        } else {
            expectTypeOf(o).toEqualTypeOf<string>();
            expectTypeOf(o).not.toEqualTypeOf<string | null | undefined>();
        }
    });
});

describe("unknown input", () => {
    it("narrows filled(unknown) by typeof to a branded string", () => {
        if (filled(u) && typeof u === "string") {
            expectTypeOf(u).toEqualTypeOf<string & Filled>();
            expectTypeOf(u).not.toBeNever();
        }
    });

    it("keeps a number whole when filled(unknown) narrows by typeof", () => {
        if (filled(u) && typeof u === "number") {
            expectTypeOf(u).toEqualTypeOf<number>();
            expectTypeOf(u).not.toBeNever();
        }
    });

    it("narrows blank(unknown) to null on a null check", () => {
        if (blank(u) && u === null) {
            expectTypeOf(u).toEqualTypeOf<null>();
            expectTypeOf(u).not.toBeNever();
        }
    });
});
