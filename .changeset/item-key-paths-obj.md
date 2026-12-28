---
"@tolki/obj": minor
---

Functions that look inside each item by key now read that key the way Laravel's `data_get()` does. `*`, `{first}` and `{last}` work in `chunkBy()`, `contains()`, `containsStrict()`, `keyBy()`, `pluck()`, `sort()` and `sortDesc()`. A `Date` becomes the text that Laravel gives a date, such as `2026-01-01 00:00:00`.

- **Breaking:** a second `*` in a `pluck()` path flattens the result by one level. `pluck(shops, "shelves.*.books.*.id")` gives one list of ids per shop, not one per shelf, so remove a `.flat()` that you added for this. The result type changes the same way.
- **Breaking:** a `*` over a class instance finds nothing, unless the instance can be looped over. Pass a callback to read its fields.
- **Breaking:** `{first}` and `{last}` in a key read the first and last item, and throw an `InvalidArgumentException` on text, a number, a boolean or `null`. Write `"\\{first}"` or `"\\{last}"` for a key that is spelled that way.
- **Breaking:** `sort()`, `sortDesc()` and `keyBy()` read `"a.b"` as the key `b` inside `a`, and no longer match a key that is spelled `"a.b"`. Pass a callback to read such a key.
- **Breaking:** `sort(data, "")` and `sortDesc(data, "")` read the key `""`. Leave the key out to compare whole items.
- **Breaking:** `keyBy()` throws for an item whose key is an array, a class, or an object that keeps the default `toString()`. Pass a callback that returns text or a number.
- **Breaking:** `add()`, `set()` and `push()` throw a `TypeError` for an array, or an object that keeps the default `toString()`, as the key. An array of one key, such as `["a.b"]`, used to work, and any other such key stored the value under its text, such as `"a,b"`. Write the path as text, such as `"a.b"`. `add()` also throws for a `Date`.
- **Breaking:** `pull()` throws a `TypeError` for an array, a function or an object as the key. An array of one key, such as `["a"]`, used to work, and most others gave the default. Pass the key itself.
- **Breaking:** `get()` throws a `TypeError` for an array or an object, such as a `Date`, a `URL` or a `Stringable` from `@tolki/str`, as the key. One whose text was a key used to work, such as `["a"]` for the key `a`, and any other array gave the default. Pass `String(key)` instead. For a `Date`, pass the new text, such as `"2026-01-01 00:00:00"`, because `String(date)` gives JavaScript's. TypeScript refuses these keys, so this matters in plain JavaScript.
- **Breaking:** `prepend()` throws a `TypeError` for an array, a function or an object, such as a `Date`, as the key. It used the text of that key. Pass the key as text or a number. TypeScript refuses these keys, so this matters in plain JavaScript.
- **Breaking:** a `Date` beside a string is compared and sorted by its new text, as in `contains()`, `diff()`, `intersect()` and `sort()`. A string that you made with `String(date)` no longer matches the date.
- **Breaking:** the keys that `from()`, `keyBy()`, `combine()`, `set()` and `push()` write, the keys that a result takes from a `Map`, the prefix of `dot()` and `prependKeysWith()`, and the glue of `join()` use the new text of a `Date`, instead of JavaScript's `Thu Jan 01 2026 …`. If you look up such a key, write `2026-01-01 00:00:00`. With a `Date` as the key, `string()`, `integer()`, `float()`, `boolean()` and `objectItem()` look for the new text too.
- **Breaking:** type correction: the key of a `Date` is typed `string`, not `string | number`, in `keys()`, `divide()` and `flip()` of a `Map`, in a callback that gets the key of a `Map`, and in the result of `keyBy(rows, "created_at")`. A variable typed `(string | number)[]` or `Record<string | number, Row>` still takes them. TypeScript refuses a number for such a key now, as in `keys(map).includes(5)`. Write the text of the date there, such as `"2026-01-01 00:00:00"`.
- **Breaking:** `prependKeysWith()` turns a prefix that is not a string into text as PHP does: `true` gives `1`, `false` and `null` give no prefix, an array or a plain object gives `Array`, and a function throws an error. TypeScript refuses these values, so this matters in plain JavaScript.
- **Breaking:** `exists()` is `false` for a function, an array or an object as the key, instead of matching a key that is spelled like it. Pass the key as text.
- **Breaking:** `has()`, `hasAll()` and `hasAny()` are `false` for a `Date` as the key, instead of matching a key that is spelled like `String(date)`. Pass the key as text. TypeScript refuses a `Date` there, so this matters in plain JavaScript.
- A key can go through a collection or an object that answers like one, such as `contains(orders, "items.total", 5)` where `items` is a collection.
- A path such as `"orders.7.total"` finds item `7` of a nested collection even when that collection is your own subclass and its `all()` leaves the item out, as in Laravel.
- `keyBy()` accepts a list of keys, such as `keyBy(orders, ["customer", "id"])`.
- TypeScript accepts a `keyBy()` callback that returns an enum case, a `Date`, or another object that defines `toString()`. It still refuses one that returns an array, a `Map` or a `Set`.
- A function that takes a path finds an entry of a `Map` whose key is a `Date`. Pass the text that `keys()` gives, such as `"2026-01-01 00:00:00"`. `get()` and `has()` found nothing there. In a nested `Map`, `forget()` removed nothing and `set()` added a second entry. For two dates of the same second, `get()` gives the value of the last one, and `forget()` removes both. In a `Map` inside the data, `set()` changes the last one and keeps the other. When the `Map` is the data itself, `set()` gives a plain object, which holds that text once.
- `"\\*"` reads a key that is spelled `*`.
- A `*` over a keyed collection gives its items in the order they were stored, not sorted by a numeric key.
- `sort()` and `sortDesc()` by one key, such as `sort(rows, "name")`, are faster on large objects, because they read each item's key once.
- `join()` writes a `Date` as text, and `pluck()` takes one as the key of an item. Both threw an error.
- The text of a `Date` is in the time zone of the machine. To choose another one, call `useTimezone()` from `@tolki/support`, which is now installed with this package. With pnpm or Yarn Plug'n'Play, add it to the `package.json` of your app too.
