/**
 * Fetches published `@tolki/*` tarballs from the npm registry and unpacks them as plain files.
 * A download is untrusted: it is matched against the registry's integrity and never run.
 */
import { createHash } from "node:crypto";
import {
    existsSync,
    mkdirSync,
    mkdtempSync,
    renameSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { gunzipSync } from "node:zlib";

const REGISTRY_HOST = "registry.npmjs.org";
// Far above any @tolki package, so only a decompression bomb reaches it.
const MAX_ARCHIVE_BYTES = 64 * 1024 * 1024;

/**
 * Fetches a URL, trying again after a network or server error.
 *
 * @param url - The URL.
 * @param get - The fetch to use.
 * @param delays - The wait before each further try, in milliseconds.
 * @returns The response with its body already read; a 404 is returned, not thrown.
 * @throws When every try fails.
 * @example await fetchWithRetries("https://registry.npmjs.org/@tolki/arr");
 */
export async function fetchWithRetries(
    url: string,
    get: typeof fetch = fetch,
    delays: readonly number[] = [1000, 4000],
): Promise<Response> {
    let failure: unknown;

    for (const delay of [0, ...delays]) {
        await new Promise((done) => setTimeout(done, delay));

        try {
            const response = await get(url, {
                redirect: "error",
                signal: AbortSignal.timeout(30_000),
            });

            if (!response.ok && response.status !== 404) {
                throw new Error(`HTTP ${response.status}`);
            }

            return new Response(await response.arrayBuffer(), {
                status: response.status,
            });
        } catch (error) {
            failure = error;
        }
    }

    throw new Error(
        `cannot fetch ${url}: ${failure instanceof Error ? failure.message : String(failure)}`,
        { cause: failure },
    );
}

/**
 * The text of a NUL-ended tar header field.
 *
 * @param block - The header block or data.
 * @param start - Where the field starts.
 * @param length - The field's size.
 * @returns The text before the first NUL.
 * @example tarText(header, 0, 100);
 */
function tarText(block: Buffer, start: number, length: number): string {
    return block.toString("utf8", start, start + length).split("\0")[0] ?? "";
}

/**
 * Where an archive entry lands, without the archive's root folder.
 *
 * @param dir - The folder being unpacked into.
 * @param name - The entry's name.
 * @returns The absolute path.
 * @throws When the path would leave the folder.
 * @example entryPath("/cache/x", "package/index.js");
 */
function entryPath(dir: string, name: string): string {
    const segments = name.split("/");
    const path = resolve(dir, ...segments.slice(1));

    if (
        name.startsWith("/") ||
        name.includes("\\") ||
        segments.includes("..") ||
        !path.startsWith(resolve(dir) + sep)
    ) {
        throw new Error(`refusing the archive entry ${name}`);
    }

    return path;
}

/**
 * The path that a pax header gives the next entry. A record is `<length> <key>=<value>\n`, its length in bytes.
 *
 * @param data - The header's data.
 * @param name - The header's own name.
 * @returns The last `path` value, or undefined when no record has that key.
 * @throws When a record's length does not fit it, or it has no key.
 * @example paxPath(Buffer.from("18 path=package/a\n"), "pax");
 */
function paxPath(data: Buffer, name: string): string | undefined {
    let path: string | undefined;

    for (let start = 0; start < data.length; ) {
        const space = data.indexOf(" ", start);
        const length = data.toString("latin1", start, Math.max(start, space));
        const end = start + Number(length);
        const record = data.toString("utf8", space + 1, end - 1);
        const equals = record.indexOf("=");

        // Reading by length keeps a newline inside a value from starting a record of its own.
        if (
            !/^\d+$/.test(length) ||
            end > data.length ||
            data[end - 1] !== 0x0a ||
            equals < 1
        ) {
            throw new Error(
                `refusing the archive entry ${name}: broken pax record`,
            );
        }

        if (record.slice(0, equals) === "path") {
            path = record.slice(equals + 1);
        }

        start = end;
    }

    return path;
}

/**
 * Unpacks a gzipped npm tarball, writing plain files only.
 *
 * @param tarball - The archive's bytes.
 * @param dir - An empty folder.
 * @throws On a link or other special entry, or a path that leaves the folder.
 * @example unpackTarball(readFileSync("a.tgz"), "/cache/x");
 */
export function unpackTarball(tarball: Buffer, dir: string): void {
    const archive = gunzipSync(tarball, {
        maxOutputLength: MAX_ARCHIVE_BYTES,
    });
    let longName: string | undefined;
    let files = 0;

    for (let offset = 0; offset + 512 <= archive.length; ) {
        const header = archive.subarray(offset, offset + 512);
        const size = parseInt(tarText(header, 124, 12) || "0", 8);
        const type = tarText(header, 156, 1) || "0";
        const prefix = tarText(header, 345, 155);
        const short = tarText(header, 0, 100);
        const data = archive.subarray(offset + 512, offset + 512 + size);

        offset += 512 + Math.ceil(size / 512) * 512;

        // A size this cannot read, or data that ends early, would leave a partial folder that looks complete.
        if (data.length !== size) {
            throw new Error(`refusing the archive entry ${short}: cut short`);
        }

        // A pax or GNU header carries the next entry's long name.
        if (type === "x") {
            longName = paxPath(data, short);
        } else if (type === "L") {
            longName = tarText(data, 0, size);
        } else if (type !== "g") {
            const name = longName ?? (prefix ? `${prefix}/${short}` : short);

            longName = undefined;

            // A folder is made with its files, and the blocks that end an archive have no name.
            if (name === "" || type === "5") {
                continue;
            }

            if (type !== "0") {
                throw new Error(`refusing the archive entry ${name}`);
            }

            const path = entryPath(dir, name);

            mkdirSync(dirname(path), { recursive: true });
            writeFileSync(path, data);
            files++;
        }
    }

    if (files === 0) {
        throw new Error("refusing an archive that holds no file");
    }
}

/**
 * The unpacked folder of one published version, downloading it unless it is cached.
 *
 * @param cacheRoot - The cache folder.
 * @param dist - The registry's `integrity` and `tarball` for the version.
 * @param get - The fetch to use.
 * @returns A folder that exists only once it is complete.
 * @throws When the tarball is not on the npm registry, cannot be fetched or does not match the integrity.
 * @example await downloadVersion("node_modules/.cache/tolki-published", dist);
 */
export async function downloadVersion(
    cacheRoot: string,
    dist: { integrity: string; tarball: string },
    get: typeof fetch = fetch,
): Promise<string> {
    const digest = /(?:^|\s)sha512-([A-Za-z0-9+/=]+)/.exec(dist.integrity)?.[1];
    const bytes = Buffer.from(digest ?? "", "base64");

    // A shorter digest names a folder that is not this version's, such as the cache itself.
    if (bytes.length !== 64) {
        throw new Error(`no sha512 integrity for ${dist.tarball}`);
    }

    const folder = join(cacheRoot, bytes.toString("base64url"));

    if (existsSync(folder)) {
        return folder;
    }

    const url = new URL(dist.tarball);

    if (url.protocol !== "https:" || url.host !== REGISTRY_HOST) {
        throw new Error(`${dist.tarball} is not on ${REGISTRY_HOST}`);
    }

    const response = await fetchWithRetries(dist.tarball, get);

    if (!response.ok) {
        throw new Error(`HTTP ${response.status} for ${dist.tarball}`);
    }

    const tarball = Buffer.from(await response.arrayBuffer());

    if (!createHash("sha512").update(tarball).digest().equals(bytes)) {
        throw new Error(`integrity mismatch for ${dist.tarball}`);
    }

    mkdirSync(cacheRoot, { recursive: true });

    const partial = mkdtempSync(`${folder}.partial-`);

    try {
        unpackTarball(tarball, partial);
        renameSync(partial, folder);
    } finally {
        rmSync(partial, { recursive: true, force: true });
    }

    return folder;
}
