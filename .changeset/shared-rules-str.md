---
"@tolki/str": minor
---

`replaceMatches()` writes the references in a replacement text as Laravel does, and uses a class passed as the replacement as text.

- **Breaking:** `$1` is replaced by the text as it was matched, no longer in upper case. To change the case, pass a callback, such as `(match) => match[1].toUpperCase()`.
- **Breaking:** `$0`, `\1` and `${1}` work now, and a group that took no part in the match gives an empty text. To write one of them as it is, put a backslash before it, as in `\$0`. Two backslashes give one.
- A class passed as the replacement becomes its source code, instead of throwing `Class constructor Panel cannot be invoked without 'new'`.
