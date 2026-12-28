# Tolki Support Helpers List

<script setup>
import {
  blank,
  classBasename,
  e,
  filled,
  pregReplaceArray,
  withTimezone,
} from "@tolki/support";

// The playground takes the pattern as text, since a RegExp can't be typed into a field.
const pregReplaceArrayDemo = (pattern, replacements, subject) =>
  pregReplaceArray(new RegExp(pattern), replacements, subject);

// withTimezone takes a callback, so the playground writes one fixed date in the chosen zone.
const withTimezoneDemo = (timezone) =>
  withTimezone(timezone, () => e(new Date("2026-01-01T00:00:00Z")));
</script>

## Helpers List

These are the helpers that can be used independently as single functions.

<div class="collection-method-list" markdown="1">

[blank](#blank) [classBasename](#classbasename) [defaultTimezone](#defaulttimezone) [e](#e) [filled](#filled) [optional](#optional) [pregReplaceArray](#pregreplacearray) [retry](#retry) [tap](#tap) [throwIf](#throwif) [throwUnless](#throwunless) [transform](#transform) [useTimezone](#usetimezone) [value](#value) [when](#when) [withTimezone](#withtimezone) [withValue](#withvalue)

</div>

## Helpers Details

`when`, `throwIf` and `throwUnless` read their condition as PHP does: `"0"`, `0`, `""`, `null`, `[]` and `{}` are false, and `"00"` and `NaN` are true.

### blank

Determine if the given value is "blank". `null`, `undefined`, a string that PHP's `trim()` empties (spaces, tabs, `\n`, `\r`, `\0`, `\v` and `\f`, but not a non-breaking space), an empty array, plain object, `Map`, `Set` or `Collection`, and a `Stringable` that trims to nothing are blank. Numbers and booleans never are, so `0` and `false` are not blank.

Laravel: [`blank()`](https://laravel.com/docs/helpers#method-blank) <!-- docs/php-parity/Helpers/blank.json, "blank-zero-string", "blank-nan", "blank-empty-collection", "blank-blank-stringable" -->

```js
import { blank } from "@tolki/support";

blank("  ");
// => true

blank([]);
// => true

blank(0);
// => false

blank("0");
// => false

blank(null);
// => true
```

<FnTry
  label="blank"
  :fn="blank"
  :args="[{ name: 'value', type: 'json', default: '  ' }]"
/>

### classBasename

Get the class "basename" of the given object or class. A class name is read as PHP's `basename()` reads it: the last segment after `\` or `/`. An object is named by its constructor.

```js
import { classBasename } from "@tolki/support";

classBasename("App\\Models\\User");
// => "User"

classBasename("App\\Models\\User\\");
// => "User"

class Counter {}

classBasename(new Counter());
// => "Counter"

classBasename(Counter);
// => "Counter"
```

<!-- docs/php-parity/Helpers/class_basename.json, "class-basename-trailing-backslash", "class-basename-namespaced-object" -->

<FnTry
  label="classBasename"
  :fn="classBasename"
  :args="[{ name: 'value', type: 'string', default: 'App\\Models\\User' }]"
/>

### defaultTimezone

Get the time zone that dates are written in. It is the one that you set with [useTimezone](#usetimezone), or else the one of the machine that runs the code, which is the user's own in a browser.

```js
import { defaultTimezone, withTimezone } from "@tolki/support";

defaultTimezone();
// e.g. "Europe/Madrid"

withTimezone("America/New_York", () => defaultTimezone());
// => "America/New_York"
```

### e

Encode the HTML special characters of a value: `&`, `<`, `>`, `"` and `'`. `null` and `undefined` give `""`. A number is turned into text as PHP does, so `1e25` is `"1.0E+25"`. Any object with a `toHtml()` method is returned as that HTML, unescaped, and an enum case is read as its value. A value with `resolveDisplayableValue()` is resolved up to twice, as PHP does.

With `doubleEncode` set to `false`, an entity that PHP knows stays as it is, and one it does not know is escaped.

<!-- docs/php-parity/Helpers/e.json, "e-float-large", "e-deferring-nested", "e-no-double-encode-entities", "e-int-enum" -->

```js
import { e } from "@tolki/support";

e("<b>Tom & Jerry</b>");
// => "&lt;b&gt;Tom &amp; Jerry&lt;/b&gt;"

e("&amp;");
// => "&amp;amp;"

e("&amp;", false);
// => "&amp;"

e("&foo;", false);
// => "&amp;foo;"

e(1e25);
// => "1.0E+25"

e(null);
// => ""
```

<FnTry
  label="e"
  :fn="e"
  :args="[
    { name: 'value', type: 'string', default: '<b>Tom & Jerry</b>' },
    { name: 'doubleEncode', type: 'boolean', default: true },
  ]"
/>

### filled

Determine if the given value is "filled". It is the opposite of [blank](#blank).

Laravel: [`filled()`](https://laravel.com/docs/helpers#method-filled) <!-- docs/php-parity/Helpers/filled.json, "filled-zero", "filled-spaces" -->

```js
import { filled } from "@tolki/support";

filled("Taylor");
// => true

filled("  ");
// => false

filled(0);
// => true

filled([]);
// => false
```

<FnTry
  label="filled"
  :fn="filled"
  :args="[{ name: 'value', type: 'json', default: 'Taylor' }]"
/>

### optional

Run the callback with the value, unless the value is `null` or `undefined`, and return its result. A null value gives `null`. A value that is `0`, `false` or `""` still runs the callback.

Only the callback form of Laravel's helper exists. Use `?.` where Laravel calls `optional($value)->method()`.

Laravel: [`optional()`](https://laravel.com/docs/helpers#method-optional) <!-- docs/php-parity/Helpers/optional.json, "optional-null", "optional-zero" -->

```js
import { optional } from "@tolki/support";

optional(10, (n) => n * 2);
// => 20

optional(0, (n) => n + 1);
// => 1

optional(null, (n) => n * 2);
// => null
```

### pregReplaceArray

Replace each match of a pattern with the next value of an array, in order. A match past the last value becomes `""`. Values are turned into text as PHP does, except that a class becomes its source code, where PHP writes its name, which a minifier changes. A callback or another function in the list throws when a match takes it. A replacement is used as written, so `$&` and `$1` are not expanded. A hole in a sparse array is skipped. After an empty match, PCRE retries a non-empty match at the same place, while JavaScript moves on, so a pattern that can match empty may replace differently.

The pattern's flags are kept, and `g` is added. A sticky `y` pattern stops at the first gap between matches.

<!-- docs/php-parity/Helpers/preg_replace_array.json, "preg-replace-array-more-replacements", "preg-replace-array-sparse-keys", "preg-replace-array-dollar-sequences"; docs/php-parity/Helpers/preg_replace_array-class-name.json, "preg-replace-array-class-name", "preg-replace-array-closure" -->

```js
import { pregReplaceArray } from "@tolki/support";

pregReplaceArray(/:\w+/, ["8:30", "9:00"], ":start to :end");
// => "8:30 to 9:00"

pregReplaceArray(/%s/, ["a"], "%s %s");
// => "a "

pregReplaceArray(/%s/, ["$0", "$1"], "%s %s");
// => "$0 $1"
```

<FnTry
  label="pregReplaceArray"
  :fn="pregReplaceArrayDemo"
  :args="[
    { name: 'pattern', type: 'string', default: ':\\w+' },
    { name: 'replacements', type: 'json', default: ['8:30', '9:00'] },
    { name: 'subject', type: 'string', default: ':start to :end' },
  ]"
/>

### retry

Retry an operation a given number of times. The callback gets the attempt number, starting at 1, and may return a promise. A rejected promise counts as a failure. `retry` returns a `Promise` of the first success.

`times` can be a list of waits in milliseconds, so `[50, 100]` makes 3 attempts and waits 50 ms and then 100 ms. `sleepMilliseconds` is a number or a function of the attempt and the error. The optional `when` function gets the error and decides whether to retry. Once the attempts run out, or `when` says no, the last error is thrown. A fractional `times` counts as PHP counts it, so `2.5` makes 2 attempts. A `times` of `NaN`, or a finite one above `Number.MAX_SAFE_INTEGER`, throws a `RangeError` before the first attempt, because it would never stop; `Infinity` retries until the callback succeeds. With `Infinity` and no sleep, each retry waits for the next turn of the event loop. A wait that is, or converts to, `Infinity` or `NaN`, from `sleepMilliseconds`, its function or the list, throws a `RangeError` before the timer, as Laravel throws for `INF` and `NAN`; `-Infinity` means no wait.

Laravel: [`retry()`](https://laravel.com/docs/helpers#method-retry) <!-- docs/php-parity/Helpers/retry.json, "retry-succeeds-after-failures", "retry-backoff-list", "retry-when-false", "retry-fractional-times", "retry-infinite-sleep", "retry-nan-sleep", "retry-negative-infinite-sleep" -->

```js
import { retry } from "@tolki/support";

let calls = 0;

await retry(3, (attempt) => {
  calls = attempt;

  if (attempt < 3) {
    throw new Error("not yet");
  }

  return "done";
});

calls;
// => 3

await retry([1, 1], () => {
  throw new Error("always");
});
// => throws Error

let tries = 0;

await retry(
  5,
  () => {
    tries++;
    throw new Error("stop");
  },
  0,
  () => false,
).catch(() => undefined);

tries;
// => 1
```

### tap

Call the callback with the value, then return the value. The callback's result is ignored. Without a callback, `tap` returns a proxy: every method you call on it runs on the value, and the call returns the value.

Laravel: [`tap()`](https://laravel.com/docs/helpers#method-tap) <!-- docs/php-parity/Helpers/tap.json, "tap-callback-mutates", "tap-callback-returns-value-not-result", "tap-proxy-forwards-and-returns-target" -->

```js
import { tap } from "@tolki/support";

tap({ id: 1 }, (user) => {
  user.id = 2;
});
// => { id: 2 }

tap(5, () => "ignored");
// => 5

class Counter {
  count = 0;

  increment() {
    this.count++;
  }
}

const counter = new Counter();

tap(counter).increment() === counter;
// => true

counter.count;
// => 1
```

### throwIf

Throw the given exception if the condition is true. The exception is an error, a message, an error class, or a function that returns one of them. A class is constructed with the extra arguments, whatever it extends, and a function is called with them. TypeScript checks the extra arguments against the class's constructor or the function's parameters; a message or an `Error` takes none, so TypeScript rejects extra arguments that Laravel would ignore. With no exception, it throws a `RuntimeException`.

It is a TypeScript assertion function, but it narrows only a variable passed directly: after `throwIf(user)`, `user` is falsy. A comparison such as `throwIf(user === null)` narrows nothing. To narrow a comparison, use [throwUnless](#throwunless) with the opposite test.

Laravel: [`throw_if()`](https://laravel.com/docs/helpers#method-throw-if) <!-- docs/php-parity/Helpers/throw_if.json, "throw-if-message", "throw-if-zero-string", "throw-if-closure-class-string" -->

```js
import { throwIf } from "@tolki/support";

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValidationError";
  }
}

throwIf(true, "No user");
// => throws RuntimeException

throwIf(true, ValidationError, "Bad input");
// => throws ValidationError

throwIf(true, (message) => new ValidationError(message), "Bad");
// => throws ValidationError

// An assertion function returns nothing, where Laravel's helper returns the condition.
throwIf("0", "No user");
// => undefined
```

### throwUnless

Throw the given exception unless the condition is true. It takes the same exceptions and extra arguments as [throwIf](#throwif), and TypeScript checks them the same way. As a TypeScript assertion function, it narrows a variable passed directly, and it narrows the operands of a boolean test: after `throwUnless(user !== null)`, `user` is no longer `null`, and after `throwUnless(typeof x === "string")`, `x` is a `string`.

Laravel: [`throw_unless()`](https://laravel.com/docs/helpers#method-throw-unless) <!-- docs/php-parity/Helpers/throw_unless.json, "throw-unless-message", "throw-unless-zero-string", "throw-unless-returns-condition" -->

```js
import { throwUnless } from "@tolki/support";

throwUnless(false, "No user");
// => throws RuntimeException

throwUnless("0", "No user");
// => throws RuntimeException

// Nothing is returned, where Laravel's helper returns the condition.
throwUnless("Taylor", "No user");
// => undefined
```

### transform

Transform the value with the callback if it is filled, as [filled](#filled) reads it. Otherwise return the default, or `null` when there is none. The default can be a function that receives the value. An omitted or `undefined` default gives `null`. A class written with the `class` keyword, passed as the default, is returned as is rather than called, as Laravel passes a class name through. A built-in constructor such as `Date` or `Array` is still called, and one that needs `new`, such as `Map`, throws.

Laravel: [`transform()`](https://laravel.com/docs/helpers#method-transform) <!-- docs/php-parity/Helpers/transform.json, "transform-filled", "transform-zero", "transform-null", "transform-empty-array-default" -->

```js
import { transform } from "@tolki/support";

transform(5, (n) => n * 2);
// => 10

transform(0, () => "ran");
// => "ran"

transform("", (s) => s, "baz");
// => "baz"

transform(
  "",
  (s) => s,
  (s) => `empty: "${s}"`,
);
// => 'empty: ""'

transform(null, (n) => n * 2);
// => null
```

### useTimezone

Set the time zone that dates are written in. Every `@tolki` package uses it where it gives a `Date` the text of a Laravel date, such as `2026-01-01 00:00:00`. [Dates](../arrays-objects/php-semantics.md#dates) shows the main places. [`toDate()`](../strings/stringable-utilities-list.md#todate) of `@tolki/str` reads such a text in this zone too.

Call it once, when your app starts. If your rows hold such texts, set the zone of your Laravel app, which is UTC unless you changed `timezone` in `config/app.php`.

```js
import { useTimezone } from "@tolki/support";

// Write dates in the time zone of the Laravel app.
useTimezone("UTC");

// Go back to the user's own time zone, which is the default.
useTimezone(null);
```

The zone is `UTC`, a name such as `America/New_York`, or an offset such as `+02:00`. JavaScript does not know `Z` or `+2`, so write `UTC` or `+02:00` instead. An unknown zone throws an `Error` and changes nothing, and so does a value that is not text, such as a number. <!-- docs/php-parity/Php/carbon-text.json, "setTimezone-unknown" --> Only `undefined` throws nothing: it goes back to the user's own time zone, as `null` does. TypeScript refuses it, so write `null`.

`@tolki/support` is installed with `@tolki/arr`, `@tolki/obj`, `@tolki/data`, `@tolki/collection`, `@tolki/str` and `@tolki/lang`. With pnpm or Yarn Plug'n'Play, also add it to the `package.json` of your app, or you cannot import from it.

::: warning
On a server, the setting is one for the whole process, which serves many users at once. One call at the start is right when all your rows are in one zone. For a zone that differs per user or per request, use [withTimezone](#withtimezone). If the browser renders the same page again, use the same zone there, or the two texts differ.
:::

::: info
`useTimezone` changes the time zone for the whole page, so it has no live playground. Try [withTimezone](#withtimezone).
:::

### value

Return the value, or call it if it is a function and return the result. Extra arguments go to the function and are ignored for any other value. A class written with the `class` keyword is returned as is rather than called, as Laravel passes a class name through. A built-in constructor such as `Date` or `Array` is still called, and one that needs `new`, such as `Map`, throws.

Laravel: [`value()`](https://laravel.com/docs/helpers#method-value) <!-- docs/php-parity/Helpers/value.json, "value-closure", "value-scalar", "value-closure-args" -->

```js
import { value } from "@tolki/support";

value(true);
// => true

value(() => false);
// => false

value((name) => name, "Taylor");
// => "Taylor"

value("Taylor", "ignored");
// => "Taylor"
```

### when

Return the value if the condition is true, otherwise the default, or `null` when there is none. An omitted or `undefined` default gives `null`. The condition, the value and the default can each be a function. A condition function is called first, and its result is passed to the value and default functions. A class written with the `class` keyword is returned as is rather than called, as Laravel passes a class name through. A built-in constructor such as `Date` or `Array` is still called, and one that needs `new`, such as `Map`, throws.

Laravel: [`when()`](https://laravel.com/docs/helpers#method-when) <!-- docs/php-parity/Helpers/when.json, "when-true", "when-false-default", "when-zero-string", "when-closure-condition-passed" -->

```js
import { when } from "@tolki/support";

when(true, "Hello");
// => "Hello"

when(false, "Hello");
// => null

when(false, "Hello", "World");
// => "World"

when("0", "a", "b");
// => "b"

when(
  () => 2,
  (condition) => condition * 10,
);
// => 20
```

### withTimezone

Run the callback with another time zone, and return its result. The previous zone comes back when the callback returns. Pass `null` for the time zone of the machine. An unknown zone throws an `Error`, and the callback does not run.

```js
import { collect } from "@tolki/collection";
import { withTimezone } from "@tolki/support";

const date = new Date("2026-01-01T00:00:00Z");

withTimezone("UTC", () => collect(["From", date]).join(" "));
// => "From 2026-01-01 00:00:00"

withTimezone("America/New_York", () => collect(["From", date]).join(" "));
// => "From 2025-12-31 19:00:00"
```

Use it on a server that renders pages when the zone differs per user or per request, because [useTimezone](#usetimezone) sets one zone for all users. If the browser renders the same page again, use the same zone there, or the two texts differ.

The zone holds only until the callback returns. An `async` callback returns at its first `await`, so the code after that `await` runs in the previous zone. Load the data first, and keep the callback free of `await`:

```js
import { withTimezone } from "@tolki/support";

const posts = await loadPosts();

const recent = withTimezone("UTC", () =>
  posts.where("published_at", ">", lastVisit),
);
```

<FnTry
  label='withTimezone(timezone, () => e(new Date("2026-01-01T00:00:00Z")))'
  :fn="withTimezoneDemo"
  :args="[{ name: 'timezone', type: 'string', default: 'America/New_York' }]"
/>

### withValue

Return the given value, passed through the callback if there is one. It is Laravel's `with`, renamed because `with` is a reserved word in JavaScript.

Laravel: [`with()`](https://laravel.com/docs/helpers#method-with) <!-- docs/php-parity/Helpers/with.json, "with-value-only", "with-callback", "with-null" -->

```js
import { withValue } from "@tolki/support";

withValue(5);
// => 5

withValue(5, (n) => n * 2);
// => 10

withValue(null);
// => null
```
