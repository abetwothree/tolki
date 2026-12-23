---
"@tolki/types": minor
---

Add `ItemPathValue`, the type of what `pluck()` reads from one item. It follows Laravel for a path with more than one `*`.

- With two `*`, `ItemPathValue` gives one flat list. For a shop with shelves of books, `ItemPathValue<Shop, "shelves.*.books.*.id">` is `number[]`.
- `PluckValue` is deprecated. It keeps its old result, a list of lists (`number[][]` for that path), because older versions of `@tolki/arr`, `@tolki/obj`, `@tolki/data` and `@tolki/collection` still return that.
- If you write such a type by hand for the newest version of those packages, use `ItemPathValue`.
- Add `ItemKeyObject`, an object that `keyBy()` can use as a key: an enum case, or an object that defines `toString()`.
