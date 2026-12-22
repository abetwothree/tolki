---
"@tolki/obj": patch
---

A class passed where Laravel takes a class name is used as a value or a key instead of being called, which threw `Class constructor Panel cannot be invoked without 'new'`.

- `contains()`, `containsStrict()`, `skipUntil()`, `skipWhile()`, `takeUntil()` and `takeWhile()` compare items with the class.
- `keyBy()`, `chunkBy()`, `pluck()`, `sort()` and `sortDesc()` read the class as a key that no item holds.
- `get()` and `has()` find nothing for a class, instead of matching a key spelled like its source code.
- `random()` throws an `InvalidArgumentException` for a class passed as the count.
- `add()`, `set()` and `push()` throw a `TypeError` for a class or any other function passed as the key, instead of storing the value under the function's source code.
