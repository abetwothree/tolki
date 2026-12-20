---
"@tolki/types": minor
---

Add the types behind `@tolki/support`, imported from `@tolki/types/support`.

- `Blank`, `Filled`, `BlankNarrow` and `FilledNarrow` for the `blank()` and `filled()` type guards.
- `PhpFalsy`, `PhpFalsyNarrow`, `PhpTruthyNarrow`, `ErrorClass` and `ThrowIfException` for `throwIf()` and `throwUnless()`.
- `TapProxy` for `tap()` without a callback, and `ResolvedDefault` for the defaults of `when()` and `transform()`.
- `Htmlable` and `DeferringDisplayableValue` for the values `e()` accepts.
