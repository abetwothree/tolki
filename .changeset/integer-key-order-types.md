---
"@tolki/types": patch
---

`ObjectFlatValue`, `FlattenItemReach` and `CollapsedObject`, the types behind `flatten()` and `collapse()` in `@tolki/arr` and `@tolki/obj`, now read the items of an object whose `all()` returns a `Map`. They do so through the new type `EnumerableItems`.
