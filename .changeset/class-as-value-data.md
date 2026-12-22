---
"@tolki/data": patch
---

A class passed where Laravel takes a class name is used as a value or a key instead of being called.

- `dataSearch()`, `dataBefore()` and `dataAfter()` look for the class among the items.
- `dataGet()` and `dataHas()` find nothing for a class, instead of matching a key spelled like its source code.
- `dataAdd()`, `dataSet()` and `dataPush()` throw a `TypeError` for a class passed as the key, instead of storing the value under the class's source code. `dataPush()` on an array dropped it.
