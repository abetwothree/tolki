---
"@tolki/utils": minor
---

Add `value()`, `escapeHtml()`, `countableCount()`, `phpArrayCount()` and `isClassConstructor()`, shared by the packages that resolve defaults, escape HTML or count values. `value()` returns a native class as is rather than calling it, as Laravel passes a class name through.
