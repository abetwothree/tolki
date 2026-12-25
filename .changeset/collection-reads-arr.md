---
"@tolki/arr": minor
---

A missing index of a list, such as index 1 of `[1, , 3]`, is no longer an item, and a collection is read by its items and keys, both as Laravel does.

- **Breaking:** no function calls your callback for a missing index. `map(new Array(3), () => "x")` gives `[]`, where it gave `["x", "x", "x"]`. Use `Array.from({ length: 3 }, () => "x")` instead. An index that holds `undefined` is still an item.
- **Breaking:** functions that build a new list leave a missing index out. `values([1, , 3])` gives `[1, 3]`, where it gave `[1, undefined, 3]`, and `join([1, , 3], ",")` gives `"1,3"`, where it gave `"1,,3"`. So do `chunk()`, `flatten()`, `pluck()`, `reject()`, `reverse()`, `slice()`, `sort()`, `take()`, `where()` and others.
- **Breaking:** `map()`, `mapSpread()`, `select()`, `add()` and `push()` keep a missing index where it is. `map([1, , 3], (value) => value)` gives `[1, , 3]`, where it gave `[1, undefined, 3]`. `select([{ v: 1 }, , { v: 3 }], ["v"])` gives `[{ v: 1 }, , { v: 3 }]`, where it gave `[{ v: 1 }, { v: 3 }]`.
- **Breaking:** `has([1, , 3], 1)` gives `false`, where it gave `true`. `get([1, , 3], 1, "none")` gives `"none"`, where it gave `undefined`. `keys([1, , 3])` gives `[0, 2]`, where it gave `[0, 1, 2]`.
- **Breaking:** `shift()` and `pop()` take an item, not a missing index. `pop([1, 2, , ])` gives `2`, where it gave `undefined`.
- **Breaking:** `forget()` and `pull()` close every gap of a list that loses an item, and leave any other list as it is. `forget([1, 2, , 4], 0)` gives `[2, 4]`, where it gave `[2, , 4]`. `forget([1, , 3], 1)` gives `[1, , 3]`, where it gave `[1, 3]`.
- **Breaking:** `chunk()` with `preserveKeys` and a size that is no whole number gives whole keys. `chunk([1, 2, 3], 1.5, true)` gives `[{ 0: 1 }, { 1: 2, 2: 3 }]`, where it gave `[{ 0: 1 }, { 1.5: 2, 2.5: 3 }]`.
- **Breaking:** `query()` writes nothing for a collection, on its own or inside other data. `query({ page: collect([1]), sort: "name" })` gives `"sort=name"`, where it also wrote the fields of the collection's class.
- **Breaking:** `get()`, `has()` and functions built on them, such as `string()` and `hasAny()`, read a collection by its keys, on its own or inside other data. `get([collect({ name: "Ana" })], "0.name")` gives `"Ana"`, where it gave `null`. They no longer find the fields of its class: `get([collect({ name: "Ana" })], "0.items")` gives `null`, where it gave `{ name: "Ana" }`.
- **Breaking:** `flatten()`, `pluck()`, `mapSpread()` and `from()` read the items of a collection. `flatten(collect([1, [2]]))` gives `[1, 2]`, where it gave `[]`. `pluck(collect([{ v: 1 }]), "v")` gives `[1]`, where it gave `[]`. `from(collect({ a: 1 }))` gives `{ a: 1 }`, where it gave `[1]`.
- **Breaking:** when your own subclass of `Collection` leaves an item out in its `all()`, `first()` with a callback, `flatten()`, `pluck()` and `mapSpread()` still read that item. When the item is `secret: "x"`, `first(user, (value) => value === "x")` gives `"x"`, where it gave `null`. Pass `user.all()` to keep it out. `from()` now leaves it out. `last()` already did.
- **Breaking:** in plain JavaScript, `take()`, `unshift()`, `chunk()` and `add()` throw a `TypeError` for a collection, where they gave a result by chance. `take(collect([1, 2]), 1)` gave a collection. Call the collection's own method instead: `collect([1, 2]).take(1).all()` gives `[1]`. For `chunk()` that is `chunk(size, false)`, and for `add()` it is `getOrPut(key, value)`, because a collection's own `add()` appends an item. TypeScript already refused these calls.
- `sole([, 1])` gives `1`, where it threw, because the list has one item.
- `mapWithKeys()` reads the items of a collection that the callback returns.
