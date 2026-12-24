import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const ROOT = resolve(__dirname, "../..");
const NAMED = [
    ...readFileSync(resolve(ROOT, "AGENTS.md"), "utf8").matchAll(
        /packages\/[\w-]+\/stubs\/[\w-]+\.php/g,
    ),
].map(([path]) => path);
const TRACKED = execFileSync("git", ["ls-files", "packages/*/stubs/*.php"], {
    cwd: ROOT,
    encoding: "utf8",
})
    .split("\n")
    .filter((file) => file !== "");

describe("the stub list in AGENTS.md", () => {
    it("names only stubs that exist", () => {
        expect(NAMED).not.toEqual([]);
        expect(NAMED.filter((path) => !TRACKED.includes(path))).toEqual([]);
    });

    it("names every collection stub", () => {
        const stubs = TRACKED.filter((path) =>
            path.startsWith("packages/collection/"),
        );

        expect(stubs).not.toEqual([]);
        expect(stubs.filter((path) => !NAMED.includes(path))).toEqual([]);
    });
});
