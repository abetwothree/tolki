---
"@tolki/str": minor
---

`replaceMatches()` reads the replacement, its references and a match's groups as Laravel does. A plain object, a `Date` or a class instance from another frame, such as an iframe, is read like one of your own page. A `Date` becomes the text that Laravel gives a date, such as `2026-01-01 00:00:00`.

- **Breaking:** `$1` is replaced by the text as it was matched, no longer in upper case. To change the case, pass a callback, such as `(match) => match[1].toUpperCase()`.
- **Breaking:** `$0`, `\1` and `${1}` work now, and a group that took no part in the match gives an empty text. To write one of them as it is, put a backslash before it, as in `\$0`. Two backslashes give one.
- **Breaking:** a list with fewer texts than patterns no longer repeats its only text. `replaceMatches(["/a/", "/b/"], ["X"], "ab")` gives `X`, not `XX`. To use one text for every pattern, pass it as a string.
- **Breaking:** what a callback gives, each item of the subject of `replace()`, `remove()` and `replaceMatches()`, and each search text and replacement in a list, is turned into text as PHP does. `null`, `undefined` and `false` give an empty text, `true` gives `1`, and an array or a plain object gives `Array`. A fraction is cut to 14 digits, so `0.1 + 0.2` gives `0.3`. An instance without a `toString()` throws an `Error`, and so does a function. They gave JavaScript's text, such as `true` or `[object Object]`.
- **Breaking:** TypeScript refuses a function as the subject of `replace()` and `remove()`. It passed as an object of strings, so a call with its arguments in the wrong order compiled. Pass the subject as the third argument, or as the second for `remove()`.
- **Breaking:** `finish()` and `start()` throw for an instance from an iframe whose class has no `toString()`. They used its text, `[object Object]`. Turn the value into text first.
- **Breaking:** functions that turn a `Date` into text, such as `of()`, `append()`, `replaceArray()`, `swap()`, `contains()` and `is()`, use the new text, instead of JavaScript's `Thu Jan 01 2026 …`. TypeScript accepts a `Date` in `of()` and `str()` now. It refuses one in most others, so there this matters in plain JavaScript or for data without types.
- **Breaking:** `explode()` and `replaceArray()` read a `RegExp` as its text, and no longer split at its matches or replace them. `of("a, b,c").explode(/,\s*/)` gives `["a, b,c"]`, where it gave `["a", "b", "c"]`. To split, write `of("a, b,c").split(",\\s*")`. To replace, use `pregReplaceArray()` from `@tolki/support`. TypeScript refuses a `RegExp` there, so this matters in plain JavaScript.
- **Breaking:** `exactly()`, `whenExactly()` and `whenNotExactly()` match only a string or a `Stringable`. `of("5").exactly(5)` gives `false`, where it gave `true`. Pass the number as text. TypeScript refuses a number there.
- **Breaking:** `substrCount()` turns a needle that is not text into text as PHP does, so `null`, `undefined` and `false` throw like an empty needle, where they gave `0`. A number or a `Stringable` no longer makes it run forever. TypeScript refuses these values, so this matters in plain JavaScript.
- **Breaking:** `replace()` and `remove()` give a list of the changed texts for an object literal with a `Symbol.iterator` method, or what its `all()` method gives. They gave an object of its changed fields. To change the fields, pass an object that holds only the texts.
- `replace()` and `remove()` change each text in a plain object from an iframe and give an object back. They gave `[object Object]`.
- `replace()` and `replaceMatches()` take a `Date` as the replacement, and `finish()` and `start()` as the text to add. They threw an error.
- The text of a `Date` is in the time zone of the machine. To choose another one, call `useTimezone()` from `@tolki/support`, which is now installed with this package. With pnpm or Yarn Plug'n'Play, add it to the `package.json` of your app too.
- `toDate()` reads a text such as `2026-01-01 00:00:00` or `2026-01-01`, which names no time zone, in the zone that you set with `useTimezone()`. Until you set one, nothing changes for the years 100 to 9999.
- `toDate()` reads the text of a `Date` back in any year. The text holds no milliseconds, so they are gone. When the clocks go back, one hour comes twice, and `toDate()` gives one of the two times. In Node, `0099-06-15 03:04:05` gave the year 1999, and `-0001-01-01 00:00:00` the year 2001. A day alone, such as `12345-01-01`, is midnight in UTC until you set a zone, as any other day is.
- A callback gets `""` instead of `undefined` for a group that took no part in the match, and such groups at the end are left out.
- `replaceMatches()` accepts an object, a `Map`, a collection or an iterable of strings as the subject, as `replace()` does.
- `replaceMatches()` keeps the flags of a `RegExp` from an iframe, such as `i`.
- `isMatch()`, `match()` and `matchAll()` take a `RegExp` and keep its flags, such as `i`. TypeScript refuses one there, so this matters in plain JavaScript.
- `ulid()` takes a `Date` from an iframe. It threw an error.
- `replaceMatches()` turns a replacement that is not a string into text as PHP does. A number works instead of throwing, and `$1` in a `Stringable` from `of()` is replaced. TypeScript refuses such a replacement, so this matters in plain JavaScript or for data without types.
- `replaceMatches()` writes a class passed as the replacement as its source code, instead of throwing `Class constructor Panel cannot be invoked without 'new'`. TypeScript refuses a class there, so this matters in plain JavaScript or for data without types.
- `replaceMatches()` takes a `Stringable` from `of()` as a pattern, and reads a plain object or a `Map` as the list of its values, for the patterns and for the replacements. TypeScript refuses these values, so this matters in plain JavaScript or for data without types.
