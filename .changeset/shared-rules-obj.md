---
"@tolki/obj": minor
---

A plain object, a `Date` or a class instance from another frame, such as an iframe, is read like one of your own page.

- **Breaking:** `join()` and `keyBy()` throw for a `Date` from an iframe, or for an instance from one whose class has no `toString()`. They used its text, such as `[object Object]`. Turn the value into text first, for example with `toISOString()`.
- **Breaking:** `keyBy()` throws a `TypeError` when the key of an item holds a plain object from an iframe. It filed the item under `[object Object]`.
- **Breaking:** `pluck()` with a key throws a `TypeError` when the key of an item holds a `Date`, a plain object or an instance without a `toString()` from an iframe. It filed the value under its text. Turn the key into text first.
- **Breaking:** `add()`, `set()` and `push()` throw a `TypeError` for an object from an iframe passed as the key. They wrote the value under `[object Object]`, or not at all. Pass a string or a number.
- **Breaking:** an empty plain object from an iframe counts as an empty array, so it is falsy. With the callback `(item) => item`, `where()` drops it and `every()` gives `false`. If the object holds nothing else, `first()` gives `null` and `sole()` throws an `ItemNotFoundException`.
- **Breaking:** strict comparisons, such as `containsStrict()`, match an object made with `Object.create(other)` only with itself, like a class instance. Two with equal fields used to match. Copy such an object with `{ ...item }` first.
- A plain object from an iframe is accepted as the data. Many functions read it as empty: `keys()` gave `[]`, and `set()` dropped the entries it held.
- `add()` and `set()` keep the other entries of a nested object from an iframe, and `forget()` removes a key inside one.
- `dot()`, `flatten()`, `collapse()` and `sortRecursive()` look inside a nested object from an iframe, `filter()` drops an empty one, and `join()` writes `Array` for one.
- `containsStrict()`, and `skipUntil()`, `skipWhile()`, `takeUntil()` and `takeWhile()` with a value, find an equal plain object that has a field named `constructor` or comes from an iframe.
- Every function that sorts, such as `sort()`, `sortDesc()` and `sortRecursive()`, orders dates from an iframe by their time. They left them where they were.
