# @tolki/str

## 1.10.0

### Minor Changes

- 080a709: Add `isBlank()` and `isNotBlank()` to `Stringable`, and match Laravel 13.46 and PHP 8.6 trimming and width rules.
  - New `of(value).isBlank()` and `of(value).isNotBlank()`: a string is blank when it is empty or only spaces, tabs or line breaks. `0` and a non-breaking space are not blank.
  - `limit()`, `words()` and `excerpt()` keep a non-breaking space or a byte order mark at the cut, as Laravel does.
  - `limit()` with `preserveWords` cuts back only to an ASCII space, tab or line break, as Laravel does, so a non-breaking space no longer ends a word.
  - Width-aware helpers count the characters PHP 8.6's `mb_strwidth()` treats as wide as two columns.
  - `trim()` and `rtrim()` strip a trailing emoji or other character outside the Basic Multilingual Plane on Node 26 too.
  - The README now documents every fluent method.

### Patch Changes

- c202d6a: `when()` and `unless()` treat a class passed as the condition as a value rather than calling it, as Laravel's `Conditionable` calls only a closure.
- Updated dependencies [080a709]
- Updated dependencies [7509882]
- Updated dependencies [7509882]
  - @tolki/utils@1.8.0
  - @tolki/types@1.14.0

## 1.9.0

### Minor Changes

