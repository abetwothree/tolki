import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import vm from "node:vm";

import { collect } from "@tolki/collection";
import { str } from "@tolki/str";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
    blank,
    classBasename,
    e,
    filled,
    optional,
    pregReplaceArray,
    retry,
    RuntimeException,
    tap,
    throwIf,
    throwUnless,
    transform,
    withValue,
} from "../src/index.js";

class CountableFixture {
    constructor(private readonly size: number) {}

    count(): number {
        return this.size;
    }
}

class StringableFixture {
    constructor(private readonly text: string) {}

    toString(): string {
        return this.text;
    }
}

const blankInputs: unknown[] = [
    null,
    undefined,
    "",
    "   ",
    "\n\t",
    "\0",
    "\v\f",
    [],
    {},
    Object.create(null),
    new Map(),
    new Set(),
    new CountableFixture(0),
    new StringableFixture("  "),
    collect([]),
    str("  "),
];

const filledInputs: unknown[] = [
    "\u00A0",
    "\u2003",
    "0",
    "a",
    " a ",
    0,
    -1,
    -0,
    Number.NaN,
    Infinity,
    0n,
    true,
    false,
    [0],
    [null],
    { a: null },
    { count: () => 0 },
    new Map([["a", 1]]),
    new Set([1]),
    new CountableFixture(2),
    new StringableFixture(" x "),
    collect([0]),
    str(" x "),
    () => 1,
    new Date(0),
    Symbol("s"),
    new (class {})(),
    new WeakMap(),
    { name: "A", value: "a" },
];

describe("blank", () => {
    it("treats null and undefined as blank", () => {
        // docs/php-parity/Helpers/blank.json, "blank-null"
        expect(blank(null)).toBe(true);
        // JS-only: undefined reads as PHP's null
        expect(blank(undefined)).toBe(true);
    });

    it("trims only the characters PHP's trim() strips", () => {
        // docs/php-parity/Helpers/blank.json, "blank-empty-string", "blank-spaces", "blank-newline-tab", "blank-nul",
        // "blank-vertical-tab-form-feed"
        for (const value of ["", "   ", "\n\t", "\0", "\v\f"]) {
            expect(blank(value)).toBe(true);
        }

        // docs/php-parity/Helpers/blank.json, "blank-nbsp", "blank-em-space", "blank-zero-string", "blank-a",
        // "blank-padded-a"
        for (const value of ["\u00A0", "\u2003", "0", "a", " a "]) {
            expect(blank(value)).toBe(false);
        }
    });

    it("never treats a number, bigint or boolean as blank", () => {
        // docs/php-parity/Helpers/blank.json, "blank-zero", "blank-minus-one", "blank-zero-float", "blank-minus-zero",
        // "blank-nan", "blank-inf", "blank-true", "blank-false"
        for (const value of [0, -1, -0, Number.NaN, Infinity, true, false]) {
            expect(blank(value)).toBe(false);
        }

        // JS-only: a bigint is a PHP int
        expect(blank(0n)).toBe(false);
    });

    it("counts the entries of an array, a plain object, a Map or a Set", () => {
        // docs/php-parity/Helpers/blank.json, "blank-empty-array", "blank-empty-array-object"
        for (const value of [[], {}, Object.create(null)]) {
            expect(blank(value)).toBe(true);
        }

        // JS-only: PHP has no Map or Set; they count their size as an array does
        expect(blank(new Map())).toBe(true);
        expect(blank(new Set())).toBe(true);

        // docs/php-parity/Helpers/blank.json, "blank-list-of-zero", "blank-list-of-null", "blank-keyed-null"
        for (const value of [[0], [null], { a: null }]) {
            expect(blank(value)).toBe(false);
        }

        // JS-only: a list can have a length and no item, which is an empty array to PHP
        expect(blank(new Array(3))).toBe(true);
        expect(blank(Object.assign(new Array(1), { 1: null }))).toBe(false);

        // JS-only: a plain object stands for a PHP array, so its `count` key is an entry, not a count() method
        expect(blank({ count: () => 0 })).toBe(false);
        // JS-only: a plain object's own `toString` key is an entry too, never a Stringable
        expect(blank({ toString: () => "  " })).toBe(false);
        // JS-only: PHP has no Map or Set; they count their size as an array does
        expect(blank(new Map([["a", 1]]))).toBe(false);
        expect(blank(new Set([1]))).toBe(false);
    });

    it("counts a Countable and trims a Stringable", () => {
        // docs/php-parity/Helpers/blank.json, "blank-countable-zero"
        expect(blank(new CountableFixture(0))).toBe(true);
        // JS-only: the probe has no non-empty Countable; the "blank-collection-of-zero" row shows the same rule
        expect(blank(new CountableFixture(2))).toBe(false);
        // docs/php-parity/Helpers/blank.json, "blank-to-string-spaces"
        expect(blank(new StringableFixture("  "))).toBe(true);
        // JS-only: the probe has no non-blank __toString class; "blank-filled-stringable" shows the same rule
        expect(blank(new StringableFixture(" x "))).toBe(false);
    });

    // JS-only: PHP reads a Countable's count() once; a getter that counts its reads must see one.
    it("reads count once", () => {
        let reads = 0;
        class Counted {
            get count() {
                const read = ++reads;

                return () => read;
            }
        }

        expect(blank(new Counted())).toBe(false);
        expect(reads).toBe(1);
    });

    it("reads an empty Collection and a blank Stringable as blank", () => {
        // docs/php-parity/Helpers/blank.json, "blank-empty-collection", "blank-collection-of-zero"
        expect(blank(collect([]))).toBe(true);
        expect(blank(collect([0]))).toBe(false);
        // docs/php-parity/Helpers/blank.json, "blank-blank-stringable", "blank-filled-stringable"
        expect(blank(str("  "))).toBe(true);
        expect(blank(str(" x "))).toBe(false);
    });

    it("never treats a function, Date, symbol or other object as blank", () => {
        // docs/php-parity/Helpers/blank.json, "blank-closure", "blank-datetime", "blank-std-class", "blank-enum-case"
        for (const value of [
            () => 1,
            new Date(0),
            new (class {})(),
            new WeakMap(),
            { name: "A", value: "a" },
        ]) {
            expect(blank(value)).toBe(false);
        }

        // JS-only: PHP has no symbol
        expect(blank(Symbol("s"))).toBe(false);
    });

    it("reads a plain object of another realm as an array", () => {
        // JS-only: PHP has no realms; an iframe or Node's vm makes objects with built-ins of their own.
        expect(blank(vm.runInNewContext("({})"))).toBe(true);
        expect(blank(vm.runInNewContext("({ b: 1 })"))).toBe(false);
    });
});

