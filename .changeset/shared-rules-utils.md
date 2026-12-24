---
"@tolki/utils": minor
---

`countableCount()`, `isPlainObject()`, `hasOwnToString()` and `looseEqual()` follow one rule for every object.

- **Breaking:** `countableCount()` counts only class instances with a `count()` method. For a plain object, use `phpArrayCount()`, which counts its keys.
- **Breaking:** `phpStringCast()` and `phpItemKey()` throw for a `Date` from an iframe, or for an instance from one whose class has no `toString()`. `phpItemKey()` also throws for a plain object from one.
- **Breaking:** `strictEqual()` matches an object made with `Object.create(other)` only with itself, like a class instance. Two with equal fields used to match. Copy such an object with `{ ...item }` first.
- `isPlainObject()`, `hasOwnToString()` and `looseEqual()` give the same answer for an object from an iframe as for one of your own page.
- New `isBuiltInToString()` tells whether a function is the `toString()` that every plain object inherits.
- `strictEqual()` finds two plain objects equal when they have a field named `constructor`, or come from an iframe.
- New `isDate()` tells a `Date` of any page or iframe from an object that only takes its name. With it, `compareValues()` orders dates from an iframe by their time.
- New `castToText()` turns a value into text as `phpStringCast()` does, except that a class becomes its source code.
