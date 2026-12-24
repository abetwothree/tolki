---
"@tolki/data": minor
---

A plain object, a `Date` or a class instance from another frame, such as an iframe, is read like one of your own page.

- **Breaking:** `dataJoin()` and `dataKeyBy()` throw for a `Date` from an iframe, or for an instance from one whose class has no `toString()`. They used its text, such as `[object Object]`. Turn the value into text first, for example with `toISOString()`.
- **Breaking:** `dataKeyBy()` throws a `TypeError` when the key of an item holds a plain object from an iframe. It filed the item under `[object Object]`.
- **Breaking:** `dataAdd()`, `dataSet()` and `dataPush()` throw a `TypeError` for an object from an iframe passed as the key. They wrote the value under `[object Object]`, or not at all. Pass a string or a number.
- **Breaking:** an empty plain object from an iframe counts as an empty array, so it is falsy. With the callback `(item) => item`, `dataWhere()` drops it and `dataEvery()` gives `false`. If the data holds nothing else, `dataFirst()` gives `null` and `dataSole()` throws an `ItemNotFoundException`.
- A plain object from an iframe is accepted as the data. Many functions read it as empty: `dataKeys()` gave `[]`, and `dataSet()` dropped the entries it held.
- `dataAdd()` and `dataSet()` keep the other entries of a nested object from an iframe, and `dataForget()` removes a key inside one.
- `dataDot()`, `dataFlatten()`, `dataCollapse()` and `dataSortRecursive()` look inside a nested object from an iframe, `dataFilter()` drops an empty one, and `dataJoin()` writes `Array` for one.
- `dataContainsStrict()`, a strict `dataSearch()`, `dataBefore()` or `dataAfter()`, and `dataSkipUntil()`, `dataSkipWhile()`, `dataTakeUntil()` and `dataTakeWhile()` with a value, find an equal plain object that has a field named `constructor` or comes from an iframe. An object made with `Object.create(other)` matches only itself, like a class instance.
