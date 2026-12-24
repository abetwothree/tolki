# Published check

`pnpm run published:check` fails when the next release would break a `@tolki/*` version that is already on npm. Users who update one package keep older copies of the others, and those copies must still find what they import. It guards #211. Source of truth: [`scripts/published-check/check.ts`](../../scripts/published-check/check.ts) and [`scripts/lib/published.ts`](../../scripts/lib/published.ts).

## What it compares

The next release is the built workspace, packed as [package-check.md](./package-check.md#packing) describes. Its version numbers come from the pending changeset files. Each packed copy gets its number before the declarations are compiled, so TypeScript does not read it as an older copy that npm nests beside it.

The published side is every version on npm with a `dependencies` or `peerDependencies` range that accepts a next version, old versions included. [`registry.ts`](../../scripts/lib/registry.ts) downloads each one into `node_modules/.cache/tolki-published`, checks it against the registry's integrity hash and only reads it. Nothing downloaded is run.

Two checks compare the sides:

- **Names and entries.** Each name and entry that a published JavaScript or declaration file imports from another `@tolki/*` package must still be in the next release of that package. A package whose next version the range refuses is skipped.
- **Declarations.** The newest published version of every package is compiled against the next `types`, `path` and `utils`, which are the only ones not compiled as published. Where a range refuses the next version, a published version that the range accepts is installed, as npm would do.

## Reading a failure

| Line                                 | Meaning                                                                                                                                                                                                                                                                        |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `BREAK`                              | The next release drops a name, or a whole entry, that the listed published versions import.                                                                                                                                                                                    |
| `STALE`                              | An accepted break that no published import needs any more. Remove it from the list.                                                                                                                                                                                            |
| `DECLARATION`                        | A TypeScript error from compiling the published declarations against the next build.                                                                                                                                                                                           |
| `UNVERIFIABLE`                       | A published import that cannot be checked: its names cannot be read, or it takes a third-party module that the workspace no longer has, or has in a version that the published range refuses, whose types then become `any` and can hide a mismatch. It does not fail the run. |
| `UNPUBLISHED`                        | npm answered that it has no such package, so none of its versions is checked. It does not fail the run, but the run stops if a compiled package needs a published version of it.                                                                                               |
| `published:check: <n> relevant of …` | The summary of a completed run, passing or failing: versions, imports, accepted and unaccepted breaks, stale entries and declaration errors.                                                                                                                                   |
| `published:check: <error>`           | Any other text after the prefix is the error that stopped the run: npm cannot be reached after three tries, nothing was found to check, an accepted break has no reason, or a similar one.                                                                                     |

Exit code 0 means that nothing fails. Exit code 1 means a `BREAK`, `STALE` or `DECLARATION` line, or a run that stopped with an error. Exit code 2 is a usage error.

What to do about each:

- `BREAK`: keep the export and mark it `@deprecated`, with one line that names its replacement. Only the owner can instead [accept it](#accepting-a-break).
- `STALE`: remove the entry from `scripts/published-breaks.json`.
- `DECLARATION`: if a type changed, keep the old one as it was, mark it `@deprecated`, give a new rule a name of its own, and release. Once the newest published packages no longer use the old type, drop it and ask the owner to accept the `BREAK` for the older versions. Any other such error is in the setup or a dependency: fix the cause that it names.
- `UNVERIFIABLE`: for names that cannot be read, read that import in the published file, and check by hand that the next release still has each name it takes. For a module that the workspace no longer has, or has in a version that the published range refuses, nothing: published versions still install their own.
- `UNPUBLISHED`: nothing for a package that was never released. For any other, npm gave a wrong answer: run again.
- Summary: nothing. The lines above it say what failed.
- Any other error: fix the cause that it names and run again. When npm cannot be reached, run again later.

## Accepting a break

Only the owner accepts a break, by adding an entry to [`scripts/published-breaks.json`](../../scripts/published-breaks.json):

```json
{
  "package": "@tolki/path",
  "entry": ".",
  "name": "explodePluckPath",
  "reason": "Why the owner accepts this break."
}
```

`name` is `null` when the whole entry is dropped. An entry without a `reason` fails the check, and so does a `STALE` one. An accepted entry does not silence a `DECLARATION` error.

## What it cannot see

- A function that keeps its name and changes its behaviour.
- A method removed from a class.
- A type that keeps its name and still compiles, but gives another answer.
- `require()` and `import x = require()`. Neither is seen at all.
- `/// <reference types="@tolki/x" />` and `declare module "@tolki/x"`. Neither is seen at all.
- The names taken by a dynamic `import()`, by `const { a } = ns` on a namespace import, or through `export * as ns from "@tolki/x"`. Each is printed as `UNVERIFIABLE`, and only the entry is checked.
- The names that pass through a bare `export * from "@tolki/x"`. Only the entry is checked, and nothing is printed.
- A dynamic `import()` whose module name is not a plain string, such as a variable. It is not seen at all.

## Running

```bash
pnpm build
pnpm run published:check
```

It needs the npm registry. CI runs it in the `build-test` job of [`test.yml`](../../.github/workflows/test.yml), after `pnpm run package:check`. Both release scripts in `package.json` build and check before they publish: `ci:release`, which the release workflow runs, and the manual `release`, after `document:version`. The unit tests run in `pnpm test`: `npx vitest run --project scripts published-check`.
