---
"@tolki/data": patch
---

Functions that take a collection, such as `dataFirst()`, `dataFilter()`, `dataTake()`, `dataPop()` and `dataCombine()`, read its items in the order the collection holds them, as Laravel does. Before, items under integer keys, such as ids, were read from the lowest key to the highest.

- A key that you pass with a collection is a position in that order, counted from 0, so `dataGet(users, 2)` gives the third item. Before, that was also the item with id 2 when the ids ran from 0 up without a gap. To look up an id, call the collection itself: `users.get(2)`, `users.only([2])` or `users.except([2])`.
