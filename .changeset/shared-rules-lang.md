---
"@tolki/lang": minor
---

`choice()` counts the keys of a plain object, as Laravel counts an array's, and `makeReplacements()` uses a class as text. A plain object, a `Date` or a class instance from another frame, such as an iframe, is read like one of your own page. A `Date` in a line becomes the text that Laravel gives a date, such as `2026-01-01 00:00:00`.

- **Breaking:** `choice("apples", { count: () => 3 })` counts one key instead of three items. Pass the number itself, or an instance of a class with a `count()` method.
- **Breaking:** `get()`, `choice()` and `makeReplacements()` throw a `TypeError` for a replacement value that is a plain object or an instance without a `toString()` from an iframe. They wrote its text, `[object Object]`. Turn the value into text first.
- `get()`, `choice()` and `makeReplacements()` write a `Date` as text when you have no handler for it. They threw a `TypeError`.
- The text of a `Date` is in the time zone of the machine. To choose another one, call `useTimezone()` from `@tolki/support`, which is now installed with this package. With pnpm or Yarn Plug'n'Play, add it to the `package.json` of your app too.
- A handler that you register for `Date` with `stringable()` also formats a `Date` from an iframe.
- `get()` finds the lines of a group that comes from an iframe.
- A class passed as a replacement value becomes its source code, instead of throwing `Class constructor Panel cannot be invoked without 'new'`.
- A class that a tag's callback gives becomes its source code too. It threw an error.
