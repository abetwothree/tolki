/**
 * Fails when the next release drops a name or an entry that a published `@tolki/*` version imports and still accepts,
 * or breaks the declarations of the newest published arr, obj, data and collection.
 */
import { mkdtempSync, readFileSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

import { linkDependencies, packWorkspace } from "../lib/pack.ts";
import type { AcceptedBreak, Break } from "../lib/published.ts";
import {
    acceptsNext,
    assertChecked,
    declarationErrors,
    downloadVersion,
    fetchWithRetries,
    findBreaks,
    importsIn,
    judgeBreaks,
    nextVersions,
} from "../lib/published.ts";
import { workspacePackages } from "../lib/workspace.ts";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const CACHE = join(ROOT, "node_modules/.cache/tolki-published");
const ACCEPTED = join(HERE, "../published-breaks.json");
const DECLARATION_ROOTS = [
    "@tolki/arr",
    "@tolki/obj",
    "@tolki/data",
    "@tolki/collection",
];
const NEXT_DECLARATIONS = ["@tolki/types", "@tolki/path", "@tolki/utils"];
const USAGE = "usage: published:check";

interface Manifest {
    dependencies?: Record<string, string>;
    peerDependencies?: Record<string, string>;
    dist: { integrity: string; tarball: string };
}

interface Packument {
    versions: Record<string, Manifest>;
    "dist-tags": { latest?: string };
}

interface Version {
    name: string;
    version: string;
    deps: Record<string, string>;
    dist: Manifest["dist"];
    latest: boolean;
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
async function publishedVersions(name: string): Promise<Version[]> {
    const response = await fetchWithRetries(
        `https://registry.npmjs.org/${name}`,
        (url, init) =>
            fetch(url, {
                ...init,
                headers: { accept: "application/vnd.npm.install-v1+json" },
            }),
    );

    if (response.status === 404) {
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

    // A version no range lets the next release reach keeps the dependencies it has today.
    const relevant = published.filter(({ deps }) =>
        Object.entries(deps).some(([name, range]) => {
            const version = next.get(name);

            return version !== undefined && acceptsNext(range, version);
        }),
    );
    const newest = published.filter(
        ({ name, latest }) => latest && !NEXT_DECLARATIONS.includes(name),
    );
    const unpacked = new Map(
        await fourAtOnce(
            [...new Set([...relevant, ...newest])],
            async (one) =>
                [one, await downloadVersion(CACHE, one.dist)] as const,
        ),
    );

    const imports = relevant.flatMap((one) =>
        importsIn(
            `${one.name}@${one.version}`,
            unpacked.get(one) as string,
        ).filter(({ package: name }) => {
            const version = next.get(name);
            const range = one.deps[name];

            // An undeclared dependency resolves to whatever is installed, so it is checked too.
            return (
                name !== one.name &&
                version !== undefined &&
                (range === undefined || acceptsNext(range, version))
            );
        }),
    );

    assertChecked(relevant.length, imports.length);

    const accepted = JSON.parse(
        readFileSync(ACCEPTED, "utf8"),
    ) as AcceptedBreak[];
    const breaks = findBreaks(imports, folders);
    const { unaccepted, stale } = judgeBreaks(breaks, accepted);
    const manifests = workspacePackages(ROOT);
    const errors = declarationErrors(
        new Map([
            ...folders,
            ...newest.map(
                (one) => [one.name, unpacked.get(one) as string] as const,
            ),
        ]),
        DECLARATION_ROOTS,
        (modules) => {
            for (const pkg of manifests) {
                linkDependencies(pkg, modules);
            }
        },
    );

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

    return unaccepted.length + stale.length + errors.length > 0 ? 1 : 0;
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
