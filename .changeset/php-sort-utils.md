---
"@tolki/utils": minor
---

New functions sort as PHP's own sort does, and the functions that compare two values follow PHP for every pair of types.

- **Breaking:** `compareValues()` and `operatorMatch()` put an array above every number and every text. `compareValues([1], 5)` gives `1`, where it gave `-1`, and `operatorMatch([1], ">", 5)` gives `true`, where it gave `false`. A plain object, a `Map` and a `Set` are arrays too, and any other object comes after an array.
- **Breaking:** `operatorMatch()` no longer matches a function or a symbol with `true`, and does match a `Map` or a `Set` with items. `operatorMatch(() => 1, "=", true)` gives `false`, where it gave `true`. A class written with `class` still matches.
- **Breaking:** `operatorMatch()` gives `false` with `>` and `>=` for two arrays of the same size with other keys, as PHP does. `operatorMatch({ a: 1 }, ">", { b: 1 })` gives `false`, where it gave `true`. `compareValues()` still gives 1 for such a pair, whichever comes first, and now does so for two `Map`s too, where it gave 0. Do not pass it to JavaScript's own `sort()`: use `phpSortBy()`.
- **Breaking:** `compareValues()` compares text by the Unicode number of each character, so an emoji comes after the full-width letter `Ａ`. `compareValues("😀", "Ａ")` gives `1`, where it gave `-1`.
- **Breaking:** `looseEqual()` compares a list, a plain object, a `Map` and a `Set` by their items and keys. `looseEqual([1, 2], { 0: 1, 1: 2 })` and `looseEqual([], {})` give `true`, where they gave `false`. An object of a class no longer equals a plain object with the same fields, and a `Map` or a `Set` whose class has a `toString()` no longer equals a text.
- **Breaking:** `looseEqual()` and `strictEqual()` do not read a missing index of a list as an item. `strictEqual([1, , 3], [1, undefined, 3])` gives `false`, where it gave `true`.
- **Breaking:** `isPhpFalsy()` and `isFalsy()` give `true` for a list that has only missing indexes, such as `new Array(3)`, and `isTruthy()` gives `false`, where they gave the opposite. `phpArrayCount()` leaves missing indexes out: `phpArrayCount([1, , 3])` gives `2`, where it gave `3`.
- **Breaking:** `phpValueMatch()` and `phpValueMatcher()` match an object of a class with its own `toString()` by that text. `phpValueMatch(new Date(0), new Date(500))` gives `true`, where it gave `false`, because the text of a date has no milliseconds.
- **Breaking:** the text of a `Date` is the one that Laravel gives a date, such as `2026-01-01 00:00:00`, instead of JavaScript's `Thu Jan 01 2026 …`. `looseEqual()`, `compareValues()`, `operatorMatch()` and `phpValueMatch()` compare a `Date` with a string by that text, `phpArrayKey()` and `toPhpKeyString()` use it as the key, and `hasOwnToString()` gives `true` for a `Date`. Older versions of the other `@tolki` packages use these functions too, so update all of them together.
- `phpStringCast()` writes a `Date` as text. It threw an error.
- `readMapKey()`, `writeMapKey()` and `deleteMapKey()` find a key of a `Map` that is a `Date` by its text. They passed it over. Of two dates with the same text, `readMapKey()` reads the last one, `writeMapKey()` writes it and keeps the other, and `deleteMapKey()` removes both. `keyedEntries()` still lists each of them.
- New `dateText()` gives that text, and `objectText()` the text of any object that has one. `dateTimezone()` gives the time zone of the text, `setDateTimezone()` sets it, and `chosenTimezone()` gives the one that was set. `dateTextTime()` gives the time of a text, and reads one without a zone in the zone that was set. It reads a year with a sign too, as in `-0001-01-01`.
- `looseEqual()` tells two dates apart by their time, where any two were equal, and two objects that hide what they hold, such as two `URL`s, by their text. `looseEqual(new Date(0), new Date(5))` gives `false`, where it gave `true`.
- `compareValues()` and `looseEqual()` compare an object of a class with its own `toString()` with text by PHP's rule for text. `compareValues()` no longer throws for a symbol.
- New `phpSortBy()` sorts items by a list of keys, one for each item. `phpSortBy(["a", "b", "c"], [3, 1, 2])` gives `["b", "c", "a"]`. Pass `true` as the third argument for the opposite order.
- New `phpSortUsing()` sorts with a callback that gets the pairs PHP gives it, in the same order. The callback may give a number or a boolean: `phpSortUsing([3, 1, 2], (a, b) => a > b)` gives `[1, 2, 3]`.
- New `phpUniqueIndexes()` gives the indexes of the values that PHP's `array_unique()` keeps: `phpUniqueIndexes([1, "1", 2, 1])` gives `[0, 2]`.
- New `newValueTest()` gives a function that tells whether a value is new among those you gave it before: `[1, "1", 2, 1].filter(newValueTest(false))` gives `[1, 2]`. Pass `true` for a strict comparison, which gives `[1, "1", 2]`.
- New `hasHighUnit()` tells whether a text has an emoji or another character above `U+D7FF`.
- New `isFluentString()` tells whether a value is a `Stringable` of `@tolki/str`, of any installed copy.
- New `standsForArray()` tells whether a value is an array to PHP: an array, a plain object, a `Map` or a `Set`.
- The new entry `@tolki/utils/php-sort` exports the functions that sort.
- `phpSortComparator()` is deprecated. Use `phpSortUsing()` instead: JavaScript's own `sort()` compares other pairs than PHP does.
