import { existsSync } from "node:fs";

import css from "@eslint/css";
import js from "@eslint/js";
import json from "@eslint/json";
// TODO: reinstall @eslint/markdown and re-enable once eslint/markdown#619 (bracketed GFM autolink crash) is fixed.
// import markdown from "@eslint/markdown";
import { defineConfig } from "eslint/config";
import oxlint from "eslint-plugin-oxlint";
import simpleImportSort from "eslint-plugin-simple-import-sort";
import globals from "globals";
import tseslint from "typescript-eslint";

const oxlintConfigFile = "./.oxlintrc.json";

export default defineConfig([
    {
        ignores: [
            ".agents/**/*",
            "**/dist/**",
            "coverage/**",
            "docs/vitepress/vitepress/dist/**",
            "docs/vitepress/.vitepress/cache/**",
            ".agents/**",
            ".claude/**",
            ".github/**",
            "docs/superpowers/**",
        ],
    },
    {
        files: ["**/*.{js,mjs,cjs,ts,mts,cts}"],
        plugins: { js },
        extends: ["js/recommended"],
        languageOptions: { globals: globals.browser },
    },
    tseslint.configs.recommended,
    {
        files: ["**/*.ts", "**/*.tsx", "**/*.mts", "**/*.cts"],
        rules: {
            "@typescript-eslint/no-explicit-any": "off",
        },
    },
    {
        files: ["**/*.json"],
        plugins: { json },
        language: "json/json",
        extends: ["json/recommended"],
    },
    {
        // PHP's own JSON_PRETTY_PRINT transcripts, left byte-for-byte as emit() wrote
        // them. Only json/no-empty-keys is disabled, not the whole ruleset, so JSON
        // parse/duplicate-key checks still catch a corrupted transcript.
        files: ["docs/php-parity/**/*.json"],
        plugins: { json },
        language: "json/json",
        rules: {
            "json/no-empty-keys": "off",
        },
    },
    {
        files: ["**/*.jsonc"],
        plugins: { json },
        language: "json/jsonc",
        extends: ["json/recommended"],
    },
    {
        files: ["**/*.json5"],
        plugins: { json },
        language: "json/json5",
        extends: ["json/recommended"],
    },
    // TODO: reinstall @eslint/markdown and re-enable once eslint/markdown#619 (bracketed GFM autolink crash) is fixed.
    // {
    //     files: ["**/*.md"],
    //     plugins: { markdown },
    //     language: "markdown/gfm",
    //     extends: ["markdown/recommended"],
    // },
    {
        files: ["**/*.css"],
        plugins: { css },
        language: "css/css",
        extends: ["css/recommended"],
    },
    {
        // VitePress theme overrides intentionally reference VitePress's own
        // CSS custom properties (--vp-c-*), which this linter can't resolve
        // since they're defined in VitePress's own bundled theme CSS rather
        // than this file, and commonly need `!important` to reliably win
        // against VitePress's default theme styles. `:has()` is safe here
        // since the docs site is only ever viewed in modern evergreen
        // browsers.
        files: ["docs/vitepress/.vitepress/theme/**/*.css"],
        rules: {
            "css/no-invalid-properties": "off",
            "css/no-important": "off",
            "css/use-baseline": "off",
        },
    },

    {
        plugins: {
            "simple-import-sort": simpleImportSort,
        },
        rules: {
            "simple-import-sort/imports": "error",
            "simple-import-sort/exports": "error",
        },
    },

    // lint:migrate deletes this file before regenerating it from this config, and the plugin throws on a missing file.
    ...(existsSync(oxlintConfigFile)
        ? await oxlint.buildFromConfigFile(oxlintConfigFile)
        : []),
]);
