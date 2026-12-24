import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = resolve(__dirname, "../..");
const TRACKED = execFileSync("git", ["ls-files", "packages/*/stubs/*.php"], {
    cwd: ROOT,
    encoding: "utf8",
})
    .split("\n")
    .filter((file) => file !== "");

/**
 * The stub paths a text names.
 *
 * @param text - Markdown such as `AGENTS.md`.
 * @returns The paths in the order named.
 * @example namedStubs("- `packages/arr/stubs/Arr.php`");
 */
function namedStubs(text: string): string[] {
    return [...text.matchAll(/packages\/[\w-]+\/stubs\/[\w-]+\.php/g)].map(
        ([path]) => path,
    );
}

/**
 * The paths of one list that another does not hold.
 *
 * @param paths - The paths looked for.
 * @param from - The list looked in.
 * @returns The missing paths.
 * @example absent(NAMED, TRACKED);
 */
function absent(paths: readonly string[], from: readonly string[]): string[] {
    return paths.filter((path) => !from.includes(path));
}

const NAMED = namedStubs(readFileSync(resolve(ROOT, "AGENTS.md"), "utf8"));

describe("the stub list in AGENTS.md", () => {
    it("names only stubs that exist", () => {
        expect(NAMED).not.toEqual([]);
        expect(absent(NAMED, TRACKED)).toEqual([]);
    });

    it("names every collection stub", () => {
        const stubs = TRACKED.filter((path) =>
            path.startsWith("packages/collection/"),
        );

        expect(stubs).not.toEqual([]);
        expect(absent(stubs, NAMED)).toEqual([]);
    });

    it("reports a stub that does not exist and one that is not named", () => {
        const gone = "packages/collection/stubs/Gone.php";

        expect(absent(namedStubs(`- \`${gone}\``), TRACKED)).toEqual([gone]);
        expect(absent(TRACKED, namedStubs(""))).toEqual(TRACKED);
    });
});
