---
"@tolki/str": minor
---

`replaceMatches()` reads the replacement, its references and a match's groups as Laravel does.

- **Breaking:** `$1` is replaced by the text as it was matched, no longer in upper case. To change the case, pass a callback, such as `(match) => match[1].toUpperCase()`.
- **Breaking:** `$0`, `\1` and `${1}` work now, and a group that took no part in the match gives an empty text. To write one of them as it is, put a backslash before it, as in `\$0`. Two backslashes give one.
- **Breaking:** a list with fewer texts than patterns no longer repeats its only text. `replaceMatches(["/a/", "/b/"], ["X"], "ab")` gives `X`, not `XX`. To use one text for every pattern, pass it as a string.
- A callback gets `""` instead of `undefined` for a group that took no part in the match, and such groups at the end are left out.
- A class passed as the replacement becomes its source code, instead of throwing `Class constructor Panel cannot be invoked without 'new'`.