- 18cd805: String helpers now count characters the way Laravel does, so an emoji counts as one character instead of two and is never cut in half (#155).
  - **Breaking:** `limit()` now measures display width, as Laravel does: emoji and Chinese, Japanese or Korean characters count as two. `limit("这是一段中文", 3)` now gives `"这..."`; double the limit to keep the old cut for such text.
  - **Breaking:** `limit()` throws for a negative limit past the string's full width, for example `limit("abc", -4)`, as Laravel does, instead of returning the end string. Keep negative limits within the string's width, or check the length first.
  - **Breaking:** `padLeft()`, `padRight()` and `padBoth()` throw for an empty pad string when the value needs padding, instead of returning it unchanged. Pass a non-empty pad string.
  - **Breaking:** `position()` returns the offset for an empty needle instead of `false`, and throws for an offset outside the string instead of returning `false`. If you relied on `false`, check for an empty needle before calling, and keep offsets within the string.
  - `length()`, `charAt()`, `mask()`, `padLeft()`, `padRight()`, `padBoth()`, `makePad()`, `unwrap()`, `beforeLast()` and `between()` count an emoji as one character.
  - `title()`, `headline()` and `convertCase()` capitalize letters from rarer scripts, such as Deseret 𐐨, that JavaScript stores as two units.
  - `deduplicate()` collapses repeated emoji and reads characters such as `.` and `$` literally.
  - `of(value).split(length)` splits by character, and throws for a length below 1 instead of never returning.
  - `charAt()`, `position()`, `limit()`, `take()`, `mask()`, `substr()`, `substrCount()`, `substrReplace()`, `padLeft()`, `padRight()` and `padBoth()` read a fractional index, offset, limit or length as Laravel does, dropping the fraction, and throw a `TypeError` for `NaN`.

### Patch Changes

- f6a408b: Fixes type errors in projects that use `moduleResolution` `node16` or `nodenext`: the published declaration files now name every file they import, so every export resolves (#143). Each export in `package.json` also lists its types first.
- Updated dependencies [56892d5]
- Updated dependencies [56892d5]
- Updated dependencies [56892d5]
- Updated dependencies [f6a408b]
- Updated dependencies [f6a408b]
- Updated dependencies [f6a408b]
- Updated dependencies [15d1693]
  - @tolki/num@2.3.0
  - @tolki/types@1.13.0
  - @tolki/utils@1.7.0

## 1.8.1

### Patch Changes

- 58202f3: Bundlers, esbuild included, now drop the packages' own module-level setup code when an app doesn't use it.
- a23227d: - Unused calls to str's side-effect-free helpers now drop out of bundles, including the string transforms, matchers, padding and trimming helpers, case converters, the `random`, `uuid` and `ulid` generators, `markdown`, `slug`, the pluralizer, and the `str` and `of` factories.
  - `createRandomStringsUsing`, `createRandomStringsUsingSequence`, `createRandomStringsNormally`, `createUuidsUsing`, `createUuidsUsingSequence`, `createUuidsNormally`, `freezeUuids`, `createUlidsUsing`, `createUlidsUsingSequence`, `createUlidsNormally`, `freezeUlids`, `flushCache`, `resetFactoryState` and `inflector` write module state, so a call to them is always kept.
  - In Vite 8 (Rolldown) and Rspack, an unused call to a helper whose module pulls a side-effectful dependency can leave that dependency behind unless the call is written `/* @__PURE__ */ fn(...)`. These are `uuid`, `uuid7`, `ulid`, `slug`, `ascii`, `markdown`, `inlineMarkdown`, `markDownRenderer`, `str`, `of`, `plural`, `singular`, `counted`, `isPlural`, `isSingular`, `pluralStudly`, `pluralPascal`, `matchCase` and `uncountable`. See the "Bundling and Tree-Shaking" page (https://tolki.abe.dev/tree-shaking.html) for the cause of each.
  - esbuild keeps an unused call unless the call site is written `/* @__PURE__ */ fn(...)`.
- Updated dependencies [c9c059e]
- Updated dependencies [6a9ea1d]
  - @tolki/num@2.2.6
  - @tolki/utils@1.6.4

## 1.8.0

### Minor Changes

- 972d5e6: `replace()` and `remove()` now return a result shaped like the subject, as Laravel does: an object keeps its keys, a `Map` stays a `Map`, and a collection gives back an array or an object like its `all()`.
  - **Breaking:** a keyed collection subject now returns an object keyed like it, instead of an array of its values. Wrap the result in `Object.values()` to keep a list.
  - A `Map` subject no longer turns each entry into a `"key,value"` string, and a plain-object subject no longer returns an empty array.
  - The new `StringSubject` and `StringSubjectResult` types can be imported from `@tolki/str` to type a subject and its result.

- 5382b17: `substrCount()` now throws for an empty needle, as Laravel does.
  - **Breaking:** `substrCount(value, "")` and `of(value).substrCount("")` throw an error instead of returning `0`. Check for an empty needle before calling if it can be empty.

### Patch Changes

- Updated dependencies [972d5e6]
  - @tolki/types@1.12.0

## 1.7.1

### Patch Changes

- c2d0ebc: Updates `uuid` to 14, `ulid` to 3, `markdown-it-anchor` to 10 and `markdown-it` to 14.3, the 14.x line that still gets security fixes. Output is unchanged.
  - `uuid()`, `uuid7()` and `ulid()` now need a global `crypto`, which Node 20+ and every current browser provide.

- 5a9be1d: The `@tolki/str` subpaths `ascii`, `base64`, `convertcase`, `markdown`, `pluralizer`, `random`, `replacer`, `str`, `stringable`, `transliterate`, `trimmer`, `ulid` and `uuid` now load in tools that resolve imports with `require` conditions, such as a Vite config that loads as CommonJS. The exports had only an `import` condition, so those tools failed with "This package is ESM only but it was tried to load by `require`".
- Updated dependencies [ca6b4e3]
- Updated dependencies [5a9be1d]
- Updated dependencies [5a9be1d]
  - @tolki/num@2.2.5
  - @tolki/utils@1.6.3

## 1.7.0

### Minor Changes

- 2def62c: `trim()`, `ltrim()` and `rtrim()` now return what Laravel's `Str::trim()`, `Str::ltrim()` and `Str::rtrim()` return in several cases where they differed.
  - **Breaking:** passing an empty string as the characters to trim, such as `trim(value, "")` or `of(value).trim("")`, now trims nothing, as in PHP. To trim whitespace, pass `null` or leave the argument out.
  - `ltrim()` no longer removes whitespace from the end of the string; use `trim()` to strip both ends. `ltrim("  hello  ")` returned `"hello"` and now returns `"hello  "`.
  - `trim()` and `rtrim()` no longer add spaces to the start of the lines of multi-line text.
  - All three now also remove the next-line character (U+0085), which PHP counts as whitespace. `squish()`, `excerpt()` and `of(value).toBoolean()` use them, so the same applies there.
  - `excerpt()` now keeps the spaces in front of the matched phrase: `excerpt("This is  my name", "my")` returns `"This is  my name"`, where it returned `"This ismy name"`.

### Patch Changes

- fe180ea: `finish()` no longer becomes slow when a long run of the cap comes before the end of the string, such as tens of thousands of slashes followed by other text. It now takes time in proportion to the string's length, following a similar change in Laravel; `finish()` and `start()` return the same results as before.
- 2146460: `trim()`, `rtrim()` and `limit()` no longer become very slow when a long run of whitespace comes before the end of the string. On one machine, `trim()` took about 20 seconds and `rtrim()` about 40 on text with runs of 60,000 whitespace characters; both now take a few milliseconds, following a fix in Laravel.
  - `trim()` and `rtrim()` also no longer slow down on a long run of the characters you ask them to trim.
  - With `preserveWords` turned on, `limit()` also no longer slows down when the text it keeps is long and has no whitespace at all, such as one 100,000-character word.

- Updated dependencies [682a07c]
  - @tolki/utils@1.5.0

## 1.6.0

### Minor Changes

- f13dbea: `password()` now matches Laravel's latest behavior in two edge cases.
  - Asking for a password shorter than the number of character sets in use now returns exactly the length you asked for. For example, `password(1)` returns one character instead of three.
  - Turning every character set off, as in `password(32, false, false, false, false)`, now throws an `Error` with the message "At least one character pool must be enabled." instead of quietly returning an empty string.

### Patch Changes

- Updated dependencies [6032c51]
- Updated dependencies [4fecd5b]
  - @tolki/num@2.2.3
  - @tolki/utils@1.4.0

## 1.5.0

### Minor Changes

- b506146: Three more fluent string methods from Laravel's `Stringable` are now available on `Str.of()`.
  - `basename()` returns the last part of a path, and can strip a suffix such as a file extension: `Str.of("/app/Models/User.php").basename(".php")` gives `"User"`.
  - `dirname()` returns the parent directory of a path, optionally climbing several levels: `Str.of("/app/Models/User.php").dirname(2)` gives `"/app"`. Asking for fewer than one level throws, as PHP does.
  - `dump()` logs the string (plus any extra values you pass) to the console and returns the same instance, so it can be dropped into the middle of a chain while debugging.

  Both path helpers work on `/`-separated paths the way PHP's `basename()` and `dirname()` do.

### Patch Changes

- Updated dependencies [635eb67]
- Updated dependencies [72bafff]
- Updated dependencies [c10a894]
- Updated dependencies [87e0087]
- Updated dependencies [6e25bc3]
- Updated dependencies [9858cd0]
  - @tolki/utils@1.3.0

## 1.4.0

### Minor Changes

- c7a659a: `substrReplace()` can now work on several strings at once, mirroring an improvement made in Laravel 13.x.
  - Pass a list or a plain object of strings as the subject and the replacement is applied to every entry, with the result coming back in the same shape and with the same keys as the input.
  - The replacement, offset, and length may each be given as lists to apply a different value to each string by position. Positions without a value fall back to an empty replacement, an offset of `0`, and replacing through the end of the string.
  - Behavior change: giving a single string together with a list of replacements now returns a single string built from the first replacement, instead of an array with one result per replacement.
  - `substrReplace()` now throws a `TypeError` when a single string is combined with a list of offsets or lengths, matching Laravel and PHP.

### Patch Changes

- Updated dependencies [77323d4]
- Updated dependencies [5174f99]
- Updated dependencies [35fb407]
  - @tolki/utils@1.2.0

## 1.3.0

### Minor Changes

- 89c518b: Case-insensitive string replacement now works correctly and understands accented characters.
  - Fixed the `caseSensitive` option of `replace()` doing the opposite of what it said: passing `false` now correctly ignores letter casing, and the default (`true`) now only replaces exact matches, the same way Laravel behaves.
  - `replace()` and `remove()` now match accented and other non-English characters when ignoring case. For example, removing `"ž"` also removes `"Ž"`. Plain English letters still only match their own upper and lower case forms, so `"s"` will not match the lookalike `"ſ"`. This mirrors the improvement recently made in Laravel.
  - When searching for several terms at once, a single replacement string is now applied to every term instead of only the first one.
  - `replace()` now throws a `TypeError` when given a single search string together with a list of replacements, matching Laravel and PHP.
  - Non-string values inside lists of search terms, replacements or subjects passed in from plain JavaScript are now converted to strings instead of crashing, the same way PHP casts them — including `null` and `undefined` becoming empty strings rather than the words "null" and "undefined".

## 1.2.2

### Patch Changes

- e11f2fc: Fixed `wordWrap()` and `Stringable#wordWrap()` breaking lines too early when the text contains emoji or other characters made up of a surrogate pair. The line width is now counted in real characters rather than in the units JavaScript uses to store them internally, so `wordWrap("😀😀😀😀", 2, "\n", true)` now returns `"😀😀\n😀😀"` instead of putting every emoji on its own line.
- Updated dependencies [e11f2fc]
- Updated dependencies [e11f2fc]
  - @tolki/utils@1.1.0
  - @tolki/num@2.2.2

## 1.2.1

### Patch Changes

- ffe4476: Fixed `containsAll()` and `Stringable#containsAll()` incorrectly returning `true` when given an empty list of needles to search for. Since there's nothing to confirm is present, they now correctly return `false`.
- Updated dependencies [ffe4476]
  - @tolki/num@2.2.1

## 1.2.0

### Minor Changes

- dd82d49: Add `counted()` function and `Stringable#counted()` method, ports of Laravel's `Str::counted()`, which pluralize a word with the formatted count prepended (e.g. `counted("order", 2)` -> `"2 orders"`).

  Also widen `plural()` and `Stringable#plural()` to accept an array as the `count` argument, matching Laravel's support for `int|array|Countable` — the array's length is used to determine pluralization.

### Patch Changes

- Updated dependencies [dd82d49]
  - @tolki/num@2.2.0

## 1.1.0

### Minor Changes

- 31edd1f: Add `normalize` option to `studly` and `pascal`

  `studly()`, `pascal()`, and the corresponding `Stringable` methods now accept an optional `normalize` boolean parameter (default `false`). When `true`, all-uppercase words (acronyms) at word boundaries are lowercased before conversion, so each acronym is treated as a single word:

  ```ts
  studly("CBOR"); // → "CBOR"  (default behavior unchanged)
  studly("CBOR", true); // → "Cbor"
  studly("ALL_CAPS", true); // → "AllCaps"
  pascal("ALL_CAPS", true); // → "AllCaps"

  Str.of("CBOR").studly(true).toString(); // → "Cbor"
  Str.of("ALL_CAPS").pascal(true).toString(); // → "AllCaps"
  ```

  Also fixes two type-safety bugs in `Collection.reduce` and `Collection.reduceWithKeys`:
  - `reduce(callback)` on an empty collection with no initial value now throws `TypeError: Reduce of empty collection with no initial value`, matching `Array.prototype.reduce` behavior. Previously it silently returned `undefined` while the overload claimed `TValue`.
  - `reduceWithKeys(callback)` with no initial now defaults to `null` (matching PHP's `$initial = null`), returning `null` on empty collections instead of throwing. This aligns with the existing `TValue | null` overload signature.

## 1.0.14

### Patch Changes

- 3a69d44: Framework sync changes
- Updated dependencies [3a69d44]
  - @tolki/num@2.0.5

## 1.0.13

### Patch Changes

- 68cb120: Sync framework changes with a few Str functions accepting null values instead of throwing errors

## 1.0.12

### Patch Changes

- e8d5904: Framework sync changes
- Updated dependencies [e8d5904]
  - @tolki/num@2.0.4

## 1.0.11

### Patch Changes

- 8d3d0c7: Sync changes and create `resetFactoryState` str function

## 1.0.10

### Patch Changes

- 242bcd8: Sync Laravel changes with new `initials` function

## 1.0.9

### Patch Changes

- 24ca41d: Heading styling on copied documentation to each package readme.md
- Updated dependencies [24ca41d]
  - @tolki/num@2.0.3

## 1.0.8

### Patch Changes

- 62adced: Fix documentation for after string function
- 298c3cd: isUrl regex update (str.ts:677): Updated the domain matching pattern in the URL validation regex to properly handle punycode TLDs.
- b697aa5: Fix docs for take string function
- c08e209: Auto add documentation from VitePress
- Updated dependencies [c08e209]
  - @tolki/num@2.0.2

## 1.0.7

### Patch Changes

- 2bbdea8: Add some type tests and overrides to str functions that can return single strings or array of strings based on input(s)

## 1.0.6

### Patch Changes

- b108941: Fix circular dependency bugs by importing from relative files rather than the packages index.js entry point
- Updated dependencies [b108941]
  - @tolki/num@2.0.1

## 1.0.5

### Patch Changes

- da7a5bf: ## Improve URL validation and deduplicate API

  Enhance Str.isUrl to reject dot-only hosts and URLs with empty authority (e.g. http:///path), allow single-label hosts and punycode, and simplify regex handling (remove unnecessary try/catch). Stringable.deduplicate add tests for deduplication with an array of characters.

- Updated dependencies [9aac0bb]
  - @tolki/num@2.0.0

## 1.0.4

### Patch Changes

- df3cd9a: Small fixes, tests, typings, and make sure proper dependencies are configured
- Updated dependencies [df3cd9a]
  - @tolki/utils@1.0.1
  - @tolki/num@1.0.4

## 1.0.3

### Patch Changes

- c4d3afb: Fully tested, some refactoring, and TypeScript function overloads to better infer function reponses when it's either a string or an array of strings that can be returned

## 1.0.2

### Patch Changes

- Documentation links to str functions

## 1.0.1

### Patch Changes

- Document links to functions and sync Laravel framework changes
- Updated dependencies
  - @tolki/num@1.0.1

## 1.0.0

### Major Changes

- First release of Tolki JS 🎉

### Patch Changes

- Updated dependencies
  - @tolki/num@1.0.0
  - @tolki/utils@1.0.0
