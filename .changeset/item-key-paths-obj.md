---
"@tolki/obj": minor
---

Functions that look inside each item by key now read that key the way Laravel's `data_get()` does. `*`, `{first}` and `{last}` work in `chunkBy()`, `contains()`, `containsStrict()`, `keyBy()`, `pluck()`, `sort()` and `sortDesc()`.

- **Breaking:** a second `*` in a `pluck()` path flattens the result by one level. `pluck(shops, "shelves.*.books.*.id")` gives one list of ids per shop, not one per shelf, so remove a `.flat()` that you added for this. The result type changes the same way.
- **Breaking:** a `*` over a class instance finds nothing, unless the instance can be looped over. Pass a callback to read its fields.
- **Breaking:** `{first}` and `{last}` in a key read the first and last item, and throw an `InvalidArgumentException` on text, a number, a boolean or `null`. Write `"\\{first}"` or `"\\{last}"` for a key that is spelled that way.
- **Breaking:** `sort()`, `sortDesc()` and `keyBy()` read `"a.b"` as the key `b` inside `a`, and no longer match a key that is spelled `"a.b"`. Pass a callback to read such a key.
- **Breaking:** `sort(data, "")` and `sortDesc(data, "")` read the key `""`. Leave the key out to compare whole items.
- **Breaking:** `keyBy()` throws for an item whose key is an array, a class, a `Date`, or another object that keeps the default `toString()`. Pass a callback that returns text or a number.
- **Breaking:** `add()`, `set()` and `push()` throw a `TypeError` for an array, a `Date`, or another object that keeps the default `toString()`, as the key. An array of one key, such as `["a.b"]`, used to work, and any other such key stored the value under its text, such as `"a,b"`. Write the path as text, such as `"a.b"`.
- **Breaking:** `exists()` is `false` for a function, an array or an object as the key, instead of matching a key that is spelled like it. Pass the key as text.
- A key can go through a collection or an object that answers like one, such as `contains(orders, "items.total", 5)` where `items` is a collection.
- A path such as `"orders.7.total"` finds item `7` of a nested collection even when that collection is your own subclass and its `all()` leaves the item out, as in Laravel.
- `keyBy()` accepts a list of keys, such as `keyBy(orders, ["customer", "id"])`.
- TypeScript accepts a `keyBy()` callback that returns an enum case or an object that defines `toString()`. It still refuses one that returns an array, a `Date`, a `Map` or a `Set`.
- `"\\*"` reads a key that is spelled `*`.
- A `*` over a keyed collection gives its items in the order they were stored, not sorted by a numeric key.
- `sort()` and `sortDesc()` by one key, such as `sort(rows, "name")`, are faster on large objects, because they read each item's key once.
