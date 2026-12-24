---
"@tolki/lang": minor
---

`choice()` counts the keys of a plain object, as Laravel counts an array's, and `makeReplacements()` uses a class as text.

- **Breaking:** `choice("apples", { count: () => 3 })` counts one key instead of three items. Pass the number itself, or an instance of a class with a `count()` method.
- A class passed as a replacement value becomes its source code, instead of throwing `Class constructor Panel cannot be invoked without 'new'`.