describe("classBasename", () => {
    it("takes the last segment of a namespaced name", () => {
        // docs/php-parity/Helpers/class_basename.json, "class-basename-namespaced", "class-basename-bare",
        // "class-basename-leading-backslash", "class-basename-doubled-backslashes",
        // "class-basename-trailing-backslash", "class-basename-mixed-slashes"
        for (const name of [
            "Foo\\Bar\\Baz",
            "Baz",
            "\\Baz",
            "\\\\Baz\\",
            "\\Foo\\Bar\\Baz\\",
            "\\Foo/Bar\\Baz/",
        ]) {
            expect(classBasename(name)).toBe("Baz");
        }
    });

    it("drops forward slashes the way basename() does", () => {
        // docs/php-parity/Helpers/class_basename.json, "class-basename-forward-slashes",
        // "class-basename-repeated-slashes"
        expect(classBasename("/Foo/Bar/Baz/")).toBe("Baz");
        expect(classBasename("/Foo///Bar/Baz//")).toBe("Baz");
    });

    it("names an object by its constructor", () => {
        // docs/php-parity/Helpers/class_basename.json, "class-basename-std-class",
        // "class-basename-namespaced-object"
        // JS-only: an object is named by its JavaScript constructor, not by a PHP class
        expect(classBasename(new Counter())).toBe("Counter");
        expect(classBasename({})).toBe("Object");
        // JS-only: a null-prototype object has no constructor and reads as a plain object
        expect(classBasename(Object.create(null))).toBe("Object");
        // JS-only: a prototype chain that never reaches Object.prototype has no constructor either
        expect(classBasename(Object.create(Object.create(null)))).toBe(
            "Object",
        );
    });

    it("reads the constructor from the prototype, not the object's own data", () => {
        // JS-only: an own `constructor` key is data, so it never names the class
        expect(classBasename({ constructor: { name: 3 } })).toBe("Object");
        expect(classBasename({ constructor: { name: "Fake" } })).toBe("Object");
        expect(classBasename({ constructor: undefined })).toBe("Object");
    });

    it("falls back to Object when the constructor's name is not a non-empty string", () => {
        // JS-only: a prototype whose constructor name is a number or empty names nothing
        const numeric = Object.create({ constructor: { name: 3 } }) as object;
        const empty = Object.create({ constructor: { name: "" } }) as object;

        expect(classBasename(numeric)).toBe("Object");
        expect(classBasename(empty)).toBe("Object");
    });

    it("names a class by its own name", () => {
        // JS-only: the JavaScript form of class_basename(User::class)
        expect(classBasename(Counter)).toBe("Counter");
        expect(classBasename(class Bar {})).toBe("Bar");
    });

    it("returns an empty string when the class name is not a string", () => {
        // JS-only: a static `name` method replaces Function.name, and PHP classes have no such property
        expect(
            classBasename(
                class {
                    static name() {
                        return "x";
                    }
                },
            ),
        ).toBe("");
        // JS-only: Function.name can be redefined to any value
        const renamed = function () {};
        Object.defineProperty(renamed, "name", { value: 3 });

        expect(classBasename(renamed)).toBe("");
    });

    it("handles the edge cases", () => {
        // docs/php-parity/Helpers/class_basename.json, "class-basename-digit-string", "class-basename-empty",
        // "class-basename-one-backslash", "class-basename-two-backslashes", "class-basename-one-slash",
        // "class-basename-three-slashes", "class-basename-dot-dot"
        expect(classBasename("1")).toBe("1");
        expect(classBasename("")).toBe("");
        expect(classBasename("\\")).toBe("");
        expect(classBasename("\\\\")).toBe("");
        expect(classBasename("/")).toBe("");
        expect(classBasename("///")).toBe("");
        expect(classBasename("\\Foo\\Bar\\Baz\\..\\")).toBe("..");
    });

    it("casts a number to its string", () => {
        // docs/php-parity/Helpers/class_basename.json, "class-basename-int"
        expect(Reflect.apply(classBasename, undefined, [1])).toBe("1");
    });
});

const htmlable = (html: string | null): { toHtml: () => string | null } => ({
    toHtml: () => html,
});

const deferring = (
    resolved: unknown,
): { resolveDisplayableValue: () => unknown } => ({
    resolveDisplayableValue: () => resolved,
});

function entityNames(): string[] {
    const file = resolve(
        __dirname,
        "../../../docs/php-parity/Php/htmlspecialchars.json",
    );
    const { probes } = JSON.parse(readFileSync(file, "utf8")) as {
        probes: { label: string; value: string[] }[];
    };
    const row = probes.find(
        ({ label }) => label === "htmlspecialchars-recognised-entity-names",
    );

    return row?.value ?? [];
}

