---
"@tolki/collection": minor
---

A plain object, a `Date` or a class instance from another frame, such as an iframe, is read like one of your own page. A `Date` becomes the text that Laravel gives a date, such as `2026-01-01 00:00:00`.

- **Breaking:** `join()`, `implode()` and `keyBy()` throw when they have to write an instance from an iframe as text and its class has no `toString()`. They used the text `[object Object]`. Turn the value into text first.
- **Breaking:** `groupBy()` throws a `TypeError` when the key of an item holds such an instance. Pass a callback that gives its text.
- **Breaking:** `keyBy()` throws a `TypeError` when the key of an item holds a plain object from an iframe. It filed the item under `[object Object]`.
- **Breaking:** `pluck()` with a key throws a `TypeError` when the key of an item holds a plain object or an instance without a `toString()` from an iframe. It filed the value under its text. Turn the key into text first.
- **Breaking:** an empty plain object from an iframe counts as an empty array, so it is falsy. With the callback `(item) => item`, `where()` drops it and `every()` gives `false`. If the collection holds nothing else, `first()` gives `null`, and `sole()` and `firstOrFail()` throw an `ItemNotFoundException`. With one as the condition, `unless()` runs its callback and `when()` does not.
- **Breaking:** strict comparisons, such as `containsStrict()` and `uniqueStrict()`, match an object made with `Object.create(other)` only with itself, like a class instance. Two with equal fields used to match. Copy such an object with `{ ...item }` first.
- **Breaking:** a `Date` beside a string is compared and sorted by its new text, as in `where()`, `whereIn()`, `contains()`, `search()`, `unique()`, `diff()`, `max()` and `sort()`. A string that you made with `String(date)` no longer matches the date.
- **Breaking:** the keys that `combine()` writes, the keys of a `Map` that you pass to `collect()` or to a method such as `merge()`, `replace()` or `union()`, or return from a `mapWithKeys()` callback, and the glue of `join()` and `implode()` use the new text of a `Date`, instead of JavaScript's `Thu Jan 01 2026 …`. If you look up such a key, write `2026-01-01 00:00:00`.
- **Breaking:** `prepend()` throws a `TypeError` for an array, a function or an object, such as a `Date`, as the key. It used the text of that key. Pass the key as text or a number. TypeScript refuses these keys, so this matters in plain JavaScript.
- **Breaking:** type correction: the key of a `Date` is typed `string`, not `string | number`, in `collect()` of a `Map`, `groupBy()`, `keyBy()`, `pluck()`, `combine()` and `keys()`, and for a `Map` that you pass to `merge()`, `mergeRecursive()`, `replace()`, `replaceRecursive()` or `union()`, or return from `mapWithKeys()`. A variable typed `Collection<Post, string | number, "keyed">` no longer takes such a collection. Write `string` in place of `string | number` there, or leave the type out. TypeScript also refuses to compare such a key with a number.
- `groupBy()`, `keyBy()`, and `pluck()` with a key take a `Date` as the key of an item, and `implode()` and `join()` write one as text. They threw an error.
- In a `Map` inside an item, a key with a dot finds an entry whose key is a `Date`, or another object with a `toString()` of its own, under its text, as in `pluck("prices.2026-01-01 00:00:00")`. It found nothing there.
- The text of a `Date` is in the time zone of the machine. To choose another one, call `useTimezone()` from `@tolki/support`, which is now installed with this package. With pnpm or Yarn Plug'n'Play, add it to the `package.json` of your app too.
- `groupBy()` files an item under each value of a plain object from an iframe, not under `[object Object]`.
- `dot()`, `flatten()`, `collapse()`, `mergeRecursive()` and `replaceRecursive()` look inside a plain object from an iframe, `filter()` drops an empty one, and `implode()` writes `Array` for one.
- Strict comparisons, such as `containsStrict()`, `uniqueStrict()`, `whereStrict()` and `where()` with `===`, find an equal plain object that has a field named `constructor` or comes from an iframe.
- Every method that sorts values or asks which one is larger, such as `sortBy()`, `max()`, `median()`, `whereBetween()` and `where()` with `<` or `>`, compares dates from an iframe by their time. They read any two as equal.
