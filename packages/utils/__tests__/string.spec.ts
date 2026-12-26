import * as Utils from "@tolki/utils";
import { describe, expect, it } from "vitest";

describe("Utils", () => {
    describe("toLower", () => {
        it("should convert a string to lowercase", () => {
            expect(Utils.toLower("HELLO")).toBe("hello");
            expect(Utils.toLower("Hello World")).toBe("hello world");
            expect(Utils.toLower("")).toBe("");
            expect(Utils.toLower("already lowercase")).toBe(
                "already lowercase",
            );
        });
    });

    describe("toUpper", () => {
        it("should convert a string to uppercase", () => {
            expect(Utils.toUpper("hello")).toBe("HELLO");
            expect(Utils.toUpper("Hello World")).toBe("HELLO WORLD");
            expect(Utils.toUpper("")).toBe("");
            expect(Utils.toUpper("ALREADY UPPERCASE")).toBe(
                "ALREADY UPPERCASE",
            );
        });
    });

    describe("lowerFirst", () => {
        it("should convert the first character to lowercase", () => {
            expect(Utils.lowerFirst("Hello")).toBe("hello");
            expect(Utils.lowerFirst("HELLO")).toBe("hELLO");
            expect(Utils.lowerFirst("hello")).toBe("hello");
            expect(Utils.lowerFirst("A")).toBe("a");
        });

        it("should return empty string unchanged", () => {
            expect(Utils.lowerFirst("")).toBe("");
        });
    });

    describe("upperFirst", () => {
        it("should convert the first character to uppercase", () => {
            expect(Utils.upperFirst("hello")).toBe("Hello");
            expect(Utils.upperFirst("HELLO")).toBe("HELLO");
            expect(Utils.upperFirst("Hello")).toBe("Hello");
            expect(Utils.upperFirst("a")).toBe("A");
        });

        it("should return empty string unchanged", () => {
            expect(Utils.upperFirst("")).toBe("");
        });
    });

    describe("hasHighUnit", () => {
        // JS-only: PHP has bytes and no units; "rank-1F600-and-E000" of Php/array-rank shows where the orders differ.
        it("finds a unit from U+D800 up", () => {
            for (const text of ["\u{1F600}", "a\uE000", "\uFFFD", "\uD800"]) {
                expect(Utils.hasHighUnit(text)).toBe(true);
            }
        });

        it("finds none in any other text", () => {
            for (const text of ["", "abc", "\u00E9", "\u65E5", "\uD7FF"]) {
                expect(Utils.hasHighUnit(text)).toBe(false);
            }
        });
    });

    describe("escapeShellArg", () => {
        it("should return empty quoted string for empty input", () => {
            expect(Utils.escapeShellArg("")).toBe("''");
        });

        it("should pass through safe strings unchanged", () => {
            expect(Utils.escapeShellArg("app/Models/User.php")).toBe(
                "app/Models/User.php",
            );
        });

        it("should single-quote strings with spaces", () => {
            expect(Utils.escapeShellArg("my file.php")).toBe("'my file.php'");
        });

        it("should escape single quotes within the value", () => {
            expect(Utils.escapeShellArg("it's a file.php")).toBe(
                "'it'\\''s a file.php'",
            );
        });
    });

    describe("escapeWindowsShellArg", () => {
        it("should return empty double quotes for empty input", () => {
            expect(Utils.escapeWindowsShellArg("")).toBe('""');
        });

        it("should pass through safe strings unchanged", () => {
            expect(Utils.escapeWindowsShellArg("app/Models/User.php")).toBe(
                "app/Models/User.php",
            );
        });

        it("should double-quote strings with spaces or wildcards", () => {
            expect(Utils.escapeWindowsShellArg("my file.php")).toBe(
                '"my file.php"',
            );
            expect(Utils.escapeWindowsShellArg("admin/*")).toBe('"admin/*"');
        });

        it("should keep single quotes literal", () => {
            expect(Utils.escapeWindowsShellArg("it's.php")).toBe('"it\'s.php"');
        });

        it("should escape double quotes within the value", () => {
            expect(Utils.escapeWindowsShellArg('say "hi"')).toBe(
                '"say \\"hi\\""',
            );
        });

        it("should double a run of backslashes before a double quote", () => {
            expect(Utils.escapeWindowsShellArg('a\\\\"b')).toBe(
                '"a\\\\\\\\\\"b"',
            );
        });

        it("should double trailing backslashes before the closing quote", () => {
            expect(Utils.escapeWindowsShellArg("C:\\my dir\\\\")).toBe(
                '"C:\\my dir\\\\\\\\"',
            );
        });

        it("should leave backslashes elsewhere alone", () => {
            expect(Utils.escapeWindowsShellArg("lang\\en\\auth.php")).toBe(
                '"lang\\en\\auth.php"',
            );
        });

        it("should leave percent signs as they are", () => {
            expect(Utils.escapeWindowsShellArg("50% off")).toBe('"50% off"');
        });
    });

    describe("phpTrim", () => {
        // docs/php-parity/Php/trim.json, "trim-default-characters"
        it("strips the characters PHP 8.6's trim() strips by default", () => {
            expect(Utils.phpTrim(" \t\n\r\0\x0B\fa\f\x0B\0\r\n\t ")).toBe("a");
        });

        // docs/php-parity/Php/trim.json, "trim-keeps-unicode-spaces"
        it("keeps U+00A0, U+FEFF, U+200B and U+0085, none of which PHP's trim() strips", () => {
            const kept = String.fromCharCode(0xa0, 0xfeff, 0x200b);
            const value = `${kept}a${String.fromCharCode(0x85)}`;

            expect(Utils.phpTrim(value)).toBe(value);
        });

        // docs/php-parity/Php/trim.json, "trim-all-whitespace"
        it("keeps inner whitespace and empties an all-whitespace string", () => {
            expect(Utils.phpTrim(" a b ")).toBe("a b");
            expect(Utils.phpTrim(" \t\f")).toBe("");
        });
    });

    describe("phpLtrim", () => {
        // docs/php-parity/Php/trim.json, "ltrim-default-characters"
        it("strips only the leading characters PHP 8.6's ltrim() strips by default", () => {
            expect(Utils.phpLtrim(" \t\fa\f\t ")).toBe("a\f\t ");
        });

        // docs/php-parity/Php/trim.json, "trim-keeps-unicode-spaces"
        it("keeps a leading U+00A0", () => {
            const value = `${String.fromCharCode(0xa0)}a`;

            expect(Utils.phpLtrim(value)).toBe(value);
        });
    });

    describe("phpRtrim", () => {
        // docs/php-parity/Php/trim.json, "rtrim-default-characters"
        it("strips only the trailing characters PHP 8.6's rtrim() strips by default", () => {
            expect(Utils.phpRtrim(" \t\fa\f\t ")).toBe(" \t\fa");
        });

        // docs/php-parity/Php/trim.json, "trim-keeps-unicode-spaces"
        it("keeps a trailing U+00A0", () => {
            const value = `a${String.fromCharCode(0xa0)}`;

            expect(Utils.phpRtrim(value)).toBe(value);
        });
    });

    describe("escapeHtml", () => {
        // docs/php-parity/Php/htmlspecialchars.json, "htmlspecialchars-specials"
        it("writes &, <, >, \" and ' as entities", () => {
            expect(Utils.escapeHtml(`<a href="x">'&'</a>`)).toBe(
                "&lt;a href=&quot;x&quot;&gt;&#039;&amp;&#039;&lt;/a&gt;",
            );
        });

        // docs/php-parity/Php/htmlspecialchars.json, "htmlspecialchars-double-encodes-entities"
        it("encodes an existing entity again", () => {
            expect(Utils.escapeHtml("&amp;")).toBe("&amp;amp;");
        });

        // JS-only: the UTF-16 analogue of ENT_SUBSTITUTE's invalid UTF-8
        it("replaces a lone surrogate with U+FFFD", () => {
            expect(Utils.escapeHtml("\uD800A")).toBe("\uFFFDA");
        });

        it("replaces a lone surrogate at either end and keeps a valid pair", () => {
            expect(Utils.escapeHtml("a\uD800")).toBe("a\uFFFD");
            expect(Utils.escapeHtml("\uDC00a")).toBe("\uFFFDa");
            expect(Utils.escapeHtml("\uD83D\uDE00")).toBe("\uD83D\uDE00");
            expect(Utils.escapeHtml("\uD800\uD83D\uDE00\uDC00")).toBe(
                "\uFFFD\uD83D\uDE00\uFFFD",
            );
            expect(Utils.escapeHtml("\uDC00\uDC00")).toBe("\uFFFD\uFFFD");
        });

        // JS-only: no PHP counterpart; toWellFormed() is the reference where Node has it
        it.each([
            ["a lone high surrogate", "\uD800", "\uFFFD"],
            ["a lone low surrogate", "\uDC00", "\uFFFD"],
            ["a reversed pair", "\uDC00\uD800", "\uFFFD\uFFFD"],
            [
                "a high surrogate before a valid pair",
                "\uD800\uD83D\uDE00",
                "\uFFFD\uD83D\uDE00",
            ],
            [
                "a valid pair before a lone low surrogate",
                "\uD83D\uDE00\uDC00",
                "\uD83D\uDE00\uFFFD",
            ],
            [
                "a trailing high surrogate",
                "x\uD83D\uDE00\uD800",
                "x\uD83D\uDE00\uFFFD",
            ],
        ])("handles %s", (_label, input, expected) => {
            expect(Utils.escapeHtml(input)).toBe(expected);

            if (typeof input.toWellFormed === "function") {
                expect(Utils.escapeHtml(input)).toBe(input.toWellFormed());
            }
        });
    });
});
