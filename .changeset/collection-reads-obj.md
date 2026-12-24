---
"@tolki/obj": minor
---

A missing index of a list inside an object, such as index 1 of `[1, , 3]`, is no longer an item, and a collection is read by its items and keys, both as Laravel does.

- **Breaking:** `flatten({ a: [1, , 3] })` gives `[1, 3]`, where it gave `[1, undefined, 3]`. `from([1, , 3])` gives `{ 0: 1, 2: 3 }`, where it gave `{ 0: 1, 1: undefined, 2: 3 }`. An index that holds `undefined` is still an item.
- **Breaking:** `mapSpread()` does not pass a missing index of a row to the callback, so the arguments after it move up. `mapSpread({ a: [1, , 3] }, (x, y) => y)` gives `{ a: 3 }`, where it gave `{ a: undefined }`.
- **Breaking:** `forget({ a: [1, , 3] }, "a.0")` gives `{ a: [3] }`, where it gave `{ a: [, 3] }`. `set()` and `push()` keep a missing index where it is: `push({ a: [1, , 3] }, "a", 4)` gives `{ a: [1, , 3, 4] }`, where it gave `{ a: [1, undefined, 3, 4] }`.
- **Breaking:** `query()` writes nothing for a collection, on its own or inside other data. `query({ page: collect([1]), sort: "name" })` gives `"sort=name"`, where it also wrote the fields of the collection's class.
- **Breaking:** `get()`, `has()` and functions built on them, such as `string()` and `hasAny()`, read a collection by its keys, on its own or inside other data. `get({ user: collect({ name: "Ana" }) }, "user.name")` gives `"Ana"`, where it gave `null`.
- **Breaking:** they no longer find the fields of the collection's class. `get(collect({ name: "Ana" }), "items")` gives `null`, where it gave `{ name: "Ana" }`. Read the key itself, as in `get(collection, "name")`.
- **Breaking:** `flatten()`, `pluck()`, `mapSpread()` and `from()` read the items of a collection. `flatten(collect({ a: 1 }))` gives `[1]`, where it gave `[]`. `pluck(collect([{ v: 1 }]), "v")` gives `[1]`, where it gave `[]`. `from(collect({ a: 1 }))` gives `{ a: 1 }`, where it gave the fields of the class.
- **Breaking:** when your own subclass of `Collection` leaves an item out in its `all()`, `first()` and `some()` with a callback, `flatten()`, `pluck()` and `mapSpread()` still read that item. When the item is `secret: "x"`, `first(user, (value) => value === "x")` gives `"x"`, where it gave `null`. Pass `user.all()` to keep it out. `from()` now leaves it out. `last()` already did.
- `mapWithKeys()` reads the items of a collection that the callback returns, where it gave the fields of its class.
