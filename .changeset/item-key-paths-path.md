---
"@tolki/path": major
---

One reader now looks up a key inside an item for every `@tolki` package, with the rules of Laravel's `data_get()`.

- **Breaking:** the `@tolki/path/pluck` entry and its functions are gone. Use `itemReader()`, `itemPathReader()`, `readItemPath()`, `itemHasPath()` and `readItemKey()` from `@tolki/path/item` instead.
- **Breaking:** `setObjectValue()`, `setMixed()`, `setMixedImmutable()`, `pushWithPath()` and `pushMixed()` throw a `TypeError` for an array, a `Date`, or another object that keeps the default `toString()`, as the key.
- Add `sortSpecsComparator()`, which builds the comparator of a sort list, and `rejectIllegalKey()`, which throws for a key PHP refuses.
