---
"@tolki/collection": patch
---

A class passed where Laravel takes a class name is used as a value or a key instead of being called, which threw `Class constructor Panel cannot be invoked without 'new'`.

- `contains()`, `search()`, `before()`, `after()`, `reject()`, `skipUntil()`, `takeWhile()` and similar methods compare items with the class, so `collect([Panel]).contains(Panel)` is `true`.
- `where()`, `sortBy()`, `groupBy()`, `keyBy()`, `pluck()`, `sum()` and the other methods that take a key read the class as a key that no item holds.
- `random()` throws an `InvalidArgumentException` for a class passed as the count.
- `when()` and `unless()` throw `Value of type … is not callable` for a PHP-truthy default that is not a function.
- As in Laravel, `chunkBy()` reads the `*` in a key such as `"a.*.b"` as every item of a list, and it reads a key of an item that is a collection. Before, each of these put all the items in one chunk.
- A subclass that overrides `useAsCallable()` now has its answer used by `contains()`, `some()`, `doesntContain()`, `containsStrict()`, `doesntContainStrict()`, `search()`, `before()`, `after()`, `chunkBy()`, `implode()` and `random()`. The same goes for `groupBy()`, `keyBy()`, `sortBy()`, `sortByDesc()`, `unique()`, `uniqueStrict()`, `duplicates()`, `duplicatesStrict()`, `every()`, `partition()`, `sum()`, `avg()`, `average()`, `min()` and `max()`.
- A subclass's override of `valueRetriever()` is now used by `chunkBy()` and no longer by `countBy()`, as in Laravel.
