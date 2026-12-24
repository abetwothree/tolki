import {
    mkdirSync,
    mkdtempSync,
    readFileSync,
    realpathSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import type {
    AcceptedBreak,
    PublishedImport,
    PublishedVersion,
} from "../lib/published.ts";
import {
    acceptsNext,
    assertChecked,
    assertLinked,
    checkedImports,
    declarationErrors,
    declarationInstall,
    exitCode,
    exportsOf,
    findBreaks,
    importsIn,
    importsOf,
    judgeBreaks,
    nextVersions,
    relevantVersions,
    stampVersions,
    unreadImports,
} from "../lib/published.ts";

const FIXTURES = resolve(__dirname, "fixtures/published-check");
const PATH = join(FIXTURES, "next/path");
const UTILS = join(FIXTURES, "next/utils");
const NEXT = new Map([
    ["@tolki/path", PATH],
    ["@tolki/utils", UTILS],
]);
const DROPPED = 'import { a, explode } from "@tolki/path";';

/**
 * A published version as the registry lists it.
 *
 * @param name - The package.
 * @param version - Its version.
 * @param deps - Its dependency ranges.
 * @param latest - Whether it carries the latest tag.
 * @returns The version.
 * @example release("@tolki/arr", "1.0.0", { "@tolki/path": "^1.0.0" });
 */
function release(
    name: string,
    version: string,
    deps: Record<string, string> = {},
    latest = false,
): PublishedVersion {
    const dist = { integrity: "sha512-x", tarball: "x" };

    return { name, version, deps, dist, latest };
}

const scratch: string[] = [];

afterEach(() => {
    for (const folder of scratch.splice(0)) {
        rmSync(folder, { recursive: true, force: true });
    }
});

/**
 * A throwaway folder that holds the given files.
 *
 * @param files - Path under the folder to its text.
 * @returns The folder, removed after the test.
 * @example folderWith({ "package.json": "{}" });
 */
function folderWith(files: Record<string, string>): string {
    const root = realpathSync(mkdtempSync(join(tmpdir(), "published-check-")));

    scratch.push(root);

    for (const [file, text] of Object.entries(files)) {
        mkdirSync(dirname(join(root, file)), { recursive: true });
        writeFileSync(join(root, file), text);
    }

    return root;
}

describe("nextVersions", () => {
    it("takes a version from the changesets", async () => {
        const next = await nextVersions(join(FIXTURES, "workspace"));

        expect(Object.fromEntries(next)).toEqual({
            "@fixture/a": "1.5.0",
            "@fixture/b": "2.0.0",
        });
    });
});

describe("acceptsNext", () => {
    it("passes when a major release drops it", () => {
        expect(acceptsNext("^1.0.0", "2.0.0")).toBe(false);
        expect(acceptsNext("^1.0.0", "1.4.0")).toBe(true);
    });
});

describe("importsOf", () => {
    it("reads each form of import", () => {
        const source = [
            'import { a as b } from "@tolki/path";',
            'import * as ns from "@tolki/path";',
            'export { d } from "@tolki/path";',
            'export * from "@tolki/path";',
            'import "@tolki/path";',
            'import { debounce } from "lodash";',
            "ns.c(b, debounce);",
        ].join("\n");

        expect(importsOf("@tolki/arr@1.0.0", source)).toEqual(
            ["a", "c", "d", null, null].map((name) => ({
                importer: "@tolki/arr@1.0.0",
                package: "@tolki/path",
                entry: ".",
                name,
            })),
        );
    });

    it("reads type-only, inline and dynamic imports of a subpath", () => {
        const source = [
            'import type { A } from "@tolki/types/utils";',
            'export type B = import("@tolki/types/utils").C.D;',
            'export const e = () => import("@tolki/types/utils");',
        ].join("\n");

        expect(
            importsOf("x", source).map(({ entry, name }) => [entry, name]),
        ).toEqual([
            ["./utils", "A"],
            ["./utils", "C"],
            ["./utils", null],
        ]);
    });

    it("skips a local name that hides a namespace", () => {
        const source = [
            'import * as e from "@tolki/path";',
            "e.a();",
            "export const f = (e) => e.message;",
            "export const g = () => { const e = 1; return { e }; };",
            "export const h = { e: 2 };",
        ].join("\n");

        expect(importsOf("x", source).map(({ name }) => name)).toEqual(["a"]);
    });

    it.each(["use({ ns });", "export { ns };", "export { ns as other };"])(
        "needs the whole entry when a namespace leaves through %s",
        (use) => {
            const source = `import * as ns from "@tolki/path";\nns.a();\n${use}`;

            expect(importsOf("x", source).map(({ name }) => name)).toEqual([
                "a",
                null,
            ]);
        },
    );

    it("needs the whole entry when a namespace is passed on", () => {
        const source = 'import * as ns from "@tolki/path";\nuse(ns);';

        expect(importsOf("x", source).map(({ name }) => name)).toEqual([null]);
    });

    it("reads a renamed re-export, a default import and each namespace read", () => {
        const source = [
            'export { LangCountable as Countable } from "@tolki/types";',
            'import plugin from "@tolki/enum/vite";',
            'import * as ns from "@tolki/path";',
            'ns["c"](other.ns);',
            "type T = ns.Shape;",
        ].join("\n");

        expect(importsOf("x", source).map(({ name }) => name)).toEqual([
            "LangCountable",
            "default",
            "c",
            "Shape",
        ]);
    });
});

describe("unreadImports", () => {
    it.each([
        'import * as ns from "@tolki/path";\nconst { a } = ns;',
        'const { a } = await import("@tolki/path");',
        'export type A = typeof import("@tolki/path");',
    ])("names an import whose names cannot be read: %s", (source) => {
        const imports = importsOf("@tolki/arr@1.0.0", source);

        expect(unreadImports([...imports, ...imports])).toEqual([
            "@tolki/arr@1.0.0 imports @tolki/path (.)",
        ]);
    });

    it("names a namespace that is re-exported under a name", () => {
        const source = 'export * as ns from "@tolki/path";';

        expect(unreadImports(importsOf("x", source))).toEqual([
            "x imports @tolki/path (.)",
        ]);
    });

    it("names nothing that needs only the entry", () => {
        const source = 'export * from "@tolki/path";\nimport "@tolki/path";';

        expect(unreadImports(importsOf("x", source))).toEqual([]);
    });
});

describe("relevantVersions", () => {
    const next = new Map([["@tolki/path", "1.4.0"]]);

    it("keeps an old version whose range reaches the next release", () => {
        const old = release("@tolki/arr", "1.0.0", { "@tolki/path": "^1.0.0" });
        const newer = release(
            "@tolki/arr",
            "1.0.1",
            { "@tolki/path": "^1.3.0" },
            true,
        );

        expect(relevantVersions([old, newer], next)).toEqual([old, newer]);
    });

    it("keeps a version when one of its ranges reaches the next release", () => {
        const one = release("@tolki/str", "1.0.0", {
            "@tolki/path": "^1.0.0",
            "markdown-it": "^14.0.0",
        });

        expect(relevantVersions([one], next)).toEqual([one]);
    });

    it("drops a version that only a major reaches", () => {
        const one = release("@tolki/arr", "1.0.0", { "@tolki/path": "^1.0.0" });

        expect(
            relevantVersions([one], new Map([["@tolki/path", "2.0.0"]])),
        ).toEqual([]);
    });
});

describe("checkedImports", () => {
    const one = release("@tolki/arr", "1.0.0", {
        "@tolki/path": "^1.0.0",
        "@tolki/types": "^1.0.0",
    });
    const next = new Map([
        ["@tolki/arr", "1.0.1"],
        ["@tolki/path", "2.0.0"],
        ["@tolki/types", "1.4.0"],
        ["@tolki/utils", "1.9.0"],
    ]);
    const source = [
        'import { a } from "@tolki/path";',
        'import { b } from "@tolki/utils";',
        'import { c } from "@tolki/arr";',
        'import { d } from "@tolki/gone";',
        'import type { e } from "@tolki/types";',
    ].join("\n");

    it("keeps an in-range or undeclared import and drops an out-of-range, own or unknown one", () => {
        const imports = importsOf("@tolki/arr@1.0.0", source);

        expect(
            checkedImports(one, imports, next).map(({ name }) => name),
        ).toEqual(["b", "e"]);
    });
});

describe("importsIn", () => {
    it("marks the imports that declarations make", () => {
        const found = importsIn("x", join(FIXTURES, "published/arr"));

        expect(
            found.map(({ name, types }) => [name, types ?? false]).sort(),
        ).toEqual([
            ["Item", true],
            ["a", false],
        ]);
    });
});

describe("exportsOf", () => {
    it("reads an export that is re-exported", () => {
        expect(exportsOf(UTILS, ".")).toEqual(new Set(["isUnsafeKey", "y"]));
    });

    it("reads the declarations for a type import", () => {
        expect(exportsOf(UTILS, ".", true)).toEqual(
            new Set(["isUnsafeKey", "KeyShape", "y"]),
        );
    });

    it("takes another package's JavaScript through a star export", () => {
        const manifest = JSON.stringify({
            type: "module",
            exports: {
                ".": { types: "./index.d.ts", import: "./index.js" },
            },
        });
        const root = folderWith({
            "node_modules/@tolki/ts/package.json": manifest,
            "node_modules/@tolki/ts/index.js": 'export * from "@tolki/enum";',
            "node_modules/@tolki/enum/package.json": manifest,
            "node_modules/@tolki/enum/index.js": "export const a = 1;",
            "node_modules/@tolki/enum/index.d.ts": [
                "export declare const a: 1;",
                "export declare const goneAtRuntime: 1;",
                "export interface Shape { x: 1 }",
            ].join("\n"),
        });

        expect(exportsOf(join(root, "node_modules/@tolki/ts"), ".")).toEqual(
            new Set(["a"]),
        );
    });

    it("takes another package's subpath through a star export", () => {
        const manifest = JSON.stringify({
            type: "module",
            exports: { ".": "./index.js", "./vite": "./vite.js" },
        });
        const root = folderWith({
            "node_modules/@tolki/ts/package.json": manifest,
            "node_modules/@tolki/ts/index.js":
                'export * from "@tolki/enum/vite";',
            "node_modules/@tolki/enum/package.json": manifest,
            "node_modules/@tolki/enum/index.js": "export const a = 1;",
            "node_modules/@tolki/enum/vite.js": "export const b = 1;",
        });

        expect(exportsOf(join(root, "node_modules/@tolki/ts"), ".")).toEqual(
            new Set(["b"]),
        );
    });

    it("takes the pattern with the longest text before its star", () => {
        const root = folderWith({
            "package.json": JSON.stringify({
                exports: {
                    "./*": "./generic/*.js",
                    "./feature/*": "./specific/*.js",
                },
            }),
            "generic/feature/a.js": "export const generic = 1;",
            "specific/a.js": "export const specific = 1;",
        });

        expect(exportsOf(root, "./feature/a")).toEqual(new Set(["specific"]));
    });

    it("takes the longer of two patterns with the same text before the star", () => {
        const root = folderWith({
            "package.json": JSON.stringify({
                exports: {
                    "./a/*": "./generic/*",
                    "./a/*.js": "./specific/*.js",
                },
            }),
            "generic/x.js": "export const generic = 1;",
            "specific/x.js": "export const specific = 1;",
        });

        expect(exportsOf(root, "./a/x.js")).toEqual(new Set(["specific"]));
    });

    it("takes a longer text before the star over a longer pattern", () => {
        const root = folderWith({
            "package.json": JSON.stringify({
                exports: {
                    "./*.production.js": "./generic/*.js",
                    "./feature/*": "./specific/*",
                },
            }),
            "generic/feature/a.js": "export const generic = 1;",
            "specific/a.production.js": "export const specific = 1;",
        });

        expect(exportsOf(root, "./feature/a.production.js")).toEqual(
            new Set(["specific"]),
        );
    });

    it("matches no pattern when nothing stands for its star", () => {
        const root = folderWith({
            "package.json": JSON.stringify({
                exports: { "./feature/*.js": "./out/*.js" },
            }),
            "out/.js": "export const x = 1;",
        });

        // JS-only: Node refuses an empty text for the `*` of an exports pattern.
        expect(exportsOf(root, "./feature/.js")).toBeNull();
    });

    it("fills every star of a target", () => {
        const root = folderWith({
            "package.json": JSON.stringify({
                exports: { "./multi/*": "./multi/*/*.js" },
            }),
            "multi/a/a.js": "export const multi = 1;",
        });

        expect(exportsOf(root, "./multi/a")).toEqual(new Set(["multi"]));
    });

    it("takes a `$` in the text of a star as it is", () => {
        const root = folderWith({
            "package.json": JSON.stringify({
                exports: { "./money/*": "./money/*.js" },
            }),
            "money/a$$b.js": "export const price = 1;",
        });

        // JS-only: `$$` in a replacement text means one `$`.
        expect(exportsOf(root, "./money/a$$b")).toEqual(new Set(["price"]));
    });

    it("answers null for an entry that names a folder", () => {
        expect(
            exportsOf(join(FIXTURES, "next/folder-entry"), "./src"),
        ).toBeNull();
    });

    it("answers null for an entry the package does not have", () => {
        expect(exportsOf(UTILS, "./keys")).toBeNull();
    });
});

describe("findBreaks", () => {
    it("fails when a minor release drops an export", () => {
        const imports = [
            ...importsOf("@tolki/arr@1.0.0", DROPPED),
            ...importsOf("@tolki/arr@1.0.1", DROPPED),
            ...importsOf("@tolki/arr@1.0.1", DROPPED),
        ];

        expect(findBreaks(imports, NEXT)).toEqual([
            {
                package: "@tolki/path",
                entry: ".",
                name: "explode",
                importers: ["@tolki/arr@1.0.0", "@tolki/arr@1.0.1"],
            },
        ]);
    });

    it("fails when an entry is gone", () => {
        const imports = importsOf(
            "@tolki/arr@1.0.0",
            'import { isUnsafeKey, other } from "@tolki/utils/keys";',
        );

        expect(findBreaks(imports, NEXT)).toEqual([
            {
                package: "@tolki/utils",
                entry: "./keys",
                name: null,
                importers: ["@tolki/arr@1.0.0"],
            },
        ]);
    });

    it("fails when an entry that is only passed on is gone", () => {
        const passedOn = (entry: string) =>
            findBreaks(
                importsOf("x", `export * from "@tolki/${entry}";`),
                NEXT,
            );

        expect(passedOn("utils/keys")).toEqual([
            {
                package: "@tolki/utils",
                entry: "./keys",
                name: null,
                importers: ["x"],
            },
        ]);
        expect(passedOn("utils")).toEqual([]);
    });

    it("tells a runtime import of a type from a type import", () => {
        const runtime: PublishedImport = {
            importer: "x",
            package: "@tolki/utils",
            entry: ".",
            name: "KeyShape",
        };

        expect(findBreaks([runtime], NEXT)).toHaveLength(1);
        expect(findBreaks([{ ...runtime, types: true }], NEXT)).toEqual([]);
    });
});

describe("judgeBreaks", () => {
    const accepted: AcceptedBreak = {
        package: "@tolki/path",
        entry: ".",
        name: "explode",
        reason: "Accepted by the owner.",
    };

    it("accepts a listed break", () => {
        const breaks = findBreaks(importsOf("x", DROPPED), NEXT);

        expect(judgeBreaks(breaks, [accepted])).toEqual({
            unaccepted: [],
            stale: [],
        });
    });

    it("accepts a break only for its own package and entry", () => {
        const breaks = [
            { package: "@tolki/utils", entry: "./gone", name: null },
            { package: "@tolki/utils", entry: "./keys", name: null },
            { package: "@tolki/path", entry: "./gone", name: null },
        ].map((one) => ({ ...one, importers: ["x"] }));
        const entry = {
            package: "@tolki/utils",
            entry: "./gone",
            name: null,
            reason: "Accepted by the owner.",
        };

        expect(judgeBreaks(breaks, [entry]).unaccepted).toEqual(
            breaks.slice(1),
        );
    });

    it("fails on an accepted entry without a reason", () => {
        expect(() => judgeBreaks([], [{ ...accepted, reason: " " }])).toThrow(
            /explode has no reason/,
        );
    });

    it("fails on a listed break that nobody needs", () => {
        expect(judgeBreaks([], [accepted])).toEqual({
            unaccepted: [],
            stale: [accepted],
        });
    });
});

describe("exitCode", () => {
    const found = {
        package: "@tolki/path",
        entry: ".",
        name: "a",
        importers: ["x"],
        reason: "Accepted by the owner.",
    };

    it.each([
        ["nothing fails", [], [], [], 0],
        ["a break is not accepted", [found], [], [], 1],
        ["an accepted break is stale", [], [found], [], 1],
        ["a declaration does not compile", [], [], ["consumer.ts: x"], 1],
    ])("answers for a run where %s", (_, unaccepted, stale, errors, code) => {
        expect(exitCode(unaccepted, stale, errors)).toBe(code);
    });
});

describe("assertChecked", () => {
    it("refuses to pass when it checked nothing", () => {
        const message = "published:check found nothing to check";

        expect(() => assertChecked(0, 5)).toThrow(message);
        expect(() => assertChecked(5, 0)).toThrow(message);
        expect(() => assertChecked(5, 5)).not.toThrow();
    });
});

describe("declarationInstall", () => {
    const published = [
        release("@tolki/arr", "1.0.0", { "@tolki/types": "^1.0.0" }, true),
        release("@tolki/types", "1.0.0", {}, true),
    ];

    /**
     * What to install when the next types has the given version.
     *
     * @param types - The next version of types.
     * @returns The folder path to the published version, null for the next build.
     * @example installFor("1.1.0");
     */
    function installFor(types: string) {
        const next = new Map([
            ["@tolki/arr", "1.0.0"],
            ["@tolki/types", types],
        ]);

        return declarationInstall(
            published,
            next,
            ["@tolki/arr"],
            ["@tolki/types"],
        );
    }

    it("gives a range that accepts the next version the next build", () => {
        expect([...installFor("1.1.0")]).toEqual([
            ["@tolki/arr", published[0]],
            ["@tolki/types", null],
        ]);
    });

    it("gives a range that a major leaves behind the published version", () => {
        expect(
            installFor("2.0.0").get("@tolki/arr/node_modules/@tolki/types"),
        ).toBe(published[1]);
    });

    it("nests what a second root needs", () => {
        const types = { "@tolki/types": "^1.0.0" };
        const install = declarationInstall(
            [...published, release("@tolki/str", "1.0.0", types, true)],
            new Map([
                ["@tolki/arr", "1.0.0"],
                ["@tolki/str", "1.0.0"],
                ["@tolki/types", "2.0.0"],
            ]),
            ["@tolki/arr", "@tolki/str"],
            ["@tolki/types"],
        );

        expect(install.get("@tolki/str/node_modules/@tolki/types")).toBe(
            published[1],
        );
    });

    it("compiles cleanly when only a major drops the type", () => {
        const folders = new Map(
            [...installFor("2.0.0")].map(([path, one]) => {
                if (path.endsWith("@tolki/types")) {
                    const build = one ? "types-kept" : "types-dropped";

                    return [path, join(FIXTURES, build)];
                }

                return [path, join(FIXTURES, "published/arr")];
            }),
        );

        expect(declarationErrors(folders, ["@tolki/arr"]).errors).toEqual([]);
    });

    it("takes the latest version and nests what a dependency needs", () => {
        const types = { "@tolki/types": "^1.0.0" };
        const arr = release("@tolki/arr", "1.1.0", types, true);
        const newest = release("@tolki/types", "1.0.1", {}, true);
        const install = declarationInstall(
            [
                release("@tolki/arr", "1.0.0", types),
                arr,
                release("@tolki/types", "1.0.0"),
                newest,
                release(
                    "@tolki/collection",
                    "1.0.0",
                    { "@tolki/arr": "^1.0.0" },
                    true,
                ),
            ],
            new Map([
                ["@tolki/arr", "1.1.0"],
                ["@tolki/collection", "1.0.0"],
                ["@tolki/types", "2.0.0"],
            ]),
            ["@tolki/collection"],
            ["@tolki/types"],
        );

        expect(install.get("@tolki/arr")).toBe(arr);
        expect(install.get("@tolki/arr/node_modules/@tolki/types")).toBe(
            newest,
        );
    });

    it("gives a sibling its own dependency, whoever reaches it first", () => {
        const ranges = (...names: string[]) =>
            Object.fromEntries(names.map((name) => [name, "^1.0.0"]));
        const install = declarationInstall(
            [
                release(
                    "@tolki/arr",
                    "1.0.0",
                    ranges("@tolki/obj", "@tolki/str"),
                    true,
                ),
                release(
                    "@tolki/obj",
                    "1.0.0",
                    ranges("@tolki/str", "@tolki/utils"),
                ),
                release("@tolki/str", "1.0.0", ranges("@tolki/utils")),
                release("@tolki/utils", "1.0.0"),
            ],
            new Map([
                ["@tolki/arr", "1.0.0"],
                ["@tolki/obj", "2.0.0"],
                ["@tolki/str", "2.0.0"],
                ["@tolki/utils", "2.0.0"],
            ]),
            ["@tolki/arr"],
            ["@tolki/obj", "@tolki/str", "@tolki/utils"],
        );

        const arr = "@tolki/arr/node_modules/@tolki";

        expect([...install.keys()]).toEqual([
            "@tolki/arr",
            "@tolki/obj",
            "@tolki/str",
            "@tolki/utils",
            `${arr}/obj`,
            `${arr}/str`,
            `${arr}/obj/node_modules/@tolki/utils`,
            `${arr}/str/node_modules/@tolki/utils`,
        ]);
    });

    it("does not show a top-level package what its importer nests", () => {
        const utils = { "@tolki/utils": "^1.0.0" };
        const install = declarationInstall(
            [
                release(
                    "@tolki/arr",
                    "1.0.0",
                    { "@tolki/str": "^1.0.0", ...utils },
                    true,
                ),
                release("@tolki/str", "1.0.0", utils, true),
                release("@tolki/utils", "1.0.0", {}, true),
            ],
            new Map([
                ["@tolki/arr", "1.0.0"],
                ["@tolki/str", "1.0.0"],
                ["@tolki/utils", "2.0.0"],
            ]),
            ["@tolki/arr"],
            ["@tolki/utils"],
        );

        expect([...install.keys()]).toContain(
            "@tolki/str/node_modules/@tolki/utils",
        );
    });

    it("refuses a compiled package that was never published", () => {
        expect(() =>
            declarationInstall(
                published.slice(1),
                new Map([["@tolki/arr", "1.0.0"]]),
                ["@tolki/arr"],
                [],
            ),
        ).toThrow(/@tolki\/arr has no published version/);
    });
});

describe("declarationErrors", () => {
    /**
     * Compiles the published fixture against one build of the types package.
     *
     * @param types - The fixture folder of that build.
     * @returns The compiler's errors.
     * @example errorsAgainst("types-kept");
     */
    function errorsAgainst(types: string): string[] {
        return declarationErrors(
            new Map([
                ["@tolki/arr", join(FIXTURES, "published/arr")],
                ["@tolki/path", PATH],
                ["@tolki/types", join(FIXTURES, types)],
            ]),
            ["@tolki/arr"],
        ).errors;
    }

    it("passes when the next types still fit", () => {
        expect(errorsAgainst("types-kept")).toEqual([]);
    });

    it("reports a type the next release dropped", () => {
        expect(errorsAgainst("types-dropped")).toEqual([
            expect.stringContaining("Item"),
        ]);
    });

    it("compiles every entry of every root", () => {
        const built = (name: string, vite: string) =>
            folderWith({
                "package.json": JSON.stringify({
                    name,
                    version: "1.0.0",
                    type: "module",
                    exports: {
                        ".": { types: "./index.d.ts" },
                        "./vite": { types: "./vite.d.ts" },
                    },
                }),
                "index.d.ts": "export {};",
                "vite.d.ts": vite,
            });
        const gone = 'export type { Gone } from "@tolki/types";';
        const folders = new Map([
            ["@tolki/arr", built("@tolki/arr", "export {};")],
            ["@tolki/enum", built("@tolki/enum", gone)],
            ["@tolki/types", join(FIXTURES, "types-kept")],
        ]);

        expect(
            declarationErrors(folders, ["@tolki/arr", "@tolki/enum"]).errors,
        ).toEqual([expect.stringContaining("'Gone'")]);
    });

    /**
     * Compiles a published str that holds one declaration file.
     *
     * @param declared - The dependency fields of its `package.json`.
     * @param declarations - The text of `index.d.ts`.
     * @param installed - Third-party folders that the consumer has.
     * @returns What the compiler says.
     * @example compileStr({ dependencies: { pluralize: "*" } }, 'import "pluralize";');
     */
    function compileStr(
        declared: Record<string, Record<string, string>>,
        declarations: string,
        installed: [string, string][] = [],
    ) {
        const manifest = {
            name: "@tolki/str",
            ...declared,
            exports: { ".": { types: "./index.d.ts" } },
        };
        const str = folderWith({
            "package.json": JSON.stringify(manifest),
            "index.d.ts": declarations,
        });

        return declarationErrors(new Map([["@tolki/str", str], ...installed]), [
            "@tolki/str",
        ]);
    }

    it("compiles an entry that holds ambient declarations only", () => {
        const declarations =
            'declare module "virtual:x" { export const a: Gone; }';

        expect(compileStr({}, declarations).errors).toEqual([
            expect.stringContaining("'Gone'"),
        ]);
    });

    it("reports an entry whose declaration file is missing", () => {
        const manifest = JSON.stringify({
            name: "@tolki/str",
            exports: { ".": { types: "./gone.d.ts" } },
        });
        const str = folderWith({ "package.json": manifest });

        expect(
            declarationErrors(new Map([["@tolki/str", str]]), ["@tolki/str"])
                .errors,
        ).toEqual([expect.stringContaining("'@tolki/str'")]);
    });

    it.each([
        ["the module", "dependencies", "gone-lib", "gone-lib"],
        ["a peer", "peerDependencies", "gone-lib", "gone-lib"],
        [
            "a path inside it",
            "dependencies",
            "gone-lib",
            "gone-lib/a/token.mjs",
        ],
        ["a scoped module", "dependencies", "@gone/lib", "@gone/lib"],
        [
            "the types of a module",
            "dependencies",
            "@types/gone-lib",
            "gone-lib",
        ],
        [
            "the types of a scoped module",
            "dependencies",
            "@types/gone__lib",
            "@gone/lib",
        ],
    ])("cannot check %s that the workspace dropped", (_, field, name, from) => {
        const declarations = [
            `export type { A } from "${from}";`,
            `export type { B } from "${from}";`,
        ].join("\n");

        expect(compileStr({ [field]: { [name]: "*" } }, declarations)).toEqual({
            errors: [],
            unverifiable: [
                `node_modules/@tolki/str/index.d.ts imports ${from}`,
            ],
        });
    });

    it("cannot check a bare import of a module that the workspace dropped", () => {
        const report = compileStr(
            { dependencies: { "gone-lib": "*" } },
            'import "gone-lib";',
        );

        expect(report.errors).toEqual([]);
        expect(report.unverifiable).toHaveLength(1);
    });

    it("cannot check a module whose types package the workspace dropped", () => {
        const untyped = folderWith({
            "package.json": JSON.stringify({ name: "untyped-lib" }),
            "index.js": "module.exports = {};",
        });
        const report = compileStr(
            { dependencies: { "@types/untyped-lib": "*" } },
            'export type { A } from "untyped-lib";',
            [["untyped-lib", untyped]],
        );

        expect(report.errors).toEqual([]);
        expect(report.unverifiable).toEqual([
            "node_modules/@tolki/str/index.d.ts imports untyped-lib",
        ]);
    });

    it.each([
        ["no package declares", {}],
        ["only starts like a declared one", { dependencies: { gone: "*" } }],
    ])("fails on a module that %s", (_, declared) => {
        const declarations = 'export type { A } from "gone-lib";';

        expect(compileStr(declared, declarations)).toEqual({
            errors: [expect.stringContaining("'gone-lib'")],
            unverifiable: [],
        });
    });

    /**
     * A throwaway package that declares and imports what it is told.
     *
     * @param name - The package name.
     * @param version - Its version.
     * @param declarations - The text of `index.d.ts`.
     * @param dependencies - What its `package.json` declares.
     * @returns The package folder.
     * @example typed("@tolki/types", "1.0.0", "export type A = 1;");
     */
    function typed(
        name: string,
        version: string,
        declarations: string,
        dependencies: Record<string, string> = {},
    ): string {
        const exports = { ".": { types: "./index.d.ts" } };
        const manifest = { name, version, dependencies, exports };

        return folderWith({
            "package.json": JSON.stringify(manifest),
            "index.d.ts": declarations,
        });
    }

    it.each([
        [
            "cannot check a module at a version that the range refuses",
            "2.0.0",
            0,
        ],
        ["fails on a module at a version that the range accepts", "1.2.0", 1],
    ])("%s", (_, version, failures) => {
        const lib = typed("some-lib", version, "export type New = 1;");
        const { errors, unverifiable } = compileStr(
            { dependencies: { "some-lib": "^1.0.0" } },
            'export type { Old } from "some-lib";',
            [["some-lib", lib]],
        );

        expect([errors.length, unverifiable.length]).toEqual([
            failures,
            1 - failures,
        ]);
    });

    /**
     * Compiles a package that declares some-lib at ^1.0.0, with that module linked as a workspace install.
     *
     * @param lib - The folder the link points to.
     * @param declarations - The text of `index.d.ts`.
     * @returns What the compiler says.
     * @example compileLinked(typed("some-lib", "1.0.0", ""), 'import "some-lib";');
     */
    function compileLinked(lib: string, declarations: string) {
        const str = typed("@tolki/str", "1.0.0", declarations, {
            "some-lib": "^1.0.0",
        });

        return declarationErrors(
            new Map([["@tolki/str", str]]),
            ["@tolki/str"],
            (modules) => {
                // A junction needs no privilege on Windows.
                symlinkSync(lib, join(modules, "some-lib"), "junction");
            },
        );
    }

    it("fails on a path that a linked module lacks", () => {
        const lib = typed("some-lib", "1.0.0", "export type A = 1;");

        expect(
            compileLinked(
                lib,
                'export type { A } from "some-lib";\nexport type { B } from "some-lib/gone";',
            ),
        ).toEqual({
            errors: [expect.stringContaining("'some-lib/gone'")],
            unverifiable: [],
        });
    });

    const usesOld = 'export type { Old } from "some-lib";';
    const needsOld = { "some-lib": "^1.0.0" };
    const unverified = (path: string) =>
        `node_modules/${path}/index.d.ts imports some-lib`;

    it("lets a nested older copy refuse a version for itself alone", () => {
        const older = "@tolki/arr/node_modules/@tolki/str";
        const lib = typed("some-lib", "2.0.0", "export type Box<T> = [T];");
        const next = [
            'import type { Box } from "some-lib";',
            "type Need<T extends Box<string>> = T;",
            "export type Y = Need<Box<number>>;",
        ].join("\n");
        const folders = new Map([
            ["some-lib", lib],
            [
                "@tolki/str",
                typed("@tolki/str", "2.0.0", next, { "some-lib": "^2.0.0" }),
            ],
            [
                "@tolki/arr",
                typed("@tolki/arr", "1.0.0", 'export * from "@tolki/str";'),
            ],
            [older, typed("@tolki/str", "1.0.0", usesOld, needsOld)],
        ]);

        expect(
            declarationErrors(folders, ["@tolki/arr", "@tolki/str"]),
        ).toEqual({
            errors: [
                expect.stringMatching(/^node_modules\/@tolki\/str\/index/),
            ],
            unverifiable: [unverified(older)],
        });
    });

    it("judges two packages side by side, each by its own range", () => {
        const lib = typed("some-lib", "2.0.0", "export type New = 1;");
        const folders = new Map([
            ["some-lib", lib],
            ["@tolki/str", typed("@tolki/str", "1.0.0", usesOld, needsOld)],
            [
                "@tolki/arr",
                typed("@tolki/arr", "1.0.0", usesOld, { "some-lib": "*" }),
            ],
        ]);

        expect(
            declarationErrors(folders, ["@tolki/str", "@tolki/arr"]),
        ).toEqual({
            errors: [
                expect.stringMatching(/^node_modules\/@tolki\/arr\/index/),
            ],
            unverifiable: [unverified("@tolki/str")],
        });
    });

    const augments =
        'export type X = 1;\ndeclare module "some-lib" { interface P { b: 2 } }';

    it.each([
        ["augments", augments],
        ["augments and imports", `${augments}\n${usesOld}`],
    ])(
        "prints one line for a module that a package %s and nobody installs",
        (_, declarations) => {
            expect(
                compileStr({ dependencies: needsOld }, declarations),
            ).toEqual({
                errors: [],
                unverifiable: [unverified("@tolki/str")],
            });
        },
    );

    it("cannot check an augmentation of a module that the range refuses", () => {
        const lib = typed("some-lib", "2.0.0", "export interface P { a: 1 }");

        expect(
            compileStr({ dependencies: needsOld }, augments, [
                ["some-lib", lib],
            ]),
        ).toEqual({ errors: [], unverifiable: [unverified("@tolki/str")] });
    });

    it.each([
        [
            "reads a module that types itself past a refused @types package",
            true,
        ],
        [
            "cannot check a module that only a refused @types package types",
            false,
        ],
    ])("%s", (_, typesItself) => {
        const own = typed("some-lib", "1.0.0", "export type New = 1;");
        const bare = folderWith({
            "package.json": '{"name":"some-lib","version":"1.0.0"}',
        });
        const { errors, unverifiable } = compileStr(
            { dependencies: { "@types/some-lib": "^1.0.0" } },
            usesOld,
            [
                ["some-lib", typesItself ? own : bare],
                [
                    "@types/some-lib",
                    typed("@types/some-lib", "2.0.0", "export type Old = 1;"),
                ],
            ],
        );

        expect([errors.length, unverifiable]).toEqual(
            typesItself ? [1, []] : [0, [unverified("@tolki/str")]],
        );
    });

    it("fails on a @tolki package that is not installed", () => {
        const declarations = 'export type { A } from "@tolki/gone";';

        expect(
            compileStr({ dependencies: { "@tolki/gone": "*" } }, declarations),
        ).toEqual({
            errors: [expect.stringContaining("'@tolki/gone'")],
            unverifiable: [],
        });
    });

    const usesGone = 'export type { A } from "gone-lib";';
    const usesTypes = 'export type { A } from "@tolki/types";';
    const declaresGone = { "gone-lib": "*" };

    it("fails on a dropped module that only another package declares", () => {
        const folders = new Map([
            [
                "@tolki/str",
                typed("@tolki/str", "1.0.0", usesTypes, declaresGone),
            ],
            ["@tolki/types", typed("@tolki/types", "1.0.0", usesGone)],
        ]);

        expect(declarationErrors(folders, ["@tolki/str"])).toEqual({
            errors: [expect.stringContaining("'gone-lib'")],
            unverifiable: [],
        });
    });

    it("judges a nested older copy by what that copy declares", () => {
        const older = "@tolki/str/node_modules/@tolki/types";
        const folders = new Map([
            ["@tolki/arr", typed("@tolki/arr", "1.0.0", usesTypes)],
            ["@tolki/str", typed("@tolki/str", "1.0.0", usesTypes)],
            ["@tolki/types", typed("@tolki/types", "2.0.0", usesGone)],
            [older, typed("@tolki/types", "1.0.0", usesGone, declaresGone)],
        ]);

        expect(
            declarationErrors(folders, ["@tolki/arr", "@tolki/str"]),
        ).toEqual({
            errors: [
                expect.stringMatching(/^node_modules\/@tolki\/types\/index/),
            ],
            unverifiable: [`node_modules/${older}/index.d.ts imports gone-lib`],
        });
    });

    it("reports an entry that resolves to JavaScript alone", () => {
        const entry = { types: "./gone.d.ts", import: "./index.js" };
        const str = folderWith({
            "package.json": JSON.stringify({
                name: "@tolki/str",
                type: "module",
                exports: { ".": entry },
            }),
            "index.js": "export const a = 1;",
        });

        expect(
            declarationErrors(new Map([["@tolki/str", str]]), ["@tolki/str"])
                .errors,
        ).toEqual(["consumer.ts: '@tolki/str' has no declaration file"]);
    });

    it("refuses to compile no entry", () => {
        expect(() => declarationErrors(new Map(), [])).toThrow(
            "published:check found nothing to check",
        );
    });
});

describe("assertLinked", () => {
    it("refuses a consumer that lacks a third-party module of the workspace", () => {
        const dependencies = { "@tolki/path": "^1.0.0" };
        const peerDependencies = { "gone-lib": "^1.0.0" };

        expect(() =>
            assertLinked([{ dependencies, peerDependencies }], FIXTURES),
        ).toThrow("gone-lib is not installed; run pnpm install");
        expect(() => assertLinked([{ dependencies }], FIXTURES)).not.toThrow();
    });
});

describe("stampVersions", () => {
    /**
     * A throwaway package that holds one declaration file.
     *
     * @param name - The package name.
     * @param version - Its version.
     * @param declarations - The text of `index.d.ts`.
     * @returns The package folder.
     * @example built("@tolki/types", "1.0.0", "export type A = string;");
     */
    function built(name: string, version: string, declarations: string) {
        const exports = { ".": { types: "./index.d.ts" } };
        const manifest = { name, version, type: "module", exports };

        return folderWith({
            "package.json": JSON.stringify(manifest),
            "index.d.ts": declarations,
        });
    }

    it("keeps a pending major apart from the older copy nested beside it", () => {
        const types = built(
            "@tolki/types",
            "1.0.0",
            "export type New = string;",
        );
        const folders = new Map([
            [
                "@tolki/arr",
                built(
                    "@tolki/arr",
                    "1.0.0",
                    [
                        'import type { Old } from "@tolki/types";',
                        'import type { P } from "@tolki/path";',
                        "export declare const a: Old;",
                        "export declare const p: P;",
                    ].join("\n"),
                ),
            ],
            [
                "@tolki/path",
                built(
                    "@tolki/path",
                    "1.0.0",
                    'import type { New } from "@tolki/types";\nexport type P = New;',
                ),
            ],
            ["@tolki/types", types],
            [
                "@tolki/arr/node_modules/@tolki/types",
                built("@tolki/types", "1.0.0", "export type Old = number;"),
            ],
        ]);

        // TypeScript reads two copies of one name and version as one package.
        expect(declarationErrors(folders, ["@tolki/arr"]).errors).toEqual([
            expect.stringContaining("'New'"),
        ]);

        stampVersions(
            new Map([["@tolki/types", types]]),
            new Map([["@tolki/types", "2.0.0"]]),
        );

        expect(declarationErrors(folders, ["@tolki/arr"]).errors).toEqual([]);
    });

    it("leaves a package that has no next version as it is", () => {
        const folder = built("@tolki/all", "0.0.0", "");

        stampVersions(new Map([["@tolki/all", folder]]), new Map());

        expect(
            JSON.parse(readFileSync(join(folder, "package.json"), "utf8")),
        ).toHaveProperty("version", "0.0.0");
    });
});
