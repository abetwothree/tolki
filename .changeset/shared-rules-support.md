---
"@tolki/support": minor
---

A plain object, a `Date` or a class instance from another frame, such as an iframe, is read like one of your own page. A `Date` becomes the text that Laravel gives a date, such as `2026-01-01 00:00:00`, and you can set the time zone of that text for every `@tolki` package.

- **Breaking:** an empty plain object from an iframe counts as empty: `blank()` gives `true`, `filled()` gives `false`, `when()` and `transform()` give their default, `throwUnless()` throws for one, and `throwIf()` no longer does.
- **Breaking:** `e()` and `pregReplaceArray()` throw for an instance from an iframe whose class has no `toString()`. They used its text, `[object Object]`. Turn the value into text first.
- **Breaking:** a `RuntimeException` that gets a `Date` as its message uses the new text, instead of JavaScript's `Thu Jan 01 2026 …`. TypeScript refuses a `Date` there, so this matters in plain JavaScript.
- New `useTimezone()` sets the time zone of dates, such as `useTimezone("UTC")`. Until you call it, dates are in the time zone of the machine.
- New `withTimezone()` uses another time zone while a callback runs, and `defaultTimezone()` gives the current one.
- `e()` writes a `Date` as text, and TypeScript accepts one there. `pregReplaceArray()` takes a `Date` as a replacement. Both threw an error.
- `e()` and `pregReplaceArray()` write `Array` for a plain object from an iframe, not `[object Object]`.
- `pregReplaceArray()` writes a class in the list of replacements as its source code, instead of throwing.
