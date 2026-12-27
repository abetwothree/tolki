---
"@tolki/arr": minor
---

Functions that look inside each item by key now read that key the way Laravel's `data_get()` does. `*`, `{first}` and `{last}` work in `chunkBy()`, `contains()`, `containsStrict()`, `keyBy()`, `pluck()`, `sort()` and `sortDesc()`. A `Date` becomes the text that Laravel gives a date, such as `2026-01-01 00:00:00`.

- **Breaking:** a second `*` in a `pluck()` path flattens the result by one level. `pluck(shops, "shelves.*.books.*.id")` gives one list of ids per shop, not one per shelf, so remove a `.flat()` that you added for this. The result type changes the same way.
- **Breaking:** a `*` over a class instance finds nothing, unless the instance can be looped over. Pass a callback to read its fields.
- **Breaking:** `{first}` and `{last}` in a key read the first and last item, and throw an `InvalidArgumentException` on text, a number, a boolean or `null`. Write `"\\{first}"` or `"\\{last}"` for a key that is spelled that way.
- **Breaking:** `sort(rows, "")` and `sortDesc(rows, "")` read the key `""`. Leave the key out to compare whole items.
- **Breaking:** `sort()` and `sortDesc()` place `undefined` items where they place `null`, instead of last, and pass them to a function in a list of sort rules. Filter them out first if you need the old order, or if your function cannot take `undefined`.
- **Breaking:** `keyBy()` throws for an item whose key is an array, a class, or an object that keeps the default `toString()`. Pass a callback that returns text or a number.
- **Breaking:** `add()`, `set()` and `push()` throw a `TypeError` for an array, or an object that keeps the default `toString()`, as the key. An array of one key, such as `["0.name"]`, used to work. For any other such key, `add()` and `set()` stored the value under its text, such as `"a,b"`, and `push()` ignored it. Write the path as text, such as `"0.name"`. `add()` also throws for a `Date`.
- **Breaking:** `pull()` throws a `TypeError` for an array, a function or an object as the key. An array of one key, such as `[0]`, used to work, and most others gave the default. Pass the key itself.
- **Breaking:** with a collection as the data, `get()` throws a `TypeError` for an array or an object, such as a `Date`, as the key. `string()`, `integer()`, `float()`, `boolean()` and `arrayItem()` throw one for an array, or an object that keeps the default `toString()`. They did not read a collection, so they gave the default for every key. Pass the key as text or a number. TypeScript refuses these calls, so this matters in plain JavaScript.
- **Breaking:** `prepend()` throws a `TypeError` for an array, a function or an object, such as a `Date`, as the key. It used the text of that key. Pass the key as text or a number. TypeScript refuses these keys, so this matters in plain JavaScript.
- **Breaking:** a `Date` beside a string is compared and sorted by its new text, as in `contains()`, `diff()`, `intersect()` and `sort()`. A string that you made with `String(date)` no longer matches the date.
- **Breaking:** the keys that `from()`, `keyBy()`, `combine()` and `set()` write, the prefix of `dot()` and `prependKeysWith()`, the glue of `join()`, and the texts of `toCssClasses()` and `toCssStyles()` use the new text of a `Date`, instead of JavaScript's `Thu Jan 01 2026 …`. If you look up such a key, write `2026-01-01 00:00:00`.
- **Breaking:** type correction: the key of a `Date` is typed `string`, not `string | number`, in the result of `keyBy(rows, "created_at")`, and in a callback of `first()` or `last()` that gets the key of a `Map`. A variable typed `Record<string | number, Row>` still takes the result. TypeScript refuses to compare such a key with a number now. If a function of your own reads the key type from the record and refuses a number now, pass the text of the date, such as `"2026-01-01 00:00:00"`.
- **Breaking:** `prependKeysWith()` turns a prefix that is not a string into text as PHP does. A number goes before each index and is no longer added to it, `true` gives `1`, an array or a plain object gives `Array`, and a function throws an error. TypeScript refuses these values, so this matters in plain JavaScript.
- **Breaking:** `exists()` is `false` for an array or an object as the key, instead of matching an index that is spelled like it. Pass the key as text or a number.
- A key can go through a collection or an object that answers like one, such as `contains(orders, "items.total", 5)` where `items` is a collection.
- A path such as `"orders.7.total"` finds item `7` of a nested collection even when that collection is your own subclass and its `all()` leaves the item out, as in Laravel.
- `keyBy()` accepts a list of keys, such as `keyBy(orders, ["customer", "id"])`.
- TypeScript accepts a `keyBy()` callback that returns a boolean, an enum case, a `Date`, or another object that defines `toString()`. It still refuses one that returns an array, a `Map` or a `Set`.
- In a `Map` inside a list, a path finds an entry whose key is a `Date`, or another object with a `toString()` of its own, under its text, as in `get(list, "0.2026-01-01 00:00:00")`. `get()`, `has()` and `forget()` found nothing there, and `set()` added a second entry.
- `"\\*"` reads a key that is spelled `*`.
- A `*` over a keyed collection gives its items in the order they were stored, not sorted by a numeric key.
- `sort()` and `sortDesc()` by one key, such as `sort(rows, "name")`, are faster on long lists, because they read each item's key once.
- `join()` writes a `Date` as text, and `pluck()` takes one as the key of an item. Both threw an error.
- The text of a `Date` is in the time zone of the machine. To choose another one, call `useTimezone()` from `@tolki/support`, which is now installed with this package. With pnpm or Yarn Plug'n'Play, add it to the `package.json` of your app too.
