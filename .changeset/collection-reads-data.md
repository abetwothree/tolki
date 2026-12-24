---
"@tolki/data": minor
---

A missing index of a list, such as index 1 of `[1, , 3]`, is no longer an item, and a collection inside other data is read by its keys, both as Laravel does.

- **Breaking:** no function calls your callback for a missing index. `dataMap(new Array(3), () => "x")` gives `[]`, where it gave `["x", "x", "x"]`. Use `Array.from({ length: 3 }, () => "x")` instead. An index that holds `undefined` is still an item.
- **Breaking:** functions that build a new list leave a missing index out. `dataValues([1, , 3])` gives `[1, 3]`, where it gave `[1, undefined, 3]`. `dataCount([1, , 3])` gives `2`, where it gave `3`. `dataMap()`, `dataMapSpread()`, `dataSelect()`, `dataAdd()` and `dataPush()` keep it where it is.
- **Breaking:** `dataHas([1, , 3], 1)` gives `false`, where it gave `true`. `dataGet([1, , 3], 1, "none")` gives `"none"`, where it gave `undefined`. `dataKeys([1, , 3])` gives `[0, 2]`, where it gave `[0, 1, 2]`.
- **Breaking:** `dataUnion()`, `dataReplace()` and `dataReplaceRecursive()` give an object for a list with a missing index. `dataUnion([1, , 3], ["a", "b"])` gives `{ 0: 1, 1: "b", 2: 3 }`, where it gave `[1, undefined, 3]`. `dataReplace([1, , 3], { 1: "b" })` gives `{ 0: 1, 1: "b", 2: 3 }`, where it gave `[1, "b", 3]`. Pass `dataValues(list)` first to get a list.
- **Breaking:** `dataForget()` and `dataPull()` close every gap of a list that loses an item, and leave any other list as it is. `dataForget([1, 2, , 4], 0)` gives `[2, 4]`, where it gave `[2, , 4]`. `dataForget([1, , 3], 1)` gives `[1, , 3]`, where it gave `[1, 3]`.
- **Breaking:** `dataChunk()` with `preserveKeys` and a size that is no whole number gives whole keys. `dataChunk([1, 2, 3], 1.5, true)` gives `[{ 0: 1 }, { 1: 2, 2: 3 }]`, where it gave `[{ 0: 1 }, { 1.5: 2, 2.5: 3 }]`.
- **Breaking:** `dataQuery()` writes nothing for a collection, on its own or inside other data. `dataQuery(collect([1]))` gives `""`, where it gave `"0=1"`.
- **Breaking:** `dataGet()`, `dataHas()` and functions built on them, such as `dataString()`, read a collection inside other data by its keys. `dataGet({ user: collect({ name: "Ana" }) }, "user.name")` gives `"Ana"`, where it gave `null`. They no longer find the fields of its class: `dataGet({ user: collect({ name: "Ana" }) }, "user.items")` gives `null`, where it gave `{ name: "Ana" }`.
- **Breaking:** `dataFrom()` keeps the keys of a collection. `dataFrom(collect({ a: 1 }))` gives `{ a: 1 }`, where it gave `[1]`.
- **Breaking:** when your own subclass of `Collection` leaves an item out in its `all()`, `dataFirst()` with a callback and `dataMapSpread()` still read that item. When the item is `secret: "x"`, `dataFirst(user, (value) => value === "x")` gives `"x"`, where it gave `null`. Pass `user.all()` to keep it out.
- `dataMapWithKeys()` reads the items of a collection that the callback returns.
