/**
 * Fails when the next release drops a name or an entry that a published `@tolki/*` version imports and still accepts,
 * or breaks the declarations of the newest published versions; types, path and utils are compiled from the next build.
 */
import { mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

import { linkDependencies, packWorkspace } from "../lib/pack.ts";
import type {
    AcceptedBreak,
    Break,
    PublishedVersion,
} from "../lib/published.ts";
import {
    assertChecked,
    assertLinked,
    checkedImports,
    declarationErrors,
    declarationInstall,
    exitCode,
    fetchWithRetries,
    findBreaks,
    importsIn,
    judgeBreaks,
    nextVersions,
    relevantVersions,
    stampVersions,
    unreadImports,
} from "../lib/published.ts";
import { downloadVersion } from "../lib/registry.ts";
import { workspacePackages } from "../lib/workspace.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const CACHE = join(ROOT, "node_modules/.cache/tolki-published");
const ACCEPTED = join(HERE, "../published-breaks.json");
const NEXT_DECLARATIONS = ["@tolki/types", "@tolki/path", "@tolki/utils"];
const USAGE = "usage: published:check";

interface Manifest {
    dependencies?: Record<string, string>;
    peerDependencies?: Record<string, string>;
    dist: PublishedVersion["dist"];
}

interface Packument {
    versions: Record<string, Manifest>;
    "dist-tags": { latest?: string };
}

/**
 * Maps the items with four calls running at once.
 *
 * @param items - The inputs.
 * @param map - The call for one input.
 * @returns The results in input order.
 * @example await fourAtOnce(urls, fetch);
 */
async function fourAtOnce<T, R>(
    items: readonly T[],
    map: (item: T) => Promise<R>,
): Promise<R[]> {
    const results: R[] = [];
    const queue = items.entries();

    await Promise.all(
        Array.from({ length: 4 }, async () => {
            for (const [index, item] of queue) {
                results[index] = await map(item);
            }
        }),
    );

    return results;
}

/**
 * Every version of a package that the npm registry lists.
 *
 * @param name - The package name.
 * @returns The versions, none when the package was never published.
 * @throws When the registry cannot be reached.
 * @example await publishedVersions("@tolki/arr");
 */
async function publishedVersions(name: string): Promise<PublishedVersion[]> {
    const response = await fetchWithRetries(
        `https://registry.npmjs.org/${name}`,
        (url, init) =>
            fetch(url, {
                ...init,
                headers: { accept: "application/vnd.npm.install-v1+json" },
            }),
    );

    if (response.status === 404) {
        // npm also answers this when it fails to find a package it has, so the run says what it left out.
        console.log(
            `UNPUBLISHED ${name}: npm has no such package, so none of its versions is checked`,
        );

        return [];
    }

    const packument = (await response.json()) as Packument;

    return Object.entries(packument.versions).map(([version, manifest]) => ({
        name,
        version,
        deps: { ...manifest.dependencies, ...manifest.peerDependencies },
        dist: manifest.dist,
        latest: packument["dist-tags"].latest === version,
    }));
}

/**
 * A value the run cannot go on without.
 *
 * @param found - What was looked up.
 * @param what - What it was looked up for.
 * @returns The value.
 * @throws When there is none.
 * @example required(folders.get(name), name);
 */
function required<T>(found: T | undefined, what: string): T {
    if (found === undefined) {
        throw new Error(`nothing unpacked for ${what}`);
    }

    return found;
}

/**
 * The line that reports one break.
 *
 * @param one - The break.
 * @returns The package, name, importers and what to do.
 * @example breakLine(found);
 */
function breakLine({ package: name, entry, name: symbol, importers }: Break) {
    const what = symbol === null ? "the whole entry" : symbol;

    return (
        `BREAK ${name} (${entry}) drops ${what}, imported by ${importers.join(", ")}. ` +
        "Keep the export and mark it @deprecated, or ask the owner to accept it in scripts/published-breaks.json."
    );
}

/**
 * Packs the workspace, downloads the published versions the next release reaches and compares the two.
 *
 * @param dir - A throwaway folder for the packed packages.
 * @returns The exit code: 0 when nothing breaks, 1 otherwise.
 * @throws When npm cannot be reached or nothing was checked.
 * @example await check("/tmp/x");
 */
async function check(dir: string): Promise<number> {
    const packed = packWorkspace(ROOT, dir);
    const next = await nextVersions(ROOT);
    const folders = new Map(packed.map(({ name, root }) => [name, root]));
    const published = (
        await fourAtOnce(packed, ({ name }) => publishedVersions(name))
    ).flat();

    const relevant = relevantVersions(published, next);
    // Every package that npm answered for, so a new one is compiled once it is published.
    const roots = [...new Set(published.map(({ name }) => name))].filter(
        (name) => !NEXT_DECLARATIONS.includes(name),
    );
    const install = declarationInstall(
        published,
        next,
        roots,
        NEXT_DECLARATIONS,
    );
    const installed = [...install.values()].filter((one) => one !== null);
    const unpacked = new Map(
        await fourAtOnce(
            [...new Set([...relevant, ...installed])],
            async (one) =>
                [one, await downloadVersion(CACHE, one.dist)] as const,
        ),
    );
    const folderOf = (one: PublishedVersion): string =>
        required(unpacked.get(one), `${one.name}@${one.version}`);

    const imports = relevant.flatMap((one) =>
        checkedImports(
            one,
            importsIn(`${one.name}@${one.version}`, folderOf(one)),
            next,
        ),
    );

    assertChecked(relevant.length, imports.length);

    const accepted = JSON.parse(
        readFileSync(ACCEPTED, "utf8"),
    ) as AcceptedBreak[];
    const breaks = findBreaks(imports, folders);
    const { unaccepted, stale } = judgeBreaks(breaks, accepted);
    const manifests = workspacePackages(ROOT);

    stampVersions(folders, next);

    const { errors, unverifiable } = declarationErrors(
        new Map(
            [...install].map(([path, one]) => [
                path,
                one ? folderOf(one) : required(folders.get(path), path),
            ]),
        ),
        roots,
        (modules) => {
            for (const pkg of manifests) {
                linkDependencies(pkg, modules);
            }

            assertLinked(
                manifests.map(({ manifest }) => manifest),
                modules,
            );
        },
    );

    for (const line of unreadImports(imports)) {
        console.log(`UNVERIFIABLE ${line}: its names cannot be read`);
    }

    for (const line of unverifiable) {
        console.log(
            `UNVERIFIABLE ${line}: the workspace no longer has it, or has it in a version that the published range refuses`,
        );
    }

    for (const one of unaccepted) {
        console.log(breakLine(one));
    }

    for (const { package: name, entry, name: symbol } of stale) {
        console.log(
            `STALE ${name} (${entry}) ${symbol ?? "the whole entry"}: no published import needs it; ` +
                "remove it from scripts/published-breaks.json.",
        );
    }

    for (const error of errors) {
        console.log(`DECLARATION ${error}`);
    }

    console.log(
        `published:check: ${relevant.length} relevant of ${published.length} published versions, ` +
            `${imports.length} imports, ${breaks.length - unaccepted.length} accepted breaks, ` +
            `${unaccepted.length} unaccepted, ${stale.length} stale, ${errors.length} declaration errors`,
    );

    return exitCode(unaccepted, stale, errors);
}

/**
 * Runs the check.
 *
 * @param argv - The arguments after the script path.
 * @returns The exit code: 0 when nothing breaks, 1 on a break or a failure, 2 on a usage error.
 * @example await main([]);
 */
async function main(argv: string[]): Promise<number> {
    try {
        parseArgs({ args: argv, options: {} });
    } catch {
        console.error(USAGE);

        return 2;
    }

    const dir = realpathSync(mkdtempSync(join(tmpdir(), "published-check-")));

    try {
        return await check(dir);
    } catch (error) {
        console.error(
            `published:check: ${error instanceof Error ? (error.stack ?? error.message) : String(error)}`,
        );

        return 1;
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
    process.exitCode = await main(process.argv.slice(2));
}
