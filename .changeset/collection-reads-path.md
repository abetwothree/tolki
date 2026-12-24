---
"@tolki/path": minor
---

A missing index of a list, such as index 1 of `[1, , 3]`, is no longer an item, and a path reads a collection by its keys.

- **Breaking:** `hasPath()` and `hasMixed()` give `false` for a missing index, and `getRaw()` does not find it. `hasPath([1, , 3], 1)` gives `false`, where it gave `true`. `getMixedValue([1, , 3], 1, "none")` gives `"none"`, where it gave `undefined`.
- **Breaking:** `dotFlattenArray()` leaves a missing index out. `dotFlattenArray([1, , 3])` gives `{ 0: 1, 2: 3 }`, where it gave `{ 0: 1, 1: undefined, 2: 3 }`.
- **Breaking:** `forgetKeysArray()` and `forgetKeysObject()` close every gap of a list that loses an item, and leave any other list as it is. `forgetKeysArray([1, 2, , 4], 0)` gives `[2, 4]`, where it gave `[2, , 4]`. `forgetKeysArray([1, , 3], 1)` gives `[1, , 3]`, where it gave `[1, 3]`.
- **Breaking:** `hasPath()`, `getRaw()` and `getNestedValue()` find the keys of a collection inside the data, and no longer the fields of its class. `hasPath({ a: collect({ x: 1 }) }, "a.x")` gives `true`, where it gave `false`. `hasPath({ a: collect({ x: 1 }) }, "a.items")` gives `false`, where it gave `true`.
- A `*` in a path skips a missing index.
- New `jsonEncodable()` converts what `JSON.stringify()` writes in another way than PHP: a `Map`, a list with a missing index and an object with a `jsonSerialize()`, at any depth. `jsonEncodable()` is built from `walkJson()`, `callAtLevel()`, `encodeJson()`, `encodeJsonRecord()`, `encodeJsonObject()`, `encodeJsonAnswer()`, `encodeJsonEntries()`, `encodeLater()`, `jsonArray()` and the type `JsonWalk`. The new entry `@tolki/path/json` exports all of them.
- New `isKeyedCollection()` tells a collection from other objects. `storedItems()` gives the items of a collection with those that a subclass's own `all()` leaves out. `readLiteralKey()` reads one key of an object, a `Map` or a collection.
