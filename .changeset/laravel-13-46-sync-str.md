---
"@tolki/str": minor
---

Add `isBlank()` and `isNotBlank()` to `Stringable`, and match Laravel 13.46 and PHP 8.6 trimming and width rules.

- New `of(value).isBlank()` and `of(value).isNotBlank()`: a string is blank when it is empty or only spaces, tabs or line breaks. `0` and a non-breaking space are not blank.
- `limit()`, `words()` and `excerpt()` keep a non-breaking space or a byte order mark at the cut, as Laravel does.
- Width-aware helpers count the characters PHP 8.6's `mb_strwidth()` treats as wide as two columns.
- `trim()` and `rtrim()` strip a trailing emoji or other character outside the Basic Multilingual Plane on Node 26 too.
- The README now documents every fluent method.
