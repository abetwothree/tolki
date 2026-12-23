---
"@tolki/path": patch
---

Reading a value with a class or another function as the key finds nothing, instead of matching a key spelled like its source code.

- `setObjectValue()`, `setMixed()`, `setMixedImmutable()` and `pushWithPath()` throw a `TypeError` for a function key.
