---
"@tolki/types": minor
---

`PluckValue` follows Laravel for a path with more than one `*`.

- **Breaking:** a path with two `*`, such as `"shelves.*.books.*.id"`, gives one list (`number[]`) instead of a list of lists (`number[][]`). Update a type that you wrote for the old result.
