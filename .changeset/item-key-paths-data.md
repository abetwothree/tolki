---
"@tolki/data": minor
---

Functions that look inside each item by key now read that key the way Laravel's `data_get()` does. `*`, `{first}` and `{last}` work in `dataChunkBy()`, `dataContains()`, `dataContainsStrict()`, `dataKeyBy()`, `dataPluck()`, `dataSort()` and `dataSortDesc()`.

- **Breaking:** a second `*` in a `dataPluck()` path flattens the result by one level. `dataPluck(shops, "shelves.*.books.*.id")` gives one list of ids per shop, not one per shelf, so remove a `.flat()` that you added for this. The result type changes the same way.
- **Breaking:** a `*` over a class instance finds nothing, unless the instance can be looped over. Pass a callback to read its fields.
- **Breaking:** `{first}` and `{last}` in a key read the first and last item, and throw an `InvalidArgumentException` on text, a number, a boolean or `null`. Write `"\\{first}"` or `"\\{last}"` for a key that is spelled that way.
- **Breaking:** for an object or a `Map`, `dataSort()`, `dataSortDesc()` and `dataKeyBy()` read `"a.b"` as the key `b` inside `a`, and no longer match a key that is spelled `"a.b"`. Pass a callback to read such a key.
- **Breaking:** `dataSort(data, "")` and `dataSortDesc(data, "")` read the key `""`. Leave the key out to compare whole items.
- **Breaking:** `dataSort()` and `dataSortDesc()` of a list place `undefined` items where they place `null`, instead of last. Filter them out first if you need the old order.
- **Breaking:** `dataKeyBy()` throws for an item whose key is an array, a class, a `Date`, or another object without its own `toString()`. Pass a callback that returns text or a number.
- **Breaking:** `dataAdd()`, `dataSet()` and `dataPush()` throw a `TypeError` for an array, a `Date`, or another object without its own `toString()`, as the key, instead of storing the value under its text, such as `"a,b"`, or ignoring it. Write the path as text, such as `"a.b"`.
- `dataKeyBy()` accepts a list of keys, such as `dataKeyBy(orders, ["customer", "id"])`.
- TypeScript accepts a `dataKeyBy()` callback that returns a boolean, an enum case, or an object with its own `toString()`.
- A key can go through a collection or an object that answers like one, such as `dataContains(orders, "items.total", 5)` where `items` is a collection.
- `"\\*"` reads a key that is spelled `*`.
- A `*` over a keyed collection gives its items in the order they were stored, not sorted by a numeric key.
