---
"@tolki/obj": minor
---

A missing index of a list inside an object, such as index 1 of `[1, , 3]`, is no longer an item, and a collection is read by its items and keys, both as Laravel does.

- **Breaking:** `flatten({ a: [1, , 3] })` gives `[1, 3]`, where it gave `[1, undefined, 3]`. `from([1, , 3])` gives `{ 0: 1, 2: 3 }`, where it gave `{ 0: 1, 1: undefined, 2: 3 }`. An index that holds `undefined` is still an item.
- **Breaking:** `mapSpread()` does not pass a missing index of a row to the callback, so the arguments after it move up. `mapSpread({ a: [1, , 3] }, (x, y) => y)` gives `{ a: 3 }`, where it gave `{ a: undefined }`.
- **Breaking:** `forget({ a: [1, , 3] }, "a.0")` gives `{ a: [3] }`, where it gave `{ a: [, 3] }`. `set()` and `push()` keep a missing index between items where it is: `push({ a: [1, , 3] }, "a", 4)` gives `{ a: [1, , 3, 4] }`, where it gave `{ a: [1, undefined, 3, 4] }`. All three leave out a missing index after the last item: `push({ a: [1, 3, , ] }, "a", 4)` gives `{ a: [1, 3, 4] }`, where it gave `{ a: [1, 3, undefined, 4] }`.
- **Breaking:** `sortRecursive()` and `sortRecursiveDesc()` sort a list with a missing index by its keys, as Laravel does. `sortRecursive({ a: [3, , 1] })` gives `{ a: [3, 1] }`, where it gave `{ a: [1, 3, , ] }`.
- **Breaking:** `query()` writes nothing for a collection, on its own or inside other data. `query({ page: collect([1]), sort: "name" })` gives `"sort=name"`, where it also wrote the fields of the collection's class.
- **Breaking:** `get()`, `has()` and functions built on them, such as `string()`, `hasAny()`, `add()` and `push()`, read a collection by its keys, on its own or inside other data. `get({ user: collect({ name: "Ana" }) }, "user.name")` gives `"Ana"`, where it gave `null`.
- **Breaking:** they no longer find the fields of the collection's class. `get(collect({ name: "Ana" }), "items")` gives `null`, where it gave `{ name: "Ana" }`. Read the key itself, as in `get(collection, "name")`.
- **Breaking:** `flatten()`, `pluck()`, `collapse()`, `mapSpread()`, `every()`, `some()` and `from()` read the items of a collection. `flatten(collect({ a: 1 }))` gives `[1]`, where it gave `[]`. `pluck(collect([{ v: 1 }]), "v")` gives `[1]`, where it gave `[]`. `from(collect({ a: 1 }))` gives `{ a: 1 }`, where it gave the fields of the class. `every(collect({ a: 1 }), (value) => value > 0)` gives `true`, where it gave `false`.
- **Breaking:** in TypeScript, code that relied on the old answers no longer compiles. `from(collect({ a: 1 }))` is typed as a plain object, where it was typed as the collection, so it has no `map()`. `get(collect({ n: 1 }), "a", "none")` is typed `number | "none"`, where it was typed `"none"`, so check the type before you call a string method on it.
- **Breaking:** when your own subclass of `Collection` leaves an item out in its `all()`, `first()` and `some()` with a callback, `flatten()`, `pluck()` and `mapSpread()` still read that item. When the item is `secret: "x"`, `first(user, (value) => value === "x")` gives `"x"`, where it gave `null`. Pass `user.all()` to keep it out. `from()` now leaves it out. `last()` already did.
- **Breaking:** `get()`, `has()` and functions built on them find such an item too. `get(user, "secret")` gives `"x"`, where it gave `null`. Do not pass them a path from outside, such as from a URL, when a collection in the data hides an item.
- `mapWithKeys()` reads the items of a collection that the callback returns, where it gave the fields of its class.
