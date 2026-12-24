---
"@tolki/collection": minor
---

A plain object, a `Date` or a class instance from another frame, such as an iframe, is read like one of your own page.

- **Breaking:** `join()`, `implode()` and `keyBy()` throw when they have to write a `Date` from an iframe as text, or an instance from one whose class has no `toString()`. They used a text such as `[object Object]`. Turn the value into text first, for example with `toISOString()`.
- **Breaking:** `groupBy()` throws a `TypeError` when the key of an item holds such a date or instance. Pass a callback that gives its text.
- **Breaking:** `keyBy()` throws a `TypeError` when the key of an item holds a plain object from an iframe. It filed the item under `[object Object]`.
- `groupBy()` files an item under each value of a plain object from an iframe, not under `[object Object]`.
- `dot()`, `flatten()`, `collapse()`, `mergeRecursive()` and `replaceRecursive()` look inside a plain object from an iframe, `filter()` drops an empty one, and `implode()` writes `Array` for one.
- Strict comparisons, such as `containsStrict()`, `uniqueStrict()`, `whereStrict()` and `where()` with `===`, find an equal plain object that has a field named `constructor` or comes from an iframe. An object made with `Object.create(other)` matches only itself, like a class instance.
