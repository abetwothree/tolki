# Helpers Installation

The [`@tolki/support`](https://www.npmjs.com/package/@tolki/support) package is a port of Laravel's global helpers: `blank`, `filled`, `tap`, `retry`, `when` and more. They are plain functions, so they work in any JavaScript or TypeScript project. You can install it via npm, yarn, or pnpm:

::: code-group

```bash [npm]
npm install @tolki/support
```

```bash [yarn]
yarn add @tolki/support
```

```bash [pnpm]
pnpm add @tolki/support
```

:::

## Importing the Package

You can import individual functions or the whole package as a namespace. Both tree-shake the same way:

```typescript
import { blank, filled, retry, tap } from "@tolki/support";

blank("  "); // true
filled("Taylor"); // true
```

Importing the package as a namespace:

```typescript
import * as Support from "@tolki/support";

Support.blank("  "); // true
```

A namespace import that reads its members by name shakes like named imports. See [Bundling and Tree-Shaking](https://tolki.abe.dev/tree-shaking.html#namespace-imports).

Every helper has a section in the [Helpers List](https://tolki.abe.dev/support/helpers-list.html).

## How it differs from Laravel

The helpers follow Laravel's behaviour. These are the places where JavaScript makes a different choice.

- **`with` is `withValue`.** `with` is a reserved word in JavaScript, so the helper has another name. <!-- docs/php-parity/Helpers/with.json, "with-callback" -->
- **`retry` returns a `Promise`.** PHP sleeps between attempts. JavaScript waits without blocking, so you `await` the result. <!-- docs/php-parity/Helpers/retry.json, "retry-sleep-closure" -->
- **Truthiness is PHP's.** `when`, `throwIf` and `throwUnless` read their condition as PHP does, so `"0"`, `0`, `""`, `[]` and `{}` are all false. `transform` asks [filled](https://tolki.abe.dev/support/helpers-list.html#filled) instead, so `0` runs its callback and `"  "` does not. <!-- docs/php-parity/Helpers/when.json, "when-zero-string"; docs/php-parity/Helpers/throw_if.json, "throw-if-zero-string"; docs/php-parity/Helpers/transform.json, "transform-zero" -->
- **`throwIf` and `throwUnless` return nothing.** Laravel's `throw_if` and `throw_unless` return the condition. These are TypeScript assertion functions, so they return `undefined` and narrow the type instead. <!-- docs/php-parity/Helpers/throw_unless.json, "throw-unless-returns-condition" -->
- **`optional` needs a callback.** Laravel's `optional($value)` with no callback returns a proxy. JavaScript has `?.` for that, so only the callback form exists. <!-- docs/php-parity/Helpers/optional.json, "optional-zero" -->
- **You set the time zone of dates yourself.** Laravel reads it from `config/app.php`. Here, call [useTimezone](https://tolki.abe.dev/support/helpers-list.html#usetimezone) once, or dates are written in the user's own time zone.
- **`blank` and `filled` narrow the type.** Their brands show in editor hovers, so you can see what a check proved. <!-- docs/php-parity/Helpers/blank.json, "blank-nan" -->

```typescript
import { filled } from "@tolki/support";

declare const name: string | null;

if (filled(name)) {
  // The hover shows `string & Filled`: null is gone, and the brand shows the check ran.
  name;
}
```

## Bundling

A helper call whose result nothing uses drops out of your bundle, because the helpers are marked as free of side effects. Rollup, Rolldown, webpack and Rspack drop it, but esbuild keeps it unless the call is marked `/* @__PURE__ */`; see [Bundling and Tree-Shaking](https://tolki.abe.dev/tree-shaking.html). This holds even for a helper that runs a callback: `optional`, `transform`, `when`, `value` and `withValue` are marked this way, so a bundler may drop a call whose result is unused, callback included. These calls are always kept: `tap`, `retry` and `withTimezone` for the effect of their callback, `useTimezone` for the time zone that it sets, and `throwIf` and `throwUnless`, which can throw.
