---
"@tolki/path": minor
---

A plain object, a `Date` or a class instance from another frame, such as an iframe, is read like one of your own page.

- **Breaking:** the functions that write under a key, such as `setMixed()` and `pushWithPath()`, throw a `TypeError` for an object from an iframe passed as the key. They wrote the value under `[object Object]`, or not at all. Pass a string or a number.
- `setMixed()` keeps the other entries of a nested object from an iframe, `forgetKeysObject()` removes a key inside one, and `dotFlatten()` looks inside it.
