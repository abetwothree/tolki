---
"@tolki/collection": patch
---

A class passed where Laravel takes a class name is used as a value or a key instead of being called, which threw `Class constructor Panel cannot be invoked without 'new'`.

- `contains()`, `search()`, `before()`, `after()`, `reject()`, `skipUntil()`, `takeWhile()` and similar methods compare items with the class, so `collect([Panel]).contains(Panel)` is `true`.
- `where()`, `sortBy()`, `groupBy()`, `keyBy()`, `pluck()`, `sum()` and the other methods that take a key read the class as a key that no item holds.
- `random()` throws an `InvalidArgumentException` for a class passed as the count.
- `when()` and `unless()` throw `Value of type … is not callable` for a PHP-truthy default that is not a function.
- `chunkBy()` reads a wildcard path such as `"a.*.b"`, an empty path (`[]`) and items that are collections as Laravel does, instead of putting all the items in one chunk.
- A subclass that overrides `useAsCallable()` now has its answer used by `contains()`, `some()`, `doesntContain()`, `containsStrict()`, `doesntContainStrict()`, `search()`, `before()`, `after()`, `chunkBy()`, `implode()` and `random()`. The same goes for `groupBy()`, `keyBy()`, `sortBy()`, `sortByDesc()`, `unique()`, `uniqueStrict()`, `duplicates()`, `duplicatesStrict()`, `every()`, `partition()`, `sum()`, `avg()`, `average()`, `min()` and `max()`.
- `countBy()` no longer uses a subclass's override of `valueRetriever()`, as in Laravel.
