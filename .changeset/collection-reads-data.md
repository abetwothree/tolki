---
"@tolki/data": minor
---

A missing index of a list, such as index 1 of `[1, , 3]`, is no longer an item, and a collection inside other data is read by its keys, both as Laravel does.

- **Breaking:** no function calls your callback for a missing index. `dataMap(new Array(3), () => "x")` gives `[]`, where it gave `["x", "x", "x"]`. Use `Array.from({ length: 3 }, () => "x")` instead. An index that holds `undefined` is still an item.
- **Breaking:** functions that build a new list leave a missing index out. `dataValues([1, , 3])` gives `[1, 3]`, where it gave `[1, undefined, 3]`. So do `dataJoin()`, `dataChunk()`, `dataFlatten()`, `dataPluck()`, `dataReject()`, `dataReverse()`, `dataSlice()`, `dataSort()`, `dataTake()`, `dataWhere()` and others, and `dataCount()` does not count it.
- **Breaking:** `dataMap()`, `dataMapSpread()`, `dataSelect()`, `dataAdd()` and `dataPush()` keep a missing index between items, and leave out one after the last item. `dataMap([1, , 3], (value) => value)` gives `[1, , 3]`, where it gave `[1, undefined, 3]`. Pass `dataValues(list)` to get a list without gaps.
- **Breaking:** `dataHas([1, , 3], 1)` gives `false`, where it gave `true`. `dataGet()` gives the default for a missing index, and `dataKeys()` leaves it out.
- **Breaking:** `dataShift()` and `dataPop()` take an item, not a missing index. `dataPop([1, 2, , ])` gives `2`, where it gave `undefined`.
- **Breaking:** `dataUnion()`, `dataReplace()` and `dataReplaceRecursive()` give an object for a list with a missing index between its items. `dataReplace([1, , 3], { 1: "b" })` gives `{ 0: 1, 1: "b", 2: 3 }`, where it gave `[1, "b", 3]`. Pass `dataValues(list)` first to get a list.
- **Breaking:** `dataSortRecursive()` and `dataSortRecursiveDesc()` sort a list with a missing index by its keys, as Laravel does. `dataSortRecursive([3, , 1])` gives `[3, 1]`, where it gave `[1, 3, , ]`. To sort by value, pass `dataValues(list)`.
- **Breaking:** `dataForget()` and `dataPull()` close every gap of a list that loses an item. `dataForget([1, 2, , 4], 0)` gives `[2, 4]`, where it gave `[2, , 4]`. In any other list they keep a missing index between items, and leave out one after the last item. Pass `dataValues(list)` to close the gaps.
- **Breaking:** `dataForget()` and `dataExcept()` with several keys of one list inside an object remove the items that the keys named before the call. `dataForget({ a: ["x", "b", "c"] }, ["a.1", "a.2"])` gives `{ a: ["x"] }`, where it gave `{ a: ["x", "c"] }`.
- **Breaking:** `dataChunk()` with `preserveKeys` and a size that is no whole number gives whole keys. `dataChunk([1, 2, 3], 1.5, true)` gives `[{ 0: 1 }, { 1: 2, 2: 3 }]`, where it gave `[{ 0: 1 }, { 1.5: 2, 2.5: 3 }]`.
- **Breaking:** `dataQuery()` writes nothing for a collection, on its own or inside other data. `dataQuery(collect([1]))` gives `""`, where it gave `"0=1"`. Pass `collection.all()`.
- **Breaking:** `dataGet()`, `dataHas()` and functions built on them, such as `dataString()` and `dataAdd()`, read a collection inside other data by its keys. `dataGet({ user: collect({ name: "Ana" }) }, "user.name")` gives `"Ana"`, where it gave `null`. They no longer find the fields of its class, such as `"user.items"`.
- **Breaking:** `dataPush()` into an object reads such a collection too. `dataPush({ user: collect({ tags: ["a"] }) }, "user.tags", "b")` gives `{ user: { tags: ["a", "b"] } }`, where it gave `{ user: { tags: ["b"] } }`.
- **Breaking:** `dataFrom()` keeps the keys of a collection. `dataFrom(collect({ a: 1 }))` gives `{ a: 1 }`, where it gave `[1]`. For a list, call `collection.values().all()`.
- **Breaking:** `dataEvery()` and `dataSome()` pass the keys of a collection to the callback, not the positions of its items. `dataSome(collect({ a: 1 }), (value, key) => key === "a")` gives `true`, where it gave `false`.
- **Breaking:** in TypeScript, that key can be a string, so `(value, key: number) => …` is refused for a keyed collection. Leave the type out, or write `key: string | number`.
- **Breaking:** in TypeScript, a path into a collection is typed by the item. `dataGet({ user: collect({ n: 1 }) }, "user.n", "none")` is typed `number | "none"`, where it was typed `"none"`.
- **Breaking:** in TypeScript, `dataGet(users, "ana.name", "")` of a keyed collection is typed `string | User`, where it was typed `string`. It still gives the default, so write `users.get("ana")?.name ?? ""`, or `dataGet({ users }, "users.ana.name", "")`.
- **Breaking:** in TypeScript, `dataPull(rows, "0.name").value` is typed by the path, such as `string | null`, where it was typed as the whole row.
- **Breaking:** in TypeScript, a path that ends at a value of type `any` is typed `any`, where it was typed as the whole row. Name the type where you need one, as in `dataGet(rows, "0.meta") as Record<string, any>`.
- **Breaking:** in TypeScript, `dataMapSpread()` of a collection of lists is typed as a list, which it always gave. For a collection of `any` it types the arguments of the callback as `unknown`: name the type of a row, as in `collect<number[]>(json)`.
- **Breaking:** in a generic function, TypeScript can ask for the type of a path into a `Collection<T>`. Write `dataGet(data, "rows.0.id", 0) as number`, and the same for the `value` of `dataPull()`.
- **Breaking:** when your own subclass of `Collection` leaves an item out in its `all()`, `dataFirst()` with a callback now reads that item, and so does `dataMapSpread()` in a row. When the item is `secret: "x"`, `dataFirst(user, (value) => value === "x")` gives `"x"`, where it gave `null`. Pass `user.all()` to keep it out.
- **Breaking:** `dataGet()`, `dataHas()` and functions built on them find such an item too, when the collection is inside other data. `dataGet({ user }, "user.secret")` gives `"x"`, where it gave `null`. Do not pass them a path from outside, such as from a URL, when a collection in the data hides an item.
- **Breaking:** `dataFrom()` leaves out what that `all()` leaves out. `dataFrom(user)` gives `{ id: 1 }`, where it gave `[1, "x"]`. To read every item, loop over the collection.
- `dataSole([, 1])` gives `1`, where it threw, because the list has one item.
- `dataMapWithKeys()` reads the items of a collection that the callback returns, and TypeScript accepts such a callback for a list now.
