/**
 * Builds each package README from the VitePress pages listed in its `tolki.docs` field.
 * Usage: `ts-node scripts/readme-build.ts [--filter @tolki/<pkg>]`
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { parseHeadings } from "./docs-markdown.ts";
import { workspacePackages } from "./lib/workspace.ts";

/** Absolute path to the monorepo root (one level above scripts/). */
const MONOREPO_ROOT = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "..",
);

const SENTINEL_START = "<!-- AUTO-GENERATED-DOCS:START -->";
const SENTINEL_END = "<!-- AUTO-GENERATED-DOCS:END -->";

/** Canonical base URL for the published VitePress docs site. */
const SITE_BASE = "https://tolki.abe.dev";

interface PackageInfo {
    name: string;
    dirName: string;
    packageJsonPath: string;
    readmePath: string;
    docFiles: string[];
}

/**
 * Increase markdown heading levels by one, leaving fenced code blocks untouched.
 *
 * @param content - Markdown content to adjust.
 * @returns Markdown content with headings shifted down one level.
 */
export function increaseHeadingLevels(content: string): string {
    let inCodeFence = false;

    return content
        .split(/\r?\n/)
        .map((line) => {
            if (/^ {0,3}```/.test(line)) {
                inCodeFence = !inCodeFence;
                return line;
            }

            if (inCodeFence) {
                return line;
            }

            return line.replace(
                /^( {0,3})(#{1,6})([ \t]+.*)$/u,
                (_match, indent: string, hashes: string, rest: string) => {
                    if (hashes.length >= 6) {
                        return `${indent}######${rest}`;
                    }

                    return `${indent}${"#".repeat(hashes.length + 1)}${rest}`;
                },
            );
        })
        .join("\n");
}

interface GroupFence {
    title: string | null;
    start: number;
    end: number;
}

interface CodeGroup {
    start: number;
    end: number;
    fences: GroupFence[];
}

/**
 * Locate each `::: code-group` and the fenced blocks inside it.
 *
 * @param lines - The page split into lines.
 * @returns Groups with zero-based, inclusive line ranges in document order,
 *   and the indexes of every line that belongs to a fence.
 */
