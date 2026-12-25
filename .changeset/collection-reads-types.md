---
"@tolki/types": minor
---

The type of a path into a collection now follows the items of the collection, and no longer the members of its class.

- **Breaking:** `ObjectResolvePath<{ user: Collection<string, string> }, "user.name">` is `string | null`, where it was `null`. For `"user.count"`, a method of the class, it is `string | null` too, where it was `() => number`. `ArrayResolvePathOrNull` and `ObjectPathValue` changed in the same way. Code that needs exactly the old type no longer compiles.
- New `KeyedCollection<V>` is a collection with items of type `V`. New `NotAny<T>` is `T`, and `unknown` when `T` is `any`.
- The editor hint of `StringableHandlers` now says that the handler for `Date` also gets a `Date` from another frame, such as an iframe.
