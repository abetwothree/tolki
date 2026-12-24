import { createHash } from "node:crypto";
import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AcceptedBreak, PublishedImport } from "../lib/published.ts";
import {
    acceptsNext,
    assertChecked,
    declarationErrors,
    downloadVersion,
    exportsOf,
    fetchWithRetries,
    findBreaks,
    importsIn,
    importsOf,
    judgeBreaks,
    nextVersions,
    unpackTarball,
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
 * A tarball of the given entries, written header by header so it can hold paths no packer would write.
 *
 * @param entries - Name, content and tar type flag of each entry.
 * @returns The gzipped archive.
 * @example tarball([["package/a.js", "export {};"]]);
 */
function tarball(entries: [string, string, string?][]): Buffer {
    const blocks = entries.flatMap(([name, content, type = "0"]) => {
        const header = Buffer.alloc(512);
        const body = Buffer.alloc(Math.ceil(content.length / 512) * 512);

        header.write(name, 0);
        header.write(content.length.toString(8).padStart(11, "0"), 124);
        header.write(type, 156);
        header.write("ustar", 257);
        body.write(content);

        return [header, body];
    });

    return gzipSync(Buffer.concat([...blocks, Buffer.alloc(1024)]));
}

/**
 * The registry's integrity string for some bytes.
 *
 * @param bytes - The tarball.
 * @returns The sha512 integrity.
 * @example integrityOf(Buffer.from("x"));
 */
function integrityOf(bytes: Buffer): string {
    return `sha512-${createHash("sha512").update(bytes).digest("base64")}`;
}

let scratch = "";

beforeEach(() => {
    scratch = mkdtempSync(join(tmpdir(), "published-check-"));
});

afterEach(() => {
    rmSync(scratch, { recursive: true, force: true });
});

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

    it("needs the whole entry when a namespace is passed on", () => {
        const source = 'import * as ns from "@tolki/path";\nuse(ns);';

        expect(importsOf("x", source).map(({ name }) => name)).toEqual([null]);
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

    it("fails on a listed break that nobody needs", () => {
        expect(judgeBreaks([], [accepted])).toEqual({
            unaccepted: [],
            stale: [accepted],
        });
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

describe("fetchWithRetries", () => {
    it("fails when npm cannot be reached", async () => {
        const get = vi.fn<typeof fetch>().mockRejectedValue(new Error("down"));

        await expect(fetchWithRetries("u", get, [0, 0])).rejects.toThrow(
            "down",
        );
        expect(get).toHaveBeenCalledTimes(3);
    });

    it("answers after one failure", async () => {
        const get = vi
            .fn<typeof fetch>()
            .mockRejectedValueOnce(new Error("down"))
            .mockResolvedValue(new Response("answer"));
        const response = await fetchWithRetries("u", get, [0, 0]);

        expect(await response.text()).toBe("answer");
        expect(get).toHaveBeenCalledTimes(2);
    });

    it("retries a server error and hands back a 404", async () => {
        const get = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(new Response("", { status: 503 }))
            .mockResolvedValue(new Response("", { status: 404 }));
        const response = await fetchWithRetries("u", get, [0, 0]);

        expect(response.status).toBe(404);
        expect(get).toHaveBeenCalledTimes(2);
    });
});

describe("unpackTarball", () => {
    it("strips the archive's root folder", () => {
        unpackTarball(tarball([["package/dist/a.js", "a"]]), scratch);

        expect(readFileSync(join(scratch, "dist/a.js"), "utf8")).toBe("a");
    });

    it("refuses an archive cut short", () => {
        const whole = gunzipSync(tarball([["package/a.js", "a".repeat(600)]]));
        const cut = gzipSync(whole.subarray(0, 1024));

        expect(() => unpackTarball(cut, scratch)).toThrow(/refusing/);
    });

    it.each([
        ["package/../../out.js", "0"],
        ["../out.js", "0"],
        ["/out.js", "0"],
        ["package/..\\..\\out.js", "0"],
        ["package/link", "2"],
    ])("refuses the entry %s of type %s", (name, type) => {
        const dir = join(scratch, "in");

        mkdirSync(dir);

        expect(() => unpackTarball(tarball([[name, "x", type]]), dir)).toThrow(
            /refusing/,
        );
        expect(existsSync(join(scratch, "out.js"))).toBe(false);
    });
});

describe("downloadVersion", () => {
    const bytes = tarball([["package/a.js", "a"]]);
    const dist = {
        integrity: integrityOf(bytes),
        tarball: "https://registry.npmjs.org/@tolki/a/-/a-1.0.0.tgz",
    };

    /**
     * A fetch that answers every request with the given bytes.
     *
     * @param body - The bytes to serve.
     * @returns The fake fetch.
     * @example serving(Buffer.from("x"));
     */
    function serving(body: Buffer) {
        return vi
            .fn<typeof fetch>()
            .mockImplementation(
                async () => new Response(Uint8Array.from(body)),
            );
    }

    it("downloads once and then reads the cache", async () => {
        const get = serving(bytes);
        const dir = await downloadVersion(scratch, dist, get);

        expect(await downloadVersion(scratch, dist, get)).toBe(dir);
        expect(readFileSync(join(dir, "a.js"), "utf8")).toBe("a");
        expect(get).toHaveBeenCalledTimes(1);
    });

    it("refuses bytes that do not match the integrity", async () => {
        const get = serving(tarball([["package/a.js", "b"]]));

        await expect(downloadVersion(scratch, dist, get)).rejects.toThrow(
            /integrity mismatch/,
        );
        expect(readdirSync(scratch)).toEqual([]);
    });

    it("leaves no cache folder behind a failed unpack", async () => {
        const bad = tarball([
            ["package/a.js", "a"],
            ["package/link", "", "2"],
        ]);
        const get = serving(bad);

        await expect(
            downloadVersion(
                scratch,
                { ...dist, integrity: integrityOf(bad) },
                get,
            ),
        ).rejects.toThrow(/refusing/);
        expect(readdirSync(scratch)).toEqual([]);
    });

    it("asks no host but the npm registry", async () => {
        const get = serving(bytes);

        await expect(
            downloadVersion(
                scratch,
                { ...dist, tarball: "https://example.com/a.tgz" },
                get,
            ),
        ).rejects.toThrow(/registry\.npmjs\.org/);
        expect(get).not.toHaveBeenCalled();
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
        );
    }

    it("passes when the next types still fit", () => {
        expect(errorsAgainst("types-kept")).toEqual([]);
    });

    it("reports a type the next release dropped", () => {
        expect(errorsAgainst("types-dropped")).toEqual([
            expect.stringContaining("Item"),
        ]);
    });

    it("refuses to compile no entry", () => {
        expect(() => declarationErrors(new Map(), [])).toThrow(
            "published:check found nothing to check",
        );
    });
});
