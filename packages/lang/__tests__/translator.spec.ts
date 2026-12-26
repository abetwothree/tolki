import vm from "node:vm";

import type { LangLines } from "@tolki/lang";
import { localeTag, normalizeLocale, Translator } from "@tolki/lang";
import { InvalidArgumentException } from "@tolki/utils";
import { describe, expect, it, vi } from "vitest";

import { mergeLocaleLines } from "../src/translator.js";

class LangMoney {
    constructor(public cents: number) {}

    toString(): string {
        return "$" + this.cents;
    }
}

class LangEuro extends LangMoney {}

const T1 = {
    en: {
        "foo::bar": {
            foo: "foo",
            baz: "breeze :foo",
            qux: {
                0: "tree :foo",
                1: "breeze :foo",
                beep: { rock: "tree :foo" },
            },
        },
    },
};

const T2 = {
    en: {
        Hello: "Hello",
        Empty: "",
        g: { a: "A", same: "g.same" },
    },
    lv: { g: { b: "B" } },
};

/**
 * Build a translator with a fallback locale, as the probes' langTranslator() does.
 *
 * @param lines - The lines, one object per locale
 * @param locale - The default locale
 * @param fallback - The fallback locale
 * @returns The translator
 */
function withFallback<TLines extends LangLines>(
    lines: TLines,
    locale: string,
    fallback: string,
): Translator<TLines> {
    const translator = new Translator(lines, locale);

    translator.setFallback(fallback);

    return translator;
}

