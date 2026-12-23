---
"@tolki/collection": minor
---

A collection now keeps its integer keys, such as ids, in the order you added them, as Laravel does. Before, most methods listed them from low to high.

- **Breaking:** `sort()`, `sortDesc()`, `sortBy()`, `sortByDesc()`, `sortKeys()`, `sortKeysDesc()`, `sortKeysUsing()` and `reverse()` keep the keys of a keyed collection, instead of numbering its items from 0. Where your code reads position `0` of the result, use `first()` or `values()`.
- **Breaking:** the JSON of a sorted or reversed keyed collection is an object with its keys, not a list. Add `.values()` before you send it as a list.
- **Breaking:** `filter()`, `map()` and most other methods give integer keys in the order they were added. Call `sortKeys()` if you need them from low to high.
- **Breaking:** `structuredClone()` and `postMessage()` throw on the result of `toJSON()` or `jsonSerialize()` when an integer key comes after a larger one, or after a key that is text. Pass `JSON.parse(collection.toJson())` instead, or `toArray()` when no item holds a collection.
- **Breaking:** the constructor of your own subclass can receive a `Map`, from the sort methods, and from `fromJson()` when integer keys are out of order. Pass the items on to `super()` as they are, instead of spreading them.
- **Breaking:** if you extend `Collection`, the protected `itemsWithOrder`, `adoptedOrder()`, `orderedFrom()`, `reorderAfterMutation()`, `renumberedItems()` and `nextAppendKey()` are gone, and `sortedItems()` and `inKeyOrder()` take other arguments. Use `entriesInOrder()` to read the items in order, and `collect(collection)` to copy a collection.
- `all()` and `toArray()` still return a plain object, and JavaScript lists the integer keys of an object from low to high. Loop over the collection, or use `keys()`, `values()` or `toJson()`, when the order matters.
- `fromJson()` keeps the order of the keys in the text.
- `sortKeys()` and `sortKeysDesc()` compare keys as Laravel does, so `1` and `"01"` are equal and stay in the order they were added.
- `whereBetween()` and `whereNotBetween()` read the two bounds from a keyed collection in the order they were added.
- In Vue, a view that shows a reactive collection now updates after `put()`, `push()`, `shift()` and `unshift()` on a collection that was made from an object.
- A chain of methods on a keyed collection, such as `keyBy("id").filter(…).map(…)`, is faster. `toJson()` and `dot()` take a little longer when integer keys are not in ascending order.
