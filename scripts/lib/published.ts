/**
 * Reads what published `@tolki/*` versions import and tells whether the next release still has it.
 * Every downloaded file is only ever parsed, never imported or run.
 */
import {
    cpSync,
    existsSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    realpathSync,
    rmSync,
    statSync,
    writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";

import { getReleasePlan } from "@changesets/get-release-plan";
import semver from "semver";
import ts from "typescript";

import { exportEntries } from "./manifest.ts";
import type { PackageJson } from "./workspace.ts";
import { isPublished, workspacePackages } from "./workspace.ts";

const SCANNED_FILE = /\.([cm]?js|d\.[cm]?ts)$/;
const DECLARATION_FILE = /\.d\.[cm]?ts$/;
const EMPTY = "published:check found nothing to check";
// The compiler's codes for a module, or its types, that it cannot find.
const MISSING_MODULE = [2307, 2882, 7016];
const exportCache = new Map<string, Set<string>>();

export { fetchWithRetries } from "./registry.ts";

/** One name, or one whole entry when `name` is null, that a published version imports from another @tolki package. */
export interface PublishedImport {
    importer: string;
    package: string;
    entry: string;
    name: string | null;
    /** Set when a declaration file makes the import, so the next declarations must answer it. */
    types?: boolean;
    /** Set when the names taken cannot be read, so only the entry is checked. */
    unread?: true;
}

/** One version of a package as the registry lists it. */
export interface PublishedVersion {
    name: string;
    version: string;
    deps: Record<string, string>;
    dist: { integrity: string; tarball: string };
    latest: boolean;
}

export interface Break {
    package: string;
    entry: string;
    name: string | null;
    importers: string[];
}

export interface DeclarationReport {
    errors: string[];
    /**
     * One line per file and third-party module that the workspace no longer has, or has in a version that the
     * published range refuses, so its types cannot be compiled.
     */
    unverifiable: string[];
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
 * Writes its next version into each packed package, so TypeScript does not read it as an older copy of that version.
 *
 * @param folders - Package name to its packed folder, a throwaway copy.
 * @param next - Package name to next version.
 * @throws When a `package.json` cannot be read or written.
 * @example stampVersions(new Map([["@tolki/types", "/tmp/x/types"]]), await nextVersions("/repo"));
 */
export function stampVersions(
    folders: ReadonlyMap<string, string>,
    next: ReadonlyMap<string, string>,
): void {
    for (const [name, folder] of folders) {
        const version = next.get(name);

        if (version === undefined) {
            continue;
        }

        const path = join(folder, "package.json");
        const manifest = JSON.parse(readFileSync(path, "utf8")) as PackageJson;

        writeFileSync(path, JSON.stringify({ ...manifest, version }));
    }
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
 * A checker over one parsed file alone, which tells which declaration a name in it means.
 *
 * @param source - The parsed file.
 * @returns The checker.
 * @example checkerOf(sourceFile).getSymbolAtLocation(identifier);
 */
function checkerOf(source: ts.SourceFile): ts.TypeChecker {
    const host = ts.createCompilerHost({});

    return ts
        .createProgram(
            [source.fileName],
            { noLib: true, noResolve: true, types: [] },
            {
                ...host,
                getSourceFile: (name) =>
                    name === source.fileName ? source : undefined,
            },
        )
        .getTypeChecker();
}

/**
 * The declaration an identifier reads, also where its own symbol is that of a property or an export.
 *
 * @param checker - The file's checker.
 * @param node - The identifier.
 * @returns The symbol, or undefined when nothing declares the name.
 * @example symbolRead(checkerOf(sourceFile), identifier);
 */
function symbolRead(
    checker: ts.TypeChecker,
    node: ts.Identifier,
): ts.Symbol | undefined {
    const { parent } = node;

    if (ts.isShorthandPropertyAssignment(parent)) {
        return checker.getShorthandAssignmentValueSymbol(parent);
    }

    if (ts.isExportSpecifier(parent)) {
        return checker.getExportSpecifierLocalTargetSymbol(parent);
    }

    return checker.getSymbolAtLocation(node);
}

/**
 * Every name a source reads through a namespace import, with null when the namespace is used any other way.
 *
 * @param source - The parsed file.
 * @param namespace - The name the import declares.
 * @returns The names read.
 * @example namespaceReads(sourceFile, bindings.name);
 */
function namespaceReads(
    source: ts.SourceFile,
    namespace: ts.Identifier,
): (string | null)[] {
    const names: (string | null)[] = [];
    // Minified code reuses a name in an inner scope, so the text alone does not tell the namespace.
    const checker = checkerOf(source);
    const symbol = checker.getSymbolAtLocation(namespace);

    const visit = (node: ts.Node): void => {
        if (ts.isImportDeclaration(node)) {
            return;
        }

        if (
            ts.isIdentifier(node) &&
            node.text === namespace.text &&
            symbolRead(checker, node) === symbol
        ) {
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
            } else {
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
        names.push(...namespaceReads(source, bindings.name));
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
                // No names at all means only the entry is needed; a null among them is one that cannot be read.
                ...(name === null && names.length > 0 && { unread: true }),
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
                    : // `* as ns` passes every name on; a bare `*` names none, so only its entry is needed.
                      clause
                      ? [null]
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

            add(node.argument.literal, [qualifier?.text ?? null]);
        } else if (
            ts.isCallExpression(node) &&
            node.expression.kind === ts.SyntaxKind.ImportKeyword
        ) {
            add(node.arguments[0], [null]);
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
 * The imports whose names cannot be read, once per importer and entry.
 *
 * @param imports - What published versions import.
 * @returns One line per importer, package and entry.
 * @example unreadImports(importsOf("x", 'await import("@tolki/path");'));
 */
export function unreadImports(imports: readonly PublishedImport[]): string[] {
    const lines = imports
        .filter(({ unread }) => unread)
        .map(
            ({ importer, package: name, entry }) =>
                `${importer} imports ${name} (${entry})`,
        );

    return [...new Set(lines)];
}

/**
 * The published versions that an install of the next release can reach, old ones included.
 *
 * @param published - Every published version.
 * @param next - Package name to next version.
 * @returns Those with a range that accepts a next version.
 * @example relevantVersions(published, await nextVersions("/repo"));
 */
export function relevantVersions(
    published: readonly PublishedVersion[],
    next: ReadonlyMap<string, string>,
): PublishedVersion[] {
    return published.filter(({ deps }) =>
        Object.entries(deps).some(([name, range]) => {
            const version = next.get(name);

            return version !== undefined && acceptsNext(range, version);
        }),
    );
}

/**
 * The imports of one version that the next release has to answer.
 *
 * @param one - The importing version.
 * @param imports - What its files import.
 * @param next - Package name to next version.
 * @returns Those of another package that the version would install the next release of.
 * @example checkedImports(version, importsIn("@tolki/arr@1.0.0", folder), next);
 */
export function checkedImports(
    one: PublishedVersion,
    imports: readonly PublishedImport[],
    next: ReadonlyMap<string, string>,
): PublishedImport[] {
    return imports.filter(({ package: name }) => {
        const version = next.get(name);
        const range = one.deps[name];

        // An undeclared dependency resolves to whatever is installed, so it is checked too.
        return (
            name !== one.name &&
            version !== undefined &&
            (range === undefined || acceptsNext(range, version))
        );
    });
}

/**
 * Tells whether a path is a file.
 *
 * @param path - The path.
 * @returns False for a folder or nothing.
 * @example isFile("/next/dist/index.js");
 */
function isFile(path: string): boolean {
    return statSync(path, { throwIfNoEntry: false })?.isFile() === true;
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
        // Node takes the pattern with the longest text before its `*`, then the longer key.
        const patterns = entries.toSorted(
            (first, second) =>
                second.subpath.indexOf("*") - first.subpath.indexOf("*") ||
                second.subpath.length - first.subpath.length,
        );

        match = patterns.find(({ subpath }) => {
            const [before = "", after] = subpath.split("*");

            // Node wants at least one character for the `*`, so the entry is no shorter than the pattern.
            if (
                after === undefined ||
                entry.length < subpath.length ||
                !entry.startsWith(before)
            ) {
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

    let file = join(
        packageRoot,
        target.replaceAll("*", () => star),
    );

    // TypeScript reads a `.js` target's declarations from its sibling.
    if (types) {
        const sibling = file.replace(/\.js$/, ".d.ts");

        file = isFile(sibling) ? sibling : file;
    }

    return isFile(file) ? file : null;
}

/**
 * The names a module file exports, re-exports included.
 *
 * @param file - The module file.
 * @param types - Whether to read declarations; otherwise a specifier names a JavaScript file.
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
                const [scope, short = "", ...rest] = text.split("/");
                const modules = containingFile.lastIndexOf("/node_modules/");

                // TypeScript would answer another package with its declarations, which name types too.
                if (scope === "@tolki" && modules !== -1) {
                    const root = join(
                        containingFile.slice(0, modules),
                        "node_modules",
                        scope,
                        short,
                    );
                    const target = existsSync(root)
                        ? entryFile(root, [".", ...rest].join("/"), false)
                        : null;

                    return {
                        resolvedModule: target
                            ? {
                                  resolvedFileName: target.replaceAll(
                                      "\\",
                                      "/",
                                  ),
                                  extension: ts.Extension.Js,
                              }
                            : undefined,
                    };
                }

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

    return [...breaks]
        .sort(([first], [second]) => (first < second ? -1 : 1))
        .map(([, found]) => ({ ...found, importers: found.importers.sort() }));
}

/**
 * Splits the breaks by the accepted list.
 *
 * @param breaks - What the next release breaks.
 * @param accepted - What the owner accepted.
 * @returns The breaks nobody accepted and the accepted entries nothing needs.
 * @throws When an accepted entry gives no reason.
 * @example judgeBreaks(breaks, []);
 */
export function judgeBreaks(
    breaks: readonly Break[],
    accepted: readonly AcceptedBreak[],
): { unaccepted: Break[]; stale: AcceptedBreak[] } {
    const unexplained = accepted.find(({ reason }) => !reason?.trim());

    if (unexplained) {
        const { package: name, name: symbol } = unexplained;

        throw new Error(
            `scripts/published-breaks.json: ${name} ${symbol ?? "the whole entry"} has no reason`,
        );
    }

    const listed = new Set(accepted.map(breakKey));
    const needed = new Set(breaks.map(breakKey));

    return {
        unaccepted: breaks.filter((one) => !listed.has(breakKey(one))),
        stale: accepted.filter((one) => !needed.has(breakKey(one))),
    };
}

/**
 * The exit code of a completed run.
 *
 * @param unaccepted - The breaks nobody accepted.
 * @param stale - The accepted entries nothing needs.
 * @param errors - The declaration errors.
 * @returns 1 when any of the three holds something, else 0.
 * @example exitCode([], [], []);
 */
export function exitCode(
    unaccepted: readonly Break[],
    stale: readonly AcceptedBreak[],
    errors: readonly string[],
): number {
    return unaccepted.length + stale.length + errors.length > 0 ? 1 : 0;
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
 * The third-party modules that a `package.json` declares, as dependencies or peers, with their ranges.
 *
 * @param manifest - The `package.json`.
 * @returns Each name and range.
 * @example thirdParty({ dependencies: { ulid: "^3.0.0", "@tolki/str": "*" } }); -> [["ulid", "^3.0.0"]]
 */
function thirdParty({
    dependencies,
    peerDependencies,
}: PackageJson): [string, string][] {
    return Object.entries({ ...dependencies, ...peerDependencies }).filter(
        ([name]) => !name.startsWith("@tolki/"),
    );
}

/**
 * The `package.json` of a folder.
 *
 * @param folder - The package folder.
 * @returns The parsed manifest.
 * @throws When there is none, or it is not JSON.
 * @example manifestOf("/cache/x");
 */
function manifestOf(folder: string): PackageJson {
    return JSON.parse(
        readFileSync(join(folder, "package.json"), "utf8"),
    ) as PackageJson;
}

/**
 * Refuses a consumer that lacks a third-party module which the workspace declares.
 *
 * @param manifests - The `package.json` of each workspace package.
 * @param modules - The consumer's `node_modules`.
 * @throws When a declared module is not there.
 * @example assertLinked([{ dependencies: { ulid: "^3.0.0" } }], "/tmp/consumer/node_modules");
 */
export function assertLinked(
    manifests: readonly PackageJson[],
    modules: string,
): void {
    for (const [name] of manifests.flatMap(thirdParty)) {
        if (!existsSync(join(modules, name))) {
            throw new Error(`${name} is not installed; run pnpm install`);
        }
    }
}

/**
 * Where each package goes in the consumer that compiles the published declarations, nesting a published version
 * wherever a range refuses the one above it, as an install does.
 *
 * @param published - Every published version.
 * @param next - Package name to next version.
 * @param roots - The packages whose declarations are compiled.
 * @param nextDeclarations - The packages compiled from the next build.
 * @returns Path under `node_modules` to the published version to put there, null for the next build.
 * @throws When a compiled package, or a range it needs, has no published version.
 * @example declarationInstall(published, next, ["@tolki/arr"], ["@tolki/types"]);
 */
export function declarationInstall(
    published: readonly PublishedVersion[],
    next: ReadonlyMap<string, string>,
    roots: readonly string[],
    nextDeclarations: readonly string[],
): Map<string, PublishedVersion | null> {
    interface Placed {
        path: string;
        one: PublishedVersion | null;
    }

    const top = new Map<string, Placed>();

    for (const name of next.keys()) {
        const latest = published.find((one) => one.name === name && one.latest);

        if (nextDeclarations.includes(name)) {
            top.set(name, { path: name, one: null });
        } else if (latest) {
            top.set(name, { path: name, one: latest });
        }
    }

    const install = new Map(
        [...top].map(([name, { one }]) => [name, one] as const),
    );
    const visited = new Set<string>();
    // What each nested placement sees, the folders beside and above it, whoever visits it first.
    const views = new Map<string, ReadonlyMap<string, Placed>>();

    const visit = (
        { path, one }: Placed,
        visible: ReadonlyMap<string, Placed>,
    ): void => {
        if (!one || visited.has(path)) {
            return;
        }

        visited.add(path);

        const inner = new Map(visible);
        const below: string[] = [];

        for (const [name, range] of Object.entries(one.deps)) {
            const target = next.get(name);

            if (target === undefined) {
                continue;
            }

            const above = visible.get(name);

            if (above && acceptsNext(range, above.one?.version ?? target)) {
                below.push(name);

                continue;
            }

            const best = semver.maxSatisfying(
                published
                    .filter((other) => other.name === name)
                    .map(({ version }) => version),
                range,
            );
            const reached = published.find(
                (other) => other.name === name && other.version === best,
            );

            if (!reached) {
                throw new Error(`${name} has no published version in ${range}`);
            }

            const nested = `${path}/node_modules/${name}`;

            install.set(nested, reached);
            inner.set(name, { path: nested, one: reached });
            views.set(nested, inner);
            below.push(name);
        }

        for (const name of below) {
            const placed = inner.get(name);

            if (placed) {
                visit(placed, views.get(placed.path) ?? top);
            }
        }
    };

    for (const root of roots) {
        const placed = top.get(root);

        if (!placed) {
            throw new Error(`${root} has no published version`);
        }

        visit(placed, top);
    }

    return install;
}

/**
 * The third-party packages that an installed package declares and the consumer lacks, or holds in a version that
 * the package's range refuses, as npm would install another one for it.
 *
 * @param folder - The installed package folder.
 * @param modules - The consumer's `node_modules`.
 * @returns The declared package names.
 * @example droppedModules("/cache/x", "/tmp/consumer/node_modules");
 */
function droppedModules(folder: string, modules: string): string[] {
    return thirdParty(manifestOf(folder))
        .filter(([name, range]) => {
            const installed = join(modules, name);

            return (
                !existsSync(installed) ||
                !acceptsNext(range, manifestOf(installed).version ?? "")
            );
        })
        .map(([name]) => name);
}

/**
 * Compiles every declared entry of the root packages against the given package folders.
 *
 * @param folders - Path under `node_modules`, a package name unless nested, to the folder to install there.
 * @param roots - The packages whose entries to compile.
 * @param link - Adds third-party dependencies to the consumer's `node_modules`.
 * @returns The compiler's errors, and the imports that a dropped third-party module leaves unchecked.
 * @throws When the roots declare no entry.
 * @example declarationErrors(new Map([["@tolki/arr", "/cache/x"]]), ["@tolki/arr"]);
 */
export function declarationErrors(
    folders: ReadonlyMap<string, string>,
    roots: readonly string[],
    link: (modules: string) => void = () => {},
): DeclarationReport {
    // `.native` gives the long name of a Windows 8.3 folder, as TypeScript does for the files it resolves.
    const dir = realpathSync.native(
        mkdtempSync(join(tmpdir(), "published-decl-")),
    );

    try {
        for (const [name, folder] of folders) {
            cpSync(folder, join(dir, "node_modules", name), {
                recursive: true,
            });
        }

        link(join(dir, "node_modules"));

        const specifiers = roots.flatMap((name) => {
            const manifest = manifestOf(join(dir, "node_modules", name));

            return exportEntries(manifest)
                .filter(({ subpath, types }) => types && !subpath.includes("*"))
                .map(({ subpath }) => name + subpath.slice(1));
        });

        if (specifiers.length === 0) {
            throw new Error(EMPTY);
        }

        // Longest first, so a file of a nested older copy is not read as one of the package around it.
        const owners = [...folders]
            .sort(([first], [second]) => second.length - first.length)
            .map(([path, folder]) => ({
                prefix: `node_modules/${path}/`,
                dropped: droppedModules(folder, join(dir, "node_modules")),
            }));
        const ownerOf = (fileName: string) => {
            // `relative()` answers with backslashes on Windows.
            const file = relative(dir, fileName).replaceAll("\\", "/");

            const dropped =
                owners.find(({ prefix }) => file.startsWith(prefix))?.dropped ??
                [];

            return {
                file,
                dropped,
                // Whether a specifier names a dropped package, or a path in one.
                isDropped: (module: string) =>
                    dropped.some((declared) => {
                        // `@types/scope__name` types the module `@scope/name`.
                        const name = declared.replace(
                            /^@types\/(?:(.+)__)?/,
                            (_, scope?: string) => (scope ? `@${scope}/` : ""),
                        );

                        return module === name || module.startsWith(`${name}/`);
                    }),
            };
        };
        const consumer = join(dir, "consumer.ts");

        writeFileSync(join(dir, "package.json"), '{"type":"module"}');
        writeFileSync(
            consumer,
            // A bare import also compiles an entry that holds ambient declarations only.
            specifiers.map((specifier) => `import "${specifier}";`).join("\n"),
        );

        const options: ts.CompilerOptions = {
            module: ts.ModuleKind.NodeNext,
            moduleResolution: ts.ModuleResolutionKind.NodeNext,
            target: ts.ScriptTarget.ESNext,
            lib: ["lib.esnext.d.ts", "lib.dom.d.ts"],
            strict: true,
            noEmit: true,
            skipLibCheck: false,
            // Off, as TypeScript 5 has it, a bare import that resolves to nothing passes.
            noUncheckedSideEffectImports: true,
            types: [],
        };
        const host = ts.createCompilerHost(options);
        const cache = ts.createModuleResolutionCache(
            dir,
            (fileName) => host.getCanonicalFileName(fileName),
            options,
        );
        const unverifiable = new Set<string>();

        host.resolveModuleNameLiterals = (
            literals,
            containingFile,
            redirected,
            _options,
            source,
        ) => {
            const { file, dropped, isDropped } = ownerOf(containingFile);

            return literals.map((literal) => {
                const result = ts.resolveModuleName(
                    literal.text,
                    containingFile,
                    options,
                    host,
                    cache,
                    redirected,
                    ts.getModeForUsageLocation(source, literal, options),
                );
                const from = result.resolvedModule?.packageId?.name;

                const refused = from !== undefined && dropped.includes(from);
                const absent =
                    result.resolvedModule === undefined &&
                    isDropped(literal.text);

                // Noted here, as an augmentation of a module that does not resolve gives no error.
                if (refused || absent) {
                    unverifiable.add(`${file} imports ${literal.text}`);
                }

                return refused ? { resolvedModule: undefined } : result;
            });
        };

        const program = ts.createProgram([consumer], options, host);
        // A bare import passes over an entry of JavaScript alone. The compiler reports one that resolves to nothing.
        const errors = specifiers
            .filter((specifier) => {
                const { resolvedModule } = ts.resolveModuleName(
                    specifier,
                    consumer,
                    options,
                    host,
                    cache,
                    undefined,
                    ts.ModuleKind.ESNext,
                );

                return (
                    resolvedModule !== undefined &&
                    !DECLARATION_FILE.test(resolvedModule.resolvedFileName)
                );
            })
            .map(
                (specifier) =>
                    `consumer.ts: '${specifier}' has no declaration file`,
            );

        for (const diagnostic of ts.getPreEmitDiagnostics(program)) {
            const owner = diagnostic.file
                ? ownerOf(diagnostic.file.fileName)
                : undefined;
            const file = owner?.file ?? "tsc";
            const message = ts.flattenDiagnosticMessageText(
                diagnostic.messageText,
                " ",
            );
            const module = MISSING_MODULE.includes(diagnostic.code)
                ? /'([^']+)'/.exec(message)?.[1]
                : undefined;

            // The package that owns the file still installs what it declares: this says nothing about the next release.
            if (module !== undefined && owner?.isDropped(module)) {
                unverifiable.add(`${file} imports ${module}`);
            } else {
                errors.push(`${file}: ${message}`);
            }
        }

        return { errors, unverifiable: [...unverifiable] };
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
}