describe("e", () => {
    it("escapes quotes and tags", () => {
        // docs/php-parity/Helpers/e.json, "e-quotes-and-tags"
        expect(e("A 'quote' is <b>bold</b>")).toBe(
            "A &#039;quote&#039; is &lt;b&gt;bold&lt;/b&gt;",
        );
    });

    it("returns an Htmlable's markup as is", () => {
        // docs/php-parity/Helpers/e.json, "e-htmlable", "e-htmlable-null"
        expect(e(htmlable("<b>"))).toBe("<b>");
        expect(e(htmlable(null))).toBe("");
    });

    it("resolves a deferring value, then escapes it", () => {
        // docs/php-parity/Helpers/e.json, "e-deferring"
        expect(e(deferring("<i>"))).toBe("&lt;i&gt;");
    });

    it("returns the markup of a deferring value that resolves to an Htmlable", () => {
        // docs/php-parity/Helpers/e.json, "e-deferring-htmlable"
        expect(e(deferring(htmlable("<b>")))).toBe("<b>");
    });

    it("writes a deferring value that resolves to an enum case as its value", () => {
        // docs/php-parity/Helpers/e.json, "e-deferring-enum"
        expect(e(deferring({ name: "Bold", value: "<b>" }))).toBe("&lt;b&gt;");
    });

    it("resolves a deferring value twice, as PHP does", () => {
        // docs/php-parity/Helpers/e.json, "e-deferring-nested", "e-deferring-nested-htmlable",
        // "e-deferring-nested-enum"
        expect(e(deferring(deferring("<i>")))).toBe("&lt;i&gt;");
        expect(e(deferring(deferring(htmlable("<b>"))))).toBe("<b>");
        expect(e(deferring(deferring({ name: "Bold", value: "<b>" })))).toBe(
            "&lt;b&gt;",
        );
    });

    it("throws when the second pass reaches an Htmlable returning null", () => {
        // docs/php-parity/Helpers/e.json, "e-deferring-htmlable-null"; "e-htmlable-null" is "" on the first pass
        expect(() => e(deferring(deferring(htmlable(null))))).toThrow(
            new TypeError(
                "e(): Return value must be of type string, null returned",
            ),
        );
        // JS-only: undefined is PHP's null here
        expect(() =>
            e(deferring(deferring({ toHtml: () => undefined }))),
        ).toThrow(TypeError);
        expect(e(deferring(htmlable(null)))).toBe("");
    });

    it("throws for a third deferring level", () => {
        // docs/php-parity/Helpers/e.json, "e-deferring-three-levels" is a TypeError; JS-only: the message differs
        class Deferred {
            constructor(private readonly inner: unknown) {}

            resolveDisplayableValue(): unknown {
                return this.inner;
            }
        }

        expect(() =>
            e(new Deferred(new Deferred(new Deferred("<i>")))),
        ).toThrow(Error);
    });

    it("writes an enum case as its value", () => {
        // docs/php-parity/Helpers/e.json, "e-string-enum", "e-string-enum-markup"
        expect(e({ name: "A", value: "a" })).toBe("a");
        expect(e({ name: "Bold", value: "<b>" })).toBe("&lt;b&gt;");
        // docs/php-parity/Helpers/e.json, "e-int-enum"
        expect(e({ name: "Admin", value: 1 })).toBe("1");
    });

    it("replaces a lone surrogate", () => {
        // JS-only: a JavaScript string cannot hold invalid UTF-8; a lone surrogate is the closest input, and
        // docs/php-parity/Helpers/e.json, "e-invalid-utf8" shows PHP substituting U+FFFD as well
        expect(e("a\uD800b")).toBe("a\uFFFDb");
    });

    it("double encodes unless told otherwise", () => {
        // docs/php-parity/Helpers/e.json, "e-double-encodes", "e-keeps-entities", "e-keeps-entities-markup"
        expect(e('& &amp; "')).toBe("&amp; &amp;amp; &quot;");
        expect(e('& &amp; "', false)).toBe("&amp; &amp; &quot;");
        expect(e("<script>&amp;alert('x')</script>", false)).toBe(
            "&lt;script&gt;&amp;alert(&#039;x&#039;)&lt;/script&gt;",
        );
    });

    it("writes an integer as its digits", () => {
        // docs/php-parity/Helpers/e.json, "e-int", "e-int-no-double-encode"
        expect(e(10)).toBe("10");
        expect(e(0, false)).toBe("0");
    });

    it("casts a float as PHP does", () => {
        // docs/php-parity/Helpers/e.json, "e-float", "e-float-sum", "e-float-large"
        expect(e(1.5)).toBe("1.5");
        expect(e(0.1 + 0.2)).toBe("0.3");
        expect(e(1e25)).toBe("1.0E+25");
    });

    it("writes null and undefined as an empty string", () => {
        // docs/php-parity/Helpers/e.json, "e-null"
        expect(e(null)).toBe("");
        // JS-only: undefined reads as PHP's null
        expect(e(undefined)).toBe("");
    });

    it("casts a boolean as PHP does", () => {
        // docs/php-parity/Helpers/e.json, "e-true", "e-false"
        expect(Reflect.apply(e, undefined, [true])).toBe("1");
        expect(Reflect.apply(e, undefined, [false])).toBe("");
    });

    it("keeps the entities PHP recognises when not double encoding", () => {
        // docs/php-parity/Helpers/e.json, "e-no-double-encode-entities"
        const inputs = [
            "&amp;",
            "&foo;",
            "&apos;",
            "&#039;",
            "&#x27;",
            "&#X27;",
            "&#0;",
            "&#65;",
            "&#xD800;",
            "&#1114112;",
            "&amp",
            "& ",
            "&nbsp;",
            "&NBSP;",
            "&Auml;",
            "&#x;",
            "&#;",
            "&#xG;",
            "&#x41;",
            "&#X41;",
            "&#00065;",
            "&#xFFFFFFFFF;",
            "&#1114111;",
            "&#x10FFFF;",
            "&#x110000;",
            "&#9;",
            "&#31;",
            "&#128;",
            "&#159;",
            "&#65 ;",
            "&#+65;",
            "&AMP;",
            "&#x0x41;",
            "&#X0X41;",
            "&#x0x10FFFF;",
            "&#x0x;",
            "&#x00x41;",
            "&#x0x110000;",
        ];
        const expected = [
            "&amp;",
            "&amp;foo;",
            "&amp;apos;",
            "&#039;",
            "&#x27;",
            "&#X27;",
            "&#0;",
            "&#65;",
            "&#xD800;",
            "&amp;#1114112;",
            "&amp;amp",
            "&amp; ",
            "&nbsp;",
            "&amp;NBSP;",
            "&Auml;",
            "&amp;#x;",
            "&amp;#;",
            "&amp;#xG;",
            "&#x41;",
            "&#X41;",
            "&#00065;",
            "&amp;#xFFFFFFFFF;",
            "&#1114111;",
            "&#x10FFFF;",
            "&amp;#x110000;",
            "&#9;",
            "&#31;",
            "&#128;",
            "&#159;",
            "&amp;#65 ;",
            "&amp;#+65;",
            "&amp;AMP;",
            "&#x0x41;",
            "&#X0X41;",
            "&#x0x10FFFF;",
            "&amp;#x0x;",
            "&amp;#x00x41;",
            "&amp;#x0x110000;",
        ];

        expect(inputs.map((input) => e(input, false))).toEqual(expected);
    });

    it("keeps every entity PHP recognises", () => {
        const names = entityNames();

        expect(names).toHaveLength(253);

        // docs/php-parity/Php/htmlspecialchars.json, "htmlspecialchars-recognised-entity-names"
        for (const name of names) {
            expect(e(`&${name};`, false)).toBe(`&${name};`);
        }
    });

    it("throws for a Date of another realm", () => {
        // JS-only: PHP has no realms; an iframe or Node's vm makes objects with built-ins of their own.
        const date: unknown = vm.runInNewContext("new Date(0)");

        expect(() => Reflect.apply(e, undefined, [date]) as string).toThrow(
            new Error("Object of class Date could not be converted to string"),
        );
    });
});

describe("filled", () => {
    it("is the negation of blank", () => {
        // docs/php-parity/Helpers/filled.json, every "filled-*" row is the negation of its "blank-*" row
        // JS-only: the undefined, 0n, Symbol, Map, Set and Countable inputs have no probe row (see the blank tests)
        for (const value of blankInputs) {
            expect(filled(value)).toBe(false);
        }

        for (const value of filledInputs) {
            expect(filled(value)).toBe(true);
        }
    });
});

describe("optional", () => {
    it("calls the callback with a present value", () => {
        // docs/php-parity/Helpers/optional.json, "optional-ten"
        expect(optional(10, (n) => n * 2)).toBe(20);
    });

    it("returns null for null without calling the callback", () => {
        const callback = vi.fn(() => "ran");

        // docs/php-parity/Helpers/optional.json, "optional-null"
        expect(optional(null, callback)).toBeNull();
        // JS-only: undefined reads as PHP's null
        expect(optional(undefined, callback)).toBeNull();
        expect(callback).not.toHaveBeenCalled();
    });

    it("calls the callback for falsy values that are not null", () => {
        // docs/php-parity/Helpers/optional.json, "optional-zero", "optional-false"
        expect(optional(0, (n) => n + 1)).toBe(1);
        expect(optional(false, () => "ran")).toBe("ran");
    });
});

