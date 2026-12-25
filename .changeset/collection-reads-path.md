---
"@tolki/path": minor
---

A missing index of a list, such as index 1 of `[1, , 3]`, is no longer an item, and a path reads a collection by its keys.

- **Breaking:** `hasPath()` and `hasMixed()` give `false` for a missing index, and `getRaw()` does not find it. `hasPath([1, , 3], 1)` gives `false`, where it gave `true`. `getMixedValue([1, , 3], 1, "none")` gives `"none"`, where it gave `undefined`.
- **Breaking:** `dotFlattenArray()` leaves a missing index out. `dotFlattenArray([1, , 3])` gives `{ 0: 1, 2: 3 }`, where it gave `{ 0: 1, 1: undefined, 2: 3 }`.
- **Breaking:** `forgetKeysArray()` and `forgetKeysObject()` close every gap of a list that loses an item. In any other list they keep a missing index between items. `forgetKeysArray([1, 2, , 4], 0)` gives `[2, 4]`, where it gave `[2, , 4]`. `forgetKeysArray([1, , 3], 1)` gives `[1, , 3]`, where it gave `[1, 3]`. A missing index after the last item always goes: `forgetKeysArray([1, 3, , ], 5)` gives `[1, 3]`, where it gave `[1, 3, , ]`.
- **Breaking:** `hasPath()`, `getRaw()` and `getNestedValue()` find the keys of a collection inside the data, and no longer the fields of its class. `hasPath({ a: collect({ x: 1 }) }, "a.x")` gives `true`, where it gave `false`. `hasPath({ a: collect({ x: 1 }) }, "a.items")` gives `false`, where it gave `true`. They also find an item that a subclass of `Collection` leaves out in its `all()`.
- A `*` in a path skips a missing index. `readItemPath({ a: [{ n: 1 }, , { n: 3 }] }, "a.*.n")` gives `[1, 3]`, where it gave `[1, null, 3]`.
- New `encodeJson()` converts what `JSON.stringify()` writes in another way than PHP: a `Map` and a list with a missing index, at any depth. Pass it a second argument, a function that tells which objects convert themselves, to convert an object with a `jsonSerialize()` too. `encodeJsonAnswer()`, `jsonArray()`, `usesJsonSerialize()` and `withoutJsonMethods()` are the parts that an object's own `toJSON()` needs. The new entry `@tolki/path/json` exports all of them.
- New `isKeyedCollection()` tells a collection from other objects. `storedItems()` gives the items of a collection with those that a subclass's own `all()` leaves out. `readLiteralKey()` reads one key of an object, a `Map` or a collection.
