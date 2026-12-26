---
"@tolki/lang": minor
---

`choice()` counts the items of a list as PHP does.

- **Breaking:** `choice()` leaves out a missing index of a list, such as index 1 of `[1, , 3]`. With the line `one|:count apples`, `choice("apples", [1, , 3])` gives `"2 apples"`, where it gave `"3 apples"`. To count every index, pass `list.length`.
