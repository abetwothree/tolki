---
"@tolki/collection": patch
---

`get()`, `first()`, `last()`, `pull()`, `value()` and `getOrPut()` return a class passed as the default rather than calling it, as Laravel returns a class name. `when()` and `unless()` treat a class passed as the condition as a value.
