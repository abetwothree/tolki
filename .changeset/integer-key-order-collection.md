---
"@tolki/collection": minor
---

A collection now keeps its integer keys, such as ids, in the order you added them, as Laravel does. Before, most methods listed them from low to high.

- **Breaking:** `sort()`, `sortDesc()`, `sortBy()`, `sortByDesc()`, `sortKeys()`, `sortKeysDesc()`, `sortKeysUsing()` and `reverse()` keep the keys of a keyed collection, instead of numbering its items from 0. Where your code reads position `0` of the result, use `first()` or `values()`.
- **Breaking:** `all()` and `toArray()` of a sorted or reversed keyed collection with integer keys, such as ids, no longer list the items in the new order, because JavaScript lists such keys from low to high. Call `values()` first, as in `sortBy("name").values().all()`.
- **Breaking:** the JSON of a sorted or reversed keyed collection is an object with its keys, not a list. Add `.values()` before you send it as a list.
- **Breaking:** `filter()`, `map()` and most other methods give integer keys in the order they were added. Call `sortKeys()` if you need them from low to high.
- **Breaking:** `structuredClone()` and `postMessage()` throw on the result of `toJSON()` or `jsonSerialize()` when an integer key of 0 or more comes after a larger one, or after a negative or string key. Pass `JSON.parse(collection.toJson())` instead, or `toArray()` when no item holds a collection.
- **Breaking:** more methods now pass a `Map` to the constructor of your own subclass. A constructor that spreads its items, as in `{ ...items }`, then loses every item, with no error, so pass the items on to `super()` as they are. The sort methods, `reverse()` and `pad()` do so on a keyed collection, and `duplicates()` on any collection. When integer keys are out of order, or you added one with `put()` or `push()`, nearly every method does so, `filter()` and `map()` among them. `fromJson()` does so when the text lists integer keys out of order.
- **Breaking:** if you extend `Collection`, the protected `itemsWithOrder`, `adoptedOrder()`, `orderedFrom()`, `reorderAfterMutation()`, `renumberedItems()` and `nextAppendKey()` are gone, and `sortedItems()` and `inKeyOrder()` take other arguments. Use `entriesInOrder()` to read the items in order, and `collect(collection)` to copy a collection.
- When the order of any other keyed collection matters, loop over it, or use `keys()`, `values()` or `toJson()`. Its `all()` and `toArray()` list integer keys from low to high too.
- `fromJson()` keeps the order of the keys in the text.
- `sortKeys()` and `sortKeysDesc()` compare keys as Laravel does, so `1` and `"01"` are equal and stay in the order they were added.
- `whereBetween()` and `whereNotBetween()` read the two bounds from a keyed collection in the order they were added.
- In Vue, a view that shows a reactive collection now updates after `put()`, `push()`, `shift()` and `unshift()` on a collection that was made from an object.
- A chain of methods on a keyed collection, such as `keyBy("id").filter(…).map(…)`, is faster. When integer keys are out of order, `dot()` can take up to four times as long and `toJson()` up to twice as long: at most about 10 ms more for 10,000 items.