describe("Translator", () => {
    describe("hasForLocale", () => {
        // docs/php-parity/Translator/hasForLocale.json, "has-for-locale-ignores-fallback"
        it("ignores the fallback locale", () => {
            expect(withFallback(T2, "en", "lv").hasForLocale("g.b")).toBe(
                false,
            );
        });

        // docs/php-parity/Translator/hasForLocale.json, "has-for-locale-own-line"
        it("finds a line of the locale itself", () => {
            expect(withFallback(T2, "en", "lv").hasForLocale("g.a")).toBe(true);
        });

        // docs/php-parity/Translator/hasForLocale.json, "has-for-locale-locale-argument"
        it("reads the given locale", () => {
            expect(withFallback(T2, "en", "lv").hasForLocale("g.b", "lv")).toBe(
                true,
            );
        });
    });

    describe("has", () => {
        // docs/php-parity/Translator/has.json, "has-group-line"
        it("finds a group line", () => {
            expect(withFallback(T2, "en", "lv").has("g.a")).toBe(true);
        });

        // docs/php-parity/Translator/has.json, "has-missing-key"
        it("misses a missing key", () => {
            expect(withFallback(T2, "en", "lv").has("g.zzz")).toBe(false);
        });

        // docs/php-parity/Translator/has.json, "has-json-line-equal-to-key"
        it("finds a JSON line equal to its key", () => {
            expect(withFallback(T2, "en", "lv").has("Hello")).toBe(true);
        });

        // docs/php-parity/Translator/has.json, "has-json-empty-line"
        it("finds an empty JSON line", () => {
            expect(withFallback(T2, "en", "lv").has("Empty")).toBe(true);
        });

        // docs/php-parity/Translator/has.json, "has-star-group-json-line"
        it("finds a JSON line through the group *", () => {
            expect(
                new Translator({ en: { Hello: "Hola :name" } }, "en").has(
                    "*.Hello",
                ),
            ).toBe(true);
        });

        // docs/php-parity/Translator/has.json, "has-group-line-equal-to-key"
        it("misses a group line equal to its key", () => {
            expect(withFallback(T2, "en", "lv").has("g.same")).toBe(false);
        });

        // docs/php-parity/Translator/has.json, "has-reads-fallback"
        it("reads the fallback locale", () => {
            expect(withFallback(T2, "en", "lv").has("g.b")).toBe(true);
        });

        // docs/php-parity/Translator/has.json, "has-locale-argument"
        it("reads the given locale", () => {
            expect(withFallback(T2, "en", "lv").has("g.b", "lv")).toBe(true);
        });

        // docs/php-parity/Translator/has.json, "has-json-line-for-locale"
        it("finds a JSON line of the given locale", () => {
            expect(new Translator({ lv: { Z: "" } }, "en").has("Z", "lv")).toBe(
                true,
            );
        });

        // docs/php-parity/Translator/has.json, "has-locale-argument-without-fallback"
        it("reads the given locale without a fallback locale", () => {
            const translator = new Translator({ lv: { g: { b: "B" } } }, "en");

            expect([
                translator.has("g.b", "lv"),
                translator.has("g.b"),
            ]).toEqual([true, false]);
        });

        // docs/php-parity/Translator/has.json, "has-skips-missing-key-handler"
        it("skips the missing-key handler", () => {
            let calls = 0;
            const translator = withFallback(T2, "en", "lv");

            translator.handleMissingKeysUsing(() => {
                calls++;

                return "X";
            });

            expect([translator.has("g.zzz"), calls]).toEqual([false, 0]);
        });

        // docs/php-parity/Translator/has.json, "has-restores-missing-key-handler"
        it("turns the missing-key handler back on", () => {
            let calls = 0;
            const translator = withFallback(T2, "en", "lv");

            translator.handleMissingKeysUsing(() => {
                calls++;

                return "X";
            });

            expect([
                translator.has("g.zzz"),
                translator.get("nope"),
                calls,
            ]).toEqual([false, "X", 1]);
        });
    });

    describe("get", () => {
        // docs/php-parity/Translator/get.json, "get-namespaced-list-item"
        it("reads a nested item of a namespaced group", () => {
            expect(
                new Translator(T1, "en").get("foo::bar.qux", { foo: "bar" }),
            ).toEqual({
                0: "tree bar",
                1: "breeze bar",
                beep: { rock: "tree bar" },
            });
        });

        // docs/php-parity/Translator/get.json, "get-namespaced-line"
        it("reads a namespaced line", () => {
            expect(
                new Translator(T1, "en").get("foo::bar.baz", { foo: "bar" }),
            ).toBe("breeze bar");
        });

        // docs/php-parity/Translator/get.json, "get-namespaced-line-without-replacements"
        it("reads a namespaced line without replacements", () => {
            expect(new Translator(T1, "en").get("foo::bar.foo")).toBe("foo");
        });

        // docs/php-parity/Translator/get.json, "get-whole-group-walks-replacements"
        it("replaces placeholders through a whole group", () => {
            expect(
                new Translator(T1, "en").get("foo::bar", { foo: "bar" }),
            ).toEqual({
                foo: "foo",
                baz: "breeze bar",
                qux: {
                    0: "tree bar",
                    1: "breeze bar",
                    beep: { rock: "tree bar" },
                },
            });
        });

        // docs/php-parity/Translator/get.json, "get-missing-namespaced-group-returns-key"
        it("answers the key for a missing namespaced group", () => {
            expect(
                new Translator(T1, "en").get("foo::unknown", { foo: "bar" }),
            ).toBe("foo::unknown");
        });

        // docs/php-parity/Translator/get.json, "get-missing-namespaced-item-returns-key"
        it("answers the key for a missing namespaced item", () => {
            expect(new Translator(T1, "en").get("foo::bar.unknown")).toBe(
                "foo::bar.unknown",
            );
        });

        // docs/php-parity/Translator/get.json, "get-keeps-html"
        it("keeps HTML in a line", () => {
            expect(
                new Translator(
                    { en: { foo: { bar: "breeze <p>test</p>" } } },
                    "en",
                ).get("foo.bar"),
            ).toBe("breeze <p>test</p>");
        });

        // docs/php-parity/Translator/get.json, "get-group-reads-fallback-locale"
        it("reads a group of the fallback locale", () => {
            expect(
                withFallback(
                    { lv: { "foo::bar": { baz: "breeze :foo" } } },
                    "en",
                    "lv",
                ).get("foo::bar.baz", { foo: "bar" }),
            ).toBe("breeze bar");
        });

        // docs/php-parity/Translator/get.json, "get-global-group-line"
        it("reads a line of a group without a namespace", () => {
            expect(
                new Translator(
                    { en: { foo: { bar: "breeze :foo" } } },
                    "en",
                ).get("foo.bar", { foo: "bar" }),
            ).toBe("breeze bar");
        });

        // docs/php-parity/Translator/get.json, "get-json-line"
        it("reads a JSON line", () => {
            expect(
                new Translator({ en: { foo: "one" } }, "en").get("foo"),
            ).toBe("one");
        });

        // docs/php-parity/Translator/get.json, "get-json-line-replaces"
        it("replaces placeholders in a JSON line", () => {
            expect(
                new Translator({ en: { Hello: "Hola :name" } }, "en").get(
                    "Hello",
                    { name: "Ann" },
                ),
            ).toBe("Hola Ann");
        });

        // docs/php-parity/Translator/get.json, "get-json-miss-reads-group"
        it("reads a group when no JSON line matches", () => {
            expect(
                new Translator({ en: { foo: { bar: "one" } } }, "en").get(
                    "foo.bar",
                ),
            ).toBe("one");
        });

        // docs/php-parity/Translator/get.json, "get-json-miss-reads-group-and-replaces"
        it("replaces placeholders in a group line read after a JSON miss", () => {
            expect(
                new Translator(
                    { en: { foo: { bar: "one :message" } } },
                    "en",
                ).get("foo.bar", { message: "two" }),
            ).toBe("one two");
        });

        // docs/php-parity/Translator/get.json, "get-missing-returns-key"
        it("answers the key when no line matches", () => {
            expect(new Translator({}, "en").get("Foo that bar")).toBe(
                "Foo that bar",
            );
        });

        // docs/php-parity/Translator/get.json, "get-missing-returns-key-and-replaces"
        it("replaces placeholders in a key with no line", () => {
            expect(
                new Translator({}, "en").get("foo :message", {
                    message: "baz",
                }),
            ).toBe("foo baz");
        });

        // docs/php-parity/Translator/get.json, "get-json-empty-line-returns-key"
        it("answers the key for an empty JSON line", () => {
            expect(new Translator({ en: { Hi: "" } }, "en").get("Hi")).toBe(
                "Hi",
            );
        });

        // docs/php-parity/Translator/get.json, "get-json-zero-line-returns-key"
        it("answers the key for a JSON line of 0", () => {
            expect(new Translator({ en: { Hi: "0" } }, "en").get("Hi")).toBe(
                "Hi",
            );
        });

        // docs/php-parity/Translator/get.json, "get-json-null-line-returns-key"
        it("answers the key for a null JSON line", () => {
            const translator: Translator = Reflect.construct(Translator, [
                { en: { Hi: null } },
                "en",
            ]);

            expect(translator.get("Hi")).toBe("Hi");
        });

        // docs/php-parity/Translator/get.json, "get-json-number-line"
        it("answers a JSON line that is a number unchanged", () => {
            const translator: Translator = Reflect.construct(Translator, [
                { en: { Hi: 5 } },
                "en",
            ]);

            expect(translator.get("Hi")).toBe(5);
        });

        // docs/php-parity/Translator/get.json, "get-group-number-leaf-returns-key"
        it("answers the key for a group item that is a number", () => {
            const translator: Translator = Reflect.construct(Translator, [
                { en: { g: { n: 5 } } },
                "en",
            ]);

            expect(translator.get("g.n")).toBe("g.n");
        });

        // docs/php-parity/Translator/get.json, "get-json-ignores-fallback"
        it("reads JSON lines of the current locale only", () => {
            expect(
                withFallback({ es: { Hi: "Hola" } }, "en", "es").get("Hi"),
            ).toBe("Hi");
        });

        // docs/php-parity/Translator/get.json, "get-group-leaves-keep-type-without-replacements"
        it("keeps the leaves of a group without replacements", () => {
            const translator: Translator = Reflect.construct(Translator, [
                { en: { g: { n: 5, s: ":x" } } },
                "en",
            ]);

            expect(translator.get("g")).toEqual({ n: 5, s: ":x" });
        });

        // docs/php-parity/Translator/get.json, "get-group-leaves-cast-with-replacements"
        it("casts the leaves of a group with replacements", () => {
            const translator: Translator = Reflect.construct(Translator, [
                { en: { g: { n: 5, s: ":x" } } },
                "en",
            ]);

            expect(translator.get("g", { x: "y" })).toEqual({ n: "5", s: "y" });
        });

        // docs/php-parity/Translator/get.json, "get-group-null-leaf-with-replacements"
        it("casts a null leaf to an empty string with replacements", () => {
            const translator: Translator = Reflect.construct(Translator, [
                { en: { g: { n: null, s: ":x" } } },
                "en",
            ]);

            expect(translator.get("g", { x: "y" })).toEqual({ n: "", s: "y" });
        });

        // docs/php-parity/Translator/get.json, "get-empty-group-returns-key"
        it("answers the key for an empty group", () => {
            expect(new Translator({ en: { g: [] } }, "en").get("g")).toBe("g");
        });

        // docs/php-parity/Translator/get.json, "get-dotted-key-inside-group"
        it("reads a dotted key inside a group", () => {
            expect(
                new Translator({ en: { g: { "a.b": "flat" } } }, "en").get(
                    "g.a.b",
                ),
            ).toBe("flat");
        });

        // docs/php-parity/Translator/get.json, "get-star-item-is-literal"
        it("reads a * in a key as a literal key, not a wildcard", () => {
            expect(
                new Translator(
                    { en: { g: { a: { x: "X", y: "Y" } } } },
                    "en",
                ).get("g.a.*"),
            ).toBe("g.a.*");
        });

        // docs/php-parity/Translator/get.json, "get-list-group-index"
        it("reads a list group by index", () => {
            expect(
                new Translator({ en: { g: ["a", "b"] } }, "en").get("g.1"),
            ).toBe("b");
        });

        // docs/php-parity/Translator/get.json, "get-locale-zero-uses-default"
        it("reads the current locale for a locale of 0", () => {
            expect(
                new Translator({ en: { g: { a: "A" } } }, "en").get(
                    "g.a",
                    {},
                    "0",
                ),
            ).toBe("A");
        });

        // docs/php-parity/Translator/get.json, "get-locale-argument"
        it("reads the given locale", () => {
            expect(
                new Translator({ es: { g: { a: "A-es" } } }, "en").get(
                    "g.a",
                    {},
                    "es",
                ),
            ).toBe("A-es");
        });

        // docs/php-parity/Translator/get.json, "get-without-fallback"
        it("skips the fallback locale when told to", () => {
            expect(
                withFallback({ lv: { g: { a: "A" } } }, "en", "lv").get(
                    "g.a",
                    {},
                    null,
                    false,
                ),
            ).toBe("g.a");
        });

        // docs/php-parity/Translator/get.json, "get-extra-namespace-separator"
        it("answers the key for a second namespace separator", () => {
            expect(new Translator({}, "en").get("a::b::c.d")).toBe("a::b::c.d");
        });

        // docs/php-parity/Translator/get.json, "get-json-line-is-not-a-group"
        it("does not read a JSON line as a group", () => {
            expect(
                new Translator({ en: { messages: "Messages" } }, "en").get(
                    "messages.welcome",
                ),
            ).toBe("messages.welcome");
        });

        // docs/php-parity/Translator/get.json, "get-star-group-reads-json-lines"
        it("reads a JSON line through the group *", () => {
            expect(
                new Translator({ en: { Hello: "Hola :name" } }, "en").get(
                    "*.Hello",
                    { name: "Ann" },
                ),
            ).toBe("Hola Ann");
        });

        // docs/php-parity/Translator/get.json, "get-star-alone-returns-json-lines"
        it("answers the JSON lines for the group * alone", () => {
            expect(
                new Translator({ en: { Hello: "Hola :name" } }, "en").get("*"),
            ).toEqual({ Hello: "Hola :name" });
        });

        // docs/php-parity/Translator/get.json, "get-hyphen-locale-misses-underscore-lines"
        it("misses lines keyed with an underscore for a hyphenated locale", () => {
            expect(
                new Translator({ pt_BR: { g: { a: "A" } } }, "pt-BR").get(
                    "g.a",
                ),
            ).toBe("g.a");
        });

        // docs/php-parity/Translator/get.json, "get-hyphen-locale-argument-misses-underscore-lines"
        it("misses lines keyed with an underscore for a hyphenated locale argument", () => {
            expect(
                new Translator({ pt_BR: { g: { a: "A" } } }, "en").get(
                    "g.a",
                    {},
                    "pt-BR",
                ),
            ).toBe("g.a");
        });

        it("reads a group of lines of another realm", () => {
            // JS-only: PHP has no realms; an iframe or Node's vm makes objects with built-ins of their own.
            const lines = vm.runInNewContext(
                "({ en: { messages: { hi: 'Hi' } } })",
            ) as LangLines;

            expect(new Translator(lines, "en").get("messages.hi")).toBe("Hi");
        });
    });

    describe("string", () => {
        // docs/php-parity/Translator/string.json, "string-returns-line"
        it("answers a line", () => {
            expect(
                new Translator(T1, "en").string("foo::bar.baz", { foo: "bar" }),
            ).toBe("breeze bar");
        });

        // docs/php-parity/Translator/string.json, "string-throws-for-group"
        it("throws for a group", () => {
            expect(() =>
                new Translator(T1, "en").string("foo::bar.qux"),
            ).toThrow(
                new InvalidArgumentException(
                    "Translation value for key [foo::bar.qux] must be a string, array given.",
                ),
            );
        });

        // docs/php-parity/Translator/string.json, "string-returns-missing-key"
        it("answers a missing key", () => {
            expect(new Translator(T1, "en").string("nope")).toBe("nope");
        });
    });

    describe("array", () => {
        // docs/php-parity/Translator/array.json, "array-returns-group"
        it("answers a group", () => {
            expect(
                new Translator(
                    { en: { "foo::bar": { baz: ["breeze :foo"] } } },
                    "en",
                ).array("foo::bar.baz", { foo: "bar" }),
            ).toEqual(["breeze bar"]);
        });

        // docs/php-parity/Translator/array.json, "array-throws-for-line"
        it("throws for a line", () => {
            expect(() =>
                new Translator(T1, "en").array("foo::bar.baz"),
            ).toThrow(
                new InvalidArgumentException(
                    "Translation value for key [foo::bar.baz] must be an array, string given.",
                ),
            );
        });

        // docs/php-parity/Translator/array.json, "array-throws-for-missing-key"
        it("throws for a missing key", () => {
            expect(() => new Translator({}, "en").array("g.a")).toThrow(
                new InvalidArgumentException(
                    "Translation value for key [g.a] must be an array, string given.",
                ),
            );
        });

        // docs/php-parity/Translator/array.json, "array-throws-for-json-number"
        it("throws for a JSON line that is a number", () => {
            const translator: Translator = Reflect.construct(Translator, [
                { en: { n: 5 } },
                "en",
            ]);

            expect(() => translator.array("n")).toThrow(
                new InvalidArgumentException(
                    "Translation value for key [n] must be an array, integer given.",
                ),
            );
        });
    });

    describe("choice", () => {
        const T3 = {
            en: {
                apples: "{0} none|{1} one|[2,*] :count apples",
                ":count foos": "{1} :count foos|[2,*] :count foos",
                files: "file|files",
            },
            ru: { files: "файл|файла|файлов" },
        };

        // docs/php-parity/Translator/choice.json, "choice-fills-count"
        it("fills the count", () => {
            expect(new Translator(T3, "en").choice("apples", 3)).toBe(
                "3 apples",
            );
        });

        // docs/php-parity/Translator/choice.json, "choice-exact-one"
        it("picks an exact form", () => {
            expect(new Translator(T3, "en").choice("apples", 1)).toBe("one");
        });

        // docs/php-parity/Translator/choice.json, "choice-custom-count"
        it("keeps a custom count", () => {
            expect(
                new Translator(T3, "en").choice(":count foos", 1234, {
                    count: "1,234",
                }),
            ).toBe("1,234 foos");
        });

        // docs/php-parity/Translator/choice.json, "choice-counts-list"
        it("counts a list", () => {
            expect(
                new Translator(T3, "en").choice("apples", ["a", "b", "c"]),
            ).toBe("3 apples");
        });

        // docs/php-parity/Translator/choice.json, "choice-counts-list": a list here is PHP's [2 => "a"], with one item
        it("counts the items of a list, not its missing indexes", () => {
            const list = Object.assign(new Array<string>(2), { 2: "a" });

            expect(new Translator(T3, "en").choice("apples", list)).toBe("one");
        });

        // docs/php-parity/Translator/choice.json, "choice-counts-assoc-array"
        it("counts an object's keys", () => {
            expect(
                new Translator(T3, "en").choice("apples", { a: 1, b: 2 }),
            ).toBe("2 apples");
        });

        // docs/php-parity/Translator/choice.json, "choice-counts-collection"
        // JS-only: a Countable stand-in for the collection, which is a class instance with count().
        it("counts an object with a count method", () => {
            class Basket {
                count(): number {
                    return 3;
                }
            }

            expect(
                new Translator(T3, "en").choice("apples", new Basket()),
            ).toBe("3 apples");
        });

        // docs/php-parity/Translator/countable-and-closures.json,
        //   "choice-counts-one-key", "choice-counts-two-keys", "choice-counts-an-empty-array"
        it("counts the keys of a plain object, one named count included", () => {
            const translator = new Translator(
                { en: { "one|many": "one|many" } },
                "en",
            );

            expect(translator.choice("one|many", { count: () => 5 })).toBe(
                "one",
            );
            expect(
                translator.choice("one|many", { count: () => 1, b: 2 }),
            ).toBe("many");
            expect(translator.choice("one|many", {})).toBe("many");
        });

        // docs/php-parity/Translator/countable-and-closures.json, "choice-counts-a-countable"
        it("counts an instance through its count method", () => {
            class Basket {
                count(): number {
                    return 2;
                }
            }

            expect(
                new Translator({ en: { "one|many": "one|many" } }, "en").choice(
                    "one|many",
                    new Basket(),
                ),
            ).toBe("many");
        });

        // JS-only: Translator.php::choice counts only what is_countable() accepts; this port counts any object.
        it("counts the fields of an instance without a count method", () => {
            class Order {
                id = 7;
                total = 20;
            }

            const translator = new Translator(T3, "en");

            expect(
                Reflect.apply(translator.choice, translator, [
                    "apples",
                    new Order(),
                ]) as string,
            ).toBe("2 apples");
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

            expect(
                new Translator(T3, "en").choice("apples", new Counted()),
            ).toBe("one");
            expect(reads).toBe(1);
        });

        // JS-only: PHP has no Map or Set; their size is the count.
        it("counts a Map and a Set", () => {
            const translator = new Translator(T3, "en");

            expect(translator.choice("apples", new Map([["a", 1]]))).toBe(
                "one",
            );
            expect(translator.choice("apples", new Set([1, 2]))).toBe(
                "2 apples",
            );
        });

        // docs/php-parity/Translator/choice.json, "choice-float"
        it("picks index 1 untrimmed for a float no range matches", () => {
            expect(new Translator(T3, "en").choice("apples", 1.2)).toBe(" one");
        });

        // docs/php-parity/Translator/choice.json, "choice-null-count-is-filled"
        it("fills a null count", () => {
            expect(
                new Translator(T3, "en").choice("apples", 3, { count: null }),
            ).toBe("3 apples");
        });

        // docs/php-parity/Translator/choice.json, "choice-null-count-is-filled"
        it("fills an undefined count", () => {
            expect(
                new Translator(T3, "en").choice("apples", 3, {
                    count: undefined,
                }),
            ).toBe("3 apples");
        });

        // docs/php-parity/Translator/choice.json, "choice-list-replace-gains-count"
        it("adds the count to a list of replacements", () => {
            expect(new Translator({}, "en").choice(":0 :count", 2, ["z"])).toBe(
                "z 2",
            );
        });

        // docs/php-parity/Translator/choice.json, "choice-uses-fallback-locale-rule"
        it("uses the fallback locale's rule", () => {
            expect(withFallback(T3, "cs", "en").choice("files", 5)).toBe(
                "files",
            );
        });

        // docs/php-parity/Translator/choice.json, "choice-with-fallback-uses-its-rule"
        it("uses the fallback locale's rule on a missing key", () => {
            expect(withFallback({}, "en", "en").choice("item|items", 5)).toBe(
                "items",
            );
        });

        // docs/php-parity/Translator/choice.json, "choice-uses-own-locale-rule"
        it("uses the locale's own rule", () => {
            expect(withFallback(T3, "ru", "en").choice("files", 5)).toBe(
                "файлов",
            );
        });

        // docs/php-parity/Translator/choice.json, "choice-locale-argument"
        it("takes the locale argument", () => {
            expect(
                withFallback(T3, "en", "en").choice("files", 5, [], "ru"),
            ).toBe("файлов");
        });

        // docs/php-parity/Translator/choice.json, "choice-locale-zero-arg"
        it("reads the default locale for a locale of 0", () => {
            expect(
                withFallback(T3, "ru", "en").choice("files", 5, [], "0"),
            ).toBe("файлов");
        });

        // docs/php-parity/Translator/choice.json, "choice-reads-a-fallback-json-line"
        it("reads the line from the locale it chose", () => {
            const translator = withFallback(
                { es: {}, en: { ":n apples": "{1} :n apple|[2,*] :n apples" } },
                "es",
                "en",
            );

            expect(translator.choice(":n apples", 1, { n: 1 })).toBe("1 apple");
        });

        // docs/php-parity/Translator/choice.json, "choice-without-fallback-uses-first-form"
        it("uses the first form when no fallback is set", () => {
            expect(new Translator({}, "en").choice("item|items", 5)).toBe(
                "item",
            );
        });

        // docs/php-parity/Translator/choice.json, "choice-on-a-group-throws"
        it("throws a TypeError for a key that names a group", () => {
            expect(() =>
                new Translator({ en: { g: { a: "A" } } }, "en").choice("g", 2),
            ).toThrow(
                new TypeError(
                    "explode(): Argument #2 ($string) must be of type string, array given",
                ),
            );
        });

        // docs/php-parity/Translator/choice.json, "choice-on-a-json-number-line"
        it("casts a number line to a string", () => {
            const translator: Translator = Reflect.construct(Translator, [
                { en: { n: 5 } },
                "en",
            ]);

            expect(translator.choice("n", 2)).toBe("5");
        });

        // docs/php-parity/Translator/choice.json, "choice-nan"
        it("passes NaN on as the number", () => {
            expect(new Translator(T3, "en").choice("apples", NaN)).toBe(" one");
        });

        // docs/php-parity/Translator/choice.json, "choice-numeric-string"
        it("passes a numeric string on as the number", () => {
            const translator = new Translator(T3, "en");

            expect(
                Reflect.apply(translator.choice, translator, ["apples", "5"]),
            ).toBe("5 apples");
        });

        // docs/php-parity/Translator/choice.json, "choice-null-number"
        it("passes null on as the number", () => {
            const translator = new Translator(T3, "en");

            expect(
                Reflect.apply(translator.choice, translator, ["apples", null]),
            ).toBe(" one");
        });

        // docs/php-parity/Translator/choice.json, "choice-hyphen-locale-uses-default-rule"
        it("uses the default plural rule for a hyphenated locale", () => {
            expect(
                new Translator(
                    { "pt-BR": { g: { a: "one|many" } } },
                    "pt-BR",
                ).choice("g.a", 0),
            ).toBe("one");
        });

        // docs/php-parity/Translator/choice.json, "choice-underscore-locale-uses-its-rule"
        it("uses the locale's own plural rule for an underscored locale", () => {
            expect(
                new Translator(
                    { pt_BR: { g: { a: "one|many" } } },
                    "pt_BR",
                ).choice("g.a", 0),
            ).toBe("many");
        });

        // docs/php-parity/Translator/choice.json, "choice-determined-locale-group-zero"
        it("chooses by the first determined locale that has the key", () => {
            const translator = new Translator(
                {
                    fr: { messages: { apples: "une|des" } },
                    en: { messages: {} },
                },
                "fr_CA",
            );
            translator.setFallback("en");
            translator.determineLocalesUsing((locales) => [...locales, "fr"]);

            expect(translator.choice("messages.apples", 0)).toBe("une");
        });

        // docs/php-parity/Translator/choice.json, "choice-determined-locale-group-two"
        it("chooses the plural form by the determined locale", () => {
            const translator = new Translator(
                {
                    fr: { messages: { apples: "une|des" } },
                    en: { messages: {} },
                },
                "fr_CA",
            );
            translator.setFallback("en");
            translator.determineLocalesUsing((locales) => [...locales, "fr"]);

            expect(translator.choice("messages.apples", 2)).toBe("des");
        });

        // docs/php-parity/Translator/choice.json, "choice-determined-locale-json-zero"
        it("reads a JSON line from the first determined locale that has it", () => {
            const translator = new Translator(
                { fr: { apples: "une pomme|des pommes" }, en: {} },
                "fr_CA",
            );
            translator.setFallback("en");
            translator.determineLocalesUsing((locales) => [...locales, "fr"]);

            expect(translator.choice("apples", 0)).toBe("une pomme");
        });

        // docs/php-parity/Translator/choice.json, "choice-tries-only-the-determined-locales"
        it("tries the requested locale, then only the determined locales", () => {
            const translator = new Translator(
                { de: { messages: { apples: "ein|viele" } } },
                "en",
            );
            translator.determineLocalesUsing(() => ["de"]);

            expect(translator.choice("messages.apples", 0)).toBe("viele");
        });

        // docs/php-parity/Translator/choice.json, "choice-tries-the-requested-locale-first"
        it("tries the requested locale first when the resolver drops it", () => {
            const translator = new Translator(
                {
                    fr: { messages: { apples: "une|des" } },
                    de: { messages: { apples: "ein|viele" } },
                },
                "fr",
            );
            translator.determineLocalesUsing(() => ["de"]);

            expect(translator.choice("messages.apples", 0)).toBe("ein");
        });

        // docs/php-parity/Translator/choice.json, "choice-without-resolver-keeps-key"
        it("keeps the key when no determined locale has it", () => {
            const translator = withFallback(
                {
                    fr: { messages: { apples: "une|des" } },
                    en: { messages: {} },
                },
                "fr_CA",
                "en",
            );

            expect(translator.choice("messages.apples", 0)).toBe(
                "messages.apples",
            );
        });

        // docs/php-parity/Translator/choice.json, "choice-determined-locale-group-zero"
        it("does not report a missing key for a candidate locale it skips", () => {
            const missing = vi.fn();
            const translator = new Translator(
                {
                    fr: { messages: { apples: "une|des" } },
                    en: { messages: {} },
                },
                "fr_CA",
            );
            translator.setFallback("en");
            translator.determineLocalesUsing((locales) => [...locales, "fr"]);
            translator.handleMissingKeysUsing(missing);

            expect(translator.choice("messages.apples", 0)).toBe("une");
            expect(missing).not.toHaveBeenCalled();
        });
    });

    describe("addLines", () => {
        // docs/php-parity/Translator/addLines.json, "add-lines-group-item"
        it("adds an item to a group", () => {
            const translator = new Translator({ en: { g: { b: "B" } } }, "en");

            translator.addLines({ "g.a": "A" }, "en");

            expect(translator.get("g.a")).toBe("A");
        });

        // No loader exists, so the given lines count as loaded and Laravel's unloaded-group case cannot arise.
        // docs/php-parity/Translator/addLines.json, "add-lines-merges-into-a-loaded-group"
        it("merges into a group", () => {
            const translator = new Translator({ en: { g: { b: "B" } } }, "en");

            translator.get("g.b");
            translator.addLines({ "g.a": "A" }, "en");

            expect(translator.get("g")).toEqual({ b: "B", a: "A" });
        });

        // docs/php-parity/Translator/addLines.json, "add-lines-nested-item"
        it("adds a nested item", () => {
            const translator = new Translator({ en: { g: { b: "B" } } }, "en");

            translator.addLines({ "g.x.y": "deep" }, "en");

            expect(translator.get("g.x.y")).toBe("deep");
        });

        // docs/php-parity/Translator/addLines.json, "add-lines-key-without-dot"
        it("adds a key without a dot as an empty item", () => {
            const translator = new Translator({ en: { g: { b: "B" } } }, "en");

            translator.addLines({ nodot: "v" }, "en");

            expect(translator.get("nodot")).toEqual({ "": "v" });
        });

        // docs/php-parity/Translator/addLines.json, "add-lines-key-without-dot-reads-empty-item"
        it("reads the empty item of a key without a dot", () => {
            const translator = new Translator({ en: { g: { b: "B" } } }, "en");

            translator.addLines({ nodot: "v" }, "en");

            expect(translator.get("nodot.")).toBe("v");
        });

        // docs/php-parity/Translator/addLines.json, "add-lines-json-group"
        it("adds a JSON line for the group *", () => {
            const translator = new Translator({ en: { g: { b: "B" } } }, "en");

            translator.addLines({ "*.Hello": "Hola" }, "en");

            expect(translator.get("Hello")).toBe("Hola");
        });

        // JS-only: D10, one JSON line keeps the dots Laravel splits on;
        //   docs/php-parity/Translator/addLines.json, "add-lines-json-dotted-key"
        it("adds a dotted JSON line as one line", () => {
            const translator = new Translator({ en: { g: { b: "B" } } }, "en");

            translator.addLines({ "*.x.y": "xy" }, "en");

            expect(translator.get("x.y")).toBe("xy");
        });

        // docs/php-parity/Translator/addLines.json, "add-lines-json-group-reads-back-through-star"
        it("reads an added JSON line back through the group *", () => {
            const translator = new Translator({ en: { g: { b: "B" } } }, "en");

            translator.addLines({ "*.Bye": "Adios" }, "en");

            expect(translator.get("*.Bye")).toBe("Adios");
        });

        // docs/php-parity/Translator/addLines.json, "add-lines-namespace"
        it("adds lines to a namespace", () => {
            const translator = new Translator({ en: { g: { b: "B" } } }, "en");

            translator.addLines({ "g.a": "A" }, "en", "courier");

            expect(translator.get("courier::g.a")).toBe("A");
        });

        // docs/php-parity/Translator/addLines.json, "add-lines-json-group-in-a-namespace"
        it("adds the group * of a namespace as a group", () => {
            const translator = new Translator({ en: { g: { b: "B" } } }, "en");

            translator.addLines({ "*.Hello": "Hola" }, "en", "courier");

            expect([
                translator.get("Hello"),
                translator.get("courier::*.Hello"),
            ]).toEqual(["Hello", "Hola"]);
        });
    });

    describe("handleMissingKeysUsing", () => {
        // docs/php-parity/Translator/handleMissingKeysUsing.json, "missing-key-handler-receives-arguments"
        it("passes the key, replacements, locale and fallback", () => {
            let seen: unknown[] = [];
            const translator = new Translator({}, "en");

            translator.handleMissingKeysUsing((...args) => {
                seen = args;

                return null;
            });
            translator.get("nope", { x: "1" });

            expect(seen).toEqual(["nope", { x: "1" }, "en", true]);
        });

        // docs/php-parity/Translator/handleMissingKeysUsing.json, "missing-key-handler-receives-locale-and-fallback"
        it("passes the locale and the fallback flag it read", () => {
            let seen: unknown[] = [];
            const translator = new Translator({}, "en");

            translator.handleMissingKeysUsing((...args) => {
                seen = args;

                return null;
            });
            translator.get("nope", [], "fr", false);

            expect(seen).toEqual(["nope", [], "fr", false]);
        });

        // docs/php-parity/Translator/handleMissingKeysUsing.json, "missing-key-handler-result-is-replaced"
        it("replaces placeholders in the handler's answer", () => {
            expect(
                new Translator({}, "en")
                    .handleMissingKeysUsing(() => "Missing :x")
                    .get("nope", { x: "1" }),
            ).toBe("Missing 1");
        });

        // docs/php-parity/Translator/handleMissingKeysUsing.json, "missing-key-handler-null-keeps-key"
        it("keeps the key when the handler answers null", () => {
            expect(
                new Translator({}, "en")
                    .handleMissingKeysUsing(() => null)
                    .get("nope"),
            ).toBe("nope");
        });

        // docs/php-parity/Translator/handleMissingKeysUsing.json, "missing-key-handler-not-recursive"
        it("does not call the handler from inside itself", () => {
            const translator = new Translator({}, "en");

            translator.handleMissingKeysUsing(
                () => translator.get("other") as string,
            );

            expect(translator.get("nope")).toBe("other");
        });

        // docs/php-parity/Translator/handleMissingKeysUsing.json, "missing-key-handler-skipped-for-a-found-line"
        it("skips the handler for a found line", () => {
            let calls = 0;
            const translator = new Translator({ en: { g: { a: "A" } } }, "en");

            translator.handleMissingKeysUsing(() => {
                calls++;

                return null;
            });
            translator.get("g.a");

            expect(calls).toBe(0);
        });

        // docs/php-parity/Translator/handleMissingKeysUsing.json, "missing-key-handler-returns-translator"
        it("answers the translator", () => {
            const translator = new Translator({}, "en");

            expect(translator.handleMissingKeysUsing(null)).toBe(translator);
        });

        // D7: PHP turns handling back on without `finally`, so a handler that throws leaves it off.
        // docs/php-parity/Translator/handleMissingKeysUsing.json, "missing-key-handler-throw-disables-it"
        it("stays off after a handler throws", () => {
            const translator = new Translator({}, "en");

            translator.handleMissingKeysUsing(() => {
                throw new Error("boom");
            });

            expect(() => translator.get("a")).toThrow("boom");

            translator.handleMissingKeysUsing(() => "second");

            expect(translator.get("b")).toBe("b");
        });

        // docs/php-parity/Translator/handleMissingKeysUsing.json, "missing-key-handler-runs-for-each-missing-key"
        it("runs the handler for each missing key", () => {
            let calls = 0;
            const translator = new Translator({}, "en");

            translator.handleMissingKeysUsing(() => {
                calls++;

                return "X";
            });

            expect([translator.get("a"), translator.get("b"), calls]).toEqual([
                "X",
                "X",
                2,
            ]);
        });
    });

    describe("parseKey", () => {
        // docs/php-parity/Translator/parseKey.json, "parse-key-group-item"
        it("parses a group and an item", () => {
            expect(new Translator({}, "en").parseKey("g.a")).toEqual([
                "*",
                "g",
                "a",
            ]);
        });

        // docs/php-parity/Translator/parseKey.json, "parse-key-group-only"
        it("parses a group alone", () => {
            expect(new Translator({}, "en").parseKey("g")).toEqual([
                "*",
                "g",
                null,
            ]);
        });

        // docs/php-parity/Translator/parseKey.json, "parse-key-nested-item"
        it("keeps the dots of a nested item", () => {
            expect(new Translator({}, "en").parseKey("g.a.b")).toEqual([
                "*",
                "g",
                "a.b",
            ]);
        });

        // docs/php-parity/Translator/parseKey.json, "parse-key-namespaced"
        it("parses a namespace", () => {
            expect(new Translator({}, "en").parseKey("ns::g.a")).toEqual([
                "ns",
                "g",
                "a",
            ]);
        });

        // docs/php-parity/Translator/parseKey.json, "parse-key-namespaced-group-only"
        it("parses a namespaced group alone", () => {
            expect(new Translator({}, "en").parseKey("ns::g")).toEqual([
                "ns",
                "g",
                null,
            ]);
        });

        // docs/php-parity/Translator/parseKey.json, "parse-key-extra-separator"
        it("drops what follows a second namespace separator", () => {
            expect(new Translator({}, "en").parseKey("a::b::c.d")).toEqual([
                "a",
                "b",
                null,
            ]);
        });

        // docs/php-parity/Translator/parseKey.json, "parse-key-leading-dot"
        it("parses a leading dot as an empty group", () => {
            expect(new Translator({}, "en").parseKey(".a")).toEqual([
                "*",
                "",
                "a",
            ]);
        });

        // docs/php-parity/Translator/parseKey.json, "parse-key-empty"
        it("parses an empty key", () => {
            expect(new Translator({}, "en").parseKey("")).toEqual([
                "*",
                "",
                null,
            ]);
        });

        // docs/php-parity/Translator/parseKey.json, "parse-key-trailing-separator"
        it("parses a trailing namespace separator", () => {
            expect(new Translator({}, "en").parseKey("a::")).toEqual([
                "a",
                "",
                null,
            ]);
        });
    });

    describe("determineLocalesUsing", () => {
        // docs/php-parity/Translator/determineLocalesUsing.json, "determine-locales-receives-locales"
        it("passes the locales to the resolver", () => {
            let seen: string[] = [];
            const translator = new Translator({}, "en");

            translator.determineLocalesUsing((locales) => {
                seen = locales;

                return locales;
            });
            translator.get("g.a");

            expect(seen).toEqual(["en"]);
        });

        // docs/php-parity/Translator/determineLocalesUsing.json, "determine-locales-receives-duplicates"
        it("passes duplicate locales to the resolver", () => {
            let seen: string[] = [];
            const translator = withFallback({}, "en", "en");

            translator.determineLocalesUsing((locales) => {
                seen = locales;

                return locales;
            });
            translator.get("g.a");

            expect(seen).toEqual(["en", "en"]);
        });

        // docs/php-parity/Translator/determineLocalesUsing.json, "determine-locales-adds-locale"
        it("reads the locales the resolver answers", () => {
            const translator = new Translator({ fr: { g: { a: "fr" } } }, "en");

            translator.determineLocalesUsing(() => ["en", "fr", "en"]);

            expect(translator.get("g.a")).toBe("fr");
        });
    });

    // JS-only: Laravel reads a locale as an exact key; the hook lets an app read pt-BR as pt_BR.
    describe("normalizeLocalesUsing", () => {
        const invalid = new InvalidArgumentException(
            "Invalid characters present in locale.",
        );

        it("returns the translator", () => {
            const translator = new Translator({}, "en");

            expect(translator.normalizeLocalesUsing(normalizeLocale)).toBe(
                translator,
            );
        });

        it("converts the locale and fallback already set", () => {
            const translator = withFallback({}, "pt-br", "en-us");

            translator.normalizeLocalesUsing(normalizeLocale);

            expect(translator.getLocale()).toBe("pt_BR");
            expect(translator.getFallback()).toBe("en_US");
        });

        it("keeps a missing fallback missing", () => {
            const translator = new Translator({}, "en");

            translator.normalizeLocalesUsing(normalizeLocale);

            expect(translator.getFallback()).toBeNull();
        });

        it("converts the locale and fallback set later", () => {
            const translator = new Translator({}, "en").normalizeLocalesUsing(
                normalizeLocale,
            );

            translator.setLocale("pt-br");
            translator.setFallback("en-us");

            expect(translator.getLocale()).toBe("pt_BR");
            expect(translator.getFallback()).toBe("en_US");
        });

        it("reads lines keyed with another spelling of the locale", () => {
            const translator = new Translator(
                { "pt-BR": { Hi: "Oi", g: { a: "A" } } },
                "pt_br",
            ).normalizeLocalesUsing(normalizeLocale);

            expect(translator.get("g.a")).toBe("A");
            expect(translator.get("Hi")).toBe("Oi");
        });

        it("converts the locale argument of every lookup", () => {
            const translator = new Translator(
                { pt_BR: { Hi: "Oi", g: { a: "A", list: ["x"] } } },
                "en",
            ).normalizeLocalesUsing(normalizeLocale);

            expect(translator.get("g.a", {}, "pt-BR")).toBe("A");
            expect(translator.get("Hi", {}, "pt-BR")).toBe("Oi");
            expect(translator.string("g.a", {}, "pt-BR")).toBe("A");
            expect(translator.array("g.list", {}, "pt-BR")).toEqual(["x"]);
            expect(translator.has("g.a", "pt-BR")).toBe(true);
            expect(translator.hasForLocale("g.a", "pt-BR")).toBe(true);
            expect(translator.choice("g.a", 1, {}, "pt-BR")).toBe("A");
        });

        it("never converts an empty or zero locale argument", () => {
            const seen: string[] = [];
            const translator = new Translator(
                { pt_BR: { g: { a: "A" } } },
                "pt-br",
            ).normalizeLocalesUsing((locale) => {
                seen.push(locale);

                return normalizeLocale(locale);
            });

            seen.length = 0;

            expect(translator.get("g.a", {}, "")).toBe("A");
            expect(translator.get("g.a", {}, "0")).toBe("A");
            expect(seen).not.toContain("");
            expect(seen).not.toContain("0");
        });

        // docs/php-parity/Translator/choice.json, "choice-underscore-locale-uses-its-rule"
        it("chooses with the converted locale's plural rule", () => {
            const translator = new Translator(
                { pt_BR: { g: { a: "one|many" } } },
                "pt-BR",
            ).normalizeLocalesUsing(normalizeLocale);

            expect(translator.choice("g.a", 0)).toBe("many");
        });

        it("prefers the key spelled as the converted locale", () => {
            const translator = new Translator(
                {
                    "pt-BR": { g: { a: "hyphen" } },
                    pt_BR: { g: { a: "underscore" } },
                },
                "pt-BR",
            ).normalizeLocalesUsing(normalizeLocale);

            expect(translator.get("g.a")).toBe("underscore");
        });

        it("reads the first of two keys that convert to the locale", () => {
            const translator = new Translator(
                {
                    "pt-br": { g: { a: "first" } },
                    "PT-BR": { g: { a: "second" } },
                },
                "pt_BR",
            ).normalizeLocalesUsing(normalizeLocale);

            expect(translator.get("g.a")).toBe("first");
        });

        it("matches the locales the resolver answers by their converted spelling", () => {
            const translator = new Translator(
                { pt_BR: { g: { a: "A" } } },
                "en",
            ).normalizeLocalesUsing(normalizeLocale);

            translator.determineLocalesUsing(() => ["pt-BR"]);

            expect(translator.get("g.a")).toBe("A");
        });

        it("hands the missing-key handler the converted locale", () => {
            let seen = "";
            const translator = new Translator(
                {},
                "pt-br",
            ).normalizeLocalesUsing(normalizeLocale);

            translator.handleMissingKeysUsing((...args) => {
                seen = args[2];

                return args[0];
            });
            translator.get("g.a", {}, "en-us");

            expect(seen).toBe("en_US");
        });

        it("adds lines to the key of another spelling of the locale", () => {
            const translator = new Translator(
                { "pt-BR": { g: { a: "A" } } },
                "pt_BR",
            ).normalizeLocalesUsing(normalizeLocale);

            translator.addLines({ "g.b": "B" }, "pt-br");

            expect(translator.get("g.a")).toBe("A");
            expect(translator.get("g.b")).toBe("B");
        });

        it("adds lines for a new locale under its converted spelling", () => {
            const translator = new Translator(
                {},
                "pt_BR",
            ).normalizeLocalesUsing(normalizeLocale);

            translator.addLines({ "g.a": "A" }, "pt-br");
            translator.normalizeLocalesUsing(null);

            expect(translator.get("g.a")).toBe("A");
        });

        it("reads lines that setLoaded replaced", () => {
            const translator = new Translator<LangLines>(
                { en: { g: { a: "A" } } },
                "pt_BR",
            ).normalizeLocalesUsing(normalizeLocale);

            expect(translator.get("g.a")).toBe("g.a");

            translator.setLoaded({ "pt-BR": { g: { a: "B" } } });

            expect(translator.get("g.a")).toBe("B");
        });

        it("reads lines by their exact keys again once turned off", () => {
            const translator = new Translator(
                { "pt-BR": { g: { a: "A" } } },
                "pt-BR",
            ).normalizeLocalesUsing(normalizeLocale);

            translator.normalizeLocalesUsing(null);

            expect(translator.getLocale()).toBe("pt_BR");
            expect(translator.get("g.a")).toBe("g.a");
            expect(translator.get("g.a", {}, "pt-BR")).toBe("A");
        });

        it("matches the keys by a new callback once the callback changes", () => {
            const translator = new Translator(
                { "PT-BR": { g: { a: "A" } } },
                "pt-br",
            ).normalizeLocalesUsing(normalizeLocale);

            expect(translator.get("g.a")).toBe("A");

            translator.normalizeLocalesUsing(localeTag);

            expect(translator.getLocale()).toBe("pt-BR");
            expect(translator.get("g.a")).toBe("A");
        });

        it("rejects a converted locale that holds a path character", () => {
            const translator = new Translator({}, "en").normalizeLocalesUsing(
                (locale) => locale.replace("-", "/"),
            );

            expect(() => translator.setLocale("en-US")).toThrow(invalid);
            expect(translator.getLocale()).toBe("en");
        });

        it("keeps the previous callback when the stored locale converts to a path", () => {
            const translator = new Translator({}, "en");

            expect(() =>
                translator.normalizeLocalesUsing(() => "../x"),
            ).toThrow(invalid);
            expect(translator.getLocale()).toBe("en");

            translator.setLocale("pt-br");

            expect(translator.getLocale()).toBe("pt-br");
        });

        it("leaves the translator unchanged when the callback throws on the fallback", () => {
            const translator = withFallback(
                { "en-us": { g: { a: "A" } } },
                "en-us",
                "xx",
            );
            const strict = (locale: string): string => {
                if (locale === "xx") {
                    throw new Error("Unknown locale.");
                }

                return normalizeLocale(locale);
            };

            expect(() => translator.normalizeLocalesUsing(strict)).toThrow(
                "Unknown locale.",
            );
            expect(translator.getLocale()).toBe("en-us");
            expect(translator.getFallback()).toBe("xx");
            expect(translator.get("g.a")).toBe("A");
            expect(translator.get("g.b")).toBe("g.b");

            translator.setLocale("pt-br");

            expect(translator.getLocale()).toBe("pt-br");
        });

        it("accepts a locale whose path character the callback removes", () => {
            const translator = new Translator({}, "en").normalizeLocalesUsing(
                (locale) => locale.replaceAll("/", "_"),
            );

            translator.setLocale("en/US");

            expect(translator.getLocale()).toBe("en_US");
        });
    });

    describe("locale", () => {
        // docs/php-parity/Translator/getLocale.json, "locale-alias-reads-current"
        it("answers the current locale", () => {
            expect(new Translator({}, "en").locale()).toBe("en");
        });
    });

    describe("getLocale", () => {
        // docs/php-parity/Translator/getLocale.json, "get-locale-reads-current"
        it("answers the current locale", () => {
            expect(new Translator({}, "en").getLocale()).toBe("en");
        });
    });

    describe("setLocale", () => {
        const invalid = new InvalidArgumentException(
            "Invalid characters present in locale.",
        );

        // docs/php-parity/Translator/setLocale.json, "set-locale-rejects-parent-path"
        it("rejects a parent path", () => {
            expect(() =>
                new Translator({}, "en").setLocale("../secret"),
            ).toThrow(invalid);
        });

        // docs/php-parity/Translator/setLocale.json, "set-locale-rejects-backslash"
        it("rejects a backslash", () => {
            expect(() =>
                new Translator({}, "en").setLocale("..\\secret"),
            ).toThrow(invalid);
        });

        // docs/php-parity/Translator/setLocale.json, "set-locale-rejects-lone-backslash"
        it("rejects a lone backslash", () => {
            expect(() => new Translator({}, "en").setLocale("en\\US")).toThrow(
                invalid,
            );
        });

        // docs/php-parity/Translator/setLocale.json, "set-locale-rejects-dots"
        it("rejects two dots", () => {
            expect(() => new Translator({}, "en").setLocale("..")).toThrow(
                invalid,
            );
        });

        // docs/php-parity/Translator/setLocale.json, "set-locale-rejects-nul"
        it("rejects a NUL byte", () => {
            expect(() => new Translator({}, "en").setLocale("en\0")).toThrow(
                invalid,
            );
        });

        // docs/php-parity/Translator/setLocale.json, "set-locale-rejects-slash"
        it("rejects a slash", () => {
            expect(() => new Translator({}, "en").setLocale("en/US")).toThrow(
                invalid,
            );
        });

        // docs/php-parity/Translator/setLocale.json, "set-locale-keeps-previous-locale"
        it("keeps the previous locale after a rejection", () => {
            const translator = new Translator({}, "en");

            for (const locale of [
                "../secret",
                "..\\secret",
                "..",
                "en\0",
                "en/US",
            ]) {
                expect(() => translator.setLocale(locale)).toThrow(invalid);
            }

            expect(translator.getLocale()).toBe("en");
        });

        // docs/php-parity/Translator/setLocale.json, "set-locale-accepts-region"
        it("accepts a locale with a region", () => {
            const translator = new Translator({}, "en");

            translator.setLocale("en_US");

            expect(translator.getLocale()).toBe("en_US");
        });

        // docs/php-parity/Translator/setLocale.json, "set-locale-keeps-hyphen"
        it("keeps a hyphenated locale as given", () => {
            const translator = new Translator({}, "en");

            translator.setLocale("pt-BR");

            expect(translator.getLocale()).toBe("pt-BR");
        });
    });

    describe("getFallback", () => {
        // docs/php-parity/Translator/getFallback.json, "fallback-starts-null"
        it("starts without a fallback locale", () => {
            expect(new Translator({}, "en").getFallback()).toBeNull();
        });

        // docs/php-parity/Translator/getFallback.json, "fallback-is-set"
        it("answers the fallback locale that was set", () => {
            expect(withFallback({}, "en", "en").getFallback()).toBe("en");
        });

        // docs/php-parity/Translator/getFallback.json, "fallback-keeps-hyphen"
        it("keeps a hyphenated fallback locale as given", () => {
            expect(withFallback({}, "en", "pt-BR").getFallback()).toBe("pt-BR");
        });
    });

    describe("setLoaded", () => {
        // The lines take the constructor's shape, which stands for Laravel's namespace, group and locale nesting.
        // docs/php-parity/Translator/setLoaded.json, "set-loaded-replaces-lines"
        it("replaces the lines", () => {
            const translator = new Translator(
                { en: { g: { a: "old" } } },
                "en",
            );

            translator.setLoaded({ en: { g: { a: "new" } } });

            expect(translator.get("g.a")).toBe("new");
        });
    });

    describe("stringable", () => {
        // docs/php-parity/Translator/stringable.json, "stringable-handler-formats-its-class"
        it("formats an instance of its class", () => {
            const translator = new Translator({}, "en");

            translator.stringable(LangMoney, (m) => "m" + m.cents);

            expect(translator.get(":a", { a: new LangMoney(5) })).toBe("m5");
        });

        // docs/php-parity/Translator/stringable.json, "stringable-handler-skips-a-subclass"
        it("skips an instance of a subclass", () => {
            const translator = new Translator({}, "en");

            translator.stringable(LangMoney, (m) => "m" + m.cents);

            expect(translator.get(":a", { a: new LangEuro(5) })).toBe("$5");
        });

        // docs/php-parity/Translator/stringable.json, "stringable-handler-output-is-cased"
        it("changes the case of the handler's answer", () => {
            const translator = new Translator({}, "en");

            translator.stringable(LangMoney, (m) => "m" + m.cents);

            expect(translator.get(":A", { a: new LangMoney(5) })).toBe("M5");
        });

        it("formats a Date of another realm, but no subclass of Date", () => {
            // JS-only: PHP has no realms; an iframe or Node's vm makes objects with built-ins of their own.
            const translator = new Translator({}, "en");
            const [date, dueDate] = vm.runInNewContext(
                "[new Date(0), new (class DueDate extends Date {})(0)]",
            ) as [Date, Date];

            translator.stringable(Date, (d) => d.toISOString().slice(0, 10));

            expect(translator.get("Due :date", { date })).toBe(
                "Due 1970-01-01",
            );
            expect(() =>
                translator.get("Due :date", { date: dueDate }),
            ).toThrow(
                new TypeError(
                    "mb_ucfirst(): Argument #1 ($string) must be of type string, DueDate given",
                ),
            );
        });
    });

    // JS-only: a lines object read through the prototype would answer a function for "constructor".
    it("reads only own keys", () => {
        const translator = new Translator({ en: { g: { a: "A" } } }, "en");

        expect(translator.get("constructor")).toBe("constructor");
        expect(translator.get("toString")).toBe("toString");
        expect(translator.get("g.constructor")).toBe("g.constructor");
        expect(translator.get("g.a", {}, "constructor")).toBe("g.a");

        translator.addLines({ "__proto__.polluted": "yes" }, "en");

        expect(translator.get("__proto__.polluted")).toBe("yes");
        expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    });

    // JS-only: PHP copies arrays on assignment; a JS object is shared unless copied.
    it("never changes the lines it was given", () => {
        const lines = { en: { g: { a: "A", list: ["x"] } } };
        const snapshot = structuredClone(lines);
        const translator = new Translator(lines, "en");
        const group = translator.get("g") as { a: string; list: string[] };

        group.a = "changed";
        group.list.push("y");
        translator.addLines({ "g.b": "B", "h.c": "C" }, "en");

        expect(lines).toEqual(snapshot);
        expect(translator.get("g.a")).toBe("A");
    });
});

