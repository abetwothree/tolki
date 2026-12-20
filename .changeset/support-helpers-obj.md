---
"@tolki/obj": patch
---

`get()`, `first()`, `last()` and `pull()` return a class passed as the default rather than calling it, as Laravel returns a class name.
