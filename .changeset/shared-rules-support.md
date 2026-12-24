---
"@tolki/support": minor
---

A plain object, a `Date` or a class instance from another frame, such as an iframe, is read like one of your own page.

- **Breaking:** an empty plain object from an iframe counts as empty: `blank()` gives `true`, `filled()` gives `false`, `when()` gives its default, and `throwUnless()` throws for one.
- **Breaking:** `e()` throws for a `Date` from an iframe, or for an instance from one whose class has no `toString()`. It gave its text, such as `[object Object]`. Turn the value into text first, for example with `toISOString()`.
- `e()` gives `Array` for a plain object from an iframe, not `[object Object]`.
