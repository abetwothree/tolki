---
"@tolki/data": patch
---

`dataCombine()`, `dataFlatten()`, `dataCollapse()`, `dataMapSpread()`, `dataFirst()`, `dataLast()`, `dataMap()` and `dataValues()` read a collection's items in the order the collection holds them, as Laravel does. Before, items under integer keys, such as ids, were read from the lowest key to the highest.
