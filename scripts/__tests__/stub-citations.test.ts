import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = resolve(__dirname, "../..");
const FIXTURES = "scripts/__tests__/fixtures/stub-citations";
const SELF = "scripts/__tests__/stub-citations.test.ts";

/**
 * The files git tracks under the given pathspecs.
 *
 * @param pathspecs - Pathspecs relative to the repo root.
 * @returns The tracked paths, relative to the repo root.
 */
function trackedFiles(...pathspecs: string[]): string[] {
    return execFileSync("git", ["ls-files", ...pathspecs], {
        cwd: ROOT,
        encoding: "utf8",
    })
        .split("\n")
        .filter((file) => file !== "");
}

/**
 * The text of a file.
 *
 * @param file - The path relative to the repo root.
 * @returns Its contents.
 */
function read(file: string): string {
    return readFileSync(join(ROOT, file), "utf8");
}

const STUB_TEXT = new Map(
    trackedFiles("packages/*/stubs/*.php").map((path) => [
        basename(path, ".php"),
        read(path),
    ]),
);
const STUB_NAMES = [...STUB_TEXT.keys()].join("|");
const LINE_CITATION = new RegExp(
    String.raw`\b(?:${STUB_NAMES})\.php:\d+|\(:\d+\)`,
    "g",
);
const METHOD_CITATION = new RegExp(
    String.raw`\b(${STUB_NAMES})\.php::(\w+)`,
    "g",
);

/**
 * The tracked sources, tests, probes and docs that may cite a stub, without the stubs themselves.
 *
 * @returns Paths relative to the repo root.
 */
function scannedFiles(): string[] {
    return trackedFiles("packages", "scripts", "docs/vitepress").filter(
        (file) =>
            !file.includes("/stubs/") &&
            !file.includes("/fn-lists/") &&
            !file.endsWith("CHANGELOG.md") &&
            !file.startsWith(`${FIXTURES}/`) &&
            file !== SELF,
    );
}

/**
 * A stub-citations fixture.
 *
 * @param name - The fixture's file name.
 * @returns Its path relative to the repo root.
 */
function fixture(name: string): string {
    return `${FIXTURES}/${name}`;
}

/**
 * The citations that point at a stub's line: `Stub.php:123`, or the bare `(:123)` shorthand.
 *
 * @param files - Paths relative to the repo root.
 * @returns `file: citation` for each one.
 */
function lineCitations(files: string[]): string[] {
    return files.flatMap((file) =>
        [...read(file).matchAll(LINE_CITATION)].map(
            ([citation]) => `${file}: ${citation}`,
        ),
    );
}

/**
 * The citations that name a stub's method, such as `Collection.php::random`.
 *
 * @param files - Paths relative to the repo root.
 * @returns One entry per citation, with the file it came from.
 */
function methodCitations(
    files: string[],
): { file: string; stub: string; method: string }[] {
    return files.flatMap((file) =>
        [...read(file).matchAll(METHOD_CITATION)].map(([, stub, method]) => ({
            file,
            stub,
            method,
        })),
    );
}

/**
 * The method citations whose stub declares no such function.
 *
 * @param citations - The citations to check.
 * @returns `file: Stub.php::method` for each unknown method.
 */
function unknownMethods(
    citations: { file: string; stub: string; method: string }[],
): string[] {
    return citations
        .filter(
            ({ stub, method }) =>
                !new RegExp(String.raw`function\s+&?${method}\s*\(`).test(
                    STUB_TEXT.get(stub) ?? "",
                ),
        )
        .map(({ file, stub, method }) => `${file}: ${stub}.php::${method}`);
}

describe("stub citations", () => {
    it("cites Laravel's stubs by method, never by line", () => {
        expect(lineCitations(scannedFiles())).toEqual([]);
    });

    it("names only methods the cited stub declares", () => {
        const citations = methodCitations(scannedFiles());

        expect(citations.length).toBeGreaterThan(100);
        expect(unknownMethods(citations)).toEqual([]);
    });

    it("reports a line citation and an unknown method", () => {
        const bad = fixture("bad.md");

        expect(lineCitations([bad])).toEqual([
            `${bad}: Collection.php:1173`,
            `${bad}: (:941)`,
        ]);
        expect(unknownMethods(methodCitations([bad]))).toEqual([
            `${bad}: Arr.php::noSuchMethod`,
        ]);
        expect(unknownMethods(methodCitations([fixture("good.md")]))).toEqual(
            [],
        );
    });
});
