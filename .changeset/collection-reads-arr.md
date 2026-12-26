---
"@tolki/arr": minor
---

A missing index of a list, such as index 1 of `[1, , 3]`, is no longer an item, and a collection is read by its items and keys, both as Laravel does.

- **Breaking:** no function calls your callback for a missing index. `map(new Array(3), () => "x")` gives `[]`, where it gave `["x", "x", "x"]`. Use `Array.from({ length: 3 }, () => "x")` instead. An index that holds `undefined` is still an item.
- **Breaking:** functions that build a new list leave a missing index out. `values([1, , 3])` gives `[1, 3]`, where it gave `[1, undefined, 3]`. So do `join()`, `chunk()`, `flatten()`, `pluck()`, `reject()`, `reverse()`, `slice()`, `sort()`, `take()`, `where()` and others.
- **Breaking:** `map()`, `mapSpread()`, `select()`, `add()` and `push()` keep a missing index between items, and leave out one after the last item. `map([1, , 3], (value) => value)` gives `[1, , 3]`, where it gave `[1, undefined, 3]`. Pass `values(list)` to get a list without gaps.
- **Breaking:** `has([1, , 3], 1)` gives `false`, where it gave `true`. `get()` gives the default for a missing index, and `keys()` leaves it out.
- **Breaking:** `shift()` and `pop()` take an item, not a missing index. `pop([1, 2, , ])` gives `2`, where it gave `undefined`.
- **Breaking:** `sortRecursive()` and `sortRecursiveDesc()` sort a list with a missing index by its keys, as Laravel does. `sortRecursive([3, , 1])` gives `[3, 1]`, where it gave `[1, 3, , ]`. To sort by value, pass `values(list)`.
- **Breaking:** `forget()` and `pull()` close every gap of a list that loses an item. `forget([1, 2, , 4], 0)` gives `[2, 4]`, where it gave `[2, , 4]`. In any other list they keep a missing index between items, and leave out one after the last item. Pass `values(list)` to close the gaps.
- **Breaking:** `chunk()` with `preserveKeys` and a size that is no whole number gives whole keys. `chunk([1, 2, 3], 1.5, true)` gives `[{ 0: 1 }, { 1: 2, 2: 3 }]`, where it gave `[{ 0: 1 }, { 1.5: 2, 2.5: 3 }]`.
- **Breaking:** `query()` writes nothing for a collection. `query([1, collect([2])])` gives `"0=1"`, where it also wrote the fields of the collection's class. Pass `collection.all()`.
- **Breaking:** `get()`, `has()` and functions built on them, such as `string()`, `hasAny()` and `add()`, read a collection inside a list by its keys. `get([collect({ name: "Ana" })], "0.name")` gives `"Ana"`, where it gave `null`. They no longer find the fields of its class, such as `"0.items"`.
- **Breaking:** an object of your own class with `all()`, `offsetExists()` and `offsetGet()` is read as a collection too. `get([store], "0.name")` gives the item under the key `name`, through `offsetGet()`, where it gave the field `name`. `from(store)` gives what its `all()` gives, and `query()` writes nothing for it. Read a field on the object itself, as in `store.name`.
- **Breaking:** `from()` keeps the keys of a collection. `from(collect({ a: 1 }))` gives `{ a: 1 }`, where it gave `[1]`. For a list, call `collection.values().all()`.
- **Breaking:** `every()` and `some()` pass the keys of a collection to the callback, not the positions of its items. `some(collect({ a: 1 }), (value, key) => key === "a")` gives `true`, where it gave `false`.
- **Breaking:** in TypeScript, that key can be a string, so `(value, key: number) => …` is refused for a keyed collection. Leave the type out, or write `key: string | number`.
- **Breaking:** in TypeScript, a path into a collection is typed by the item. `get([collect({ n: 1 })], "0.n")` is typed `number | null`, where it was typed as the collection.
- **Breaking:** in TypeScript, `pull(rows, "0.name").value` is typed by the path, such as `string | null`, where it was typed as the whole row. A path that ends at a value of type `any` is typed `any`, where it was typed as the whole row too. Name the type where you need one, as in `get(rows, "0.meta") as Record<string, any>`.
- **Breaking:** in TypeScript, the callback of `mapWithKeys()` gets the type of the item when the list can be `null`, where it got `unknown`. Remove a cast that does not fit the item.
- **Breaking:** in a generic function, TypeScript can ask for more. When `items` is a `Collection<T>`, write `get(rows, "0.items.0.id", 0) as number`. When a callback gives a `T` or a text, write `mapWithKeys<T, T | "none">(rows, callback)`.
- **Breaking:** when your own subclass of `Collection` leaves an item out in its `all()`, `first()` with a callback now reads that item, and so does `mapSpread()` in a row. When the item is `secret: "x"`, `first(user, (value) => value === "x")` gives `"x"`, where it gave `null`. Pass `user.all()` to keep it out. `from()` now leaves it out.
- **Breaking:** `get()`, `has()` and functions built on them find such an item too. `get([user], "0.secret")` gives `"x"`, where it gave `null`. Do not pass them a path from outside, such as from a URL, when a collection in the data hides an item.
- **Breaking:** in plain JavaScript, `get()`, `has()`, `flatten()`, `pluck()`, `collapse()` and `mapSpread()` read the items of a collection that you pass as the data itself. `get(collect({ name: "Ana" }), "name")` gives `"Ana"`, where it gave `null`. TypeScript refuses these calls, as before: pass `collection.all()` there.
- **Breaking:** in plain JavaScript, `take()`, `unshift()`, `chunk()`, `add()` and `combine()` throw a `TypeError` for a collection as their first argument, where they gave a result by chance. Call the collection's own method instead, as in `collect([1, 2]).take(1).all()`. For `chunk()` that is `chunk(size, false)`, and for `add()` it is `getOrPut(key, value)`. `combine()` still reads a collection of values, its second argument.
- `sole([, 1])` gives `1`, where it threw, because the list has one item.
- `mapWithKeys()` reads the items of a collection that the callback returns, and TypeScript accepts such a callback now.
