---
"@tolki/utils": minor
---

`countableCount()`, `isPlainObject()`, `hasOwnToString()` and `looseEqual()` follow one rule for every object.

- **Breaking:** `countableCount()` counts only class instances with a `count()` method. For a plain object, use `phpArrayCount()`, which counts its keys.
- **Breaking:** `phpStringCast()` and `phpItemKey()` throw for a `Date` from an iframe, or for an instance from one whose class has no `toString()`. `phpItemKey()` also throws for a plain object from one.
- `isPlainObject()`, `hasOwnToString()` and `looseEqual()` give the same answer for an object from an iframe as for one of your own page.
- New `isBuiltInToString()` tells whether a function is the `toString()` that every plain object inherits.
