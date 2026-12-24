---
"@tolki/str": minor
---

`replaceMatches()` reads the replacement, its references and a match's groups as Laravel does. A plain object, a `Date` or a class instance from another frame, such as an iframe, is read like one of your own page.

- **Breaking:** `$1` is replaced by the text as it was matched, no longer in upper case. To change the case, pass a callback, such as `(match) => match[1].toUpperCase()`.
- **Breaking:** `$0`, `\1` and `${1}` work now, and a group that took no part in the match gives an empty text. To write one of them as it is, put a backslash before it, as in `\$0`. Two backslashes give one.
- **Breaking:** a list with fewer texts than patterns no longer repeats its only text. `replaceMatches(["/a/", "/b/"], ["X"], "ab")` gives `X`, not `XX`. To use one text for every pattern, pass it as a string.
- **Breaking:** what a callback gives is turned into text as PHP does. `null`, `undefined` and `false` give an empty text, `true` gives `1`, an array or a plain object gives `Array`, and a `Date` or an instance without a `toString()` throws an `Error`. They gave JavaScript's text, such as `null` or `[object Object]`.
- **Breaking:** `finish()` and `start()` throw for a `Date` from an iframe, or for an instance from one whose class has no `toString()`. They used its text, such as `[object Object]`. Turn the value into text first.
- `replace()` and `remove()` change each text in a plain object from an iframe and give an object back. They gave `[object Object]`.
- A callback gets `""` instead of `undefined` for a group that took no part in the match, and such groups at the end are left out.
- A replacement that is not a string is turned into text the same way. A number works instead of throwing, and `$1` in a `Stringable` from `of()` is replaced.
- A class passed as the replacement becomes its source code, instead of throwing `Class constructor Panel cannot be invoked without 'new'`.
- `replaceMatches()` accepts an object, a `Map`, a collection or an iterable of strings as the subject, as `replace()` does.
- `ulid()` takes a `Date` from an iframe. It threw an error.
