---
"@tolki/types": minor
---

Add the types behind `@tolki/support`, imported from `@tolki/types/support`.

- `Blank`, `Filled`, `BlankNarrow` and `FilledNarrow` for the `blank()` and `filled()` type guards.
- `PhpFalsy`, `PhpFalsyNarrow`, `PhpTruthyNarrow`, `ErrorClass`, `ThrowIfException` and `ThrowIfFactory` for `throwIf()` and `throwUnless()`.
- `ErrorClass`, `ThrowIfException` and `ThrowIfFactory` take an optional `P`: the types of the extra arguments `throwIf()` and `throwUnless()` pass to a class or function.
- `TapProxy` for `tap()` without a callback, and `ResolvedDefault` for the defaults of `when()` and `transform()`.
- `Htmlable` and `DeferringDisplayableValue` for the values `e()` accepts.
