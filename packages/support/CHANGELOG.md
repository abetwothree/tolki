# @tolki/support

## 0.1.0

### Minor Changes

- 7509882: New package with Laravel's global helpers, ported to TypeScript and checked against Laravel's own output.
  - `blank()` and `filled()` decide emptiness the way Laravel does, and narrow types in TypeScript.
  - `value()`, `when()`, `transform()`, `withValue()` (Laravel's `with()`), `optional()` and `tap()` cover Laravel's value and callback helpers.
  - `throwIf()` and `throwUnless()` throw on PHP-truthy or PHP-falsy conditions and narrow types as assertion functions.
  - `classBasename()`, `e()` and `pregReplaceArray()` port Laravel's string helpers; `e()` escapes HTML as Laravel does.
  - `RuntimeException` is the error `throwIf()` and `throwUnless()` throw when you give no exception; catch it with `instanceof`.
  - `retry()` retries a callback with a delay or a backoff list, and returns a Promise.

### Patch Changes

- Updated dependencies [080a709]
- Updated dependencies [7509882]
- Updated dependencies [7509882]
  - @tolki/utils@1.8.0
  - @tolki/types@1.14.0