function scanCodeGroups(lines: string[]): {
    groups: CodeGroup[];
    fencedLines: Set<number>;
} {
    const groups: CodeGroup[] = [];
    const fencedLines = new Set<number>();
    let current: CodeGroup | null = null;
    let open: { marker: string; start: number; title: string | null } | null =
        null;

    for (const [index, raw] of lines.entries()) {
        const line = raw.endsWith("\r") ? raw.slice(0, -1) : raw;
        const trimmed = line.trim();

        if (open !== null) {
            fencedLines.add(index);

            if (
                trimmed.length >= open.marker.length &&
                trimmed === open.marker[0]?.repeat(trimmed.length)
            ) {
                current?.fences.push({
                    title: open.title,
                    start: open.start,
                    end: index,
                });
                open = null;
            }

            continue;
        }

        const fence = /^ {0,3}(`{3,}|~{3,})\s*(.*)$/.exec(line);

        if (fence !== null) {
            fencedLines.add(index);
            open = {
                marker: fence[1] as string,
                start: index,
                title: /\[([^\]]*)\]/.exec(fence[2] as string)?.[1] ?? null,
            };
        } else if (/^:::\s*code-group\b/.test(trimmed)) {
            current = { start: index, end: lines.length - 1, fences: [] };
            groups.push(current);
        } else if (trimmed === ":::" && current !== null) {
            current.end = index;
            current = null;
        }
    }

    return { groups, fencedLines };
}

/**
 * Narrow a shared docs page to one package's own code-group tabs.
 *
 * @param content - Raw VitePress markdown content.
 * @param packageName - The package whose tab to keep, e.g. "@tolki/arr".
 * @returns The content for that package, or `content` itself when the page has no variant group.
 */
export function filterPackageVariants(
    content: string,
    packageName: string,
): string {
    const lines = content.split("\n");
    const { groups, fencedLines } = scanCodeGroups(lines);
    // A variant group titles every fence `@tolki/<pkg>`; other groups stay as written.
    const variantGroups = groups.filter((candidate) => {
        const titles = candidate.fences.flatMap((fence) =>
            fence.title === null ? [] : [fence.title],
        );

        return (
            titles.length > 0 &&
            titles.every((title) => title.startsWith("@tolki/"))
        );
    });

    if (variantGroups.length === 0) {
        return content;
    }

    // Slugs and section ends come from the unfiltered page so `-1` suffixes stay right.
    const headings = parseHeadings(content);
    const removed = new Set<number>();
    const droppedSlugs = new Set<string>();

    for (const variantGroup of variantGroups) {
        const keeps = variantGroup.fences.some(
            (fence) => fence.title === packageName,
        );

        if (keeps) {
            for (const fence of variantGroup.fences) {
                if (fence.title !== null && fence.title !== packageName) {
                    for (let at = fence.start; at <= fence.end; at++) {
                        removed.add(at);
                    }
                }
            }

            continue;
        }

        // No matching tab: drop the whole section, and the in-page links to it.
        const heading = headings
            .filter((candidate) => candidate.line - 1 < variantGroup.start)
            .at(-1);

        if (heading === undefined) {
            for (let at = variantGroup.start; at <= variantGroup.end; at++) {
                removed.add(at);
            }

            continue;
        }

        const next = headings.find(
            (candidate) =>
                candidate.line - 1 > variantGroup.start &&
                candidate.level <= heading.level,
        );
        const sectionEnd = next === undefined ? lines.length : next.line - 1;

        for (let at = heading.line - 1; at < sectionEnd; at++) {
            removed.add(at);
        }

        droppedSlugs.add(heading.slug);
    }

    const kept: string[] = [];

    for (const [index, line] of lines.entries()) {
        if (removed.has(index)) {
            continue;
        }

        kept.push(
            fencedLines.has(index) || droppedSlugs.size === 0
                ? line
                : removeDroppedLinks(line, droppedSlugs),
        );
    }

    return kept.join("\n");
}

/**
 * Remove `[text](#slug)` links to dropped sections, plus one adjacent space.
 *
 * @param line - A line outside any fence.
 * @param slugs - Anchors of the removed sections.
 * @returns The line without those links.
 */
function removeDroppedLinks(line: string, slugs: Set<string>): string {
    let result = "";
    let cursor = 0;

    for (const link of line.matchAll(/\[[^\]]*\]\(#([^)\s]*)\)/g)) {
        const slug = link[1] as string;
        const start = link.index;
        let end = start + link[0].length;

        if (!slugs.has(slug) || start < cursor) {
            continue;
        }

        let from = start;

        if (line[end] === " ") {
            end++;
        } else if (from > cursor && line[from - 1] === " ") {
            from--;
        }

        result += line.slice(cursor, from);
        cursor = end;
    }

    return result + line.slice(cursor);
}

/**
 * Rewrite relative markdown doc links to absolute docs-site URLs.
 *
 * @param content - Markdown content to rewrite.
 * @param docDir - Directory of the source doc file, relative to docs/vitepress/.
 * @returns Markdown content with `./*.md` and `../<dir>/*.md` links rewritten.
 */
export function rewriteRelativeDocLinks(
    content: string,
    docDir: string,
): string {
    return content
        .replace(
            /\]\(\.\/([^)#]+)\.md(#[^)]*)?\)/g,
            (_match, slug: string, fragment: string | undefined) =>
                `](${SITE_BASE}/${docDir}/${slug}.html${fragment ?? ""})`,
        )
        .replace(
            /\]\(\.\.\/((?!\.\.\/)[^)#/]+)\/((?:(?!\.\.\/)[^)#])+)\.md(#[^)]*)?\)/g,
            (_match, dir: string, slug: string, fragment: string | undefined) =>
                `](${SITE_BASE}/${dir}/${slug}.html${fragment ?? ""})`,
        );
}

/**
 * Apply a transform to each run of lines outside fenced code, leaving every fence as written.
 *
 * @param content - Markdown content.
 * @param transform - The change to make to one unfenced run, which keeps its line breaks.
 * @returns The content with each unfenced run transformed.
 */
function mapUnfenced(
    content: string,
    transform: (text: string) => string,
): string {
    let result = "";
    let run = "";
    let fence: { char: string; length: number } | null = null;

    for (const line of content.split(/(?<=\n)/)) {
        const marker = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(
            line.replace(/\n$/, ""),
        );

        if (fence === null) {
            if (marker === null) {
                run += line;

                continue;
            }

            result += transform(run);
            run = "";
            fence = {
                char: marker[1]?.[0] as string,
                length: marker[1]?.length as number,
            };
        } else if (
            marker !== null &&
            marker[1]?.[0] === fence.char &&
            (marker[1]?.length ?? 0) >= fence.length &&
            (marker[2] ?? "").trim() === ""
        ) {
            fence = null;
        }

        result += line;
    }

    return result + transform(run);
}

/**
 * Remove Vue script blocks and self-closing components such as `<Badge />` from prose.
 *
 * @param content - Markdown content to clean.
 * @returns Content without Vue blocks or components; fenced code and inline code spans are left alone.
 */
function stripComponents(content: string): string {
    return mapUnfenced(content, (text) => {
        return (
            text
                // Only a block that starts a line is a Vue script; the same text in prose or inline code is content.
                .replace(/^<script setup>[\s\S]*?<\/script>/gm, "")
                // Standalone component tags, single-line or multi-line, such as <FnTry ... />.
                .replace(/^<[A-Z][a-zA-Z]*[\s\S]*?\/>\n?/gm, "")
                .split("\n")
                .map((line) => {
                    // Four or more spaces of indent is an indented code block.
                    if (line.startsWith("    ")) {
                        return line;
                    }

                    // Odd indexes are inline code spans, which stay as written.
                    return line
                        .split(/(`[^`]*`)/)
                        .map((part, index) =>
                            index % 2 === 1 ? part : removeComponentTags(part),
                        )
                        .join("");
                })
                .join("\n")
        );
    });
}

/**
 * Remove self-closing component tags from one text span, trimming the space before each.
 *
 * @param text - A span of prose that holds no inline code.
 * @returns The span without component tags.
 */
function removeComponentTags(text: string): string {
    let result = "";
    let last = 0;

    for (const match of text.matchAll(/<[A-Z][a-zA-Z]*(?:\s[^<>]*)?\/>/g)) {
        result += text.slice(last, match.index).trimEnd();
        last = match.index + match[0].length;
    }

    return result + text.slice(last);
}

/**
 * Strip VitePress-specific syntax from markdown content.
 *
 * @param content - Raw VitePress markdown content.
 * @param docDir - Directory of the source doc file; omit to leave relative doc links untouched.
 * @returns Cleaned markdown suitable for GitHub/npm README rendering.
 */
export function stripVitepressSyntax(content: string, docDir?: string): string {
    let result = content;

    result = result.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "");

    // Rewrite relative doc links before anything else touches the text.
    if (docDir) {
        result = rewriteRelativeDocLinks(result, docDir);
    }

    // Remove ::: code-group and closing ::: lines (keep inner content)
    result = result.replace(/^:::.*$/gm, "");

    // Remove HTML div wrappers (common in VitePress docs)
    result = result.replace(/^<\/?div[^>]*>$/gm, "");

    result = stripComponents(result);

    // Nest imported docs under the package README heading hierarchy.
    result = increaseHeadingLevels(result);

    // Collapse 3+ consecutive blank lines into 2
    result = result.replace(/\n{3,}/g, "\n\n");

    return result.trim();
}

/**
 * Discover packages that have a `tolki.docs` configuration.
 *
 * @param filterName - Optional package name to filter (e.g. "@tolki/enum").
 * @returns Array of package info objects with doc file lists.
 */
export function discoverPackages(filterName?: string): PackageInfo[] {
    const packages: PackageInfo[] = [];

    for (const { dirName, dir, name, manifest } of workspacePackages(
        MONOREPO_ROOT,
    )) {
        if (filterName && name !== filterName) {
            continue;
        }

        const docFiles: string[] | undefined = manifest.tolki?.docs;

        if (!docFiles || docFiles.length === 0) {
            continue;
        }

        packages.push({
            name,
            dirName,
            packageJsonPath: path.join(dir, "package.json"),
            readmePath: path.join(dir, "README.md"),
            docFiles,
        });
    }

    return packages;
}

/**
 * Turns heading text into the anchor GitHub and npm give it, which drops punctuation instead of hyphenating it.
 *
 * @param text - The heading text, without Markdown or HTML.
 * @returns The anchor slug, before any `-N` duplicate suffix.
 */
export function githubSlug(text: string): string {
    return text
        .toLowerCase()
        .trim()
        .replace(/[^\p{L}\p{N}\p{M} _-]/gu, "")
        .replace(/ /g, "-");
}

/**
 * Gives each heading the anchor GitHub and npm give it, numbering past the anchors already taken.
 *
 * @param markdown - Markdown whose headings to slug.
 * @param used - Anchors taken earlier in the README; each new one is added to it.
 * @returns Each heading's VitePress slug mapped to its GitHub anchor.
 */
function claimGitHubSlugs(
    markdown: string,
    used: Set<string>,
): Map<string, string> {
    const slugs = new Map<string, string>();

    for (const heading of parseHeadings(markdown)) {
        const base = githubSlug(heading.text);
        let slug = base;

        for (let count = 1; used.has(slug); count++) {
            slug = `${base}-${count}`;
        }

        used.add(slug);
        slugs.set(heading.slug, slug);
    }

    return slugs;
}

/**
 * Rewrite in-page `](#slug)` links from VitePress slugs to GitHub's, so they scroll on GitHub and npm.
 *
 * @param content - Markdown with VitePress anchors.
 * @param used - Anchors taken earlier in the README; the page's own are added to it.
 * @returns The content with each matching in-page link pointing at the GitHub slug.
 */
export function rewriteAnchorsForGitHub(
    content: string,
    used: Set<string> = new Set(),
): string {
    const slugs = claimGitHubSlugs(content, used);
    let marker: string | null = null;

    return content
        .split("\n")
        .map((line) => {
            const fence = /^ {0,3}(`{3,}|~{3,})/.exec(line);

            if (marker !== null) {
                const trimmed = line.trim();

                if (
                    fence !== null &&
                    trimmed === marker[0]?.repeat(trimmed.length) &&
                    trimmed.length >= marker.length
                ) {
                    marker = null;
                }

                return line;
            }

            if (fence !== null) {
                marker = fence[1] as string;

                return line;
            }

            return line.replace(/\]\(#([^)\s]+)\)/g, (match, slug: string) => {
                const target = slugs.get(slug);

                return target === undefined ? match : `](#${target})`;
            });
        })
        .join("\n");
}

/**
 * Assemble documentation content from VitePress files.
 *
 * @param docFiles - Array of doc file paths relative to docs/vitepress/.
 * @param packageName - Package whose code-group tabs to keep. Omit to keep
 *   every tab.
 * @param docsRoot - Directory the doc files resolve against. Defaults to
 *   docs/vitepress/.
 * @param used - Anchors the README takes before these pages; the pages' own are added to it.
 * @returns Assembled and cleaned markdown content.
 */
export function assembleDocsContent(
    docFiles: string[],
    packageName?: string,
    docsRoot?: string,
    used: Set<string> = new Set(),
): string {
    const docsDir = docsRoot ?? path.join(MONOREPO_ROOT, "docs", "vitepress");
    const sections: string[] = [];

    for (const docFile of docFiles) {
        const filePath = path.join(docsDir, docFile);

        if (!fs.existsSync(filePath)) {
            console.error(`  ❌ Doc file not found: ${docFile}`);
            continue;
        }

        const source = fs.readFileSync(filePath, "utf-8");
        // Must run before stripping, while the `:::` lines still mark groups.
        const raw = packageName
            ? filterPackageVariants(source, packageName)
            : source;
        const docDir = docFile.includes("/")
            ? docFile.slice(0, docFile.lastIndexOf("/"))
            : "";
        // GitHub numbers a repeated heading across the whole README, so the pages share one set of anchors.
        const cleaned = stripVitepressSyntax(
            rewriteAnchorsForGitHub(raw, used),
            docDir,
        );

        if (cleaned.length > 0) {
            sections.push(cleaned);
        }
    }

    return sections.join("\n\n");
}

/**
 * Build the README for a single package.
 *
 * Reads the existing README, finds the sentinel markers, and replaces
 * the content between them with freshly assembled documentation.
 *
 * @param pkg - The package info to build the README for.
 * @returns true if successful, false if an error occurred.
 */
export function buildReadme(pkg: PackageInfo): boolean {
    console.log(`\n📦 ${pkg.name}`);

    if (!fs.existsSync(pkg.readmePath)) {
        console.error(`  ❌ README.md not found: ${pkg.readmePath}`);
        return false;
    }

    const readme = fs.readFileSync(pkg.readmePath, "utf-8");
    const startIndex = readme.indexOf(SENTINEL_START);

    let manualContent: string;
    if (startIndex === -1) {
        // No sentinel found — append at the end
        manualContent = readme.trimEnd();
        console.log(`  ⚠️  No sentinel found — appending at end of README`);
    } else {
        // Keep everything before the sentinel
        manualContent = readme.slice(0, startIndex).trimEnd();
    }

    const used = new Set<string>();

    claimGitHubSlugs(manualContent, used);

    const docsContent = assembleDocsContent(
        pkg.docFiles,
        pkg.name,
        undefined,
        used,
    );

    if (docsContent.length === 0) {
        console.error(`  ❌ No documentation content assembled`);
        return false;
    }

    const assembled = [
        manualContent,
        "",
        SENTINEL_START,
        "",
        docsContent,
        "",
        SENTINEL_END,
        "",
    ].join("\n");

    fs.writeFileSync(pkg.readmePath, assembled, "utf-8");
    console.log(
        `  ✅ README.md updated (${pkg.docFiles.length} doc file${pkg.docFiles.length === 1 ? "" : "s"} assembled)`,
    );

    return true;
}

/**
 * Parses the CLI flags.
 *
 * @param argv - The arguments after the script path.
 * @returns The flags, or `null` for an unknown flag or one with no value.
 */
export function parseReadmeArgs(
    argv: readonly string[],
): { filter?: string } | null {
    try {
        const { values } = parseArgs({
            args: [...argv],
            options: { filter: { type: "string" } },
            strict: true,
        });

        if (values.filter?.startsWith("--")) {
            return null;
        }

        return values.filter === undefined ? {} : { filter: values.filter };
    } catch {
        return null;
    }
}

/**
 * Main entry point for the README build script.
 */
export function main(): void {
    console.log("📝 Building package READMEs from VitePress docs...");

    const args = parseReadmeArgs(process.argv.slice(2));

    if (args === null) {
        console.error("usage: readme-build [--filter <package name>]");
        process.exit(1);
    }

    const filterName = args.filter;

    if (filterName) {
        console.log(`  Filtering to: ${filterName}`);
    }

    try {
        const packages = discoverPackages(filterName);

        if (packages.length === 0) {
            console.log('\nNo packages found with "tolki.docs" configuration.');

            if (filterName) {
                console.log(
                    `  Make sure ${filterName} has a "tolki.docs" field in its package.json.`,
                );
            }

            return;
        }

        console.log(
            `\nFound ${packages.length} package${packages.length === 1 ? "" : "s"} with docs config:`,
        );

        for (const pkg of packages) {
            console.log(`  📄 ${pkg.name} (${pkg.docFiles.length} files)`);
        }

        let successCount = 0;
        let errorCount = 0;

        for (const pkg of packages) {
            if (buildReadme(pkg)) {
                successCount++;
            } else {
                errorCount++;
            }
        }

        console.log(`\n${"═".repeat(50)}`);
        console.log(`Summary:`);
        console.log(`  ✅ Updated: ${successCount}`);

        if (errorCount > 0) {
            console.log(`  ❌ Errors: ${errorCount}`);
        }

        console.log("═".repeat(50));

        if (errorCount > 0) {
            process.exit(1);
        }
    } catch (error) {
        console.error(
            `\n❌ Fatal error: ${error instanceof Error ? error.message : String(error)}`,
        );
        process.exit(1);
    }
}

// Export for use in other modules
export { SENTINEL_END, SENTINEL_START };

// Run when invoked directly
if (import.meta.url === `file://${process.argv[1]}`) {
    main();
}