describe("pregReplaceArray", () => {
    it("replaces each match with the next replacement", () => {
        // docs/php-parity/Helpers/preg_replace_array.json, "preg-replace-array-named-placeholders",
        // "preg-replace-array-one", "preg-replace-array-two"
        expect(
            pregReplaceArray(
                /:[a-z_]+/,
                ["8:30", "9:00"],
                "The event will take place between :start and :end",
            ),
        ).toBe("The event will take place between 8:30 and 9:00");
        expect(pregReplaceArray(/%s/, ["Taylor"], "Hi, %s")).toBe("Hi, Taylor");
        expect(pregReplaceArray(/%s/, ["Taylor", "Otwell"], "Hi, %s %s")).toBe(
            "Hi, Taylor Otwell",
        );
    });

    it("blanks the matches once the replacements run out", () => {
        // docs/php-parity/Helpers/preg_replace_array.json, "preg-replace-array-no-replacements"
        expect(pregReplaceArray(/%s/, [], "Hi, %s %s")).toBe("Hi,  ");
    });

    it("leaves a subject with no match as is", () => {
        // docs/php-parity/Helpers/preg_replace_array.json, "preg-replace-array-more-replacements",
        // "preg-replace-array-empty-subject", "preg-replace-array-empty-pattern"
        expect(pregReplaceArray(/%s/, ["a", "b", "c"], "Hi")).toBe("Hi");
        expect(pregReplaceArray(/%s/, ["a"], "")).toBe("");
        expect(pregReplaceArray(new RegExp(""), [], "")).toBe("");
    });

    it("casts each replacement as PHP does", () => {
        // docs/php-parity/Helpers/preg_replace_array.json, "preg-replace-array-falsy-values",
        // "preg-replace-array-scalar-casts"
        expect(
            pregReplaceArray(/%s/, ["0", 0, false, null], "%s|%s|%s|%s"),
        ).toBe("0|0||");
        expect(
            pregReplaceArray(/%s/, [1, true, null, 1.5], "%s|%s|%s|%s"),
        ).toBe("1|1||1.5");
    });

    it("writes a class by its source", () => {
        // docs/php-parity/Helpers/preg_replace_array-class-name.json, "preg-replace-array-class-name"
        // JS-only: PHP writes the class name, which a minifier changes here.
        class Panel {}

        expect(pregReplaceArray(/%s/, [Panel], "Hi, %s")).toBe(
            `Hi, ${String(Panel)}`,
        );
    });

    it("throws for a function in the list", () => {
        // docs/php-parity/Helpers/preg_replace_array-class-name.json, "preg-replace-array-closure"
        expect(() => pregReplaceArray(/%s/, [() => "x"], "%s")).toThrow(
            new Error(
                "Object of class Closure could not be converted to string",
            ),
        );
    });

    it("casts a value only when a match takes it", () => {
        // docs/php-parity/Helpers/preg_replace_array-class-name.json, "preg-replace-array-closure-not-taken"
        expect(pregReplaceArray(/%s/, ["a", () => "x"], "%s")).toBe("a");
    });

    it("replaces every match whatever the pattern's flags or lastIndex", () => {
        // JS-only: a RegExp carries flags and lastIndex that a PHP pattern string does not
        expect(pregReplaceArray(/:\w+/, ["a", "b"], ":x :y")).toBe("a b");

        const global = /:\w+/g;
        const replacements = ["a", "b"];

        global.lastIndex = 2;

        expect(pregReplaceArray(global, replacements, ":x :y")).toBe("a b");
        expect(pregReplaceArray(global, replacements, ":x :y")).toBe("a b");
        expect(global.lastIndex).toBe(2);
        expect(replacements).toEqual(["a", "b"]);
    });

    it("matches only where the last match ended for a sticky pattern", () => {
        // JS-only: a PHP pattern with the /A anchor behaves the same way
        expect(pregReplaceArray(/:\w+/y, ["a", "b"], ":x :y")).toBe("a :y");
    });

    it("inserts a replacement literally", () => {
        // docs/php-parity/Helpers/preg_replace_array.json, "preg-replace-array-dollar-sequences"
        expect(pregReplaceArray(/%s/, ["$0", "\\1", "$1"], "%s %s %s")).toBe(
            "$0 \\1 $1",
        );
        // JS-only: `$&` is a JavaScript replacement pattern that PHP does not have
        expect(pregReplaceArray(/%s/, ["$&"], "%s")).toBe("$&");
    });

    it("skips the holes of a sparse array", () => {
        const sparse: string[] = [];

        sparse[2] = "A";
        sparse[10] = "B";

        // docs/php-parity/Helpers/preg_replace_array.json, "preg-replace-array-sparse-keys"
        expect(pregReplaceArray(/%s/, sparse, "%s %s")).toBe("A B");
        expect(sparse).toHaveLength(11);
    });

    it("takes the values of an object in insertion order", () => {
        // JS-only: a JavaScript array has no string keys; docs/php-parity/Helpers/preg_replace_array.json,
        // "preg-replace-array-string-keys" is the nearest case, read here through Object.values
        expect(
            pregReplaceArray(
                /%s/,
                Object.values({ first: "A", second: "B" }),
                "%s %s",
            ),
        ).toBe("A B");
    });

    it("reads an advanced iterator's array from its first value", () => {
        // JS-only: a JavaScript array has no internal pointer; docs/php-parity/Helpers/preg_replace_array.json,
        // "preg-replace-array-pointer-not-at-start" is the nearest case, read here with an iterator already advanced
        const names = ["Taylor", "Otwell"];
        const iterator = names.values();

        iterator.next();

        expect(pregReplaceArray(/%s/, names, "Hi, %s %s")).toBe(
            "Hi, Taylor Otwell",
        );
    });
});

class Counter {
    #count = 0;

    name: string | null = null;

    increment(): void {
        this.#count++;
    }

    get count(): number {
        return this.#count;
    }

    setName(name: string): this {
        this.name = name;

        return this;
    }
}

