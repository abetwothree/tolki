---
"@tolki/path": minor
---

A sort list passes the answers of your callbacks on unchanged, so that `phpSortUsing()` from `@tolki/utils` can give the order that PHP gives.

- `sortSpecsComparator()` gives what a callback in the sort list answers, such as `true` or `2.5`, so its result has the type `unknown`. Pass the comparator to `phpSortUsing()`, not to JavaScript's own `sort()`: `phpSortUsing([3, 1, 2], sortSpecsComparator([(a, b) => a > b]))` gives `[1, 2, 3]`.
