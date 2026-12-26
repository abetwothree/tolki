---
"@tolki/utils": minor
---

New functions tell a missing index of a list, such as index 1 of `[1, , 3]`, from an item that is `undefined`.

- **Breaking:** `arrayableValues()` leaves a missing index out. `arrayableValues([1, , 3])` gives `[1, 3]`, where it gave `[1, , 3]`.
- New `isGap()` and `hasGap()` find a missing index. `listEntries()` gives each item with its index, and `listItems()` gives the items without the gaps.
- New `dropTrailingGaps()` cuts off the missing indexes after the last item of a list, and `closeGaps()` closes every gap. Both change the list that you pass.
- `unwrapArrayable()` is exported now. It gives the items of a collection, or what the `all()`, `toArray()` or `toJSON()` of another class instance gives.