describe("retry", () => {
    // JS-only: PHP's NaN count never stops; here it rejects before the first attempt.
    it("rejects a NaN count without calling the callback", async () => {
        const callback = vi.fn(() => 1);

        await expect(retry(Number.NaN, callback)).rejects.toThrow(RangeError);
        expect(callback).not.toHaveBeenCalled();
    });

    // JS-only: above 2 ** 53 a countdown by one never reaches 1, so it rejects before the first attempt.
    it("rejects a finite count above the safe integers without calling the callback", async () => {
        const callback = vi.fn(() => 1);

        await expect(retry(2 ** 54, callback)).rejects.toThrow(RangeError);
        await expect(
            retry(Number.MAX_SAFE_INTEGER + 2, callback),
        ).rejects.toThrow(RangeError);
        expect(callback).not.toHaveBeenCalled();
    });

    it("accepts the largest safe count and Infinity", async () => {
        await expect(retry(Number.MAX_SAFE_INTEGER, () => 1)).resolves.toBe(1);
        await expect(retry(Infinity, () => 2)).resolves.toBe(2);
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
    });

    /** Runs retry under fake timers, collecting each timer delay and every attempt the callback saw. */
    async function run(
        failures: number,
        start: (
            callback: (attempt: number) => number,
        ) => ReturnType<typeof retry<number>>,
    ) {
        vi.useFakeTimers();
        const attempts: number[] = [];
        const thrown: Error[] = [];
        const timer = vi.spyOn(globalThis, "setTimeout");

        const promise = start((attempt) => {
            attempts.push(attempt);

            if (attempt <= failures) {
                const failure = new RuntimeException(`failed ${attempt}`);
                thrown.push(failure);

                throw failure;
            }

            return attempt;
        });
        const settled = promise.then(
            (value): { value?: number; error?: unknown } => ({ value }),
            (error: unknown): { value?: number; error?: unknown } => ({
                error,
            }),
        );

        await vi.runAllTimersAsync();

        const delays = timer.mock.calls.map(([, delay]) => delay ?? 0);

        return { ...(await settled), attempts, delays, thrown };
    }

    it("returns the result after failures, waiting between attempts", async () => {
        const outcome = await run(2, (cb) => retry(3, cb, 100));

        // docs/php-parity/Helpers/retry.json, "retry-succeeds-after-failures"
        expect(outcome).toMatchObject({
            value: 3,
            attempts: [1, 2, 3],
            delays: [100, 100],
        });
    });

    it("rethrows the last error once the attempts are spent", async () => {
        const outcome = await run(99, (cb) => retry(3, cb, 100));

        // docs/php-parity/Helpers/retry.json, "retry-rethrows-last-error"
        expect(outcome.error).toBe(outcome.thrown[2]);
        expect((outcome.error as Error).message).toBe("failed 3");
        expect(outcome.attempts).toEqual([1, 2, 3]);
        expect(outcome.delays).toEqual([100, 100]);
    });

    it("takes the waits from a backoff list", async () => {
        const outcome = await run(2, (cb) => retry([10, 20], cb));

        // docs/php-parity/Helpers/retry.json, "retry-backoff-list"
        expect(outcome).toMatchObject({
            value: 3,
            attempts: [1, 2, 3],
            delays: [10, 20],
        });
    });

    it("makes one more attempt than the backoff list is long", async () => {
        const outcome = await run(99, (cb) => retry([50, 100, 200], cb));

        // docs/php-parity/Helpers/retry.json, "retry-backoff-list-exhausted"
        expect((outcome.error as Error).message).toBe("failed 4");
        expect(outcome.attempts).toEqual([1, 2, 3, 4]);
        expect(outcome.delays).toEqual([50, 100, 200]);
    });

    it("computes each wait with a sleep callback", async () => {
        const outcome = await run(2, (cb) =>
            retry(3, cb, (attempt) => attempt * 10),
        );

        // docs/php-parity/Helpers/retry.json, "retry-sleep-closure"
        expect(outcome).toMatchObject({
            value: 3,
            attempts: [1, 2, 3],
            delays: [10, 20],
        });
    });

    it("hands the sleep callback the attempt and the error", async () => {
        const seen: [number, unknown][] = [];

        await run(1, (cb) =>
            retry(2, cb, (attempt, error) => {
                seen.push([attempt, error]);

                return 1;
            }),
        );

        // docs/php-parity/Helpers/retry.json, "retry-sleep-closure-receives-error"
        expect(seen.map(([attempt]) => attempt)).toEqual([1]);
        expect(seen.map(([, error]) => (error as Error).message)).toEqual([
            "failed 1",
        ]);
    });

    it("sets no timer when the sleep callback answers 0", async () => {
        const outcome = await run(1, (cb) => retry(2, cb, () => 0));

        // docs/php-parity/Helpers/retry.json, "retry-sleep-closure-zero"
        // JS-only: PHP calls usleep(0) for a closure that answers 0, while the port skips the timer
        expect(outcome).toMatchObject({
            value: 2,
            attempts: [1, 2],
            delays: [],
        });
    });

    // JS-only: PHP throws from Carbon on the wait; the port throws a RangeError before any timer.
    it.each([
        [Infinity, "retry-infinite-sleep"],
        [Number.NaN, "retry-nan-sleep"],
    ])("rejects a %s wait with a RangeError", async (wait) => {
        const fail = vi.fn(() => {
            throw new Error("failed");
        });

        // docs/php-parity/Helpers/retry.json, "retry-infinite-sleep" and "retry-nan-sleep"
        await expect(retry(2, fail, wait)).rejects.toThrow(RangeError);
        await expect(retry([wait], fail)).rejects.toThrow(RangeError);
        await expect(retry(2, fail, () => wait)).rejects.toThrow(RangeError);
        expect(fail).toHaveBeenCalledTimes(3);
    });

    // JS-only: PHP throws a TypeError for a non-numeric string and Carbon's error for "1e999"; the port a RangeError.
    it.each(["Infinity", "1e999", "abc"])(
        "rejects a %s string wait with a RangeError",
        async (text) => {
            const fail = vi.fn(() => {
                throw new Error("failed");
            });
            const wait = text as unknown as number;

            await expect(retry(2, fail, wait)).rejects.toThrow(RangeError);
            await expect(retry([wait], fail)).rejects.toThrow(RangeError);
            await expect(retry(2, fail, () => wait)).rejects.toThrow(
                RangeError,
            );
        },
    );

    // JS-only: Laravel's errors for these waits do not chain the callback's error; the port keeps it as the cause.
    it.each([
        ["a string", "abc", "NaN"],
        ["an object", { valueOf: () => Infinity }, "Infinity"],
    ])(
        "names the number %s wait converts to and keeps the callback's error",
        async (_name, raw, shown) => {
            const failure = new Error("failed");
            const error: unknown = await retry(
                2,
                () => {
                    throw failure;
                },
                raw as unknown as number,
            ).catch((caught: unknown) => caught);

            expect(error).toBeInstanceOf(RangeError);
            expect((error as RangeError).message).toBe(
                `retry() needs a finite wait, not ${shown}.`,
            );
            expect((error as RangeError).cause).toBe(failure);
        },
    );

    // JS-only: a JavaScript caller's closure may answer nothing; the port reads that as no wait.
    it("treats a wait of undefined as no wait", async () => {
        const outcome = await run(1, (cb) =>
            retry(2, cb, (() => undefined) as unknown as () => number),
        );

        expect(outcome).toMatchObject({
            value: 2,
            attempts: [1, 2],
            delays: [],
        });
    });

    it.each<[string, Parameters<typeof run>[1]]>([
        ["a number", (cb) => retry(2, cb, -Infinity)],
        ["a function", (cb) => retry(2, cb, () => -Infinity)],
        ["a list", (cb) => retry([-Infinity], cb)],
    ])(
        "treats a wait of -Infinity from %s as no wait",
        async (_name, start) => {
            const outcome = await run(1, start);

            // docs/php-parity/Helpers/retry.json, "retry-negative-infinite-sleep"
            // JS-only: PHP calls Sleep for the truthy -INF (recorded as 0), while the port skips the timer
            expect(outcome).toMatchObject({
                value: 2,
                attempts: [1, 2],
                delays: [],
            });
        },
    );

    it("retries when the when callback agrees", async () => {
        const outcome = await run(1, (cb) => retry(2, cb, 100, () => true));

        // docs/php-parity/Helpers/retry.json, "retry-when-true"
        expect(outcome).toMatchObject({
            value: 2,
            attempts: [1, 2],
            delays: [100],
        });
    });

    it("hands the when callback the error that was thrown", async () => {
        const seen: unknown[] = [];

        const outcome = await run(1, (cb) =>
            retry(2, cb, 100, (error) => {
                seen.push(error);

                return true;
            }),
        );

        // docs/php-parity/Helpers/retry.json, "retry-when-receives-error"
        expect(seen).toHaveLength(1);
        expect(seen[0]).toBe(outcome.thrown[0]);
        expect((seen[0] as Error).message).toBe("failed 1");
    });

    it("stops at once when the when callback refuses", async () => {
        const outcome = await run(1, (cb) => retry(3, cb, 100, () => false));

        // docs/php-parity/Helpers/retry.json, "retry-when-false"
        expect((outcome.error as Error).message).toBe("failed 1");
        expect(outcome.attempts).toEqual([1]);
        expect(outcome.delays).toEqual([]);
    });

    it("counts a fractional times down as PHP does", async () => {
        const outcome = await run(99, (cb) => retry(2.5, cb, 100));

        // docs/php-parity/Helpers/retry.json, "retry-fractional-times"
        expect((outcome.error as Error).message).toBe("failed 2");
        expect(outcome.attempts).toEqual([1, 2]);
        expect(outcome.delays).toEqual([100]);
    });

    it("runs the callback once for zero times", async () => {
        const failing = await run(99, (cb) => retry(0, cb, 100));
        const passing = await run(0, (cb) => retry(0, cb, 100));

        // docs/php-parity/Helpers/retry.json, "retry-zero-times"
        expect((failing.error as Error).message).toBe("failed 1");
        expect(failing.attempts).toEqual([1]);
        expect(failing.delays).toEqual([]);
        // docs/php-parity/Helpers/retry.json, "retry-zero-times-succeeds"
        expect(passing).toMatchObject({ value: 1, attempts: [1], delays: [] });
    });

    it("sets no timer for a sleep of 0", async () => {
        const outcome = await run(2, (cb) => retry(3, cb, 0));

        // docs/php-parity/Helpers/retry.json, "retry-zero-sleep"
        expect(outcome).toMatchObject({
            value: 3,
            attempts: [1, 2, 3],
            delays: [],
        });
    });

    it("sets no timer when the sleep is omitted", async () => {
        const outcome = await run(1, (cb) => retry(2, cb));

        // JS-only: PHP's omitted sleep is its default 0, which "retry-zero-sleep" already observes
        expect(outcome).toMatchObject({ value: 2, delays: [] });
    });

    it("retries a thrown non-Error value", async () => {
        const attempts: number[] = [];
        vi.useFakeTimers();

        const result = retry(2, (attempt) => {
            attempts.push(attempt);

            if (attempt === 1) {
                throw "plain string";
            }

            return attempt;
        });
        await vi.runAllTimersAsync();

        // docs/php-parity/Helpers/retry.json, "retry-throwable-base" (PHP retries an Error, not only an Exception)
        // JS-only: JavaScript can throw a value that is not an Error at all
        await expect(result).resolves.toBe(2);
        expect(attempts).toEqual([1, 2]);
    });

    it("retries a rejected promise", async () => {
        vi.useFakeTimers();
        const delays: number[] = [];
        const seen: number[] = [];

        const result = retry(
            3,
            async (attempt) => {
                seen.push(attempt);

                if (attempt < 3) {
                    throw new RuntimeException(`rejected ${attempt}`);
                }

                return `done ${attempt}`;
            },
            (attempt) => {
                delays.push(attempt * 100);

                return attempt * 100;
            },
        );
        await vi.advanceTimersByTimeAsync(300);

        // JS-only: PHP's callback is synchronous; a JavaScript one may reject
        await expect(result).resolves.toBe("done 3");
        expect(seen).toEqual([1, 2, 3]);
        expect(delays).toEqual([100, 200]);
    });

    it("waits the whole delay before the next attempt", async () => {
        vi.useFakeTimers();
        const seen: number[] = [];

        const result = retry(
            2,
            (attempt) => {
                seen.push(attempt);

                if (attempt === 1) {
                    throw new RuntimeException("once");
                }

                return attempt;
            },
            100,
        );
        await vi.advanceTimersByTimeAsync(99);

        // JS-only: PHP blocks in usleep; JavaScript has to yield to the timer instead
        expect(seen).toEqual([1]);

        await vi.advanceTimersByTimeAsync(1);

        expect(seen).toEqual([1, 2]);
        await expect(result).resolves.toBe(2);
    });

    it("waits a scalar delay longer than setTimeout honours before the next attempt", async () => {
        vi.useFakeTimers();
        const seen: number[] = [];

        const result = retry(
            2,
            (attempt) => {
                seen.push(attempt);

                if (attempt === 1) {
                    throw new RuntimeException("once");
                }

                return attempt;
            },
            2_147_483_648,
        );
        await vi.advanceTimersByTimeAsync(2_147_483_647);

        // JS-only: setTimeout reads a delay above 2_147_483_647 ms as about 1 ms, which PHP's usleep never does
        expect(seen).toEqual([1]);

        await vi.advanceTimersByTimeAsync(1);

        expect(seen).toEqual([1, 2]);
        await expect(result).resolves.toBe(2);
    });

    it("waits a listed and a computed delay longer than setTimeout honours", async () => {
        vi.useFakeTimers();
        const fromList: number[] = [];
        const fromCallback: number[] = [];
        const fail = (seen: number[]) => (attempt: number) => {
            seen.push(attempt);

            if (attempt === 1) {
                throw new RuntimeException("once");
            }

            return attempt;
        };

        const listed = retry([4_294_967_296], fail(fromList));
        const computed = retry(2, fail(fromCallback), () => 4_294_967_296);
        await vi.advanceTimersByTimeAsync(4_294_967_295);

        // JS-only: setTimeout reads a delay above 2_147_483_647 ms as about 1 ms, which PHP's usleep never does
        expect(fromList).toEqual([1]);
        expect(fromCallback).toEqual([1]);

        await vi.advanceTimersByTimeAsync(1);

        expect(fromList).toEqual([1, 2]);
        expect(fromCallback).toEqual([1, 2]);
        await expect(listed).resolves.toBe(2);
        await expect(computed).resolves.toBe(2);
    });

    it("yields to the event loop between endless retries that wait 0", async () => {
        vi.useFakeTimers();
        const callback = vi.fn(() => {
            throw new RuntimeException("always");
        });

        // A cap that only a missing yield reaches, so the guard fails the test instead of hanging it.
        const result = retry(
            Infinity,
            callback,
            0,
            () => callback.mock.calls.length < 50,
        );
        void result.catch(() => undefined);
        await Promise.resolve();

        // JS-only: PHP's loop never yields; a JavaScript one that never awaited a timer would starve the event loop
        expect(callback).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(0);

        expect(callback).toHaveBeenCalledTimes(2);
    });

    it("ends an endless retry once a timer lets the callback succeed", async () => {
        vi.useFakeTimers();
        let ready = false;
        setTimeout(() => {
            ready = true;
        }, 5);

        let calls = 0;

        // The cap fails the test instead of hanging it when the retry never yields.
        const result = retry(
            Infinity,
            () => {
                calls++;

                if (!ready) {
                    throw new RuntimeException("not ready");
                }

                return "done";
            },
            0,
            () => calls < 50,
        );
        void result.catch(() => undefined);
        await vi.advanceTimersByTimeAsync(10);

        // JS-only: only a yield lets the timer run, so an endless retry that never yielded would hang here
        await expect(result).resolves.toBe("done");
    });

    it("returns a promise for a synchronous callback", async () => {
        const result = retry(1, () => 1);

        // JS-only: JavaScript cannot sleep synchronously
        expect(result).toBeInstanceOf(Promise);
        await expect(result).resolves.toBe(1);
    });
});

