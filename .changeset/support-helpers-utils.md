---
"@tolki/utils": minor
---

Add `value()`, `escapeHtml()`, `countableCount()`, `phpArrayCount()` and `isClassConstructor()`, shared by the packages that resolve defaults, escape HTML or count values. `value()` returns a class written with the `class` keyword as is rather than calling it, as Laravel passes a class name through. A built-in constructor such as `Date` or `Array` is still called, and one that needs `new`, such as `Map`, throws.
