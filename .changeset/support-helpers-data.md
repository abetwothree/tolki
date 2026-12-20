---
"@tolki/data": patch
---

`dataGet()`, `dataFirst()`, `dataLast()` and `dataPull()` return a class passed as the default rather than calling it, as Laravel returns a class name.