describe("tap", () => {
    it("returns the value after calling the callback", () => {
        const object = { id: 1 };

        // docs/php-parity/Helpers/tap.json, "tap-callback-mutates"
        const result = tap(object, (o) => {
            o.id = 2;
        });

        expect(result).toBe(object);
        expect(result.id).toBe(2);
        // docs/php-parity/Helpers/tap.json, "tap-callback-returns-value-not-result"
        expect(tap(5, () => "ignored")).toBe(5);
    });

    it("forwards method calls and returns the value", () => {
        const collection = collect([1]);

        // docs/php-parity/Helpers/tap.json, "tap-proxy-forwards-and-returns-target"
        expect(tap(collection).all()).toBe(collection);
    });

    it("returns a proxy for a null callback", () => {
        const counter = new Counter();

        // docs/php-parity/Helpers/tap.json, "tap-null-callback-proxy-sets-name",
        // "tap-null-callback-proxy-runs-method"
        expect(tap(counter, null).setName("x")).toBe(counter);
        expect(counter.name).toBe("x");
    });

    it("runs a method that reads a private field", () => {
        const counter = new Counter();

        // JS-only: a Proxy receiver would throw on `#count`; PHP has no private-field proxy hazard
        expect(tap(counter).increment()).toBe(counter);
        expect(counter.count).toBe(1);
    });

    it("reports a key present only when the target has a method there", () => {
        const proxy = tap(new Counter());

        // JS-only: PHP's proxy has no `in`; the TapProxy type declares only the methods
        expect("increment" in proxy).toBe(true);
        expect("name" in proxy).toBe(false);
        expect("missing" in proxy).toBe(false);
    });

    it("reads a non-method key as undefined", () => {
        const counter = new Counter();
        const proxy = Reflect.apply(tap, undefined, [counter]) as Record<
            string,
            unknown
        >;

        // JS-only: PHP's proxy also exposes its public $target; this one reads every non-method key as undefined
        expect(proxy["name"]).toBeUndefined();
        expect(proxy["missing"]).toBeUndefined();
    });

    it("calls a primitive's method and returns the primitive", () => {
        const maybe: undefined = undefined;
        const number = tap(5, maybe) as unknown as {
            toFixed(n: number): number;
        };
        const text = tap("ab", maybe) as unknown as { toUpperCase(): string };

        // JS-only: PHP's tap() takes an object; JavaScript's can reach a primitive through an optional callback
        expect(number.toFixed(1)).toBe(5);
        expect(text.toUpperCase()).toBe("ab");
    });
});

