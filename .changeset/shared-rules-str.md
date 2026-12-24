---
"@tolki/str": minor
---

`replaceMatches()` reads the replacement, its references and a match's groups as Laravel does. A plain object, a `Date` or a class instance from another frame, such as an iframe, is read like one of your own page.

- **Breaking:** `$1` is replaced by the text as it was matched, no longer in upper case. To change the case, pass a callback, such as `(match) => match[1].toUpperCase()`.
- **Breaking:** `$0`, `\1` and `${1}` work now, and a group that took no part in the match gives an empty text. To write one of them as it is, put a backslash before it, as in `\$0`. Two backslashes give one.
- **Breaking:** a list with fewer texts than patterns no longer repeats its only text. `replaceMatches(["/a/", "/b/"], ["X"], "ab")` gives `X`, not `XX`. To use one text for every pattern, pass it as a string.
- **Breaking:** what a callback gives, each item of the subject of `replace()`, `remove()` and `replaceMatches()`, and each search text and replacement in a list, is turned into text as PHP does. `null`, `undefined` and `false` give an empty text, `true` gives `1`, and an array or a plain object gives `Array`. A fraction is cut to 14 digits, so `0.1 + 0.2` gives `0.3`. A `Date` or an instance without a `toString()` throws an `Error`, and so does a function. They gave JavaScript's text, such as `true` or `[object Object]`.
- **Breaking:** TypeScript refuses a function as the subject of `replace()` and `remove()`. It passed as an object of strings, so a call with its arguments in the wrong order compiled. Pass the subject as the third argument, or as the second for `remove()`.
- **Breaking:** `finish()` and `start()` throw for a `Date` from an iframe, or for an instance from one whose class has no `toString()`. They used its text, such as `[object Object]`. Turn the value into text first.
- **Breaking:** `replace()` and `remove()` give a list of the changed texts for an object literal with a `Symbol.iterator` method, or what its `all()` method gives. They gave an object of its changed fields. To change the fields, pass a copy without the iterator, such as `Object.fromEntries(Object.entries(value))`.
- `replace()` and `remove()` change each text in a plain object from an iframe and give an object back. They gave `[object Object]`.
- A callback gets `""` instead of `undefined` for a group that took no part in the match, and such groups at the end are left out.
- `replaceMatches()` accepts an object, a `Map`, a collection or an iterable of strings as the subject, as `replace()` does.
- `replaceMatches()` keeps the flags of a `RegExp` from an iframe, such as `i`.
- `ulid()` takes a `Date` from an iframe. It threw an error.
- `replaceMatches()` turns a replacement that is not a string into text as PHP does. A number works instead of throwing, and `$1` in a `Stringable` from `of()` is replaced. TypeScript refuses such a replacement, so this matters in plain JavaScript or for data without types.
- `replaceMatches()` writes a class passed as the replacement as its source code, instead of throwing `Class constructor Panel cannot be invoked without 'new'`. TypeScript refuses a class there, so this matters in plain JavaScript or for data without types.
- `replaceMatches()` takes a `Stringable` from `of()` as a pattern, and reads a plain object or a `Map` as the list of its values, for the patterns and for the replacements. TypeScript refuses these values, so this matters in plain JavaScript or for data without types.
