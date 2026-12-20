---
"@tolki/str": patch
---

`when()` and `unless()` treat a class passed as the condition as a value rather than calling it, as Laravel's `Conditionable` calls only a closure.
