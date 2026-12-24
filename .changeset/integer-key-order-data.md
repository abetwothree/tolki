---
"@tolki/data": minor
---

Functions that take a collection, such as `dataFirst()`, `dataFilter()`, `dataTake()`, `dataPop()` and `dataCombine()`, read its items in the order the collection holds them, as Laravel does. Before, items under integer keys, such as ids, were read from the lowest key to the highest.

- **Breaking:** a key that picks an item, as in `dataGet(users, 2)`, is a position in that order, counted from 0, so this gives the third item. Before, that was also the item with id 2 when the ids ran from 0 up without a gap. To pick or leave out items by id, call the collection itself: `users.get(2)`, `users.only([2])` or `users.except([2])`.
- `dataCollapse()` and `dataFlatten()` also read the items of an object of your own class whose `all()` returns a `Map`, in their types too, and `dataCollapse()` then gives an object. Before, `dataCollapse()` skipped such an object, and `dataFlatten()` gave the `Map` itself.
