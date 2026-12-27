---
"@tolki/data": minor
---

Functions that look inside each item by key now read that key the way Laravel's `data_get()` does. `*`, `{first}` and `{last}` work in `dataChunkBy()`, `dataContains()`, `dataContainsStrict()`, `dataKeyBy()`, `dataPluck()`, `dataSort()` and `dataSortDesc()`. A `Date` becomes the text that Laravel gives a date, such as `2026-01-01 00:00:00`.

- **Breaking:** a second `*` in a `dataPluck()` path flattens the result by one level. `dataPluck(shops, "shelves.*.books.*.id")` gives one list of ids per shop, not one per shelf, so remove a `.flat()` that you added for this. The result type changes the same way.
- **Breaking:** a `*` over a class instance finds nothing, unless the instance can be looped over. Pass a callback to read its fields.
- **Breaking:** `{first}` and `{last}` in a key read the first and last item, and throw an `InvalidArgumentException` on text, a number, a boolean or `null`. Write `"\\{first}"` or `"\\{last}"` for a key that is spelled that way.
- **Breaking:** for an object or a `Map`, `dataSort()`, `dataSortDesc()` and `dataKeyBy()` read `"a.b"` as the key `b` inside `a`, and no longer match a key that is spelled `"a.b"`. Pass a callback to read such a key.
- **Breaking:** `dataSort(data, "")` and `dataSortDesc(data, "")` read the key `""`. Leave the key out to compare whole items.
- **Breaking:** `dataSort()` and `dataSortDesc()` of a list place `undefined` items where they place `null`, instead of last, and pass them to a function in a list of sort rules. Filter them out first if you need the old order, or if your function cannot take `undefined`.
- **Breaking:** `dataKeyBy()` throws for an item whose key is an array, a class, or an object that keeps the default `toString()`. Pass a callback that returns text or a number.
- **Breaking:** `dataAdd()`, `dataSet()` and `dataPush()` throw a `TypeError` for an array, or an object that keeps the default `toString()`, as the key. An array of one key, such as `["a.b"]`, used to work. Any other such key was ignored for a list, and stored under its text, such as `"a,b"`, for an object. Write the path as text, such as `"a.b"`. `dataAdd()` also throws for a `Date`.
- **Breaking:** `dataPull()` throws a `TypeError` for an array, a function or an object as the key. An array of one key, such as `["a"]`, used to work, and most others gave the default. Pass the key itself.
- **Breaking:** `dataGet()` reads an array as a path, as Laravel does, so `["a", "b"]` finds what `"a.b"` finds. It looked for the key `a,b`, so write `"a,b"` to read such a key. An empty array gives the data itself, where it gave the default. For an object or a `Map`, an array that holds a `Date` or another object throws a `TypeError`. TypeScript refuses an array as the key, so this matters in plain JavaScript.
- **Breaking:** `dataPrepend()` throws a `TypeError` for an array, a function or an object, such as a `Date`, as the key. It used the text of that key. Pass the key as text or a number. TypeScript refuses these keys, so this matters in plain JavaScript.
- **Breaking:** a `Date` beside a string is compared and sorted by its new text, as in `dataContains()`, `dataDiff()`, `dataIntersect()` and `dataSort()`. A string that you made with `String(date)` no longer matches the date.
- **Breaking:** the keys that `dataFrom()`, `dataMapWithKeys()`, `dataKeyBy()` and `dataCombine()` write, the keys that `dataSet()` and `dataPush()` write in an object, the keys that a result takes from a `Map`, the prefix of `dataDot()` and `dataPrependKeysWith()`, and the glue of `dataJoin()` use the new text of a `Date`, instead of JavaScript's `Thu Jan 01 2026 …`. If you look up such a key, write `2026-01-01 00:00:00`. With a `Date` as the key, `dataGet()`, `dataString()`, `dataInteger()`, `dataFloat()`, `dataBoolean()` and `dataItem()` look for the new text too.
- **Breaking:** type correction: in the result of `dataKeyBy(rows, "created_at")`, the key of a `Date` is typed `string`, not `string | number`. A variable typed `Record<string | number, Row>` still takes the result. If a function of your own reads the key type from the record and refuses a number now, pass the text of the date, such as `"2026-01-01 00:00:00"`.
- **Breaking:** `dataPrependKeysWith()` turns a prefix that is not a string into text as PHP does: `true` gives `1`, `false` and `null` give no prefix, an array or a plain object gives `Array`, and a function throws an error. For a list, a number goes before each index and is no longer added to it. TypeScript refuses these values, so this matters in plain JavaScript.
- **Breaking:** `dataExists()` is `false` for a function, an array or an object as the key, instead of matching a key that is spelled like it. Pass the key as text or a number.
- **Breaking:** `dataHas()`, `dataHasAll()` and `dataHasAny()` are `false` for a `Date` as the key, instead of matching a key that is spelled like `String(date)`. Pass the key as text. TypeScript refuses a `Date` there, so this matters in plain JavaScript.
- `dataKeyBy()` accepts a list of keys, such as `dataKeyBy(orders, ["customer", "id"])`.
- TypeScript accepts a `dataKeyBy()` callback that returns a boolean, an enum case, a `Date`, or another object that defines `toString()`. It still refuses one that returns an array, a `Map` or a `Set`.
- A key can go through a collection or an object that answers like one, such as `dataContains(orders, "items.total", 5)` where `items` is a collection.
- A path such as `"orders.7.total"` finds item `7` of a nested collection even when that collection is your own subclass and its `all()` leaves the item out, as in Laravel.
- `"\\*"` reads a key that is spelled `*`.
- A `*` over a keyed collection gives its items in the order they were stored, not sorted by a numeric key.
- `dataJoin()` writes a `Date` as text, and `dataPluck()` takes one as the key of an item. Both threw an error.
- The text of a `Date` is in the time zone of the machine. To choose another one, call `useTimezone()` from `@tolki/support`, which is now installed with this package. With pnpm or Yarn Plug'n'Play, add it to the `package.json` of your app too.
