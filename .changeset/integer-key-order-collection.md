---
"@tolki/collection": minor
---

A collection now keeps its integer keys, such as ids, in the order you added them, as Laravel does. Before, most methods listed them from low to high.

- **Breaking:** `sort()`, `sortDesc()`, `sortBy()`, `sortByDesc()`, `sortKeys()`, `sortKeysDesc()`, `sortKeysUsing()` and `reverse()` keep the keys of a keyed collection with integer keys, instead of numbering its items from 0. Where your code reads position `0` of the result, use `first()` or `values()`.
- **Breaking:** in TypeScript, when you write the ids out, as in `collect({ 5: ana, 9: bo }).sort()`, the result of those methods keeps them in its type. If you annotated it as `Collection<User, number, "keyed">`, write `Collection<User, 5 | 9, "keyed">` or leave the type out.
- **Breaking:** the JSON of a sorted or reversed keyed collection with integer keys is an object with its keys, not a list. Add `.values()` before you send it as a list.
- **Breaking:** `filter()`, `map()` and most other methods give integer keys in the order they were added. Call `sortKeys()` if you need them from low to high.
- **Breaking:** `all()` and `toArray()` of a sorted or reversed keyed collection list the integer keys between 0 and 4,294,967,294, both included, from low to high, whatever the new order. Most ids are in this range. Call `values()` first to keep the new order, as in `sortBy("name").values().all()`.
- **Breaking:** `structuredClone()` and `postMessage()` throw on the result of `toJSON()` or `jsonSerialize()` when an integer key in that range comes after a larger one, or after a negative or string key. Pass `toArray()` instead. It leaves a collection inside a plain array or object as it is. If your items hold one there, pass `JSON.parse(collection.toJson())`, which turns a `Date` into text and a `Map` into `{}`.
- **Breaking:** a copy of a collection made field by field, as lodash's `cloneDeep()` or `Object.assign()` makes one, now lists the integer keys in that range from low to high. Copy with `collect(collection)` to keep the order. The new collection holds the same item objects, not copies of them.
- **Breaking:** in Vue, a view of a `shallowReactive()` collection with integer keys, such as one made by `keyBy("id")`, no longer updates after a write such as `put()`, `push()` or `forget()`. Use `reactive()` instead.
- **Breaking:** more methods now pass a `Map` to the constructor of your own subclass. A constructor that spreads its items, as in `{ ...items }`, then loses every item, with no error, so pass the items on to `super()` as they are. The sort methods do so on any keyed collection, and so do others such as `median()`, `reverse()`, `pad()` and `duplicates()`. When integer keys are out of order, or you added one with `put()` or `push()`, nearly every method does so, such as `filter()` and `map()`. `fromJson()` does so when the text lists an integer key after a larger one, or after a text key.
- **Breaking:** if you extend `Collection`, the protected `itemsWithOrder`, `adoptedOrder()`, `orderedFrom()`, `reorderAfterMutation()`, `renumberedItems()` and `nextAppendKey()` are gone, and `sortedItems()` and `inKeyOrder()` take other arguments. Use `entriesInOrder()` to read the items in order, and `collect(collection)` to copy a collection.
- When the order of any other keyed collection matters, loop over it, or use `keys()`, `values()` or `toJson()`. Its `all()` and `toArray()` list integer keys in the range above from low to high too.
- `fromJson()` keeps the order of the keys in the text.
- An object of your own class whose `jsonSerialize()` returns what a collection's `jsonSerialize()` gives keeps that collection's order in `collect()`, and in methods such as `union()`.
- When two copies of the package are loaded, collections inside a collection from the other copy stay collections, as in Laravel. Before, they became arrays or objects.
- `collapse()` and `collapseWithKeys()` leave out an item that the `all()` method of your own subclass hides, as Laravel does.
- `sortKeys()` and `sortKeysDesc()` compare keys as Laravel does, so `1` and `"01"` are equal and stay in the order they were added.
- `whereBetween()` and `whereNotBetween()` read the two bounds from a keyed collection in the order they were added.
- In Vue, a view that shows a `reactive()` collection now updates after `put()`, `push()`, `shift()` and `unshift()` on a collection that was made from an object.
- A chain of methods on a keyed collection, such as `keyBy("id").filter(…).map(…)`, is faster. A single call can be slower when integer keys are out of order, and so can `collapse()` on records that mix integer and text keys. `collapse()`, `diff()`, `diffKeys()`, `select()` and `fromJson()` slowed down the most in our tests: at most about 10 ms more for 10,000 items.