describe("mergeLocaleLines", () => {
    // JS-only: Laravel loads a locale's files whole; this is the runtime's way in.
    it("replaces a top-level key and keeps the others", () => {
        const translator = new Translator(
            { en: { a: { x: "X", y: "Y" }, b: { z: "Z" } } },
            "en",
        );

        mergeLocaleLines(translator, "en", { a: { x: "NEW" } });

        expect(translator.get("a")).toEqual({ x: "NEW" });
        expect(translator.get("b.z")).toBe("Z");
    });

    // JS-only: Laravel loads a locale's files whole; this is the runtime's way in.
    it("adds lines to a locale the translator has none for", () => {
        const translator = new Translator({}, "en");

        mergeLocaleLines(translator, "es", { Hi: "Hola" });

        expect(translator.get("Hi", {}, "es")).toBe("Hola");
    });

    // JS-only: Laravel loads a locale's files whole; this is the runtime's way in.
    it("keeps an unsafe key as an own key", () => {
        const translator = new Translator({}, "en");
        const lines = Object.create(null) as Record<string, string>;

        lines["__proto__"] = "polluted";
        mergeLocaleLines(translator, "en", lines);

        expect(translator.get("__proto__")).toBe("polluted");
        expect(Object.getPrototypeOf({})).toBe(Object.prototype);
    });

    // JS-only: Laravel loads a locale's files whole; this is the runtime's way in.
    it("never changes the lines it was given", () => {
        const given = { en: { a: { x: "X" } } };
        const translator = new Translator(given, "en");

        mergeLocaleLines(translator, "en", { b: "B" });

        expect(given).toEqual({ en: { a: { x: "X" } } });
    });

    // JS-only: Laravel loads a locale's files whole; this is the runtime's way in.
    it("keeps a key with dots whole and replaces a group by its name", () => {
        const translator = new Translator(
            { en: { "Dear Mr. Smith": "old", "*.x": "old", g: { a: "A" } } },
            "en",
        );

        mergeLocaleLines(translator, "en", {
            "Dear Mr. Smith": "Hello",
            "*.x": "star",
            g: { b: "B" },
        });

        expect(translator.get("Dear Mr. Smith")).toBe("Hello");
        expect(translator.get("*.x")).toBe("star");
        expect(translator.get("g")).toEqual({ b: "B" });
    });
});
