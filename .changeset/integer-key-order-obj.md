---
"@tolki/obj": patch
---

`combine()`, `flatten()`, `collapse()`, `mapSpread()`, `first()` and `last()` read a collection's items in the order the collection holds them, as Laravel does. Before, items under integer keys, such as ids, were read from the lowest key to the highest.

- `collapse()` and `flatten()` also read the items of an object of your own class whose `all()` returns a `Map`, in their types too. Before, `collapse()` skipped such an object, and `flatten()` gave the `Map` itself.