class LogicException extends Error {}

class AppError extends Error {}

class ValidationError extends AppError {
    constructor(
        message: string,
        readonly field = "none",
    ) {
        super(message);
    }
}

function thrownBy(run: () => void): unknown {
    try {
        run();
    } catch (error) {
        return error;
    }

    return undefined;
}

describe("throwIf", () => {
    it("constructs a class that implements Error without extending it", () => {
        // JS-only: a `class` is constructed, whatever it extends.
        class ShapeError implements Error {
            name = "ShapeError";

            constructor(public message: string) {}
        }

        const error = thrownBy(() => throwIf(true, ShapeError, "m"));

        expect(error).toBeInstanceOf(ShapeError);
        expect((error as ShapeError).message).toBe("m");
    });

    it("constructs an Error class from another realm", () => {
        // JS-only: the foreign Error is not this realm's Error, so instanceof cannot tell.
        const Foreign = vm.runInNewContext(
            "(class ForeignError extends Error {})",
        ) as new (message: string) => Error;

        const error = thrownBy(() => throwIf(true, Foreign, "m"));

        expect(error).toBeInstanceOf(Foreign);
        expect((error as Error).message).toBe("m");
    });

    it("throws the given error", () => {
        const error = new LogicException();

        // docs/php-parity/Helpers/throw_if.json, "throw-if-exception-object"
        expect(thrownBy(() => throwIf(true, error))).toBe(error);
    });

    it("throws a RuntimeException with no message by default", () => {
        // docs/php-parity/Helpers/throw_if.json, "throw-if-default"
        const error = thrownBy(() => throwIf(true));

        expect(error).toBeInstanceOf(RuntimeException);
        expect((error as RuntimeException).name).toBe("RuntimeException");
        expect((error as RuntimeException).message).toBe("");
    });

    it("throws a RuntimeException for a message", () => {
        // docs/php-parity/Helpers/throw_if.json, "throw-if-message"
        const error = thrownBy(() => throwIf(true, "test"));

        expect(error).toBeInstanceOf(RuntimeException);
        expect((error as Error).message).toBe("test");
    });

    it("constructs an error class with the message", () => {
        // docs/php-parity/Helpers/throw_if.json, "throw-if-class-message"
        const error = thrownBy(() => throwIf(true, LogicException, "test"));

        expect(error).toBeInstanceOf(LogicException);
        expect((error as Error).message).toBe("test");
    });

    it("constructs RuntimeException with a message", () => {
        // docs/php-parity/Helpers/throw_if.json, "throw-if-runtime-class-message"
        expect(
            thrownBy(() => throwIf(true, RuntimeException, "Test Message")),
        ).toEqual(new RuntimeException("Test Message"));
    });

    it("constructs Error itself", () => {
        // JS-only: PHP names a class by string; JS passes the class, and `Error` itself is one
        expect(thrownBy(() => throwIf(true, Error, "plain"))).toEqual(
            new Error("plain"),
        );
    });

    it("constructs an Error subclass, calls an arrow function", () => {
        // JS-only: PHP tells a class name from a Closure by type; JS reads the prototype chain
        const subclass = thrownBy(() =>
            throwIf(true, ValidationError, "bad", "email"),
        );
        const called = thrownBy(() =>
            throwIf(true, (m: string) => new LogicException(m), "arrow"),
        );

        expect(subclass).toBeInstanceOf(ValidationError);
        expect((subclass as ValidationError).message).toBe("bad");
        expect((subclass as ValidationError).field).toBe("email");
        expect(called).toBeInstanceOf(LogicException);
        expect((called as Error).message).toBe("arrow");
    });

    it("calls a function and throws its error", () => {
        // docs/php-parity/Helpers/throw_if.json, "throw-if-closure"
        expect(thrownBy(() => throwIf(true, () => new Error("test")))).toEqual(
            new Error("test"),
        );
    });

    it("calls a function with the parameters", () => {
        // docs/php-parity/Helpers/throw_if.json, "throw-if-closure-params"
        expect(
            thrownBy(() => throwIf(true, (m: string) => new Error(m), "test")),
        ).toEqual(new Error("test"));
    });

    it("constructs the error class a function answers", () => {
        // docs/php-parity/Helpers/throw_if.json, "throw-if-closure-class-string"
        const constructed = thrownBy(() =>
            throwIf(true, () => LogicException, "test"),
        );

        expect(constructed).toBeInstanceOf(LogicException);
        expect((constructed as Error).message).toBe("test");
    });

    it("wraps the message a function answers in a RuntimeException", () => {
        // docs/php-parity/Helpers/throw_if.json, "throw-if-closure-message-string"
        const fromString = thrownBy(() => throwIf(true, () => "text"));

        expect(fromString).toBeInstanceOf(RuntimeException);
        expect((fromString as Error).message).toBe("text");
    });

    it("calls a function once and does not call the function it answers", () => {
        const inner = vi.fn(() => new LogicException("inner"));
        const outer = vi.fn(() => inner);

        // docs/php-parity/Helpers/throw_if.json, "throw-if-closure-class-string": the result is read once
        const error = thrownBy(() => {
            Reflect.apply(throwIf, undefined, [true, outer, "x"]);
        });

        expect(outer).toHaveBeenCalledTimes(1);
        expect(inner).not.toHaveBeenCalled();
        expect(error).toBe(inner);
    });

    it("reads the condition with PHP's truthiness", () => {
        // docs/php-parity/Helpers/throw_if.json, "throw-if-false", "throw-if-zero-string",
        // "throw-if-empty-string", "throw-if-zero-float", "throw-if-empty-array", "throw-if-null",
        // "throw-if-false-string", "throw-if-array-zero", "throw-if-object"
        const returns: [string, unknown][] = [
            ["throw-if-false", false],
            ["throw-if-zero-string", "0"],
            ["throw-if-empty-string", ""],
            ["throw-if-zero-float", 0],
            ["throw-if-empty-array", []],
            ["throw-if-null", null],
            ["empty plain object", {}],
        ];
        const throws: [string, unknown][] = [
            ["throw-if-false-string", "false"],
            ["throw-if-array-zero", [0]],
            // JS-only: a class instance stands for stdClass; a plain `{}` is a PHP array, so empty is falsy
            ["throw-if-object", new LogicException()],
        ];

        for (const [label, condition] of returns) {
            expect(
                thrownBy(() => throwIf(condition, "x")),
                label,
            ).toBeUndefined();
        }

        for (const [label, condition] of throws) {
            expect(
                thrownBy(() => throwIf(condition, "x")),
                label,
            ).toBeInstanceOf(RuntimeException);
        }
    });
});

