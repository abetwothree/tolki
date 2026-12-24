---
"@tolki/utils": minor
---

`countableCount()`, `isPlainObject()`, `hasOwnToString()` and `looseEqual()` follow one rule for every object.

- **Breaking:** `countableCount()` counts only class instances with a `count()` method. For a plain object, use `phpArrayCount()`, which counts its keys.
- **Breaking:** `phpStringCast()` and `phpItemKey()` throw for a `Date` from an iframe, or for an instance from one whose class has no `toString()`. `phpItemKey()` also throws for a plain object from one.
- `isPlainObject()`, `hasOwnToString()` and `looseEqual()` give the same answer for an object from an iframe as for one of your own page.
- New `isBuiltInToString()` tells whether a function is the `toString()` that every plain object inherits.
- `strictEqual()` finds two plain objects equal when they have a field named `constructor`, or come from an iframe. An object made with `Object.create(other)` matches only itself, like a class instance.
- New `isDate()` tells a `Date` of any page or iframe from an object that only takes its name. With it, `compareValues()` orders dates from an iframe by their time.
