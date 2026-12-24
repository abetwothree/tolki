/**
 * Reads what published `@tolki/*` versions import and tells whether the next release still has it.
 * Every downloaded file is only ever parsed, never imported or run.
 */
import { createHash } from "node:crypto";
import {
    cpSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    realpathSync,
    renameSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { gunzipSync } from "node:zlib";

import { getReleasePlan } from "@changesets/get-release-plan";
import semver from "semver";
import ts from "typescript";

import { exportEntries } from "./manifest.ts";
import type { PackageJson } from "./workspace.ts";
import { isPublished, workspacePackages } from "./workspace.ts";

const REGISTRY_HOST = "registry.npmjs.org";
const SCANNED_FILE = /\.([cm]?js|d\.[cm]?ts)$/;
const DECLARATION_FILE = /\.d\.[cm]?ts$/;
const EMPTY = "published:check found nothing to check";
const exportCache = new Map<string, Set<string>>();

/** One name, or one whole entry when `name` is null, that a published version imports from another @tolki package. */
export interface PublishedImport {
    importer: string;
    package: string;
    entry: string;
    name: string | null;
    /** Set when a declaration file makes the import, so the next declarations must answer it. */
    types?: boolean;
}

export interface Break {
    package: string;
    entry: string;
    name: string | null;
    importers: string[];
}

export interface AcceptedBreak {
    package: string;
    entry: string;
    name: string | null;
    reason: string;
}

/**
 * The version each published package has after the pending changesets are released.
 *
 * @param root - The workspace root.
 * @returns Package name to version.
 * @throws When the changesets or their config cannot be read.
 * @example await nextVersions("/repo");
 */
export async function nextVersions(root: string): Promise<Map<string, string>> {
    const versions = new Map(
        workspacePackages(root)
            .filter(isPublished)
            .map(({ name, manifest }) => [name, manifest.version ?? "0.0.0"]),
    );
    const { releases } = await getReleasePlan(root);

    for (const { name, type, newVersion } of releases) {
        if (type !== "none" && versions.has(name)) {
            versions.set(name, newVersion);
        }
    }

    return versions;
}

/**
 * Tells whether an install with this range picks up the next version.
 *
 * @param range - A published dependency range.
 * @param next - The next version.
 * @returns True when the range accepts it.
 * @example acceptsNext("^1.0.0", "1.4.0");
 */
export function acceptsNext(range: string, next: string): boolean {
    return semver.satisfies(next, range);
}

/**
 * Every name a source reads through a namespace import, with null when the namespace is used any other way.
 *
 * @param source - The parsed file.
 * @param namespace - The namespace's local name.
 * @returns The names read.
 * @example namespaceReads(sourceFile, "ns");
 */
function namespaceReads(
    source: ts.SourceFile,
    namespace: string,
): (string | null)[] {
    const names: (string | null)[] = [];

    const visit = (node: ts.Node): void => {
        if (ts.isImportDeclaration(node)) {
            return;
        }

        if (ts.isIdentifier(node) && node.text === namespace) {
            const { parent } = node;

            if (
                ts.isPropertyAccessExpression(parent) &&
                parent.expression === node
            ) {
                names.push(parent.name.text);
            } else if (ts.isQualifiedName(parent) && parent.left === node) {
                names.push(parent.right.text);
            } else if (
                ts.isElementAccessExpression(parent) &&
                parent.expression === node &&
                ts.isStringLiteralLike(parent.argumentExpression)
            ) {
                names.push(parent.argumentExpression.text);
            } else if (
                !(ts.isPropertyAccessExpression(parent) && parent.name === node)
            ) {
                names.push(null);
            }
        }

        ts.forEachChild(node, visit);
    };

    visit(source);

    return names;
}

/**
 * The names one import declaration takes from its module.
 *
 * @param node - The declaration.
 * @param source - The file that holds it.
 * @returns The names.
 * @example importedNames(node, sourceFile);
 */
function importedNames(
    node: ts.ImportDeclaration,
    source: ts.SourceFile,
): (string | null)[] {
    const names: (string | null)[] = node.importClause?.name ? ["default"] : [];
    const bindings = node.importClause?.namedBindings;

    if (bindings && ts.isNamedImports(bindings)) {
        names.push(
            ...bindings.elements.map(
                (element) => (element.propertyName ?? element.name).text,
            ),
        );
    } else if (bindings) {
        names.push(...namespaceReads(source, bindings.name.text));
    }

    return names;
}

/**
 * Every name and entry one file imports from a `@tolki` package, type-only imports included.
 *
 * @param importer - Who imports, such as `@tolki/arr@1.0.0`.
 * @param source - The file's text.
 * @returns The imports in source order.
 * @example importsOf("@tolki/arr@1.0.0", 'import { a } from "@tolki/path";');
 */
export function importsOf(importer: string, source: string): PublishedImport[] {
    const file = ts.createSourceFile(
        "published.ts",
        source,
        ts.ScriptTarget.Latest,
        true,
    );
    const found: PublishedImport[] = [];

    const add = (
        specifier: ts.Node | undefined,
        names: readonly (string | null)[],
    ): void => {
        if (
            !specifier ||
            !ts.isStringLiteralLike(specifier) ||
            !specifier.text.startsWith("@tolki/")
        ) {
            return;
        }

        const [scope, short, ...rest] = specifier.text.split("/");
        const entry = rest.length > 0 ? `./${rest.join("/")}` : ".";

        for (const name of names.length > 0 ? names : [null]) {
            found.push({
                importer,
                package: `${scope}/${short}`,
                entry,
                name,
            });
        }
    };

    const visit = (node: ts.Node): void => {
        if (ts.isImportDeclaration(node)) {
            add(node.moduleSpecifier, importedNames(node, file));
        } else if (ts.isExportDeclaration(node)) {
            const clause = node.exportClause;

            add(
                node.moduleSpecifier,
                clause && ts.isNamedExports(clause)
                    ? clause.elements.map(
                          (element) =>
                              (element.propertyName ?? element.name).text,
                      )
                    : [],
            );
        } else if (
            ts.isImportTypeNode(node) &&
            ts.isLiteralTypeNode(node.argument)
        ) {
            let qualifier = node.qualifier;

            while (qualifier && ts.isQualifiedName(qualifier)) {
                qualifier = qualifier.left;
            }

            add(node.argument.literal, qualifier ? [qualifier.text] : []);
        } else if (
            ts.isCallExpression(node) &&
            node.expression.kind === ts.SyntaxKind.ImportKeyword
        ) {
            add(node.arguments[0], []);
        }

        ts.forEachChild(node, visit);
    };

    visit(file);

    return found;
}

/**
 * Every import the code and declaration files of an unpacked version make.
 *
 * @param importer - The version, such as `@tolki/arr@1.0.0`.
 * @param folder - Its unpacked folder.
 * @returns The imports, marked `types` when a declaration file makes them.
 * @example importsIn("@tolki/arr@1.0.0", "/cache/abc");
 */
export function importsIn(importer: string, folder: string): PublishedImport[] {
    return readdirSync(folder, { recursive: true, encoding: "utf8" })
        .filter((file) => SCANNED_FILE.test(file))
        .sort()
        .flatMap((file) => {
            const found = importsOf(
                importer,
                readFileSync(join(folder, file), "utf8"),
            );

            return DECLARATION_FILE.test(file)
                ? found.map((one) => ({ ...one, types: true }))
                : found;
        });
}

/**
 * The file a package's `exports` gives an entry, following a `*` pattern.
 *
 * @param packageRoot - The unpacked package.
 * @param entry - `"."` or a subpath such as `"./keys"`.
 * @param types - Whether to take the `types` condition.
 * @returns The absolute path, or null when the package has no such entry or file.
 * @example entryFile("/next/node_modules/@tolki/utils", ".", false);
 */
function entryFile(
    packageRoot: string,
    entry: string,
    types: boolean,
): string | null {
    const manifest = JSON.parse(
        readFileSync(join(packageRoot, "package.json"), "utf8"),
    ) as PackageJson;
    const entries = exportEntries(manifest);
    let match = entries.find(({ subpath }) => subpath === entry);
    let star = "";

    if (!match) {
        match = entries.find(({ subpath }) => {
            const [before = "", after] = subpath.split("*");

            if (after === undefined || !entry.startsWith(before)) {
                return false;
            }

            star = entry.slice(before.length, entry.length - after.length);

            return entry.endsWith(after);
        });
    }

    const target = types ? match?.types : match?.target;

    if (!target) {
        return null;
    }

    let file = join(packageRoot, target.replace("*", star));

    // TypeScript reads a `.js` target's declarations from its sibling.
    if (types) {
        const sibling = file.replace(/\.js$/, ".d.ts");

        file = existsSync(sibling) ? sibling : file;
    }

    return existsSync(file) ? file : null;
}

/**
 * The names a module file exports, re-exports included.
 *
 * @param file - The module file.
 * @param types - Whether to read declarations; otherwise a relative specifier names the JavaScript file itself.
 * @returns The exported names.
 * @example moduleExports("/next/dist/index.js", false);
 */
function moduleExports(file: string, types: boolean): Set<string> {
    const key = `${types}:${file}`;
    const cached = exportCache.get(key);

    if (cached) {
        return cached;
    }

    const options: ts.CompilerOptions = {
        allowJs: true,
        noEmit: true,
        noLib: true,
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler,
        types: [],
    };
    const host = ts.createCompilerHost(options);

    if (!types) {
        host.resolveModuleNameLiterals = (literals, containingFile) =>
            literals.map(({ text }) => {
                // TypeScript compares file names with forward slashes, on Windows too.
                const sibling = resolve(
                    dirname(containingFile),
                    text,
                ).replaceAll("\\", "/");

                return text.startsWith(".") && existsSync(sibling)
                    ? {
                          resolvedModule: {
                              resolvedFileName: sibling,
                              extension: ts.Extension.Js,
                          },
                      }
                    : ts.resolveModuleName(text, containingFile, options, host);
            });
    }

    const program = ts.createProgram([file], options, host);
    const checker = program.getTypeChecker();
    const source = program.getSourceFile(file);
    const symbol = source && checker.getSymbolAtLocation(source);
    const names = new Set(
        symbol
            ? checker.getExportsOfModule(symbol).map((one) => one.getName())
            : [],
    );

    exportCache.set(key, names);

    return names;
}

/**
 * The names an entry of a package exports.
 *
 * @param packageRoot - The unpacked package.
 * @param entry - `"."` or a subpath.
 * @param types - Whether to read the declarations instead of the JavaScript.
 * @returns The names, or null when there is no such entry.
 * @example exportsOf("/next/node_modules/@tolki/utils", ".");
 */
export function exportsOf(
    packageRoot: string,
    entry: string,
    types = false,
): Set<string> | null {
    const file = entryFile(packageRoot, entry, types);

    return file === null ? null : moduleExports(file, types);
}

/**
 * A key that tells two breaks apart.
 *
 * @param one - A break or an accepted break.
 * @returns The package, entry and name.
 * @example breakKey({ package: "@tolki/path", entry: ".", name: "a" });
 */
function breakKey(one: Break | AcceptedBreak): string {
    return JSON.stringify([one.package, one.entry, one.name]);
}

/**
 * The imports the next release no longer answers.
 *
 * @param imports - What published versions import.
 * @param next - Package name to its unpacked next folder.
 * @returns One break per missing name or entry, with everyone who imports it.
 * @example findBreaks(imports, new Map([["@tolki/path", "/next/path"]]));
 */
export function findBreaks(
    imports: readonly PublishedImport[],
    next: ReadonlyMap<string, string>,
): Break[] {
    const breaks = new Map<string, Break>();

    for (const { importer, package: name, entry, ...rest } of imports) {
        const root = next.get(name);
        const names = root ? exportsOf(root, entry, rest.types) : null;

        if (names && (rest.name === null || names.has(rest.name))) {
            continue;
        }

        const found: Break = {
            package: name,
            entry,
            name: names ? rest.name : null,
            importers: [],
        };
        const known = breaks.get(breakKey(found)) ?? found;

        if (!known.importers.includes(importer)) {
            known.importers.push(importer);
        }

        breaks.set(breakKey(found), known);
    }

    return [...breaks.keys()].sort().map((key) => {
        const found = breaks.get(key) as Break;

        return { ...found, importers: found.importers.sort() };
    });
}

/**
 * Splits the breaks by the accepted list.
 *
 * @param breaks - What the next release breaks.
 * @param accepted - What the owner accepted.
 * @returns The breaks nobody accepted and the accepted entries nothing needs.
 * @example judgeBreaks(breaks, []);
 */
export function judgeBreaks(
    breaks: readonly Break[],
    accepted: readonly AcceptedBreak[],
): { unaccepted: Break[]; stale: AcceptedBreak[] } {
    const listed = new Set(accepted.map(breakKey));
    const needed = new Set(breaks.map(breakKey));

    return {
        unaccepted: breaks.filter((one) => !listed.has(breakKey(one))),
        stale: accepted.filter((one) => !needed.has(breakKey(one))),
    };
}

/**
 * Refuses a run that looked at nothing.
 *
 * @param versions - How many published versions were read.
 * @param imports - How many imports were checked.
 * @throws When either is 0.
 * @example assertChecked(130, 900);
 */
export function assertChecked(versions: number, imports: number): void {
    if (versions === 0 || imports === 0) {
        throw new Error(EMPTY);
    }
}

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
 * Unpacks a gzipped npm tarball, writing plain files only.
 *
 * @param tarball - The archive's bytes.
 * @param dir - An empty folder.
 * @throws On a link or other special entry, or a path that leaves the folder.
 * @example unpackTarball(readFileSync("a.tgz"), "/cache/x");
 */
export function unpackTarball(tarball: Buffer, dir: string): void {
    const archive = gunzipSync(tarball);
    let longName: string | undefined;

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

        if (short === "") {
            continue;
        }

        // A pax or GNU header carries the next entry's long name.
        if (type === "x") {
            longName = /\d+ path=([^\n]*)\n/.exec(data.toString("utf8"))?.[1];
        } else if (type === "L") {
            longName = tarText(data, 0, size);
        } else if (type !== "g" && type !== "5") {
            const name = longName ?? (prefix ? `${prefix}/${short}` : short);

            if (type !== "0") {
                throw new Error(`refusing the archive entry ${name}`);
            }

            const path = entryPath(dir, name);

            mkdirSync(dirname(path), { recursive: true });
            writeFileSync(path, data);
            longName = undefined;
        }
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

    if (!digest) {
        throw new Error(`no sha512 integrity for ${dist.tarball}`);
    }

    const bytes = Buffer.from(digest, "base64");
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

/**
 * Compiles every declared entry of the root packages against the given package folders.
 *
 * @param folders - Package name to the folder to install it from.
 * @param roots - The packages whose entries to compile.
 * @param link - Adds third-party dependencies to the consumer's `node_modules`.
 * @returns The compiler's errors.
 * @throws When the roots declare no entry.
 * @example declarationErrors(new Map([["@tolki/arr", "/cache/x"]]), ["@tolki/arr"]);
 */
export function declarationErrors(
    folders: ReadonlyMap<string, string>,
    roots: readonly string[],
    link: (modules: string) => void = () => {},
): string[] {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), "published-decl-")));

    try {
        for (const [name, folder] of folders) {
            cpSync(folder, join(dir, "node_modules", name), {
                recursive: true,
            });
        }

        link(join(dir, "node_modules"));

        const specifiers = roots.flatMap((name) => {
            const manifest = JSON.parse(
                readFileSync(
                    join(dir, "node_modules", name, "package.json"),
                    "utf8",
                ),
            ) as PackageJson;

            return exportEntries(manifest)
                .filter(({ subpath, types }) => types && !subpath.includes("*"))
                .map(({ subpath }) => name + subpath.slice(1));
        });

        if (specifiers.length === 0) {
            throw new Error(EMPTY);
        }

        const consumer = join(dir, "consumer.ts");

        writeFileSync(join(dir, "package.json"), '{"type":"module"}');
        writeFileSync(
            consumer,
            specifiers
                .map(
                    (specifier, index) =>
                        `import * as m${index} from "${specifier}";\nexport { m${index} };`,
                )
                .join("\n"),
        );

        const program = ts.createProgram([consumer], {
            module: ts.ModuleKind.NodeNext,
            moduleResolution: ts.ModuleResolutionKind.NodeNext,
            target: ts.ScriptTarget.ESNext,
            lib: ["lib.esnext.d.ts", "lib.dom.d.ts"],
            strict: true,
            noEmit: true,
            skipLibCheck: false,
            types: [],
        });

        return ts.getPreEmitDiagnostics(program).map((diagnostic) => {
            const file =
                diagnostic.file && relative(dir, diagnostic.file.fileName);
            const message = ts.flattenDiagnosticMessageText(
                diagnostic.messageText,
                " ",
            );

            return `${file ?? "tsc"}: ${message}`;
        });
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
}
