---
"@tolki/types": minor
---

The type of a path into a collection now follows the items of the collection, and no longer the members of its class.

- **Breaking:** `ObjectResolvePath<{ user: Collection<string, string> }, "user.name">` is `string | null`, where it was `null`. `ArrayResolvePathOrNull` and `ObjectPathValue` changed in the same way. Code that needs exactly the old type no longer compiles.
- **Breaking:** a path to a member of the class, such as `"user.count"`, is typed as a key of the collection, where it was typed as the method. Read the collection first, and then its member.
- **Breaking:** `ArrayResolvePath` and `ArrayResolvePathOrNull` give `any` for a path that ends at a value of type `any`. The first gave `unknown`, and the second the type of the whole item.
- New `KeyedCollection<V>` is a collection with items of type `V`. `EnumerableRecord<T>` is the object that `from()` makes of a collection, and `MappedItems<T>` is what `mapWithKeys()` gives for a callback that returns one. `WithCollection<T>`, `WithoutCollection<K, V>` and `NotAny<T>` let an overload take, or refuse, a collection or an `any`.
- The editor hint of `StringableHandlers` now says that the handler for `Date` also gets a `Date` from another frame, such as an iframe.