describe("throwUnless", () => {
    it("throws the given error", () => {
        const error = new LogicException();

        // docs/php-parity/Helpers/throw_unless.json, "throw-unless-exception-object"
        expect(thrownBy(() => throwUnless(false, error))).toBe(error);
    });

    it("throws a RuntimeException with no message by default", () => {
        // docs/php-parity/Helpers/throw_unless.json, "throw-unless-default"
        const error = thrownBy(() => throwUnless(false));

        expect(error).toBeInstanceOf(RuntimeException);
        expect((error as Error).message).toBe("");
    });

    it("throws a RuntimeException for a message", () => {
        // docs/php-parity/Helpers/throw_unless.json, "throw-unless-message"
        const error = thrownBy(() => throwUnless(false, "test"));

        expect(error).toBeInstanceOf(RuntimeException);
        expect((error as Error).message).toBe("test");
    });

    it("constructs an error class with the parameters", () => {
        // docs/php-parity/Helpers/throw_unless.json, "throw-unless-class-message"
        const error = thrownBy(() =>
            throwUnless(false, LogicException, "test"),
        );

        expect(error).toBeInstanceOf(LogicException);
        expect((error as Error).message).toBe("test");
    });

    it("does not throw for a truthy condition", () => {
        // docs/php-parity/Helpers/throw_unless.json, "throw-unless-returns-condition"
        expect(
            thrownBy(() => throwUnless("foo", new RuntimeException())),
        ).toBeUndefined();
    });

    it("reads the condition with PHP's truthiness", () => {
        // docs/php-parity/Helpers/throw_unless.json, "throw-unless-zero-string", "throw-unless-empty-string",
        // "throw-unless-zero-float", "throw-unless-empty-array", "throw-unless-null",
        // "throw-unless-false-string", "throw-unless-array-zero", "throw-unless-object"
        const throws: [string, unknown][] = [
            ["throw-unless-zero-string", "0"],
            ["throw-unless-empty-string", ""],
            ["throw-unless-zero-float", 0],
            ["throw-unless-empty-array", []],
            ["throw-unless-null", null],
        ];
        const returns: [string, unknown][] = [
            ["throw-unless-false-string", "false"],
            ["throw-unless-array-zero", [0]],
            // JS-only: a class instance stands for stdClass; a plain `{}` is a PHP array, so empty is falsy
            ["throw-unless-object", new LogicException()],
        ];

        for (const [label, condition] of throws) {
            expect(
                thrownBy(() => throwUnless(condition, "x")),
                label,
            ).toBeInstanceOf(RuntimeException);
        }

        for (const [label, condition] of returns) {
            expect(
                thrownBy(() => throwUnless(condition, "x")),
                label,
            ).toBeUndefined();
        }
    });
});

describe("transform", () => {
    it("returns a `class` default as is", () => {
        // JS-only: Laravel passes a class name through; a class is a value, not a callback.
        class Panel {}

        expect(transform("", () => "filled", Panel)).toBe(Panel);
    });

    // JS-only: a callable default's result comes back as returned, undefined included; only a direct undefined is null.
    it("returns a callable default's result as is", () => {
        expect(
            transform(
                "",
                () => "filled",
                () => undefined,
            ),
        ).toBeUndefined();
        expect(transform("", () => "filled", undefined)).toBeNull();
    });

    it("calls the callback for a filled value", () => {
        // docs/php-parity/Helpers/transform.json, "transform-filled"
        expect(transform(5, (v) => v * 2)).toBe(10);
        // docs/php-parity/Helpers/transform.json, "transform-zero", "transform-false"
        expect(transform(0, () => "ran")).toBe("ran");
        expect(transform(false, () => "ran")).toBe("ran");
    });

    it("returns the default for a blank value", () => {
        // docs/php-parity/Helpers/transform.json, "transform-null"
        expect(transform(null, (v) => v)).toBeNull();
        // JS-only: undefined reads as PHP's null
        expect(transform(undefined, (v) => v)).toBeNull();
        // docs/php-parity/Helpers/transform.json, "transform-empty-string-default", "transform-empty-array-default"
        expect(transform("", () => "ran", "baz")).toBe("baz");
        expect(transform([], () => "ran", "d")).toBe("d");
    });

    it("calls a function default with the blank value", () => {
        // docs/php-parity/Helpers/transform.json, "transform-blank-string-callable-default"
        expect(
            transform(
                "  ",
                () => "ran",
                (v: string) => `[${v}]`,
            ),
        ).toBe("[  ]");
    });
});

describe("withValue", () => {
    it("accepts a callback that may be undefined", () => {
        const maybe = Reflect.apply(Array.prototype.at, [undefined], [0]) as
            | ((n: number) => string)
            | undefined;

        // JS-only: PHP types the callback `callable|null`, so a nullable variable must compile
        expect(withValue(5, maybe)).toBe(5);
    });

    it("returns the value for no callback", () => {
        // docs/php-parity/Helpers/with.json, "with-value-only", "with-null-callback"
        expect(withValue(5)).toBe(5);
        expect(withValue(5, null)).toBe(5);
        // docs/php-parity/Helpers/with.json, "with-null"
        expect(withValue(null)).toBeNull();
    });

    it("passes the value through the callback", () => {
        // docs/php-parity/Helpers/with.json, "with-callback"
        expect(withValue(5, (n) => n * 2)).toBe(10);
    });
});
