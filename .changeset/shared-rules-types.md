---
"@tolki/types": minor
---

- **Breaking:** type correction: `StringSubject`, the type of a subject of `replace()`, `remove()` and `replaceMatches()` in `@tolki/str`, no longer accepts a function, nor an instance with a private or protected member named `call`. A function passed as an object of strings, so a call with its arguments in the wrong order compiled. Pass the subject as the third argument, or as the second for `remove()`.
