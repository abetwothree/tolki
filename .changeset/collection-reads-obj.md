---
"@tolki/obj": minor
---

A missing index of a list inside an object, such as index 1 of `[1, , 3]`, is no longer an item, and a collection is read by its items and keys, both as Laravel does.

- **Breaking:** `flatten()` and `from()` leave a missing index out. `flatten({ a: [1, , 3] })` gives `[1, 3]`, where it gave `[1, undefined, 3]`. An index that holds `undefined` is still an item.
- **Breaking:** `mapSpread()` does not pass a missing index of a row to the callback, so the arguments after it move up. `mapSpread({ a: [1, , 3] }, (x, y) => y)` gives `{ a: 3 }`, where it gave `{ a: undefined }`.
- **Breaking:** `forget()`, `pull()` and `except()` close every gap of a list that loses an item. `forget({ a: [1, , 3] }, "a.0")` gives `{ a: [3] }`, where it gave `{ a: [, 3] }`. The key of a missing index, such as `"a.1"` there, no longer closes the gap, in `forget()` and in `except()`.
- **Breaking:** `forget()` and `except()` with several keys of one list remove the items that the keys named before the call. `forget({ a: ["x", "b", "c"] }, ["a.1", "a.2"])` gives `{ a: ["x"] }`, where it gave `{ a: ["x", "c"] }`.
- **Breaking:** `set()` and `push()` keep a missing index between items, and leave out one after the last item. `push({ a: [1, , 3] }, "a", 4)` gives `{ a: [1, , 3, 4] }`, where it gave `{ a: [1, undefined, 3, 4] }`.
- **Breaking:** `sortRecursive()` and `sortRecursiveDesc()` sort a list with a missing index by its keys, as Laravel does. `sortRecursive({ a: [3, , 1] })` gives `{ a: [3, 1] }`, where it gave `{ a: [1, 3, , ] }`. To sort by value, close the gaps of the list first.
- **Breaking:** `query()` writes nothing for a collection, on its own or inside other data. `query({ page: collect([1]), sort: "name" })` gives `"sort=name"`, where it also wrote the fields of the collection's class. Pass `collection.all()`.
- **Breaking:** `get()`, `has()` and functions built on them, such as `string()` and `hasAny()`, read a collection by its keys, on its own or inside other data. `get({ user: collect({ name: "Ana" }) }, "user.name")` gives `"Ana"`, where it gave `null`.
- **Breaking:** `get()` no longer finds a field of the collection's class, and `has()` no longer finds one inside other data. `get(collect({ name: "Ana" }), "items")` gives `null`, where it gave `{ name: "Ana" }`. Read the key itself, as in `get(collection, "name")`.
- **Breaking:** an object of your own class with `all()`, `offsetExists()` and `offsetGet()` is read as a collection too. `get({ store }, "store.name")` gives the item under the key `name`, through `offsetGet()`, where it gave the field `name`. `from(store)` gives what its `all()` gives, where it gave the fields, and `query()` writes nothing for it. Read a field on the object itself, as in `store.name`.
- **Breaking:** `add()` and `push()` read a collection by its keys only inside other data. `push({ user: collect({ tags: ["a"] }) }, "user.tags", "b")` gives `{ user: { tags: ["a", "b"] } }`, where it gave `{ user: { tags: ["b"] } }`. When the collection is the data itself, pass `collection.all()`.
- **Breaking:** `flatten()`, `pluck()`, `collapse()`, `mapSpread()`, `every()`, `some()` and `from()` read the items of a collection, where they read the fields of its class. `flatten(collect({ a: 1 }))` gives `[1]`, where it gave `[]`.
- **Breaking:** in TypeScript, the results of `from()`, `flatten()`, `mapSpread()`, `pluck()` and `collapse()` of a collection are typed by its items, so `from(collect({ a: 1 }))` has no `map()`. The same holds for `mapWithKeys()` when its callback returns a collection, and for the item that a callback of `pluck()` takes.
- **Breaking:** in TypeScript, the key in the callback of `every()` and `some()` can be a number, so `(value, key: string) => …` is refused for a collection. Leave the type out, or write `key: string | number`.
- **Breaking:** in TypeScript, a path into a collection is typed by the item. `get(collect({ n: 1 }), "n", "none")` is typed `number | "none"`, where it was typed `"none"`.
- **Breaking:** in TypeScript, `get(users, "ana.name", "")` of a keyed collection is typed `string | User`, where it was typed `string`. Write `get(users, "ana.name", "") as string`, or `users.get("ana")?.name ?? ""`.
- **Breaking:** in a generic function, TypeScript can ask for the type of a path into a `Collection<T>`. Write `get(data, "rows.0.id", 0) as number`, and the same for the `value` of `pull()`.
- **Breaking:** when your own subclass of `Collection` leaves an item out in its `all()`, `first()`, `every()` and `some()` with a callback, `collapse()`, `flatten()`, `pluck()` and `mapSpread()` now read that item. When the item is `secret: "x"`, `first(user, (value) => value === "x")` gives `"x"`, where it gave `null`. Pass `user.all()` to keep it out. `from()` now leaves it out.
- **Breaking:** `get()`, `has()` and functions built on them find such an item too. `get(user, "secret")` gives `"x"`, where it gave `null`. Do not pass them a path from outside, such as from a URL, when a collection in the data hides an item.
- `mapWithKeys()` reads the items of a collection that the callback returns, where it gave the fields of its class.
