---
"@tolki/collection": minor
---

A plain object, a `Date` or a class instance from another frame, such as an iframe, is read like one of your own page.

- **Breaking:** `join()`, `implode()` and `keyBy()` throw when they have to write a `Date` from an iframe as text, or an instance from one whose class has no `toString()`. They used a text such as `[object Object]`. Turn the value into text first, for example with `toISOString()`.
- **Breaking:** `groupBy()` throws a `TypeError` when the key of an item holds such a date or instance. Pass a callback that gives its text.
- **Breaking:** `keyBy()` throws a `TypeError` when the key of an item holds a plain object from an iframe. It filed the item under `[object Object]`.
- **Breaking:** `pluck()` with a key throws a `TypeError` when the key of an item holds a `Date`, a plain object or an instance without a `toString()` from an iframe. It filed the value under its text. Turn the key into text first.
- **Breaking:** an empty plain object from an iframe counts as an empty array, so it is falsy. With the callback `(item) => item`, `where()` drops it and `every()` gives `false`. If the collection holds nothing else, `first()` gives `null`, and `sole()` and `firstOrFail()` throw an `ItemNotFoundException`. With one as the condition, `unless()` runs its callback and `when()` does not.
- **Breaking:** strict comparisons, such as `containsStrict()` and `uniqueStrict()`, match an object made with `Object.create(other)` only with itself, like a class instance. Two with equal fields used to match. Copy such an object with `{ ...item }` first.
- `groupBy()` files an item under each value of a plain object from an iframe, not under `[object Object]`.
- `dot()`, `flatten()`, `collapse()`, `mergeRecursive()` and `replaceRecursive()` look inside a plain object from an iframe, `filter()` drops an empty one, and `implode()` writes `Array` for one.
- Strict comparisons, such as `containsStrict()`, `uniqueStrict()`, `whereStrict()` and `where()` with `===`, find an equal plain object that has a field named `constructor` or comes from an iframe.
- Every method that sorts values or asks which one is larger, such as `sortBy()`, `max()`, `median()`, `whereBetween()` and `where()` with `<` or `>`, compares dates from an iframe by their time. They read any two as equal.
