import * as Str from "@tolki/str";
import { describe, expectTypeOf, it } from "vitest";

/** Stands in for a @tolki/collection Collection: all() holds the items, and iterating yields their values. */
declare class FakeCollection<T> {
    constructor(items: T[] | Record<string, T>);
    all(): T[] | Record<string, T>;
    [Symbol.iterator](): Generator<T>;
}

interface Labels {
    title: string;
}

interface Mixed {
    x: string;
    y: number;
}

declare const maybe: string | null;
declare const count: number;
declare const text: string;

describe("str type tests", () => {
    describe("replace", () => {
        describe("String subject returns string", () => {
            it("returns string when subject is a string literal", () => {
                const result = Str.replace("baz", "laravel", "foo bar baz");
                expectTypeOf(result).toEqualTypeOf<string>();
            });

            it("returns string with string variable subject", () => {
                const subject: string = "foo bar baz";
                const result = Str.replace("baz", "laravel", subject);
                expectTypeOf(result).toEqualTypeOf<string>();
            });

            it("returns string with caseSensitive=false", () => {
                const result = Str.replace(
                    "baz",
                    "laravel",
                    "foo bar Baz",
                    false,
                );
                expectTypeOf(result).toEqualTypeOf<string>();
            });

            it("returns string with caseSensitive=true", () => {
                const result = Str.replace("bar", "X", "foo bar BAR", true);
                expectTypeOf(result).toEqualTypeOf<string>();
            });

            it("never returns null (unlike replaceMatches)", () => {
                const result = Str.replace("a", "b", "aaa");
                expectTypeOf(result).not.toEqualTypeOf<string | null>();
                expectTypeOf(result).toEqualTypeOf<string>();
            });
        });

        describe("Array subject returns string[]", () => {
            it("returns string[] when subject is a string array literal", () => {
                const result = Str.replace("baz", "laravel", [
                    "baz",
                    "foo",
                    "Baz",
                ]);
                expectTypeOf(result).toEqualTypeOf<string[]>();
            });

            it("returns string[] with string[] variable subject", () => {
                const subjects: string[] = ["aaa", "bbb"];
                const result = Str.replace("a", "X", subjects);
                expectTypeOf(result).toEqualTypeOf<string[]>();
            });

            it("returns string[] with array subject and caseSensitive=false", () => {
                const result = Str.replace(
                    "baz",
                    "laravel",
                    ["baz", "foo", "Baz"],
                    false,
                );
                expectTypeOf(result).toEqualTypeOf<string[]>();
            });

            it("never returns null for array subject", () => {
                const result = Str.replace("a", "b", ["aaa"]);
                expectTypeOf(result).not.toEqualTypeOf<string[] | null>();
                expectTypeOf(result).toEqualTypeOf<string[]>();
            });
        });

        describe("Search parameter variations", () => {
            it("accepts a single string search", () => {
                const result = Str.replace("baz", "laravel", "foo bar baz");
                expectTypeOf(result).toEqualTypeOf<string>();
            });

            it("accepts an array of string searches", () => {
                const result = Str.replace(
                    ["?1", "?2", "?3"],
                    ["foo", "bar", "baz"],
                    "?1 ?2 ?3",
                );
                expectTypeOf(result).toEqualTypeOf<string>();
            });

            it("accepts a string[] variable for search", () => {
                const searches: string[] = ["a", "b", "c"];
                const result = Str.replace(searches, ["X", "Y", "Z"], "abc");
                expectTypeOf(result).toEqualTypeOf<string>();
            });

            it("accepts an iterable search parameter", () => {
                const searches: Iterable<string> = ["a", "b"];
                const result = Str.replace(searches, "X", "abc");
                expectTypeOf(result).toEqualTypeOf<string>();
            });
        });

        describe("Replacement parameter variations", () => {
            it("accepts a single string replacement", () => {
                const result = Str.replace("a", "X", "aaa");
                expectTypeOf(result).toEqualTypeOf<string>();
            });

            it("accepts an array of string replacements", () => {
                const result = Str.replace(["a", "b"], ["X", "Y"], "ab");
                expectTypeOf(result).toEqualTypeOf<string>();
            });

            it("accepts an iterable replacement parameter", () => {
                const replacements: Iterable<string> = ["X", "Y"];
                const result = Str.replace("a", replacements, "a b a");
                expectTypeOf(result).toEqualTypeOf<string>();
            });

            it("accepts more searches than replacements (fallback to empty string)", () => {
                const result = Str.replace(["a", "b", "c"], ["X"], "abc");
                expectTypeOf(result).toEqualTypeOf<string>();
            });
        });

        describe("Union subject type (string | Iterable<string>)", () => {
            it("returns string | string[] when subject is a union type", () => {
                const subject: string | string[] =
                    Math.random() > 0.5 ? "foo" : ["foo"];
                const result = Str.replace("foo", "bar", subject);
                expectTypeOf(result).toEqualTypeOf<string | string[]>();
            });

            it("returns string | string[] with Iterable<string> union", () => {
                const subject: string | Iterable<string> =
                    Math.random() > 0.5 ? "foo" : ["foo"];
                const result = Str.replace("foo", "bar", subject);
                expectTypeOf(result).toEqualTypeOf<string | string[]>();
            });
        });

        describe("Complex real-world scenarios", () => {
            it("handles all parameters from variables", () => {
                const search: string = "baz";
                const replacement: string = "laravel";
                const subject: string = "foo bar baz";
                const caseSensitive: boolean = true;
                const result = Str.replace(
                    search,
                    replacement,
                    subject,
                    caseSensitive,
                );
                expectTypeOf(result).toEqualTypeOf<string>();
            });

            it("handles array search with array replace on array subject", () => {
                const searches: string[] = ["?1", "?2", "?3"];
                const replacements: string[] = ["foo", "bar", "baz"];
                const subjects: string[] = ["?1 ?2", "?3 ?1"];
                const result = Str.replace(searches, replacements, subjects);
                expectTypeOf(result).toEqualTypeOf<string[]>();
            });

            it("handles special regex characters in search (escaped internally)", () => {
                const result = Str.replace("?", "8.x", "foo bar baz ?");
                expectTypeOf(result).toEqualTypeOf<string>();
            });

            it("handles space replacement", () => {
                const result = Str.replace(" ", "/", "foo bar baz");
                expectTypeOf(result).toEqualTypeOf<string>();
            });

            it("handles empty search string", () => {
                const result = Str.replace("", "X", "foo bar");
                expectTypeOf(result).toEqualTypeOf<string>();
            });

            it("handles array subject with single search and replace", () => {
                const result = Str.replace("a", "X", ["aaa", "bbb"]);
                expectTypeOf(result).toEqualTypeOf<string[]>();
            });

            it("handles array subject with array search and single replace", () => {
                const result = Str.replace(["a", "b"], "X", ["aaa", "bbb"]);
                expectTypeOf(result).toEqualTypeOf<string[]>();
            });
        });

        describe("Parameter type inference", () => {
            it("is callable with minimal arguments (string subject)", () => {
                expectTypeOf(Str.replace).toBeCallableWith("a", "b", "c");
            });

            it("is callable with all arguments (including caseSensitive)", () => {
                expectTypeOf(Str.replace).toBeCallableWith("a", "b", "c", true);
            });

            it("is callable with array search and array replace", () => {
                expectTypeOf(Str.replace).toBeCallableWith(
                    ["a", "b"],
                    ["X", "Y"],
                    "ab",
                );
            });

            it("is callable with array subject", () => {
                expectTypeOf(Str.replace).toBeCallableWith("a", "b", [
                    "foo",
                    "bar",
                ]);
            });

            it("is callable with caseSensitive=false", () => {
                expectTypeOf(Str.replace).toBeCallableWith(
                    "a",
                    "b",
                    "c",
                    false,
                );
            });
        });

        describe("subject shapes", () => {
            it("returns a Map for a Map", () => {
                expectTypeOf(
                    Str.replace("o", "0", new Map([["x", "Foo"]])),
                ).toEqualTypeOf<Map<string, string>>();
            });

            it("returns an object with the same keys for a plain object", () => {
                expectTypeOf(
                    Str.replace("o", "0", { x: "Foo", y: "Boo" }),
                ).toEqualTypeOf<{ x: string; y: string }>();
            });

            it("returns an object with the same keys for an interface value", () => {
                const labels: Labels = { title: "Foo" };
                expectTypeOf(Str.replace("o", "0", labels)).toEqualTypeOf<{
                    title: string;
                }>();
            });

            it("returns a list for a readonly list", () => {
                expectTypeOf(
                    Str.replace("o", "0", ["a"] as readonly string[]),
                ).toEqualTypeOf<string[]>();
            });

            it("returns a list for a Set", () => {
                expectTypeOf(
                    Str.replace("o", "0", new Set(["a"])),
                ).toEqualTypeOf<string[]>();
            });

            it("returns a string or a list for a string or a list", () => {
                const subject: string | string[] =
                    Math.random() > 0.5 ? "foo" : ["foo"];
                expectTypeOf(Str.replace("o", "0", subject)).toEqualTypeOf<
                    string | string[]
                >();
            });

            it("returns what all() holds for a collection", () => {
                expectTypeOf(
                    Str.replace("o", "0", new FakeCollection(["a"])),
                ).toEqualTypeOf<string[] | { [x: string]: string }>();
            });

            it("accepts an object of strings with a key that functions have", () => {
                const keys = { call: "Foo" };
                expectTypeOf(Str.replace("o", "0", keys)).toEqualTypeOf<{
                    call: string;
                }>();
            });

            it("rejects a subject that holds anything but strings", () => {
                // @ts-expect-error - a number is no subject
                Str.replace("o", "0", 5);
                // @ts-expect-error - a function is no object of strings, though it has no keys of its own
                Str.replace("o", "0", (value: string) => value);
                // @ts-expect-error - a list of numbers is no subject
                Str.replace("o", "0", [1, 2]);
                // @ts-expect-error - a Map of numbers is no subject
                Str.replace("o", "0", new Map([["x", 1]]));
                const mixed: Mixed = { x: "Foo", y: 1 };
                // @ts-expect-error - an object with a number value is no subject
                Str.replace("o", "0", mixed);
            });
        });
    });

    describe("remove", () => {
        describe("subject shapes", () => {
            it("returns a Map for a Map", () => {
                expectTypeOf(
                    Str.remove("o", new Map([["x", "Foo"]])),
                ).toEqualTypeOf<Map<string, string>>();
            });

            it("returns an object with the same keys for a plain object", () => {
                expectTypeOf(
                    Str.remove("o", { x: "Foo", y: "Boo" }),
                ).toEqualTypeOf<{ x: string; y: string }>();
            });

            it("returns an object with the same keys for an interface value", () => {
                const labels: Labels = { title: "Foo" };
                expectTypeOf(Str.remove("o", labels)).toEqualTypeOf<{
                    title: string;
                }>();
            });

            it("returns a list for a readonly list", () => {
                expectTypeOf(
                    Str.remove("o", ["a"] as readonly string[]),
                ).toEqualTypeOf<string[]>();
            });

            it("returns a list for a Set", () => {
                expectTypeOf(Str.remove("o", new Set(["a"]))).toEqualTypeOf<
                    string[]
                >();
            });

            it("returns a string or a list for a string or a list", () => {
                const subject: string | string[] =
                    Math.random() > 0.5 ? "foo" : ["foo"];
                expectTypeOf(Str.remove("o", subject)).toEqualTypeOf<
                    string | string[]
                >();
            });

            it("returns what all() holds for a collection", () => {
                expectTypeOf(
                    Str.remove("o", new FakeCollection(["a"])),
                ).toEqualTypeOf<string[] | { [x: string]: string }>();
            });

            it("accepts an object of strings with a key that functions have", () => {
                const keys = { call: "Foo" };
                expectTypeOf(Str.remove("o", keys)).toEqualTypeOf<{
                    call: string;
                }>();
            });

            it("rejects a subject that holds anything but strings", () => {
                // @ts-expect-error - a number is no subject
                Str.remove("o", 5);
                // @ts-expect-error - a function is no object of strings, though it has no keys of its own
                Str.remove("o", (value: string) => value);
                // @ts-expect-error - a list of numbers is no subject
                Str.remove("o", [1, 2]);
                // @ts-expect-error - a Map of numbers is no subject
                Str.remove("o", new Map([["x", 1]]));
                const mixed: Mixed = { x: "Foo", y: 1 };
                // @ts-expect-error - an object with a number value is no subject
                Str.remove("o", mixed);
            });
        });
    });

    describe("replaceMatches", () => {
        it("reads a string or a list of strings as one signature, for an assignment and ReturnType", () => {
            const clean: (
                pattern: RegExp,
                replace: string,
                subject: string | string[],
            ) => string | string[] | null = Str.replaceMatches;
            expectTypeOf(clean).returns.toEqualTypeOf<
                string | string[] | null
            >();
            expectTypeOf(Str.replaceMatches).not.toExtend<
                (
                    pattern: RegExp,
                    replace: string,
                    subject: string | string[],
                ) => string
            >();

            type Result = ReturnType<typeof Str.replaceMatches>;
            expectTypeOf<Result>().toEqualTypeOf<string | string[] | null>();
            expectTypeOf<Result>().not.toEqualTypeOf<string | null>();
        });

        describe("String subject returns string | null", () => {
            it("returns string | null when subject is a string literal", () => {
                const result = Str.replaceMatches(
                    "/baz/",
                    "bar",
                    "foo baz bar",
                );
                expectTypeOf(result).toEqualTypeOf<string | null>();
            });

            it("returns string | null with string variable subject", () => {
                const subject: string = "hello world";
                const result = Str.replaceMatches("/hello/", "hi", subject);
                expectTypeOf(result).toEqualTypeOf<string | null>();
            });

            it("returns string | null with limit parameter", () => {
                const result = Str.replaceMatches(
                    "/ba(.)/",
                    "ba$1",
                    "foo baz baz",
                    1,
                );
                expectTypeOf(result).toEqualTypeOf<string | null>();
            });

            it("returns string | null with limit = -1 (unlimited)", () => {
                const result = Str.replaceMatches(
                    "/ba(.)/",
                    "ba$1",
                    "foo baz baz",
                    -1,
                );
                expectTypeOf(result).toEqualTypeOf<string | null>();
            });
        });

        describe("Array subject returns string[] | null", () => {
            it("returns string[] | null when subject is a string array literal", () => {
                const result = Str.replaceMatches("/bar/", "XXX", [
                    "foo bar",
                    "bar baz",
                ]);
                expectTypeOf(result).toEqualTypeOf<string[] | null>();
            });

            it("returns string[] | null with string[] variable subject", () => {
                const subjects: string[] = ["aaa", "bbb"];
                const result = Str.replaceMatches("/a/", "X", subjects);
                expectTypeOf(result).toEqualTypeOf<string[] | null>();
            });

            it("returns string[] | null with array subject and callback", () => {
                const result = Str.replaceMatches(
                    "/a/",
                    (match) => match[0]!.toUpperCase(),
                    ["aa", "bb"],
                );
                expectTypeOf(result).toEqualTypeOf<string[] | null>();
            });

            it("returns string[] | null with array subject and limit", () => {
                const result = Str.replaceMatches(
                    "/a/",
                    (match) => match[0]!.toUpperCase(),
                    ["aa", "bb"],
                    1,
                );
                expectTypeOf(result).toEqualTypeOf<string[] | null>();
            });
        });

        describe("Pattern variations", () => {
            it("accepts a single string pattern", () => {
                const result = Str.replaceMatches("/foo/", "bar", "foo");
                expectTypeOf(result).toEqualTypeOf<string | null>();
            });

            it("accepts an array of string patterns", () => {
                const result = Str.replaceMatches(
                    ["/bar/", "/baz/"],
                    ["XXX", "YYY"],
                    "foo bar baz",
                );
                expectTypeOf(result).toEqualTypeOf<string | null>();
            });

            it("accepts a RegExp pattern", () => {
                const result = Str.replaceMatches(/foo/, "bar", "foo baz");
                expectTypeOf(result).toEqualTypeOf<string | null>();
            });

            it("accepts a RegExp with flags", () => {
                const result = Str.replaceMatches(/BAR/gi, "X", "bar BAR Bar");
                expectTypeOf(result).toEqualTypeOf<string | null>();
            });

            it("accepts an array of RegExp patterns", () => {
                const patterns: RegExp[] = [/foo/g, /bar/g];
                const result = Str.replaceMatches(patterns, "X", "foo bar baz");
                expectTypeOf(result).toEqualTypeOf<string | null>();
            });

            it("accepts a mixed array of string and RegExp patterns via string[]", () => {
                // Note: (string | RegExp)[] is not directly assignable to string[] | RegExp[].
                // Users must use a homogeneous array type. This mirrors PHP's string[] typing.
                const patterns: string[] = ["/foo/", "/bar/"];
                const result = Str.replaceMatches(patterns, "X", "foo bar baz");
                expectTypeOf(result).toEqualTypeOf<string | null>();
            });
        });

        describe("Replacement variations", () => {
            it("accepts a single string replacement", () => {
                const result = Str.replaceMatches("/abc/", "XYZ", "abc");
                expectTypeOf(result).toEqualTypeOf<string | null>();
            });

            it("accepts an array of string replacements", () => {
                const result = Str.replaceMatches(
                    ["/a/", "/b/", "/c/"],
                    ["X", "Y", "Z"],
                    "abc",
                );
                expectTypeOf(result).toEqualTypeOf<string | null>();
            });

            it("accepts a callback replacement function", () => {
                const result = Str.replaceMatches(
                    "/ba(.)/",
                    (match) => {
                        expectTypeOf(match).toEqualTypeOf<string[]>();
                        return "ba" + match[1]!.toUpperCase();
                    },
                    "foo baz bar",
                );
                expectTypeOf(result).toEqualTypeOf<string | null>();
            });

            it("callback receives string[] match parameter", () => {
                Str.replaceMatches(
                    "/(?<word>\\w+)/",
                    (match) => {
                        // match is string[] (full match + capture groups)
                        expectTypeOf(match).toEqualTypeOf<string[]>();
                        expectTypeOf(match[0]).toEqualTypeOf<
                            string | undefined
                        >();
                        expectTypeOf(match[1]).toEqualTypeOf<
                            string | undefined
                        >();
                        return match[0]!;
                    },
                    "hello",
                );
            });

            it("callback with multiple capture groups", () => {
                Str.replaceMatches(
                    "/([a-z])([0-9])/",
                    (match) => {
                        expectTypeOf(match).toEqualTypeOf<string[]>();
                        return `${match[1]}-${match[2]}`;
                    },
                    "a1b2c3",
                );
            });
        });

        describe("Union subject type (string | string[])", () => {
            it("returns string | string[] | null when subject is a union type", () => {
                const subject: string | string[] =
                    Math.random() > 0.5 ? "foo" : ["foo"];
                const result = Str.replaceMatches("/foo/", "bar", subject);
                expectTypeOf(result).toEqualTypeOf<string | string[] | null>();
            });
        });

        describe("Complex real-world scenarios", () => {
            it("handles pattern from variable typed as string", () => {
                const pattern: string = "/\\d+/";
                const replacement: string = "NUM";
                const subject: string = "abc 123 def";
                const result = Str.replaceMatches(
                    pattern,
                    replacement,
                    subject,
                );
                expectTypeOf(result).toEqualTypeOf<string | null>();
            });

            it("handles patterns from variable typed as string[]", () => {
                const patterns: string[] = ["/foo/", "/bar/"];
                const replacements: string[] = ["X", "Y"];
                const subject: string = "foo bar";
                const result = Str.replaceMatches(
                    patterns,
                    replacements,
                    subject,
                );
                expectTypeOf(result).toEqualTypeOf<string | null>();
            });

            it("handles RegExp[] patterns with string[] replacements on string subject", () => {
                const patterns: RegExp[] = [/foo/g, /bar/g];
                const replacements: string[] = ["X", "Y"];
                const result = Str.replaceMatches(
                    patterns,
                    replacements,
                    "foo bar",
                );
                expectTypeOf(result).toEqualTypeOf<string | null>();
            });

            it("handles callback on array subject with limit", () => {
                const subjects: string[] = ["hello world", "foo bar"];
                const result = Str.replaceMatches(
                    /\w+/,
                    (m) => m[0]!.toUpperCase(),
                    subjects,
                    2,
                );
                expectTypeOf(result).toEqualTypeOf<string[] | null>();
            });

            it("handles inline callback with complex return expression", () => {
                const result = Str.replaceMatches(
                    "/(?<first>[a-z])(?<second>[0-9])/",
                    (match) => `${match[0]}!`,
                    "a1b2",
                );
                expectTypeOf(result).toEqualTypeOf<string | null>();
            });

            it("handles empty replacement arrays", () => {
                const result = Str.replaceMatches(["/a/", "/b/"], [], "ab");
                expectTypeOf(result).toEqualTypeOf<string | null>();
            });

            it("handles single replacement for multiple patterns", () => {
                const result = Str.replaceMatches(
                    ["/a/", "/b/", "/c/"],
                    ["X"],
                    "abc",
                );
                expectTypeOf(result).toEqualTypeOf<string | null>();
            });
        });

        describe("Null return edge cases", () => {
            it("string subject result can be null (invalid regex)", () => {
                const result = Str.replaceMatches("/[invalid/", "x", "foo");
                expectTypeOf(result).toEqualTypeOf<string | null>();
                // Verify null is part of the return type
                expectTypeOf(result).not.toEqualTypeOf<string>();
            });

            it("array subject result can be null (invalid regex)", () => {
                const result = Str.replaceMatches("/[invalid/", "x", ["foo"]);
                expectTypeOf(result).toEqualTypeOf<string[] | null>();
                // Verify null is part of the return type
                expectTypeOf(result).not.toEqualTypeOf<string[]>();
            });
        });

        describe("Parameter type inference", () => {
            it("is callable with minimal arguments (no limit)", () => {
                expectTypeOf(Str.replaceMatches).toBeCallableWith(
                    "/foo/",
                    "bar",
                    "foo bar",
                );
            });

            it("is callable with all arguments (including limit)", () => {
                expectTypeOf(Str.replaceMatches).toBeCallableWith(
                    "/foo/",
                    "bar",
                    "foo bar",
                    1,
                );
            });

            it("is callable with callback replacement", () => {
                expectTypeOf(Str.replaceMatches).toBeCallableWith(
                    "/foo/",
                    (m: string[]) => m[0]!,
                    "foo bar",
                );
            });

            it("is callable with RegExp pattern", () => {
                expectTypeOf(Str.replaceMatches).toBeCallableWith(
                    /foo/g,
                    "bar",
                    "foo bar",
                );
            });

            it("is callable with array patterns and array replacements", () => {
                expectTypeOf(Str.replaceMatches).toBeCallableWith(
                    ["/foo/", "/bar/"],
                    ["X", "Y"],
                    "foo bar",
                );
            });

            it("is callable with array subject", () => {
                expectTypeOf(Str.replaceMatches).toBeCallableWith(
                    "/foo/",
                    "bar",
                    ["foo", "bar"],
                );
            });
        });

        describe("subject shapes", () => {
            it("returns the subject's shape, as replace() does, or null", () => {
                const labels: Labels = { title: "Foo" };
                const collection = new FakeCollection(["a"]);

                expectTypeOf(
                    Str.replaceMatches("/o/", "0", new Map([["x", "Foo"]])),
                ).toEqualTypeOf<Map<string, string> | null>();
                expectTypeOf(
                    Str.replaceMatches("/o/", "0", { x: "Foo", y: "Boo" }),
                ).toEqualTypeOf<{ x: string; y: string } | null>();
                expectTypeOf(
                    Str.replaceMatches("/o/", "0", labels),
                ).toEqualTypeOf<{ title: string } | null>();
                expectTypeOf(
                    Str.replaceMatches("/o/", "0", ["a"] as readonly string[]),
                ).toEqualTypeOf<string[] | null>();
                expectTypeOf(
                    Str.replaceMatches("/o/", "0", new Set(["a"])),
                ).toEqualTypeOf<string[] | null>();
                expectTypeOf(
                    Str.replaceMatches("/o/", "0", collection),
                ).toEqualTypeOf<string[] | { [x: string]: string } | null>();
            });

            it("returns string | null for a subject of a generic string type", () => {
                const mask = <T extends string>(subject: T): string | null => {
                    return Str.replaceMatches("/o/", "0", subject);
                };
                const maskEach = <T extends string[]>(
                    subject: T,
                ): string[] | null => {
                    return Str.replaceMatches("/o/", "0", subject);
                };

                expectTypeOf(mask("foo")).toEqualTypeOf<string | null>();
                expectTypeOf(maskEach(["foo"])).toEqualTypeOf<
                    string[] | null
                >();
            });

            it("accepts an object of strings with a key that functions have", () => {
                const keys = { call: "Foo" };
                expectTypeOf(Str.replaceMatches(/o/, "0", keys)).toEqualTypeOf<{
                    call: string;
                } | null>();
            });

            it("rejects a subject that holds anything but strings", () => {
                // @ts-expect-error - a number is no subject
                Str.replaceMatches("/o/", "0", 5);
                // @ts-expect-error - a function is no object of strings, though it has no keys of its own
                Str.replaceMatches(/a/g, "b", (match: string[]) =>
                    match.join(),
                );
                // @ts-expect-error - a list of numbers is no subject
                Str.replaceMatches("/o/", "0", [1, 2]);
                const mixed: Mixed = { x: "Foo", y: 1 };
                // @ts-expect-error - an object with a number value is no subject
                Str.replaceMatches("/o/", "0", mixed);
            });
        });
    });

    describe("substrReplace", () => {
        it("returns string when subject is a string", () => {
            const result = Str.substrReplace("hello world", "there", 6);
            expectTypeOf(result).toEqualTypeOf<string>();
        });

        it("returns string when subject is a string and replace is an array", () => {
            const result = Str.substrReplace("hello world", ["hi"], 6);
            expectTypeOf(result).toEqualTypeOf<string>();
        });

        it("returns string[] when subject is a string array", () => {
            const result = Str.substrReplace(["kenkä", "БГДЖ"], "X", 1, 1);
            expectTypeOf(result).toEqualTypeOf<string[]>();
        });

        it("returns string[] with array replace, offset, and length", () => {
            const result = Str.substrReplace(
                ["INV-1234", "INV-5678"],
                ["****", "****"],
                [4, 4],
                [4, 4],
            );
            expectTypeOf(result).toEqualTypeOf<string[]>();
        });

        it("returns an object preserving the subject keys when subject is an object", () => {
            const result = Str.substrReplace(
                { first: "abc", second: "def" },
                ["X", "Y"],
                [1, 2],
                [1, 1],
            );
            expectTypeOf(result).toExtend<Record<string, string>>();
            expectTypeOf(result).toEqualTypeOf<
                Record<"first" | "second", string>
            >();
        });
    });

    describe("isBlank and isNotBlank", () => {
        it("return a boolean", () => {
            expectTypeOf(Str.of("a").isBlank()).toEqualTypeOf<boolean>();
            expectTypeOf(Str.of("a").isNotBlank()).toEqualTypeOf<boolean>();
        });
    });

    describe("when and unless", () => {
        it("drops null and void from every result type, and any branch that cannot run", () => {
            const s = Str.of("a");
            const none = (): null => null;
            const nothing = (): void => {};

            expectTypeOf(
                s.when(true, none, nothing),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.when(true, none, nothing),
            ).not.toEqualTypeOf<Str.Stringable | null>();
            expectTypeOf(
                s.unless(true, none, nothing),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.unless(true, none, nothing),
            ).not.toEqualTypeOf<Str.Stringable | null>();
            expectTypeOf(s.unless(true, null)).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.unless(true, null)).not.toBeUnknown();
            expectTypeOf(
                s.whenContains("a", none, nothing),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenContains("a", none, nothing),
            ).not.toEqualTypeOf<Str.Stringable | null>();
            expectTypeOf(
                s.whenContains("a", null),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenContains("a", null)).not.toBeUnknown();
            expectTypeOf(
                s.whenContainsAll("a", none, nothing),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenContainsAll("a", none, nothing),
            ).not.toEqualTypeOf<Str.Stringable | null>();
            expectTypeOf(
                s.whenContainsAll("a", null),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenContainsAll("a", null)).not.toBeUnknown();
            expectTypeOf(
                s.whenEmpty(none, nothing),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenEmpty(none, nothing),
            ).not.toEqualTypeOf<Str.Stringable | null>();
            expectTypeOf(s.whenEmpty(null)).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenEmpty(null)).not.toBeUnknown();
            expectTypeOf(
                s.whenNotEmpty(none, nothing),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenNotEmpty(none, nothing),
            ).not.toEqualTypeOf<Str.Stringable | null>();
            expectTypeOf(s.whenNotEmpty(null)).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenNotEmpty(null)).not.toBeUnknown();
            expectTypeOf(
                s.whenEndsWith("a", none, nothing),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenEndsWith("a", none, nothing),
            ).not.toEqualTypeOf<Str.Stringable | null>();
            expectTypeOf(
                s.whenEndsWith("a", null),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenEndsWith("a", null)).not.toBeUnknown();
            expectTypeOf(
                s.whenDoesntEndWith("a", none, nothing),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenDoesntEndWith("a", none, nothing),
            ).not.toEqualTypeOf<Str.Stringable | null>();
            expectTypeOf(
                s.whenDoesntEndWith("a", null),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenDoesntEndWith("a", null)).not.toBeUnknown();
            expectTypeOf(
                s.whenExactly("a", none, nothing),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenExactly("a", none, nothing),
            ).not.toEqualTypeOf<Str.Stringable | null>();
            expectTypeOf(
                s.whenExactly("a", null),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenExactly("a", null)).not.toBeUnknown();
            expectTypeOf(
                s.whenNotExactly("a", none, nothing),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenNotExactly("a", none, nothing),
            ).not.toEqualTypeOf<Str.Stringable | null>();
            expectTypeOf(
                s.whenNotExactly("a", null),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenNotExactly("a", null)).not.toBeUnknown();
            expectTypeOf(
                s.whenIs("a", none, nothing),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenIs("a", none, nothing),
            ).not.toEqualTypeOf<Str.Stringable | null>();
            expectTypeOf(s.whenIs("a", null)).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenIs("a", null)).not.toBeUnknown();
            expectTypeOf(
                s.whenIsAscii(none, nothing),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenIsAscii(none, nothing),
            ).not.toEqualTypeOf<Str.Stringable | null>();
            expectTypeOf(s.whenIsAscii(null)).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenIsAscii(null)).not.toBeUnknown();
            expectTypeOf(
                s.whenIsUuid(none, nothing),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenIsUuid(none, nothing),
            ).not.toEqualTypeOf<Str.Stringable | null>();
            expectTypeOf(s.whenIsUuid(null)).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenIsUuid(null)).not.toBeUnknown();
            expectTypeOf(
                s.whenIsUlid(none, nothing),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenIsUlid(none, nothing),
            ).not.toEqualTypeOf<Str.Stringable | null>();
            expectTypeOf(s.whenIsUlid(null)).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenIsUlid(null)).not.toBeUnknown();
            expectTypeOf(
                s.whenStartsWith("a", none, nothing),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenStartsWith("a", none, nothing),
            ).not.toEqualTypeOf<Str.Stringable | null>();
            expectTypeOf(
                s.whenStartsWith("a", null),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenStartsWith("a", null)).not.toBeUnknown();
            expectTypeOf(
                s.whenDoesntStartWith("a", none, nothing),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenDoesntStartWith("a", none, nothing),
            ).not.toEqualTypeOf<Str.Stringable | null>();
            expectTypeOf(
                s.whenDoesntStartWith("a", null),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenDoesntStartWith("a", null)).not.toBeUnknown();
            expectTypeOf(
                s.whenTest("/a/", none, nothing),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenTest("/a/", none, nothing),
            ).not.toEqualTypeOf<Str.Stringable | null>();
            expectTypeOf(
                s.whenTest("/a/", null),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenTest("/a/", null)).not.toBeUnknown();
        });

        it("hands both callbacks of every when* method a boolean and keeps a subclass", () => {
            class Tagged extends Str.Stringable {
                readonly tag = "a";
            }
            const tagged = new Tagged("a");

            const whenContains = tagged.whenContains(
                "a",
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
            );
            expectTypeOf(whenContains).toEqualTypeOf<Tagged>();
            expectTypeOf(whenContains).not.toEqualTypeOf<Str.Stringable>();

            const whenContainsAll = tagged.whenContainsAll(
                "a",
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
            );
            expectTypeOf(whenContainsAll).toEqualTypeOf<Tagged>();
            expectTypeOf(whenContainsAll).not.toEqualTypeOf<Str.Stringable>();

            const whenEmpty = tagged.whenEmpty(
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
            );
            expectTypeOf(whenEmpty).toEqualTypeOf<Tagged>();
            expectTypeOf(whenEmpty).not.toEqualTypeOf<Str.Stringable>();

            const whenNotEmpty = tagged.whenNotEmpty(
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
            );
            expectTypeOf(whenNotEmpty).toEqualTypeOf<Tagged>();
            expectTypeOf(whenNotEmpty).not.toEqualTypeOf<Str.Stringable>();

            const whenEndsWith = tagged.whenEndsWith(
                "a",
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
            );
            expectTypeOf(whenEndsWith).toEqualTypeOf<Tagged>();
            expectTypeOf(whenEndsWith).not.toEqualTypeOf<Str.Stringable>();

            const whenDoesntEndWith = tagged.whenDoesntEndWith(
                "a",
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
            );
            expectTypeOf(whenDoesntEndWith).toEqualTypeOf<Tagged>();
            expectTypeOf(whenDoesntEndWith).not.toEqualTypeOf<Str.Stringable>();

            const whenExactly = tagged.whenExactly(
                "a",
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
            );
            expectTypeOf(whenExactly).toEqualTypeOf<Tagged>();
            expectTypeOf(whenExactly).not.toEqualTypeOf<Str.Stringable>();

            const whenNotExactly = tagged.whenNotExactly(
                "a",
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
            );
            expectTypeOf(whenNotExactly).toEqualTypeOf<Tagged>();
            expectTypeOf(whenNotExactly).not.toEqualTypeOf<Str.Stringable>();

            const whenIs = tagged.whenIs(
                "a",
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
            );
            expectTypeOf(whenIs).toEqualTypeOf<Tagged>();
            expectTypeOf(whenIs).not.toEqualTypeOf<Str.Stringable>();

            const whenIsAscii = tagged.whenIsAscii(
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
            );
            expectTypeOf(whenIsAscii).toEqualTypeOf<Tagged>();
            expectTypeOf(whenIsAscii).not.toEqualTypeOf<Str.Stringable>();

            const whenIsUuid = tagged.whenIsUuid(
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
            );
            expectTypeOf(whenIsUuid).toEqualTypeOf<Tagged>();
            expectTypeOf(whenIsUuid).not.toEqualTypeOf<Str.Stringable>();

            const whenIsUlid = tagged.whenIsUlid(
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
            );
            expectTypeOf(whenIsUlid).toEqualTypeOf<Tagged>();
            expectTypeOf(whenIsUlid).not.toEqualTypeOf<Str.Stringable>();

            const whenStartsWith = tagged.whenStartsWith(
                "a",
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
            );
            expectTypeOf(whenStartsWith).toEqualTypeOf<Tagged>();
            expectTypeOf(whenStartsWith).not.toEqualTypeOf<Str.Stringable>();

            const whenDoesntStartWith = tagged.whenDoesntStartWith(
                "a",
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
            );
            expectTypeOf(whenDoesntStartWith).toEqualTypeOf<Tagged>();
            expectTypeOf(
                whenDoesntStartWith,
            ).not.toEqualTypeOf<Str.Stringable>();

            const whenTest = tagged.whenTest(
                "/a/",
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
                (self, value) => {
                    expectTypeOf(value).toEqualTypeOf<boolean>();

                    return self;
                },
            );
            expectTypeOf(whenTest).toEqualTypeOf<Tagged>();
            expectTypeOf(whenTest).not.toEqualTypeOf<Str.Stringable>();
        });

        it("keeps a subclass through when and unless", () => {
            class Tagged extends Str.Stringable {
                readonly tag = "a";
            }
            const tagged = new Tagged("a");

            tagged.when(
                (self) => {
                    expectTypeOf(self).toEqualTypeOf<Tagged>();
                    expectTypeOf(self).not.toEqualTypeOf<Str.Stringable>();

                    return true;
                },
                (self) => self,
            );
            tagged.unless(
                (self) => {
                    expectTypeOf(self).toEqualTypeOf<Tagged>();
                    expectTypeOf(self).not.toEqualTypeOf<Str.Stringable>();

                    return true;
                },
                (self) => self,
            );

            const whenResult = tagged.when(
                true,
                (self) => self,
                (self) => self,
            );
            expectTypeOf(whenResult).toEqualTypeOf<Tagged>();
            expectTypeOf(whenResult).not.toEqualTypeOf<Str.Stringable>();

            const unlessResult = tagged.unless(
                true,
                (self) => self,
                (self) => self,
            );
            expectTypeOf(unlessResult).toEqualTypeOf<Tagged>();
            expectTypeOf(unlessResult).not.toEqualTypeOf<Str.Stringable>();
        });

        it("types closure, class and ConditionableClosure arguments", () => {
            class Panel {}
            const closure = (() => 1) as Str.ConditionableClosure;

            Str.of("a").when(
                () => maybe,
                (s, v) => {
                    expectTypeOf(v).toEqualTypeOf<string>();
                    expectTypeOf(v).not.toEqualTypeOf<() => string | null>();

                    return s;
                },
            );
            Str.of("a").when(Panel, (s, v) => {
                expectTypeOf(v).toEqualTypeOf<typeof Panel>();
                expectTypeOf(v).not.toEqualTypeOf<Panel>();

                return s;
            });
            expectTypeOf(Str.of("a").whenEmpty(closure)).toBeUnknown();
            expectTypeOf(Str.of("a").when(true, closure)).toBeUnknown();
        });

        it("types the result by what a ConditionableClosure says it returns", () => {
            class Tagged extends Str.Stringable {
                readonly tag = "a";
            }
            const upper = ((s) =>
                s.upper()) as Str.ConditionableClosure<Str.Stringable>;
            const same = ((s) => s) as Str.ConditionableClosure<Tagged, Tagged>;

            expectTypeOf(
                Str.of("a").whenEmpty(upper),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(Str.of("a").whenEmpty(upper)).not.toBeUnknown();
            expectTypeOf(
                Str.of("a").when(true, upper),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(Str.of("a").when(true, upper)).not.toBeUnknown();
            expectTypeOf(
                new Tagged("a").whenEmpty(same),
            ).toEqualTypeOf<Tagged>();
            // @ts-expect-error a plain Stringable is not the subclass the callback takes
            Str.of("a").whenEmpty(same);
        });

        it("types a ConditionableClosure as a callback that takes a ConditionableValue, or null", () => {
            type Closure = Str.ConditionableClosure<number>;
            type Narrowed = Str.ConditionableClosure<
                number,
                Str.Stringable,
                boolean
            >;
            type Callback = (
                instance: Str.Stringable,
                value: Str.ConditionableValue,
            ) => number;

            expectTypeOf<Closure>().toEqualTypeOf<Callback | null>();
            expectTypeOf<Closure>().not.toEqualTypeOf<Callback>();
            expectTypeOf<Narrowed>().toEqualTypeOf<
                ((instance: Str.Stringable, value: boolean) => number) | null
            >();
            expectTypeOf<Narrowed>().not.toEqualTypeOf<Closure>();
        });

        it("accepts a ConditionableClosure for any condition a ConditionableValue covers", () => {
            const s = Str.of("a");
            const same = (string: Str.Stringable) => string;
            const closure = (() => 1) as Str.ConditionableClosure;
            const upper = ((string) =>
                string.upper()) as Str.ConditionableClosure<Str.Stringable>;

            expectTypeOf(s.when(text, closure)).toBeUnknown();
            expectTypeOf(s.when(() => text, closure)).toBeUnknown();
            expectTypeOf(s.when(true, closure)).toBeUnknown();
            expectTypeOf(s.unless(text, closure)).toBeUnknown();
            expectTypeOf(s.unless(true, closure)).toBeUnknown();
            expectTypeOf(s.when(text, same, closure)).toBeUnknown();
            expectTypeOf(s.whenEmpty(closure)).toBeUnknown();
            expectTypeOf(s.whenContains("a", closure, closure)).toBeUnknown();
            expectTypeOf(s.when(text, upper)).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.when(text, upper)).not.toBeUnknown();
            expectTypeOf(
                s.when(() => text, upper),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.when(() => text, upper)).not.toBeUnknown();
            expectTypeOf(s.when(true, upper)).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.when(true, upper)).not.toBeUnknown();
            expectTypeOf(s.unless(text, upper)).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.unless(text, upper)).not.toBeUnknown();
            expectTypeOf(s.unless(true, upper)).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.unless(true, upper)).not.toBeUnknown();
            expectTypeOf(
                s.when(text, same, upper),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.when(text, same, upper)).not.toBeUnknown();
            expectTypeOf(s.whenEmpty(upper)).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenEmpty(upper)).not.toBeUnknown();
            expectTypeOf(
                s.whenContains("a", upper, upper),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenContains("a", upper, upper)).not.toBeUnknown();
            // @ts-expect-error a ConditionableValue is never an array
            s.when([text], upper);
            // @ts-expect-error a ConditionableValue is never an array
            s.unless([text], upper);
        });

        it("needs null in the types a caller gives for a nullable condition", () => {
            const s = Str.of("a");
            const same = (string: Str.Stringable) => string;
            const upper = ((string) =>
                string.upper()) as Str.ConditionableClosure<Str.Stringable>;
            const nullable = ((string) =>
                string.upper()) as Str.ConditionableClosure<
                Str.Stringable,
                Str.Stringable,
                Str.ConditionableValue | null
            >;

            expectTypeOf(
                s.unless(maybe, nullable),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.when(maybe, same, nullable),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.when<string | null, Str.Stringable>(maybe, same),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.unless<string | null, Str.Stringable>(maybe, same),
            ).toEqualTypeOf<Str.Stringable>();
            // @ts-expect-error the callback also runs for null, which a ConditionableValue leaves out
            s.unless(maybe, upper);
            // @ts-expect-error the default callback also runs for null, which a ConditionableValue leaves out
            s.when(maybe, same, upper);
            // @ts-expect-error the condition can be null
            s.when<string, Str.Stringable>(maybe, same);
            // @ts-expect-error the condition can be null
            s.unless<string, Str.Stringable>(maybe, same);
        });

        it("accepts a callback that annotates its value as a ConditionableValue", () => {
            const s = Str.of("a");
            const annotated = (
                string: Str.Stringable,
                value: Str.ConditionableValue,
            ) => (value === true ? string.upper() : string);

            expectTypeOf(
                s.whenEmpty(annotated),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.when(true, annotated),
            ).toEqualTypeOf<Str.Stringable>();
            // @ts-expect-error a when* method hands its callback a boolean
            s.whenEmpty((string: Str.Stringable, _value: string) => string);
        });

        it("lets a default callback share the explicit result type", () => {
            type Result = Str.Stringable | number;
            const s = Str.of("a");
            const hit = () => 5;
            const miss = () => 6;

            expectTypeOf(
                s.when<boolean, Str.Stringable>(
                    true,
                    (string) => string.upper(),
                    (string) => string.lower(),
                ),
            ).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.unless<boolean, Str.Stringable>(
                    true,
                    (string) => string.upper(),
                    (string) => string.lower(),
                ),
            ).toEqualTypeOf<Str.Stringable>();
            // @ts-expect-error the default callback must return a Stringable too
            s.when<boolean, Str.Stringable>(true, (string) => string, miss);
            // @ts-expect-error the default callback must return a Stringable too
            s.unless<boolean, Str.Stringable>(true, (string) => string, miss);
            expectTypeOf(
                s.whenContains<number>("a", hit, miss),
            ).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenContains<number>("a", hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenContainsAll<number>("a", hit, miss),
            ).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenContainsAll<number>("a", hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenEmpty<number>(hit, miss),
            ).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenEmpty<number>(hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenNotEmpty<number>(hit, miss),
            ).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenNotEmpty<number>(hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenEndsWith<number>("a", hit, miss),
            ).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenEndsWith<number>("a", hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenDoesntEndWith<number>("a", hit, miss),
            ).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenDoesntEndWith<number>("a", hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenExactly<number>("a", hit, miss),
            ).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenExactly<number>("a", hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenNotExactly<number>("a", hit, miss),
            ).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenNotExactly<number>("a", hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenIs<number>("a", hit, miss),
            ).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenIs<number>("a", hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenIsAscii<number>(hit, miss),
            ).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenIsAscii<number>(hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenIsUuid<number>(hit, miss),
            ).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenIsUuid<number>(hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenIsUlid<number>(hit, miss),
            ).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenIsUlid<number>(hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenStartsWith<number>("a", hit, miss),
            ).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenStartsWith<number>("a", hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenDoesntStartWith<number>("a", hit, miss),
            ).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenDoesntStartWith<number>("a", hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenTest<number>("/a/", hit, miss),
            ).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenTest<number>("/a/", hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
        });

        it("types a default callback on its own beside a null callback", () => {
            const s = Str.of("a");
            const miss = () => 6;

            expectTypeOf(s.when(false, null, miss)).toEqualTypeOf<
                Str.Stringable | number
            >();
            expectTypeOf(
                s.when(false, null, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.unless(true, null, miss)).toEqualTypeOf<
                Str.Stringable | number
            >();
            expectTypeOf(
                s.unless(true, null, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenEmpty(null, miss)).toEqualTypeOf<
                Str.Stringable | number
            >();
            expectTypeOf(
                s.whenEmpty(null, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
        });

        it("requires a callback, which can be null but not undefined", () => {
            const s = Str.of("a");
            const passed = undefined as (() => number) | undefined;

            // @ts-expect-error the callback is required
            s.when(true);
            // @ts-expect-error the callback is required
            s.unless(false);
            // @ts-expect-error an undefined callback has to become null
            s.when(true, passed);
            // @ts-expect-error an undefined callback has to become null
            s.unless(true, passed);
            expectTypeOf(s.when(true, passed ?? null)).toEqualTypeOf<
                Str.Stringable | number
            >();
            expectTypeOf(s.unless(true, passed ?? null)).toEqualTypeOf<
                Str.Stringable | number
            >();
            expectTypeOf(s.when(false, null)).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.unless(true, null)).toEqualTypeOf<Str.Stringable>();
        });

        it("returns a Stringable for a Stringable callback", () => {
            const whenResult = Str.of("a").when(true, (s) => s.upper());
            const unlessResult = Str.of("a").unless(true, (s) => s.upper());

            expectTypeOf(whenResult).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(unlessResult).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(whenResult).not.toEqualTypeOf<
                Str.Stringable | number
            >();
        });

        it("adds the callback's scalar to the return type", () => {
            const whenResult = Str.of("a").when(true, () => 5);
            const unlessResult = Str.of("a").unless(true, () => 5);

            expectTypeOf(whenResult).toEqualTypeOf<Str.Stringable | number>();
            expectTypeOf(unlessResult).toEqualTypeOf<Str.Stringable | number>();
            expectTypeOf(whenResult).not.toEqualTypeOf<Str.Stringable>();
        });

        it("returns a Stringable for a void callback", () => {
            const result = Str.of("a").when(true, () => {});

            expectTypeOf(result).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(result).not.toEqualTypeOf<Str.Stringable | void>();
        });

        it("returns a Stringable when no callback can run", () => {
            const whenResult = Str.of("a").when(false, null);
            const emptyResult = Str.of("a").whenEmpty(null);

            expectTypeOf(whenResult).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(emptyResult).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(whenResult).not.toBeUnknown();
        });

        it("types a when* method by what its callback returns", () => {
            const same = Str.of("a").whenEmpty((s) => s.upper());
            const scalar = Str.of("a").whenContains("a", () => 5);

            expectTypeOf(same).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(same).not.toBeUnknown();
            expectTypeOf(scalar).toEqualTypeOf<Str.Stringable | number>();
            expectTypeOf(scalar).not.toEqualTypeOf<Str.Stringable>();
        });

        it("unions what a mixed callback and default return", () => {
            const whenResult = Str.of("a").when(
                true,
                () => "none",
                (s) => s.upper(),
            );
            const unlessResult = Str.of("a").unless(
                true,
                () => "none",
                (s) => s.upper(),
            );
            const emptyResult = Str.of("a").whenEmpty(
                () => "none",
                (s) => s.upper(),
            );

            expectTypeOf(whenResult).toEqualTypeOf<Str.Stringable | string>();
            expectTypeOf(whenResult).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(unlessResult).toEqualTypeOf<Str.Stringable | string>();
            expectTypeOf(unlessResult).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(emptyResult).toEqualTypeOf<Str.Stringable | string>();
            expectTypeOf(emptyResult).not.toEqualTypeOf<Str.Stringable>();
        });

        it("gives the falsy side of a nullable condition its full type", () => {
            Str.of("a").unless(maybe, (s, v) => {
                expectTypeOf(v).toEqualTypeOf<string | null>();
                expectTypeOf(v).not.toEqualTypeOf<string>();

                return s;
            });
            Str.of("a").when(
                maybe,
                (s, v) => {
                    expectTypeOf(v).toEqualTypeOf<string>();
                    expectTypeOf(v).not.toEqualTypeOf<string | null>();

                    return s.append(v);
                },
                (s, v) => {
                    expectTypeOf(v).toEqualTypeOf<string | null>();
                    expectTypeOf(v).not.toEqualTypeOf<string>();

                    return s;
                },
            );
            Str.of("a").unless(
                maybe,
                (s) => s,
                (s, v) => {
                    expectTypeOf(v).toEqualTypeOf<string>();
                    expectTypeOf(v).not.toEqualTypeOf<string | null>();

                    return s.append(v);
                },
            );
        });

        it("accepts annotated callbacks on both sides", () => {
            const whenResult = Str.of("a").when(
                count,
                (_s, v: number) => v,
                (s, _v: number) => s,
            );
            const unlessResult = Str.of("a").unless(
                count,
                (_s, v: number) => v,
                (s, _v: number) => s,
            );

            expectTypeOf(whenResult).toEqualTypeOf<Str.Stringable | number>();
            expectTypeOf(whenResult).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(unlessResult).toEqualTypeOf<Str.Stringable | number>();
            expectTypeOf(unlessResult).not.toEqualTypeOf<Str.Stringable>();
        });

        it("accepts a null condition", () => {
            const result = Str.of("a").when(
                null,
                (s) => s.upper(),
                (s, v) => {
                    expectTypeOf(v).toEqualTypeOf<null>();
                    expectTypeOf(v).not.toEqualTypeOf<never>();

                    return s;
                },
            );

            expectTypeOf(result).toEqualTypeOf<Str.Stringable>();
            expectTypeOf(result).not.toBeUnknown();
        });

        it("types every when* method by what both callbacks return", () => {
            type Result = Str.Stringable | number | string;
            const s = Str.of("a");
            const hit = () => 5;
            const miss = () => "no";

            expectTypeOf(
                s.whenContains("a", hit, miss),
            ).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenContains("a", hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenContainsAll(["a"], hit, miss),
            ).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenContainsAll(["a"], hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenEmpty(hit, miss)).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenEmpty(hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenNotEmpty(hit, miss)).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenNotEmpty(hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenEndsWith("a", hit, miss),
            ).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenEndsWith("a", hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenDoesntEndWith("a", hit, miss),
            ).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenDoesntEndWith("a", hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenExactly("a", hit, miss)).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenExactly("a", hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenNotExactly("a", hit, miss),
            ).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenNotExactly("a", hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenIs("a", hit, miss)).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenIs("a", hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenIsAscii(hit, miss)).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenIsAscii(hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenIsUuid(hit, miss)).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenIsUuid(hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenIsUlid(hit, miss)).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenIsUlid(hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenStartsWith("a", hit, miss),
            ).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenStartsWith("a", hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(
                s.whenDoesntStartWith("a", hit, miss),
            ).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenDoesntStartWith("a", hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
            expectTypeOf(s.whenTest("a", hit, miss)).toEqualTypeOf<Result>();
            expectTypeOf(
                s.whenTest("a", hit, miss),
            ).not.toEqualTypeOf<Str.Stringable>();
        });
    });
});
