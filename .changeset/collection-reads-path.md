---
"@tolki/path": minor
---

A missing index of a list, such as index 1 of `[1, , 3]`, is no longer an item, and a path reads a collection by its keys. A collection is an object of a class with `all()`, `offsetExists()` and `offsetGet()`.

- **Breaking:** `hasPath()` and `hasMixed()` give `false` for a missing index, and `getRaw()` does not find it. `getMixedValue([1, , 3], 1, "none")` gives `"none"`, where it gave `undefined`.
- **Breaking:** `getMixedValue()` gives the default when a path of numbers only, such as `"0.0"`, ends at `undefined`, as it does for any other path with a dot. `getMixedValue([[undefined, 1]], "0.0", "none")` gives `"none"`, where it gave `undefined`.
- **Breaking:** `dotFlattenArray()` leaves a missing index out. `dotFlattenArray([1, , 3])` gives `{ 0: 1, 2: 3 }`, where it gave `{ 0: 1, 1: undefined, 2: 3 }`.
- **Breaking:** `forgetKeysArray()` and `forgetKeysObject()` close every gap of a list that loses an item. `forgetKeysArray([1, 2, , 4], 0)` gives `[2, 4]`, where it gave `[2, , 4]`. In any other list they keep a missing index between items. `forgetKeysArray()` leaves out one after the last item of the list that you pass, while a list inside the data can keep it.
- **Breaking:** `forgetKeysObject()` with several keys of one list removes the items that the keys named before the call. `forgetKeysObject({ a: ["x", "b", "c"] }, ["a.1", "a.2"])` gives `{ a: ["x"] }`, where it gave `{ a: ["x", "c"] }`.
- **Breaking:** `hasPath()`, `getRaw()` and `getNestedValue()` find the keys of a collection inside the data, and no longer the fields of its class. `hasPath({ a: collect({ x: 1 }) }, "a.x")` gives `true`, where it gave `false`. They also find an item that a subclass of `Collection` leaves out in its `all()`.
- **Breaking:** `pushWithPath()` keeps the array that a collection inside the list holds. `pushWithPath([collect({ tags: ["a"] })], "0.tags", "b")` gives `[{ tags: ["a", "b"] }]`, where it gave `[{ tags: ["b"] }]`. When the collection holds something else there, such as a number or `null`, it throws an `InvalidArgumentException`, where it replaced that. To replace it, use `setMixed()` with a list.
- A `*` in a path skips a missing index. `readItemPath({ a: [{ n: 1 }, , { n: 3 }] }, "a.*.n")` gives `[1, 3]`, where it gave `[1, null, 3]`.
- New `encodeJson()` converts what `JSON.stringify()` writes in another way than PHP: a `Map` and a list with a missing index, at any depth. Its second argument is a function that tells which objects convert themselves: pass it to convert an object with a `jsonSerialize()` too.
- New `encodeJsonAnswer()`, `jsonArray()`, `jsonSerialized()`, `usesJsonSerialize()` and `withoutJsonMethods()` are the parts that an object's own `toJSON()` needs. The new entry `@tolki/path/json` exports them and `encodeJson()`.
- `encodeJson()`, `encodeJsonAnswer()` and `withoutJsonMethods()` take the keys of a list replacer as their last argument, and then read no other field.
- New `isKeyedCollection()` tells a collection from other objects, and `readLiteralKey()` reads one key of an object, a `Map` or a collection. `storedItems()` gives the items of a collection with those that a subclass's own `all()` leaves out. `walkedItems()` does the same, but leaves an object of another class with an `all()` as it is.
