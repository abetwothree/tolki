import type {
    Blank,
    BlankNarrow,
    DeferringDisplayableValue,
    Filled,
    FilledNarrow,
    Htmlable,
    PhpFalsyNarrow,
    PhpTruthyNarrow,
    ThrowIfException,
    ThrowIfFactory,
} from "@tolki/types";
import { describe, expectTypeOf, it } from "vitest";

import {
    blank,
    defaultTimezone,
    e,
    filled,
    optional,
    retry,
    tap,
    throwIf,
    throwUnless,
    transform,
    useTimezone,
    value,
    when,
    withTimezone,
    withValue,
} from "../src/index.js";

declare const s: string | null;
declare const m: string | number | boolean | null;
declare const n: number | null;
declare const o: string | null | undefined;
declare const u: unknown;
declare class KindTagsError extends Error {
    constructor(kind: "a" | "b", tags: string[]);
}
type Primitives = string | number | boolean | bigint | symbol;
declare const prims: Primitives;
declare const primsOrNull: Primitives | null;
// The type TypeScript gives `unknown` after a null check.
// oxlint-disable-next-line typescript/no-empty-object-type
declare const emptyObj: {};
declare const rec: Record<string, unknown> | null;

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

describe("a {}-typed value", () => {
    it("narrows to its PHP types, not the bare brand", () => {
        if (filled(emptyObj) && typeof emptyObj === "string") {
            expectTypeOf(emptyObj).toEqualTypeOf<string & Filled>();
            expectTypeOf(emptyObj).not.toBeNever();
        }

        if (filled(emptyObj) && typeof emptyObj === "number") {
            expectTypeOf(emptyObj).toEqualTypeOf<number>();
            expectTypeOf(emptyObj).not.toBeNever();
        }

        if (blank(emptyObj) && typeof emptyObj === "string") {
            expectTypeOf(emptyObj).toEqualTypeOf<string & Blank>();
            expectTypeOf(emptyObj).not.toBeNever();
        }
    });

    it("narrows what TypeScript makes of unknown after a null check", () => {
        if (u != null && filled(u) && typeof u === "string") {
            expectTypeOf(u).toEqualTypeOf<string & Filled>();
            expectTypeOf(u).not.toBeNever();
        }

        if (u && filled(u) && typeof u === "number") {
            expectTypeOf(u).toEqualTypeOf<number>();
            expectTypeOf(u).not.toBeNever();
        }
    });

    it("passes transform's callback a string, not never", () => {
        transform(emptyObj, (v) => {
            if (typeof v === "string") {
                expectTypeOf(v).toEqualTypeOf<string & Filled>();
                expectTypeOf(v).not.toBeNever();
            }

            return v;
        });
    });

    it("keeps a record or null as it was", () => {
        if (filled(rec)) {
            expectTypeOf(rec).toEqualTypeOf<Record<string, unknown> & Filled>();
            expectTypeOf(rec).not.toBeNever();
        } else {
            expectTypeOf(rec).toEqualTypeOf<Record<string, unknown> | null>();
            expectTypeOf(rec).not.toEqualTypeOf<null>();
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

describe("when", () => {
    it("returns the value type for a true condition", () => {
        expectTypeOf(when(true, 1, "a")).toEqualTypeOf<number>();
        expectTypeOf(when(true, 1, "a")).not.toEqualTypeOf<string>();
    });

    it("returns the default type for a false condition", () => {
        expectTypeOf(when(false, 1, "a")).toEqualTypeOf<string>();
        expectTypeOf(when(false, 1, "a")).not.toEqualTypeOf<number>();
    });

    it("returns the union for an unknown condition", () => {
        expectTypeOf(when(u, 1, "a")).toEqualTypeOf<number | string>();
    });
});

describe("a class", () => {
    class Panel {}

    it("is typed as the class by value() and when()", () => {
        expectTypeOf(value(Panel)).toEqualTypeOf<typeof Panel>();
        expectTypeOf(when(true, Panel)).toEqualTypeOf<typeof Panel>();
        expectTypeOf(when(true, Panel)).not.toEqualTypeOf<Panel>();
    });
});

describe("retry", () => {
    it("types a synchronous callback as a promise of its result", () => {
        expectTypeOf(retry(1, () => 1)).toEqualTypeOf<Promise<number>>();
        expectTypeOf(retry(1, () => 1)).not.toEqualTypeOf<number>();
    });

    it("unwraps the promise an async callback returns", () => {
        expectTypeOf(retry(1, async () => "a")).toEqualTypeOf<
            Promise<string>
        >();
        expectTypeOf(retry(1, async () => "a")).not.toEqualTypeOf<
            Promise<Promise<string>>
        >();
    });

    it("accepts a backoff list and a sleep callback", () => {
        const list: readonly number[] = [10, 20];

        expectTypeOf(
            retry(
                list,
                () => 1,
                (attempt: number) => attempt,
                null,
            ),
        ).toEqualTypeOf<Promise<number>>();
    });

    it("rejects a list that holds a string", () => {
        // @ts-expect-error a backoff list holds numbers
        retry(["10"], () => 1);
    });
});

describe("tap", () => {
    it("keeps the object type through a method call", () => {
        const obj = { setName: (name: string) => name, id: 1 };

        expectTypeOf(tap(obj).setName("x")).toEqualTypeOf<typeof obj>();
        expectTypeOf(tap(obj).setName("x")).not.toEqualTypeOf<string>();
        expectTypeOf(tap(obj)).not.toHaveProperty("id");
    });

    it("keeps an optional method optional on the proxy", () => {
        const value: { save?: () => void; id: number } = { id: 1 };

        expectTypeOf(tap(value).save?.()).toEqualTypeOf<
            typeof value | undefined
        >();
        // @ts-expect-error a property that is not a method is not on the proxy
        void tap(value).id;
    });

    it("makes a property that may not be a method optional on the proxy", () => {
        const holder = { maybe: undefined, handler: "x" } as {
            maybe: (() => void) | undefined;
            handler: string | (() => void);
        };

        // @ts-expect-error the proxy reads an undefined property as undefined
        tap(holder).maybe();
        // @ts-expect-error the proxy reads a string property as undefined
        tap(holder).handler();
        expectTypeOf(tap(holder).maybe?.()).toEqualTypeOf<
            typeof holder | undefined
        >();
        expectTypeOf(tap(holder).handler?.()).toEqualTypeOf<
            typeof holder | undefined
        >();
    });

    it("returns the value for a callback", () => {
        expectTypeOf(tap(1, () => "x")).toEqualTypeOf<number>();
        expectTypeOf(tap(1, () => "x")).not.toEqualTypeOf<string>();
    });
});

describe("transform", () => {
    it("passes a FilledNarrow value to the callback", () => {
        transform(s, (v) => {
            expectTypeOf(v).toEqualTypeOf<string & Filled>();
            expectTypeOf(v).not.toEqualTypeOf<string>();

            return v;
        });
    });
});

declare const maybeStr: string | undefined;
declare const maybeCb: ((n: number) => string) | undefined;

describe("omitted and undefined defaults", () => {
    it("types an omitted default as null", () => {
        expectTypeOf(when(false, 1)).toEqualTypeOf<null>();
        expectTypeOf(when(false, 1)).not.toEqualTypeOf<undefined>();
        expectTypeOf(when(true, 1)).toEqualTypeOf<number>();
        expectTypeOf(when(true, 1)).not.toEqualTypeOf<number | null>();
        expectTypeOf(when("0", 1)).toEqualTypeOf<null>();
        expectTypeOf(when(0n, 1, "b")).toEqualTypeOf<string>();
        expectTypeOf(when(u, 1)).toEqualTypeOf<number | null>();
    });

    it("maps an undefined default to null", () => {
        expectTypeOf(when(false, 1, maybeStr)).toEqualTypeOf<string | null>();
        expectTypeOf(when(false, 1, maybeStr)).not.toEqualTypeOf<
            string | undefined
        >();
        expectTypeOf(when(false, 1, undefined)).toEqualTypeOf<null>();
        expectTypeOf(when(false, 1, undefined)).not.toEqualTypeOf<undefined>();
    });

    it("types transform's omitted and undefined defaults with null", () => {
        expectTypeOf(transform("" as string, (v) => v)).toEqualTypeOf<
            (string & Filled) | null
        >();
        const result = transform("" as string, (v) => v, undefined);

        expectTypeOf(result).toEqualTypeOf<(string & Filled) | null>();
        expectTypeOf(result).not.toEqualTypeOf<(string & Filled) | undefined>();
    });
});

describe("callable defaults", () => {
    const orUndefined = (): string | undefined => undefined;

    it("keeps a callable default's result, undefined included", () => {
        expectTypeOf(when(false, 1, orUndefined)).toEqualTypeOf<
            string | undefined
        >();
        expectTypeOf(when(false, 1, orUndefined)).not.toEqualTypeOf<
            string | null
        >();
        expectTypeOf(when(u, 1, orUndefined)).toEqualTypeOf<
            number | string | undefined
        >();
        expectTypeOf(
            transform("" as string, (v) => v.length, orUndefined),
        ).toEqualTypeOf<number | string | undefined>();
        expectTypeOf(
            transform("" as string, (v) => v.length, orUndefined),
        ).not.toEqualTypeOf<number | string | null>();
    });

    it("keeps a direct undefined default typed as null", () => {
        expectTypeOf(when(false, 1, undefined)).toEqualTypeOf<null>();
        expectTypeOf(
            transform("" as string, (v) => v.length, undefined),
        ).toEqualTypeOf<number | null>();
        expectTypeOf(
            transform("" as string, (v) => v.length, undefined),
        ).not.toEqualTypeOf<number | undefined>();
    });
});

describe("a value that is a union of a value and a callback", () => {
    const input = 1 as number | (() => string);
    const flag = true as boolean;

    it("types when() with the result of a callable member of the value", () => {
        expectTypeOf(when(true, input)).toEqualTypeOf<number | string | null>();
        expectTypeOf(when(true, input)).not.toEqualTypeOf<
            number | (() => string) | null
        >();
        expectTypeOf(when(flag, input, () => false)).toEqualTypeOf<
            number | string | boolean
        >();
        expectTypeOf(when(flag, input, () => false)).not.toEqualTypeOf<
            number | (() => string) | boolean
        >();
    });

    it("keeps an undefined member of the value undefined", () => {
        const options = {} as { label?: number | (() => string) };

        expectTypeOf(when(flag, options.label)).toEqualTypeOf<
            number | string | undefined | null
        >();
        expectTypeOf(when(flag, options.label)).not.toEqualTypeOf<
            number | string | null
        >();
    });
});

describe("callable members of a union default", () => {
    const fallback = undefined as (() => string) | undefined;
    const orUndefined = undefined as (() => string | undefined) | undefined;

    it("types when() with the result of a callable member, null for undefined", () => {
        expectTypeOf(when(false, 1, fallback)).toEqualTypeOf<string | null>();
        expectTypeOf(when(false, 1, fallback)).not.toEqualTypeOf<
            (() => string) | null
        >();
        expectTypeOf(when(false, 1, orUndefined)).toEqualTypeOf<
            string | undefined | null
        >();
        expectTypeOf(when(u, 1, fallback)).toEqualTypeOf<
            number | string | null
        >();
    });

    it("types transform() with the result of a callable member, null for undefined", () => {
        expectTypeOf(transform("" as string, () => 5, fallback)).toEqualTypeOf<
            number | string | null
        >();
        expectTypeOf(
            transform("" as string, () => 5, orUndefined),
        ).toEqualTypeOf<number | string | undefined | null>();
        expectTypeOf(
            transform("" as string, () => 5, orUndefined),
        ).not.toEqualTypeOf<number | (() => string | undefined) | null>();
    });
});

describe("optional", () => {
    it("returns the callback result or null", () => {
        expectTypeOf(optional(n, (v) => String(v))).toEqualTypeOf<
            string | null
        >();
        expectTypeOf(optional(n, (v) => String(v))).not.toEqualTypeOf<string>();
    });
});

describe("withValue", () => {
    it("returns the value for no callback and the result for one", () => {
        expectTypeOf(withValue(5)).toEqualTypeOf<number>();
        expectTypeOf(withValue(5, (v) => String(v))).toEqualTypeOf<string>();
        expectTypeOf(
            withValue(5, (v) => String(v)),
        ).not.toEqualTypeOf<number>();
    });

    it("returns the union for a nullable callback", () => {
        expectTypeOf(withValue(5, maybeCb)).toEqualTypeOf<number | string>();
        expectTypeOf(withValue(5, maybeCb)).not.toEqualTypeOf<number>();
    });
});

declare const user: { name: string } | null;
declare const err: string | null;
declare const list: string[] | null;
declare const flag: boolean;
declare const num: number | null;
declare const big: bigint;
declare const mixed: 0 | 1 | "" | "0" | "a" | undefined;

enum NumEnum {
    A = 0,
    B = 1,
}

enum StrEnum {
    Empty = "",
    Zero = "0",
    Word = "a",
}

declare const numEnum: NumEnum;
declare const strEnum: StrEnum;

class ValidationError extends Error {
    constructor(field: string) {
        super(field);
    }
}

class HttpError extends Error {
    constructor(status: number) {
        super(String(status));
    }
}

class KindError extends Error {
    constructor(kind: "a" | "b") {
        super(kind);
    }
}

// Inference from an overloaded constructor sees only its last signature.
declare class CodedError extends Error {
    constructor(message: string);
    constructor(code: number, message: string);
}

// An overloaded constructor and factory whose parameters are literal-typed.
declare class KindCodeError extends Error {
    constructor(kind: "a" | "b");
    constructor(code: number, kind: "a" | "b");
}
declare function makeKindError(kind: "a" | "b"): Error;
declare function makeKindError(code: number, kind: "a" | "b"): Error;
declare const wideText: string;

// Array parameters: `const P` reads a literal as a readonly tuple, which a mutable array parameter rejects.
declare class TagsError extends Error {
    constructor(tags: string[]);
    constructor(code: number, tags: string[]);
}
declare class OneTagError extends Error {
    constructor(tags: string[]);
}
declare function makeTagsError(tags: string[]): Error;
declare function makeTagsError(code: number, tags: string[]): Error;
declare class ItemsError extends Error {
    constructor(options: { items: string[] });
    constructor(code: number, options: { items: string[] });
}
declare const frozenTags: readonly string[];
declare const mutableTags: string[];

describe("a readonly array", () => {
    it("is refused by a constructor or factory that takes a mutable one", () => {
        function check(): void {
            // @ts-expect-error a readonly array cannot reach a mutable parameter
            throwIf(u, OneTagError, frozenTags);
            // @ts-expect-error the same for an overloaded constructor
            throwIf(u, TagsError, frozenTags);
            // @ts-expect-error the same through a function that answers the class
            throwIf(u, () => OneTagError, frozenTags);
            // @ts-expect-error the same for throwUnless
            throwUnless(u, TagsError, frozenTags);
            // @ts-expect-error the same for throwUnless with a boolean condition
            throwUnless(flag, TagsError, frozenTags);
        }

        expectTypeOf(check).toBeFunction();
    });

    it("accepts a copied mutable array through the plain fallback", () => {
        function check(): void {
            throwIf(u, () => TagsError, [...mutableTags]);
        }

        expectTypeOf(check).toBeFunction();
    });
});

declare const maybeMessage: string | undefined;
declare const messageOrClass: string | typeof RangeError;

type USD = number & { readonly currency: "USD" };
type Label = string & { readonly label: true };

describe("PhpFalsyNarrow", () => {
    it("keeps a branded primitive's falsy literal", () => {
        expectTypeOf<PhpFalsyNarrow<USD>>().toEqualTypeOf<0 & USD>();
        expectTypeOf<PhpFalsyNarrow<USD>>().not.toBeNever();
        expectTypeOf<PhpFalsyNarrow<Label>>().toEqualTypeOf<
            ("" | "0") & Label
        >();
        expectTypeOf<PhpFalsyNarrow<Label>>().not.toBeNever();
        // Filled's brand is optional, so a plain string still extends `string & Filled` and reads as string.
        expectTypeOf<PhpFalsyNarrow<string & Filled>>().toEqualTypeOf<
            "" | "0"
        >();
        expectTypeOf<PhpFalsyNarrow<string & Filled>>().not.toBeNever();
    });

    it("stays within its input", () => {
        expectTypeOf<PhpFalsyNarrow<1>>().toEqualTypeOf<never>();
        expectTypeOf<PhpFalsyNarrow<"ready">>().toEqualTypeOf<never>();
        expectTypeOf<PhpFalsyNarrow<true>>().toEqualTypeOf<never>();
        expectTypeOf<PhpFalsyNarrow<1>>().not.toEqualTypeOf<0>();
        expectTypeOf<PhpFalsyNarrow<"ready">>().not.toEqualTypeOf<"" | "0">();
    });

    it("narrows a wide type to its falsy literals", () => {
        expectTypeOf<PhpFalsyNarrow<string>>().toEqualTypeOf<"" | "0">();
        expectTypeOf<PhpFalsyNarrow<number>>().toEqualTypeOf<0>();
        expectTypeOf<PhpFalsyNarrow<bigint>>().toEqualTypeOf<0n>();
        expectTypeOf<PhpFalsyNarrow<number>>().not.toEqualTypeOf<number>();
        expectTypeOf<PhpFalsyNarrow<"0" | "ready">>().toEqualTypeOf<"0">();
    });
});

describe("PhpTruthyNarrow", () => {
    it("stays within its input", () => {
        expectTypeOf<PhpTruthyNarrow<1 | 0>>().toEqualTypeOf<1>();
        expectTypeOf<PhpTruthyNarrow<"ready">>().toEqualTypeOf<"ready">();
        expectTypeOf<PhpTruthyNarrow<string | null>>().toEqualTypeOf<string>();
        expectTypeOf<PhpTruthyNarrow<1 | 0>>().not.toEqualTypeOf<0 | 1>();
    });
});

describe("throwIf", () => {
    it("narrows a nullable value to its PHP-falsy members", () => {
        function check(): void {
            throwIf(err);
            expectTypeOf(err).toEqualTypeOf<"" | "0" | null>();
            expectTypeOf(err).not.toEqualTypeOf<string | null>();
        }

        expectTypeOf(check).toBeFunction();
    });

    it("keeps an array, which can be empty", () => {
        function check(): void {
            throwIf(list);
            expectTypeOf(list).toEqualTypeOf<string[] | null>();
            expectTypeOf(list).not.toEqualTypeOf<null>();
        }

        expectTypeOf(check).toBeFunction();
    });

    it("narrows a boolean to false", () => {
        function check(): void {
            throwIf(flag);
            expectTypeOf(flag).toEqualTypeOf<false>();
            expectTypeOf(flag).not.toEqualTypeOf<boolean>();
        }

        expectTypeOf(check).toBeFunction();
    });

    it("narrows a nullable number to 0 or null", () => {
        function check(): void {
            throwIf(num);
            expectTypeOf(num).toEqualTypeOf<0 | null>();
            expectTypeOf(num).not.toEqualTypeOf<number | null>();
        }

        expectTypeOf(check).toBeFunction();
    });

    it("narrows a bigint to 0n", () => {
        function check(): void {
            throwIf(big);
            expectTypeOf(big).toEqualTypeOf<0n>();
            expectTypeOf(big).not.toEqualTypeOf<bigint>();
        }

        expectTypeOf(check).toBeFunction();
    });

    it("keeps the falsy member of a numeric enum", () => {
        function check(): void {
            throwIf(numEnum);
            expectTypeOf(numEnum).toEqualTypeOf<NumEnum.A>();
            expectTypeOf(numEnum).not.toBeNever();
        }

        expectTypeOf(check).toBeFunction();
    });

    it("keeps the falsy members of a string enum", () => {
        function check(): void {
            throwIf(strEnum);
            expectTypeOf(strEnum).toEqualTypeOf<StrEnum.Empty | StrEnum.Zero>();
            expectTypeOf(strEnum).not.toBeNever();
        }

        expectTypeOf(check).toBeFunction();
    });

    it("keeps the falsy strings and null possible for unknown", () => {
        function check(): void {
            throwIf(u);

            if (typeof u === "string") {
                expectTypeOf(u).toEqualTypeOf<"" | "0">();
                expectTypeOf(u).not.toEqualTypeOf<string>();
            }

            if (u === null) {
                expectTypeOf(u).toBeNull();
            }
        }

        expectTypeOf(check).toBeFunction();
    });

    it("checks the extra arguments against the error class or the function", () => {
        function check(): void {
            // @ts-expect-error the function needs its field
            throwIf(u, (field: string) => new ValidationError(field));
            // @ts-expect-error HttpError takes a number
            throwIf(u, HttpError, "404");
            // @ts-expect-error a message takes no extra arguments
            throwIf(u, "message", 1);
            // @ts-expect-error an error takes no extra arguments
            throwIf(u, new Error("x"), 1);
            throwIf(u, (field: string) => new ValidationError(field), "email");
            throwIf(u, Error, "m");
            throwIf(u, TypeError, "m", { cause: u });
            throwIf(u);
            throwIf(u, "message");
            throwIf(u, new Error("x"));
            throwIf(true, ValidationError, "bad");
        }

        function generic<E extends Error>(cls: new (m: string) => E): void {
            throwIf(u, cls, "m");
        }

        expectTypeOf(check).toBeFunction();
        expectTypeOf(generic).toBeFunction();
    });

    it("types a function's parameters from the extra arguments", () => {
        function check(): void {
            throwIf(
                u,
                (field) => {
                    expectTypeOf(field).toEqualTypeOf<string>();

                    return new ValidationError(field);
                },
                "email",
            );
            throwIf(u, () => HttpError, 404);
            // @ts-expect-error the class the function answers takes a number
            throwIf(u, () => HttpError, "404");
        }

        expectTypeOf(check).toBeFunction();
    });

    it("keeps a literal-typed parameter checkable", () => {
        function check(): void {
            throwIf(u, KindError, "a");
            throwIf(u, (k: "a" | "b") => new KindError(k), "a");
            // @ts-expect-error "z" is not a kind
            throwIf(u, KindError, "z");
            throwIf(u, () => KindError, "a");
            throwIf(u, KindCodeError, "a");
            throwIf(u, makeKindError, "a");
            // @ts-expect-error "z" is not a kind
            throwIf(u, () => KindError, "z");
            // @ts-expect-error "z" is not a kind
            throwIf(u, KindCodeError, "z");
            // @ts-expect-error "z" is not a kind
            throwIf(u, makeKindError, "z");
            // @ts-expect-error a wide string is not a kind
            throwIf(u, () => KindError, wideText);
        }

        expectTypeOf(check).toBeFunction();
    });

    it("accepts an array literal through the fallback", () => {
        function check(): void {
            throwIf(u, TagsError, ["a"]);
            throwIf(u, () => OneTagError, ["a"]);
            throwIf(u, makeTagsError, ["a"]);
            throwIf(u, ItemsError, { items: ["a"] });
            // @ts-expect-error a number list is not a tag list
            throwIf(u, TagsError, [1]);
            // @ts-expect-error a wide string is not a tag list
            throwIf(u, () => OneTagError, wideText);
        }

        expectTypeOf(check).toBeFunction();
    });

    it("forwards a factory and its parameters from a generic wrapper", () => {
        function ensure<P extends unknown[]>(
            condition: unknown,
            exception: ThrowIfFactory<P>,
            ...parameters: P
        ): void {
            throwIf(condition, exception, ...parameters);
            throwUnless(condition, exception, ...parameters);
        }

        function ensureAny(
            condition: unknown,
            exception: ThrowIfException<[number]>,
            status: number,
        ): void {
            // @ts-expect-error a message or an Error takes no parameters, so the full union cannot be forwarded
            throwIf(condition, exception, status);
        }

        function check(): void {
            ensure(u, HttpError, 404);
            // @ts-expect-error HttpError takes a number
            ensure(u, HttpError, "404");
        }

        expectTypeOf(ensure).toBeFunction();
        expectTypeOf(ensureAny).toBeFunction();
        expectTypeOf(check).toBeFunction();
    });

    it("accepts each constructor of an overloaded class", () => {
        function check(): void {
            throwIf(u, CodedError, "m");
            throwIf(u, CodedError, 404, "m");
            // @ts-expect-error no constructor takes a string and then a number
            throwIf(u, CodedError, "m", 404);
        }

        expectTypeOf(check).toBeFunction();
    });

    it("accepts a union of exceptions that take no extra arguments", () => {
        function check(): void {
            throwIf(u, maybeMessage);
            throwIf(u, messageOrClass);
            // @ts-expect-error a message takes no extra arguments
            throwIf(u, messageOrClass, "m");
        }

        expectTypeOf(check).toBeFunction();
    });

    it("narrows with an error class or a function", () => {
        function check(): void {
            throwIf(err, HttpError, 404);
            expectTypeOf(err).toEqualTypeOf<"" | "0" | null>();
            expectTypeOf(err).not.toEqualTypeOf<string | null>();
        }

        function checkFunction(): void {
            throwIf(num, (field: string) => new ValidationError(field), "x");
            expectTypeOf(num).toEqualTypeOf<0 | null>();
            expectTypeOf(num).not.toEqualTypeOf<number | null>();
        }

        expectTypeOf(check).toBeFunction();
        expectTypeOf(checkFunction).toBeFunction();
    });
});

describe("throwUnless", () => {
    it("narrows a nullable value to the non-null member", () => {
        function check(): void {
            throwUnless(user);
            expectTypeOf(user).toEqualTypeOf<{ name: string }>();
            expectTypeOf(user).not.toEqualTypeOf<{ name: string } | null>();
        }

        expectTypeOf(check).toBeFunction();
    });

    it("narrows the operands of a comparison", () => {
        function check(): void {
            throwUnless(user !== null);
            expectTypeOf(user).toEqualTypeOf<{ name: string }>();
            expectTypeOf(user).not.toEqualTypeOf<{ name: string } | null>();
        }

        function checkType(): void {
            throwUnless(typeof u === "string");
            expectTypeOf(u).toEqualTypeOf<string>();
            expectTypeOf(u).not.toBeUnknown();
        }

        expectTypeOf(check).toBeFunction();
        expectTypeOf(checkType).toBeFunction();
    });

    it("narrows a boolean to true", () => {
        function check(): void {
            throwUnless(flag);
            expectTypeOf(flag).toEqualTypeOf<true>();
            expectTypeOf(flag).not.toEqualTypeOf<boolean>();
        }

        expectTypeOf(check).toBeFunction();
    });

    it("removes every falsy literal from a union", () => {
        function check(): void {
            throwUnless(mixed);
            expectTypeOf(mixed).toEqualTypeOf<1 | "a">();
            expectTypeOf(mixed).not.toEqualTypeOf<0 | 1 | "" | "0" | "a">();
        }

        expectTypeOf(check).toBeFunction();
    });

    it("does not narrow unknown to never", () => {
        function check(): void {
            throwUnless(u);
            expectTypeOf(u).not.toBeNever();

            if (typeof u === "string") {
                expectTypeOf(u).toEqualTypeOf<string>();
                expectTypeOf(u).not.toBeNever();
            }
        }

        expectTypeOf(check).toBeFunction();
    });

    it("checks the extra arguments against the error class or the function", () => {
        function check(): void {
            // @ts-expect-error the function needs its field
            throwUnless(u, (field: string) => new ValidationError(field));
            // @ts-expect-error HttpError takes a number
            throwUnless(u, HttpError, "404");
            // @ts-expect-error a message takes no extra arguments
            throwUnless(u, "message", 1);
            // @ts-expect-error an error takes no extra arguments
            throwUnless(u, new Error("x"), 1);
            // @ts-expect-error HttpError takes a number, for a boolean condition too
            throwUnless(flag, HttpError, "404");
            // @ts-expect-error a message takes no extra arguments, for a boolean condition too
            throwUnless(flag, "message", 1);
            throwUnless(
                u,
                (field: string) => new ValidationError(field),
                "email",
            );
            throwUnless(u, Error, "m");
            throwUnless(u, TypeError, "m", { cause: u });
            throwUnless(u);
            throwUnless(u, "message");
            throwUnless(u, new Error("x"));
            throwUnless(false, ValidationError, "bad");
        }

        function generic<E extends Error>(cls: new (m: string) => E): void {
            throwUnless(u, cls, "m");
        }

        expectTypeOf(check).toBeFunction();
        expectTypeOf(generic).toBeFunction();
    });

    it("types a function's parameters from the extra arguments", () => {
        function check(): void {
            throwUnless(
                flag,
                (field) => {
                    expectTypeOf(field).toEqualTypeOf<string>();

                    return new ValidationError(field);
                },
                "email",
            );
            throwUnless(
                u,
                (field) => {
                    expectTypeOf(field).toEqualTypeOf<string>();

                    return new ValidationError(field);
                },
                "email",
            );
        }

        expectTypeOf(check).toBeFunction();
    });

    it("keeps a literal-typed parameter checkable", () => {
        function check(): void {
            throwUnless(u, KindError, "a");
            throwUnless(u, (k: "a" | "b") => new KindError(k), "a");
            throwUnless(flag, KindError, "a");
            throwUnless(flag, (k: "a" | "b") => new KindError(k), "a");
            // @ts-expect-error "z" is not a kind
            throwUnless(u, KindError, "z");
            // @ts-expect-error "z" is not a kind, for a boolean condition too
            throwUnless(flag, KindError, "z");
            throwUnless(u, () => KindError, "a");
            throwUnless(u, KindCodeError, "a");
            throwUnless(u, makeKindError, "a");
            // @ts-expect-error "z" is not a kind
            throwUnless(u, () => KindError, "z");
            // @ts-expect-error "z" is not a kind
            throwUnless(u, KindCodeError, "z");
            // @ts-expect-error "z" is not a kind
            throwUnless(u, makeKindError, "z");
            // @ts-expect-error a wide string is not a kind
            throwUnless(u, () => KindError, wideText);
            throwUnless(flag, () => KindError, "a");
            throwUnless(flag, KindCodeError, "a");
            throwUnless(flag, makeKindError, "a");
            // @ts-expect-error "z" is not a kind
            throwUnless(flag, () => KindError, "z");
            // @ts-expect-error "z" is not a kind
            throwUnless(flag, KindCodeError, "z");
            // @ts-expect-error "z" is not a kind
            throwUnless(flag, makeKindError, "z");
            // @ts-expect-error a wide string is not a kind
            throwUnless(flag, () => KindError, wideText);
        }

        expectTypeOf(check).toBeFunction();
    });

    it("accepts an array literal through the fallback", () => {
        function check(): void {
            throwUnless(u, TagsError, ["a"]);
            throwUnless(u, () => OneTagError, ["a"]);
            throwUnless(u, makeTagsError, ["a"]);
            throwUnless(u, ItemsError, { items: ["a"] });
            // @ts-expect-error a number list is not a tag list
            throwUnless(u, TagsError, [1]);
            // @ts-expect-error a wide string is not a tag list
            throwUnless(u, () => OneTagError, wideText);
            throwUnless(flag, TagsError, ["a"]);
            throwUnless(flag, () => OneTagError, ["a"]);
            throwUnless(flag, makeTagsError, ["a"]);
            throwUnless(flag, ItemsError, { items: ["a"] });
            // @ts-expect-error a number list is not a tag list
            throwUnless(flag, TagsError, [1]);
            // @ts-expect-error a wide string is not a tag list
            throwUnless(flag, () => OneTagError, wideText);
        }

        expectTypeOf(check).toBeFunction();
    });

    it("accepts each constructor of an overloaded class", () => {
        function check(): void {
            throwUnless(u, CodedError, "m");
            throwUnless(u, CodedError, 404, "m");
            // @ts-expect-error no constructor takes a string and then a number
            throwUnless(u, CodedError, "m", 404);
        }

        expectTypeOf(check).toBeFunction();
    });

    it("accepts a union of exceptions that take no extra arguments", () => {
        function check(): void {
            throwUnless(u, maybeMessage);
            throwUnless(flag, messageOrClass);
            // @ts-expect-error a message takes no extra arguments
            throwUnless(u, messageOrClass, "m");
        }

        expectTypeOf(check).toBeFunction();
    });

    it("narrows the operands of a comparison with every kind of exception", () => {
        function withMessage(): void {
            throwUnless(user !== null, "No user");
            expectTypeOf(user).toEqualTypeOf<{ name: string }>();
            expectTypeOf(user).not.toEqualTypeOf<{ name: string } | null>();
        }

        function withClass(): void {
            throwUnless(user !== null, HttpError, 404);
            expectTypeOf(user).toEqualTypeOf<{ name: string }>();
            expectTypeOf(user).not.toEqualTypeOf<{ name: string } | null>();
        }

        function withFunction(): void {
            throwUnless(
                user !== null,
                (field: string) => new ValidationError(field),
                "x",
            );
            expectTypeOf(user).toEqualTypeOf<{ name: string }>();
            expectTypeOf(user).not.toEqualTypeOf<{ name: string } | null>();
        }

        function withNarrowedValue(): void {
            throwUnless(num, HttpError, 404);
            expectTypeOf(num).toEqualTypeOf<number>();
            expectTypeOf(num).not.toEqualTypeOf<number | null>();
        }

        expectTypeOf(withMessage).toBeFunction();
        expectTypeOf(withClass).toBeFunction();
        expectTypeOf(withFunction).toBeFunction();
        expectTypeOf(withNarrowedValue).toBeFunction();
    });
});

describe("e", () => {
    it("takes a markup source, an enum case, a date or a scalar", () => {
        expectTypeOf(e)
            .parameter(0)
            .toEqualTypeOf<
                | Htmlable
                | DeferringDisplayableValue
                | { readonly name: string; readonly value: string | number }
                | Date
                | string
                | number
                | null
                | undefined
            >();
        expectTypeOf(e).parameter(0).not.toEqualTypeOf<string>();
        expectTypeOf(e).returns.toEqualTypeOf<string>();
    });

    it("rejects any other object with a text", () => {
        // @ts-expect-error a list has no markup
        e(["<b>"]);
        // @ts-expect-error only a date is read as its text
        e(new RegExp("<b>"));
    });

    it("rejects an enum-shaped value with a numeric name", () => {
        // @ts-expect-error a name must be a string
        e({ name: 1, value: "<b>" });
    });
});

describe("Htmlable", () => {
    it("is an object with toHtml", () => {
        expectTypeOf<Htmlable>().toEqualTypeOf<{
            toHtml(): string | null;
        }>();
        expectTypeOf<Htmlable>().not.toEqualTypeOf<{
            toHtml(): string;
        }>();
    });
});

describe("an all-primitive union", () => {
    it("narrows within its input, never to object", () => {
        expectTypeOf<FilledNarrow<Primitives>>().toExtend<Primitives>();
        expectTypeOf<BlankNarrow<Primitives>>().toExtend<Primitives>();
        expectTypeOf<
            FilledNarrow<Primitives | null>
        >().toExtend<Primitives | null>();
        expectTypeOf<
            BlankNarrow<Primitives | null>
        >().toExtend<Primitives | null>();
        // Negative control: object is what the widening used to add.
        expectTypeOf<FilledNarrow<Primitives>>().not.toExtend<object>();
        expectTypeOf<object>().not.toExtend<FilledNarrow<Primitives>>();
    });

    it("passes transform's callback a value within the union", () => {
        transform(prims, (v) => {
            expectTypeOf(v).toExtend<Primitives>();

            return v;
        });
        transform(primsOrNull, (v) => {
            expectTypeOf(v).toExtend<Primitives>();

            return v;
        });
    });
});

describe("a function that answers a class with literal and array parameters", () => {
    it("accepts the literal and the array the constructor takes", () => {
        function check(): void {
            throwIf(u, () => KindTagsError, "a", ["x"]);
            throwUnless(flag, () => KindTagsError, "a", ["x"]);
            throwUnless(u, () => KindTagsError, "a", ["x"]);
        }

        expectTypeOf(check).toBeFunction();
    });

    it("rejects a literal the constructor does not take", () => {
        function check(): void {
            // @ts-expect-error "z" is not a kind
            throwIf(u, () => KindTagsError, "z", ["x"]);
        }

        expectTypeOf(check).toBeFunction();
    });
});

describe("useTimezone", () => {
    it("takes a name or null", () => {
        expectTypeOf(useTimezone).parameters.toEqualTypeOf<
            [timezone: string | null]
        >();
        expectTypeOf(useTimezone).returns.toEqualTypeOf<void>();
        expectTypeOf(useTimezone).parameters.not.toEqualTypeOf<
            [timezone: string]
        >();
    });
});

describe("withTimezone", () => {
    it("returns what the callback returns", () => {
        function check(): void {
            const result = withTimezone("UTC", () => 1);

            expectTypeOf(result).toEqualTypeOf<number>();
            expectTypeOf(result).not.toEqualTypeOf<number | void>();
        }

        expectTypeOf(check).toBeFunction();
    });
});

describe("defaultTimezone", () => {
    it("returns a name", () => {
        expectTypeOf(defaultTimezone).returns.toEqualTypeOf<string>();
        expectTypeOf(defaultTimezone).returns.not.toEqualTypeOf<
            string | null
        >();
    });
});
