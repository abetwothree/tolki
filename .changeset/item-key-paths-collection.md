---
"@tolki/collection": minor
---

Methods that look inside each item by key, such as `where()`, `sortBy()`, `groupBy()`, `keyBy()`, `pluck()` and `sum()`, now read that key the way Laravel's `data_get()` does, including `{first}` and `{last}`.

- **Breaking:** a second `*` in a key flattens the result by one level. `collect(shops).pluck("shelves.*.books.*.id")` gives one list of ids per shop, not one per shelf, so remove a `.flat()` that you added for this. The result type changes the same way.
- **Breaking:** a `*` over a class instance finds nothing, unless the instance can be looped over. Pass a callback to read its fields.
- **Breaking:** `{first}` and `{last}` in a key read the first and last item, and throw an `InvalidArgumentException` on text, a number, a boolean or `null`. Write `"\\{first}"` or `"\\{last}"` for a key that is spelled that way. `value()` cannot read such a key, as in Laravel: use `pluck("\\{first}").whereNotNull().first()` instead.
- **Breaking:** `value()` throws an `InvalidArgumentException` for a key that starts with `{first}` or `{last}` when no item has a key that is spelled that way, and gives `null` for an empty list of keys. Both gave the default.
- **Breaking:** `value()` gives the default when the first item that has the key holds `undefined` there, or is a class instance whose field is `null`. It gave `null`.
- `"\\*"` reads a key that is spelled `*`, except in `value()`.
- A `*` over a keyed collection gives its items in the order they were stored, not sorted by a numeric key.
- A path such as `"orders.7.total"` finds item `7` of a nested collection even when that collection is your own subclass and its `all()` leaves the item out, as in Laravel.
