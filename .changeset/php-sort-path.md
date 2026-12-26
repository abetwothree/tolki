---
"@tolki/path": minor
---

A sort list keeps the answers of your callbacks, so that `phpSortUsing()` from `@tolki/utils` can give the order that PHP gives.

- `sortSpecsComparator()` gives the answer of a callback in the sort list as it is, such as `true` or `2.5`, where it gave -1, 0 or 1. Its result has the type `unknown`. Pass the comparator to `phpSortUsing()`, not to JavaScript's own `sort()`: `phpSortUsing([3, 1, 2], sortSpecsComparator([(a, b) => a > b]))` gives `[1, 2, 3]`.
