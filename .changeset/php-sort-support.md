---
"@tolki/support": minor
---

A list that has only missing indexes, such as `new Array(3)`, is empty, as an array without keys is in PHP.

- **Breaking:** `blank(new Array(3))` gives `true` and `filled()` gives `false` for such a list, where they gave the opposite. `transform()` gives its default for one. Use `new Array(3).fill(null)` for a list with three items.
- **Breaking:** such a list counts as false in a condition. `when(new Array(3), "yes", "no")` gives `"no"`, where it gave `"yes"`. `throwIf()` no longer throws for one, and `throwUnless()` does.
