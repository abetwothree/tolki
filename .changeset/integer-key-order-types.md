---
"@tolki/types": patch
---

The types of `flatten()` and `collapse()`, such as `ObjectFlatValue` and `CollapsedObject`, now read the items of an object whose `all()` returns a `Map`, through the new type `EnumerableItems`.
