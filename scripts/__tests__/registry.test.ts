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
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
    downloadVersion,
    fetchWithRetries,
    unpackTarball,
} from "../lib/registry.ts";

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
        const size = Buffer.byteLength(content);
        const body = Buffer.alloc(Math.ceil(size / 512) * 512);

        header.write(name, 0, 100);
        header.write(size.toString(8).padStart(11, "0"), 124);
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
    scratch = mkdtempSync(join(tmpdir(), "published-registry-"));
});

afterEach(() => {
    rmSync(scratch, { recursive: true, force: true });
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

    it("tries again when the body is cut short", async () => {
        const cut = new ReadableStream({
            start: (stream) => stream.error(new Error("cut")),
        });
        const get = vi
            .fn<typeof fetch>()
            .mockResolvedValueOnce(new Response(cut))
            .mockResolvedValue(new Response("answer"));
        const response = await fetchWithRetries("u", get, [0]);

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

    it("waits 1 and 4 seconds, refuses redirects and sets a time limit", async () => {
        vi.useFakeTimers();
        const timeout = vi.spyOn(AbortSignal, "timeout");

        try {
            const get = vi
                .fn<typeof fetch>()
                .mockRejectedValue(new Error("down"));
            const failed = expect(fetchWithRetries("u", get)).rejects.toThrow(
                "down",
            );

            await vi.advanceTimersByTimeAsync(999);
            expect(get).toHaveBeenCalledTimes(1);
            await vi.advanceTimersByTimeAsync(1);
            expect(get).toHaveBeenCalledTimes(2);
            await vi.advanceTimersByTimeAsync(3999);
            expect(get).toHaveBeenCalledTimes(2);
            await vi.advanceTimersByTimeAsync(1);
            await failed;
            expect(get).toHaveBeenCalledTimes(3);
            expect(timeout).toHaveBeenCalledWith(30_000);
            expect(get).toHaveBeenCalledWith(
                "u",
                expect.objectContaining({
                    redirect: "error",
                    signal: expect.any(AbortSignal) as AbortSignal,
                }),
            );
        } finally {
            timeout.mockRestore();
            vi.useRealTimers();
        }
    });
});

describe("unpackTarball", () => {
    it("strips the archive's root folder", () => {
        unpackTarball(tarball([["package/dist/a.js", "a"]]), scratch);

        expect(readFileSync(join(scratch, "dist/a.js"), "utf8")).toBe("a");
    });

    it("gives a long folder name to that folder only", () => {
        unpackTarball(
            tarball([
                ["pax", "24 path=package/folder/\n", "x"],
                ["package/folder/", "", "5"],
                ["package/a.js", "a"],
            ]),
            scratch,
        );

        expect(readFileSync(join(scratch, "a.js"), "utf8")).toBe("a");
    });

    it("keeps a file that only its pax header names", () => {
        unpackTarball(
            tarball([
                ["pax", "21 path=package/b.js\n", "x"],
                ["", "b"],
            ]),
            scratch,
        );

        expect(readFileSync(join(scratch, "b.js"), "utf8")).toBe("b");
    });

    it("takes no name from the middle of another pax record", () => {
        unpackTarball(
            tarball([
                ["pax", "40 comment=see 12 path=package/other.js\n", "x"],
                ["package/a.js", "a"],
            ]),
            scratch,
        );

        expect(readdirSync(scratch)).toEqual(["a.js"]);
    });

    it("reads no record out of a value that holds a newline", () => {
        unpackTarball(
            tarball([
                ["pax", "34 comment=a\n12 path=package/x.js\n", "x"],
                ["package/a.js", "a"],
            ]),
            scratch,
        );

        expect(readdirSync(scratch)).toEqual(["a.js"]);
    });

    it("counts a record's length in bytes", () => {
        unpackTarball(
            tarball([
                ["pax", "22 path=package/é.js\n11 uid=501\n", "x"],
                ["package/a.js", "a"],
            ]),
            scratch,
        );

        expect(readdirSync(scratch)).toEqual(["é.js"]);
    });

    it("takes the last path of a pax header, an equals sign included", () => {
        unpackTarball(
            tarball([
                ["pax", "21 path=package/b.js\n23 path=package/c=d.js\n", "x"],
                ["package/a.js", "a"],
            ]),
            scratch,
        );

        expect(readdirSync(scratch)).toEqual(["c=d.js"]);
    });

    it.each([
        ["with too long a length", "99 path=package/b.js\n"],
        ["with too short a length", "5 path=package/b.js\n"],
        ["with no length", "path=package/b.js\n"],
        ["with no key", "8 value\n"],
        ["whose length is no plain number", "1e1 uid=5\n"],
        ["that ends inside its value", "11 path=a/b9 x=yyyy\n"],
        ["that is a long run of digits", "1".repeat(2_000_000)],
    ])("refuses a pax record %s", (_, record) => {
        expect(() =>
            unpackTarball(
                tarball([
                    ["pax", record, "x"],
                    ["package/a.js", "a"],
                ]),
                scratch,
            ),
        ).toThrow("refusing the archive entry pax: broken pax record");
    });

    it("refuses an archive that holds no file", () => {
        expect(() =>
            unpackTarball(tarball([["package/", "", "5"]]), scratch),
        ).toThrow(/no file/);
    });

    it("refuses an archive that unpacks past the size limit", () => {
        const huge = gzipSync(Buffer.alloc(65 * 1024 * 1024));

        expect(() => unpackTarball(huge, scratch)).toThrow(/larger than/);
    });

    it("refuses an archive cut short", () => {
        const whole = gunzipSync(tarball([["package/a.js", "a".repeat(600)]]));
        const cut = gzipSync(whole.subarray(0, 1024));

        expect(() => unpackTarball(cut, scratch)).toThrow(/refusing/);
    });

    it.each([
        ["x", "27 path=package/../../o.js\n"],
        ["L", "package/../../o.js"],
    ])(
        "refuses a long name of type %s that leaves the folder",
        (type, name) => {
            expect(() =>
                unpackTarball(
                    tarball([
                        ["long", name, type],
                        ["package/a.js", "a"],
                    ]),
                    scratch,
                ),
            ).toThrow(/refusing the archive entry package/);
        },
    );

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

    it.each([
        [{ tarball: "http://registry.npmjs.org/a.tgz" }, /is not on/],
        [{ integrity: "sha1-AAAA" }, /no sha512/],
    ])("refuses the version data %o", async (change, message) => {
        const get = serving(bytes);

        await expect(
            downloadVersion(scratch, { ...dist, ...change }, get),
        ).rejects.toThrow(message);
        expect(get).not.toHaveBeenCalled();
    });

    it.each(["sha512-=", "sha512-AAAA"])(
        "refuses %s before it looks in the cache",
        async (integrity) => {
            const get = serving(bytes);

            await expect(
                downloadVersion(scratch, { ...dist, integrity }, get),
            ).rejects.toThrow(/no sha512/);
            expect(get).not.toHaveBeenCalled();
        },
    );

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
