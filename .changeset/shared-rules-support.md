---
"@tolki/support": minor
---

A plain object, a `Date` or a class instance from another frame, such as an iframe, is read like one of your own page.

- **Breaking:** an empty plain object from an iframe counts as empty: `blank()` gives `true`, `filled()` gives `false`, `when()` and `transform()` give their default, `throwUnless()` throws for one, and `throwIf()` no longer does.
- **Breaking:** `e()` and `pregReplaceArray()` throw for a `Date` from an iframe, or for an instance from one whose class has no `toString()`. They used its text, such as `[object Object]`. Turn the value into text first, for example with `toISOString()`.
- `e()` and `pregReplaceArray()` write `Array` for a plain object from an iframe, not `[object Object]`.
- `pregReplaceArray()` writes a class in the list of replacements as its source code, instead of throwing.
