---
"@tolki/lang": minor
---

`choice()` counts the keys of a plain object, as Laravel counts an array's, and `makeReplacements()` uses a class as text. A plain object, a `Date` or a class instance from another frame, such as an iframe, is read like one of your own page.

- **Breaking:** `choice("apples", { count: () => 3 })` counts one key instead of three items. Pass the number itself, or an instance of a class with a `count()` method.
- **Breaking:** `get()`, `choice()` and `makeReplacements()` throw a `TypeError` for a replacement value that is a `Date`, a plain object or an instance without a `toString()` from an iframe. They wrote its text, such as `[object Object]`. Turn the value into text first.
- A handler that you register for `Date` with `stringable()` also formats a `Date` from an iframe, so that one does not throw.
- `get()` finds the lines of a group that comes from an iframe.
- A class passed as a replacement value becomes its source code, instead of throwing `Class constructor Panel cannot be invoked without 'new'`.
- A class that a tag's callback gives becomes its source code too. It threw an error.
