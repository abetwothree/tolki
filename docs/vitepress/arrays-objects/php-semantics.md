# PHP Semantics

These packages port Laravel, so where JavaScript and PHP disagree about what is equal, what is true or what a key is, the port follows PHP. That keeps a result the same as the one Laravel gives. This page lists the seven places it matters. The helpers behind them live in `@tolki/utils`.

## Loose and strict comparison

PHP's `==` is loose: it converts a value before it compares. A string that reads as a number equals that number, and `null` equals `0`, `""` and `[]`. The functions that compare values (`contains`, `search`, `unique`, `where` and others) use it, and the ones with a `Strict` twin (`containsStrict`, `whereStrict`) use PHP's `===` instead.

<!-- docs/php-parity/Php/loose-equal.json, "one and its numeric string", "null and zero", "null and empty string", "null and an empty array", "null and undefined-as-null", "zero and a letter", "one and zero-padded one" -->

`looseEqual` from `@tolki/utils` is the `==` operator. `"1" == 1` and `null == 0` are both true in PHP. PHP has no `undefined`, so the port reads it as `null`. `"abc"` does not equal `0`, but `"1"` equals `"01"`. JavaScript's own `==` gives a different answer for `null == 0` (false) and for `"1" == "01"` (false).

```js
import { looseEqual } from "@tolki/utils";

looseEqual("1", 1);
// => true

looseEqual(null, 0);
// => true

looseEqual(null, undefined);
// => true

looseEqual("abc", 0);
// => false

looseEqual("1", "01");
// => true
```

The `contains` and `containsStrict` pair shows the difference on a list.

::: code-group

```js [@tolki/arr]
import { contains, containsStrict } from "@tolki/arr";

contains([1, 2, 3], "1");
// => true

containsStrict([1, 2, 3], "1");
// => false
```

```js [@tolki/obj]
import { contains, containsStrict } from "@tolki/obj";

contains({ a: "1" }, 1);
// => true

containsStrict({ a: "1" }, 1);
// => false
```

```js [@tolki/data]
import { dataContains, dataContainsStrict } from "@tolki/data";

dataContains([1, 2, 3], "1");
// => true

dataContainsStrict({ a: "1" }, 1);
// => false
```

:::

On a `Collection`, `where` is loose and `whereStrict` is strict, and `where` with a `==` or `===` operator picks the same two.

```js
import { collect } from "@tolki/collection";

const rows = collect([{ a: 1 }, { a: "1" }, { a: 2 }]);

rows.where("a", 1).all();
// => [{ a: 1 }, { a: "1" }]

rows.whereStrict("a", 1).all();
// => [{ a: 1 }]

rows.where("a", "===", 1).all();
// => [{ a: 1 }]
```

### Arrays and objects

A list, a plain object, a `Map` and a `Set` each stand for a PHP array. A plain object does so even when it has a `toString()`. Two of them are equal when they hold equal items under the same keys, in any order. So `[1, 2]` equals `{ 0: 1, 1: 2 }`, and `[]` equals `{}`. A [missing index](#missing-indexes) is not an item, so `[1, , 3]` does not equal `[1, undefined, 3]`.

<!-- docs/php-parity/Collection/loose-equality.json, "arrays-other-order", "arrays-other-key", "arrays-list-and-other-order", "arrays-missing-index-and-null", "arrays-missing-index-and-unset" -->

A date, or an object of a class, does not stand for an array:

- It never equals an array or a plain object, even one with the same fields. To find `new User(1)` in a list, pass a callback or a key, not `{ id: 1 }`. <!-- docs/php-parity/Collection/loose-equality.json, "object-and-its-fields", "date-and-array", "date-and-empty-array" -->
- Two dates are equal when they hold the same time. <!-- docs/php-parity/Collection/loose-equality.json, "dates-same-instant", "dates-other-instant" -->
- Two other objects are equal when their fields are equal. Some objects hide what they hold, such as a `URL` or an object with `#private` fields. Where such an object has a `toString()` of its own, that text tells two of them apart. <!-- docs/php-parity/Collection/loose-equality.json, "private-field-equal-values", "private-field-other-values" -->
- An object of a class with its own `toString()` equals a string when its text does. Two numeric strings are compared as numbers, so an object with the text `"5"` equals `"5.0"`. <!-- docs/php-parity/Collection/loose-equality.json, "text-object-and-10", "text-object-and-1e1" -->
- The text of a `Date` is the one that Laravel gives a date, such as `"2026-01-01 00:00:00"`: see [Dates](#dates). <!-- docs/php-parity/Collection/date-as-text.json, "contains-utc" -->

```js
import { collect } from "@tolki/collection";

class User {
  constructor(id) {
    this.id = id;
  }
}

collect([[1, 2]]).contains({ 0: 1, 1: 2 });
// => true

collect([{ a: 1 }]).contains(new Map([["a", 1]]));
// => true

collect([new Date("2026-01-01")]).contains(new Date("2026-01-02"));
// => false

const users = collect([new User(1), new User(2)]);

users.contains({ id: 1 });
// => false

users.contains("id", 1);
// => true

users.contains((user) => user.id === 1);
// => true
```

These results differ from PHP's:

- An object never equals a number. In PHP, `1 == $object` is true and raises a notice, which a Laravel app turns into an exception. <!-- docs/php-parity/Php/array-rank.json, "rank-object-and-0-1-2"; docs/php-parity/Collection/item-keys.json, "handleError-notice" -->
- Apart from dates, two objects of different classes are equal when their fields are and no `toString()` of their own tells them apart. PHP compares their classes too, so there they are not equal. <!-- docs/php-parity/Collection/loose-equality.json, "objects-of-two-classes" -->
- Two objects that differ only in a `#private` field are equal when they have no `toString()` of their own. PHP compares private fields too. The same holds for a `File`, a `Blob`, a `Promise` and an `ArrayBuffer`, so `unique()` and `contains()` treat two different files as equal. Use `uniqueStrict()`, `containsStrict()` or a callback, such as `unique((file) => file.name)`. A key such as `"name"` does not read the name of a `File`. <!-- docs/php-parity/Collection/loose-equality.json, "private-field-other-values" -->
- A strict comparison matches a list with a list only, and a plain object with a plain object only. A `Map`, a `Set` or any other object matches only itself. In PHP, two arrays with the same pairs in the same order match. <!-- docs/php-parity/Collection/contains.json, "r4-strict-operators" -->

### The order of different types

A sort can meet a number, a string and a list in one collection. So can `min()`, `max()`, `median()`, `whereBetween()`, and `where()` with an operator such as `<` or `>`. They all put the values in PHP's order:

- An array comes after every number and every string. A list, a plain object, a `Map` and a `Set` are arrays here. <!-- docs/php-parity/Php/array-rank.json, "rank-array-and-number", "rank-array-and-text", "rank-empty-array-and-number", "rank-empty-array-and-text" -->
- An object of a class comes after an array. Beside a string, it sorts as the text that its `toString()` gives, or after the string when its class has no `toString()`. A `Date` sorts as the text that Laravel gives a date: see [Dates](#dates). In `where()`, `<` and `>` never match such an object with a number or an array. <!-- docs/php-parity/Php/array-rank.json, "rank-Carbon-and-list", "rank-Carbon-and-text", "rank-Carbon-and-smaller-text", "rank-stdClass-and-text", "rank-Closure-and-array"; docs/php-parity/Collection/loose-equality.json, "where-operators-array", "where-operators-5", "where-operators-uncomparable-array" -->
- Two dates are compared by their time. Two other objects of one class are compared by their fields, in order. When the fields are the same, the texts of their own `toString()` decide, as for two `URL`s, unless a field holds a date, a `Map`, a `Set` or an object of a class that each of the two made for itself. <!-- docs/php-parity/Php/spaceship.json, "spaceship on two DateTime objects, earlier on the left", "spaceship on two DateTime objects, later on the left", "spaceship on stdClass objects sharing a property", "spaceship on stdClass objects with equal properties" -->
- When the first field that differs holds a function in both objects, such as an arrow function that each object makes for itself, the two have no order. `<` and `>` are both false, and a sort leaves them where Laravel leaves them. The same goes for two plain objects. <!-- docs/php-parity/Collection/uncomparable-sort.json, "objects-with-own-closure", "arrays-with-own-closure" -->
- Of two arrays, the one with fewer items comes first. Two arrays of one size are compared item by item, up to the first difference. When that is a key that only one of them has, neither array is the smaller one: `<` and `>` are both false, and a sort leaves the two where Laravel leaves them. <!-- docs/php-parity/Php/spaceship.json, "spaceship on arrays of different length, shorter on the left", "spaceship on equal-length arrays differing in the last element", "spaceship on keyed arrays with disjoint keys", "spaceship on keyed arrays with disjoint keys, reversed"; docs/php-parity/Collection/loose-equality.json, "where-operators-uncomparable-array"; docs/php-parity/Collection/uncomparable-sort.json, "two-arrays", "three-arrays" -->
- A number and a string that is not numeric are compared as strings, with the number as PHP writes it. `Infinity` is `"INF"` and `1.5e25` is `"1.5E+25"`. <!-- docs/php-parity/Php/array-rank.json, "rank-number-and-text", "rank-INF-and-text", "rank-1.5e25-and-text" -->
- Two strings that are not both numeric are compared by the Unicode number of each character. So `"😀"` comes after `"Ａ"`, a full-width letter, where JavaScript's own `sort()` puts it first. <!-- docs/php-parity/Php/array-rank.json, "rank-1F600-and-E000", "rank-1F600-and-FFFD"; docs/php-parity/Collection/uncomparable-sort.json, "emoji-and-FFFD" -->
- `null` counts as `""` beside a string and as `false` beside anything else. Beside `true` or `false`, the other value counts as true or false too. `undefined` counts as `null`. <!-- docs/php-parity/Php/spaceship.json, "spaceship on null and a non-numeric string", "spaceship on null and a positive int", "spaceship on null and a one-element array", "spaceship on true and a positive int", "spaceship on false and an empty array" -->

::: code-group

```js [@tolki/arr]
import { sort } from "@tolki/arr";

sort([[1], "z", 5]);
// => [5, "z", [1]]

sort(["😀", "Ａ"]);
// => ["Ａ", "😀"]
```

```js [@tolki/obj]
import { sort } from "@tolki/obj";

sort({ a: [1], b: "z", c: 5 });
// => { c: 5, b: "z", a: [1] }
```

```js [@tolki/data]
import { dataSort } from "@tolki/data";

dataSort([[1], "z", 5]);
// => [5, "z", [1]]
```

:::

So on a `Collection`, `where` with `>` and a number keeps every row that holds an array there. To keep the numbers only, test the type in a callback.

<!-- docs/php-parity/Collection/loose-equality.json, "where-operators-5"; docs/php-parity/Collection/uncomparable-sort.json, "array-and-number" -->

```js
import { collect } from "@tolki/collection";

const posts = collect([{ tags: ["php"] }, { tags: 7 }, { tags: 3 }]);

posts.where("tags", ">", 5).all();
// => [{ tags: ["php"] }, { tags: 7 }]

posts.filter(({ tags }) => typeof tags === "number" && tags > 5).all();
// => [{ tags: 7 }]

collect([[1], 5]).max();
// => [1]
```

Three results differ from PHP's:

- PHP reads an object beside a number as 1, with a notice, which a Laravel app turns into an exception. Here the object is compared as the number that JavaScript makes of it, such as the time of a date in milliseconds. An object that gives no number, or refuses to be one, such as a `Temporal` date, comes after every number. <!-- docs/php-parity/Php/array-rank.json, "rank-object-and-0-1-2", "rank-Carbon-and-5"; docs/php-parity/Collection/item-keys.json, "handleError-notice" -->
- Apart from dates, PHP has no order for two objects of different classes, so sorting two of them always swaps them. Here they are compared by their fields, as two objects of one class are. <!-- docs/php-parity/Collection/uncomparable-sort.json, "objects-of-two-classes" -->
- PHP throws an error when it compares two arrays that contain themselves. Here a sort, `<` and `>` treat two such arrays that hold the same as equal. `contains()` and `where()` throw a `RangeError` when they test such a pair for equality. The strict forms, such as `containsStrict()`, throw it too for two lists or two plain objects, and give `false` for two `Map`s or two `Set`s. <!-- docs/php-parity/Php/spaceship.json, "spaceship on two self-referencing arrays" -->

## Truthiness

Wherever a callback or a value is tested for being true, PHP's rule applies, not JavaScript's. The tests are `filter()` with no callback, `Collection`'s `reject()` with no argument, `Collection`'s `where` without an operator, and what a callback to `first`, `where`, `reject`, `every`, `some` or `sole` answers.

<!-- docs/php-parity/Php/truthiness.json, "truthiness-the-string-zero", "truthiness-the-string-0.0", "truthiness-an-empty-string", "truthiness-integer-zero", "truthiness-null", "truthiness-an-empty-array", "truthiness-an-array-holding-zero", "truthiness-NAN", "truthiness-an-empty-object" -->

In PHP the string `"0"`, the empty string, `0`, `null`, `false` and the empty array are false. The string `"0.0"`, `NaN` and a non-empty array are true. The port keeps the same list and adds the JavaScript containers that have no PHP twin: an empty plain object, an empty `Map` and an empty `Set` are false. A list that has only [missing indexes](#missing-indexes), such as `new Array(3)`, is empty, so it is false too. Any other object is true, however empty.

```js
import { collect } from "@tolki/collection";
import { isFalsy, isPhpFalsy } from "@tolki/utils";

collect(["0", "0.0", "", 0, [], {}, NaN, "a", false, null]).filter().all();
// => ["0.0", NaN, "a"]

collect([1, null, 0, 2]).reject().all();
// => [null, 0]

collect([{ a: 1 }, { a: 0 }])
  .where("a")
  .all();
// => [{ a: 1 }]

isPhpFalsy("0");
// => true

isFalsy("0");
// => false

isPhpFalsy(new Map());
// => true

isPhpFalsy(NaN);
// => false
```

`isFalsy` is the JavaScript-minded check, where `"0"` is true. Use `isPhpFalsy` when you want the rule the packages use.

A callback that answers `"0"` counts as false, and one that answers `"0.0"` counts as true.

<!-- docs/php-parity/Arr/callback-truthiness.json, "C32-C-arr-callback-php-truthiness" -->

::: code-group

```js [@tolki/arr]
import { where } from "@tolki/arr";

where(["a", "b"], () => "0");
// => []

where(["a", "b"], () => "0.0");
// => ["a", "b"]
```

```js [@tolki/obj]
import { where } from "@tolki/obj";

where({ x: "a", y: "b" }, () => "0");
// => {}

where({ x: "a", y: "b" }, () => "0.0");
// => { x: "a", y: "b" }
```

```js [@tolki/data]
import { dataWhere } from "@tolki/data";

dataWhere(["a", "b"], () => "0");
// => []

dataWhere({ x: "a", y: "b" }, () => "0.0");
// => { x: "a", y: "b" }
```

:::

## Key casting

PHP stores a string key that reads as a plain integer, such as `"10"`, as the number `10`. A string such as `"01"` stays a string. The port does the same, so a callback gets a number for `"10"` and a string for `"01"`, and `keys` lists them that way.

<!-- docs/php-parity/Collection/callback-key-types.json, "C32-E-callback-key-types-sweep" -->
<!-- docs/php-parity/Arr/set.json, "set-record-key-cast" -->

A callback sees the number `1` for the key `"1"` and a string for `"x"`, and `set` writes the key `"1"` as an integer but `"01"` as a string.

::: code-group

```js [@tolki/arr]
import { keys } from "@tolki/arr";

keys(["a", "b"]);
// => [0, 1]
```

```js [@tolki/obj]
import { keys } from "@tolki/obj";

keys({ 10: "a", "01": "b", x: "c" });
// => [10, "01", "x"]
```

```js [@tolki/data]
import { dataKeys } from "@tolki/data";

dataKeys({ 10: "a", "01": "b", x: "c" });
// => [10, "01", "x"]
```

:::

```js
import { map, set } from "@tolki/obj";

map({ 10: 1, "01": 2, x: 3 }, (value, key) => typeof key);
// => { 10: "number", "01": "string", x: "string" }

set({ x: 1 }, "1", "V");
// => { 1: "V", x: 1 }

set({ x: 1 }, "01", "V");
// => { x: 1, "01": "V" }
```

`phpArrayKey` from `@tolki/utils` applies the rule to one key. Two keys that cast to the same key are one key, so the later value wins, as in a PHP array literal.

<!-- docs/php-parity/Arr/first.json, "first-collision" -->

```js
import { values } from "@tolki/obj";
import { phpArrayKey } from "@tolki/utils";

phpArrayKey("10");
// => 10

phpArrayKey("-5");
// => -5

phpArrayKey("01");
// => "01"

values(
  new Map([
    [1, "a"],
    ["1", "b"],
  ]),
);
// => ["b"]
```

## Dates

A JavaScript `Date` stands for Laravel's Carbon date. A Carbon date has a text of its own, such as `2026-01-01 00:00:00`, and Laravel uses that text in many places. The packages use the same text there, not JavaScript's `Thu Jan 01 2026 …`:

- **Beside a string:** `where()`, `whereIn()`, `whereBetween()`, `contains()`, `search()`, `unique()`, `diff()`, `intersect()`, `min()`, `max()` and the functions that sort compare the text of the date with the string. <!-- docs/php-parity/Collection/date-as-text.json, "where-equal-datetime-texts-utc", "where-greater-datetime-texts-utc", "whereIn-utc", "whereBetween-datetime-texts-utc", "contains-utc", "search-utc", "unique-text-utc", "diff-utc", "intersect-utc", "min-utc", "max-utc", "sort-datetime-texts-utc" -->
- **As a key:** `groupBy()`, `keyBy()`, `combine()`, `set()` on an object, and `pluck()` with a key, use the text as the key. <!-- docs/php-parity/Collection/date-as-text.json, "groupBy-utc", "keyBy-utc", "combine-utc", "pluck-key-utc"; docs/php-parity/Arr/date-as-text.json, "set-utc" -->
- **In a `Map`:** a date that is a key of a `Map` counts as its text. `keys()` of `@tolki/obj` gives that text, and `get()`, `has()`, `set()` and `forget()` find the entry under it, as in `get(prices, "2026-01-01 00:00:00")`. An array in PHP cannot have a date as a key.
- **Inside a text:** `join()`, `implode()`, `e()`, the lists of `toCssClasses()` and `toCssStyles()`, and the placeholders of a translation write the text. In `@tolki/str`, `of()`, `replace()` and `finish()` take a date, and `contains()` takes one as the text to look for. TypeScript refuses a `Date` in most functions of `@tolki/str`, so there it matters in plain JavaScript. <!-- docs/php-parity/Collection/date-as-text.json, "join-text-first-utc", "implode-text-first-utc"; docs/php-parity/Helpers/date-as-text.json, "e-utc"; docs/php-parity/Translator/date-as-text.json, "get-placeholder-utc"; docs/php-parity/Arr/date-as-text.json, "toCssClasses-utc", "toCssStyles-utc"; docs/php-parity/Str/date-as-text.json, "of-utc", "replace-utc", "finish-utc", "contains-utc" -->

Two dates are compared by their time, not by their text. Only `diff()`, `intersect()` and their variants compare the texts of two dates. A strict comparison, such as `containsStrict()`, matches only the same `Date` object. <!-- docs/php-parity/Php/carbon-text.json, "compare-dates-of-two-zones"; docs/php-parity/Collection/loose-equality.json, "diff-dates-same-second" -->

```js
import { collect } from "@tolki/collection";
import { withTimezone } from "@tolki/support";

const date = new Date("2026-01-01T00:00:00Z");
const posts = collect([
  { id: 1, published_at: "2025-12-31 09:00:00" },
  { id: 2, published_at: "2026-01-01 00:00:00" },
  { id: 3, published_at: "2026-01-01 09:00:00" },
]);

withTimezone("UTC", () =>
  posts.where("published_at", ">=", date).pluck("id").all(),
);
// => [2, 3]

withTimezone("UTC", () =>
  collect([{ id: 1, date }])
    .pluck("id", "date")
    .all(),
);
// => { "2026-01-01 00:00:00": 1 }

withTimezone("UTC", () => collect(["From", date]).join(" "));
// => "From 2026-01-01 00:00:00"
```

### The time zone of a date

A Carbon date has a time zone of its own. A JavaScript `Date` has none, so its text is in the time zone of the machine that runs the code. In a browser, that is the user's own. To choose another zone for all dates, call [`useTimezone()`](../support/helpers-list.md#usetimezone) once, when your app starts:

<!-- docs/php-parity/Php/carbon-text.json, "string-utc", "string-new-york" -->

```js
import { useTimezone } from "@tolki/support";

useTimezone("UTC");
```

Do this when your rows hold texts such as `2026-01-01 00:00:00`. They are in the time zone of your Laravel app, which is UTC unless you changed `timezone` in `config/app.php`. If the two zones differ, a `Date` does not match the row of the same moment.

[`toDate()`](../strings/stringable-utilities-list.md#todate) of `@tolki/str` turns a text back into a `Date`. It reads `2026-01-01 00:00:00`, or a day alone such as `2026-01-01`, in the zone that you set, as Laravel reads them in the zone of your app. If you set no zone, JavaScript's own rules apply: a text with a time is in the zone of the machine, but a day alone is midnight in UTC. <!-- docs/php-parity/Str/date-as-text.json, "toDate-round-trip-utc", "toDate-round-trip-new-york", "toDate-day" -->

`@tolki/support` is installed with these packages. With pnpm or Yarn Plug'n'Play, also add it to the `package.json` of your app, because they let you import only what that file lists.

On a server that renders pages, the setting is one for all users. When all your rows are in one zone, one call of `useTimezone()` at the start is right there too. For a zone that differs per user or per request, use [`withTimezone()`](../support/helpers-list.md#withtimezone). If the browser renders the same page again, use the same zone there, or the two texts differ.

### Dates in the rows of a Laravel API

By default, the JSON of a Laravel model holds each date as an ISO 8601 text, such as `2026-01-01T00:00:00.000000Z`. That is not the text of a date, here or in Laravel. So a `Date` never equals such a text, and the text counts as later than every `Date` of the same day. To find the right rows, compare the times in a callback:

<!-- docs/php-parity/Collection/date-as-text.json, "toJson-utc", "where-equal-iso-texts-utc", "where-greater-iso-texts-utc"; docs/php-parity/Php/carbon-text.json, "compare-iso-text-utc" -->

```js
import { collect } from "@tolki/collection";
import { withTimezone } from "@tolki/support";

const noon = new Date("2026-01-01T12:00:00Z");
const posts = collect([
  { id: 1, published_at: "2026-01-01T09:00:00.000000Z" },
  { id: 2, published_at: "2026-01-02T09:00:00.000000Z" },
]);

withTimezone("UTC", () =>
  posts.where("published_at", ">", noon).pluck("id").all(),
);
// => [1, 2]

posts
  .filter((post) => new Date(post.published_at) > noon)
  .pluck("id")
  .all();
// => [2]
```

### What does not work with dates

A `Date` has these limits here:

- Its text has no milliseconds, so `groupBy()` and `keyBy()` put two dates of the same second under one key. <!-- docs/php-parity/Collection/date-as-text.json, "groupBy-other-milliseconds-utc", "keyBy-shared-text-utc" -->
- A `Map` can have two dates of the same second as its keys. `keys()` of `@tolki/obj` then gives their text twice. `get()` gives the value of the last one, and `forget()` removes both. When the `Map` is inside the data, `set()` changes the last one and keeps the other. When the `Map` is the data itself, `set()` of `@tolki/obj` and `dataSet()` give a plain object, which holds that text once: `set(new Map([[first, 1], [second, 2]]), "2026-01-01 00:00:00", 9)` gives `{ "2026-01-01 00:00:00": 9 }`.
- `query()` and `dataQuery()` leave out a date, as Laravel's `Arr::query()` does, so `query({ since: date, a: 1 })` gives `a=1`. To keep the date, pass its text, as in `query({ since: of(date).toString(), a: 1 })`. <!-- docs/php-parity/Arr/date-as-text.json, "query-beside-utc" -->
- When the clocks go back, one hour of the day comes twice. Two dates that are an hour apart can then have the same text. In UTC this never happens. <!-- docs/php-parity/Php/carbon-text.json, "string-repeated-hour-first", "string-repeated-hour-second", "compare-repeated-hour" -->
- A string without a time, such as `"2026-01-01"`, equals no date. It counts as earlier than every time of that day, midnight too. <!-- docs/php-parity/Collection/date-as-text.json, "where-equal-date-texts-utc", "where-less-date-texts-utc" -->
- `implode(", ")` and `join(", ")` of a collection give an empty text when its first item is a date, as in Laravel. Write `implode((date) => date, ", ")`. <!-- docs/php-parity/Collection/date-as-text.json, "implode-date-first-utc", "join-date-first-utc", "implode-callback-utc" -->
- `countBy()`, `mode()`, `sum()` and `avg()` throw an error for items that are dates, as in Laravel. <!-- docs/php-parity/Collection/date-as-text.json, "countBy-utc", "mode-utc", "sum-utc" -->
- A date as the key throws an error in `add()`, `pull()`, `prepend()`, `except()` and `forget()` of arrays and objects, in `get()` of an object, and in methods of a collection such as `get()`, `has()`, `put()`, `pull()` and `prepend()`, as in Laravel. Pass the text itself, such as `groups.get("2026-01-01 00:00:00")`. `string()`, `integer()`, `float()`, `boolean()` and `objectItem()` of an object do take a date, and look for its text. So do `dataGet()`, `dataHas()` and `dataForget()`, as in Laravel. <!-- docs/php-parity/Arr/date-as-text.json, "add-utc", "get-utc", "pull-utc", "prepend-date-key-utc", "except-utc", "forget-utc", "string-date-key", "integer-date-key", "float-date-key", "boolean-date-key", "array-date-key"; docs/php-parity/Helpers/date-as-text.json, "data_get-utc", "data_has-utc", "data_forget-utc"; docs/php-parity/Collection/date-as-text.json, "get-date-key", "has-utc", "put-utc", "pull-utc", "prepend-date-key-utc" -->
- Some functions of arrays and objects give an answer where Laravel throws an error. With a date as the key, `get()` of an array gives the default, and `exists()` gives `false`. `has()` gives `false` for a list of keys such as `[date]`. For the date alone, `has()` gives `false` in Laravel too. <!-- docs/php-parity/Arr/date-as-text.json, "get-utc", "exists-utc", "has-list-utc", "has-utc" -->
- The items of a list have only the numbers 0, 1, 2 and so on as keys, so a date cannot be the key of an item. `push()` and `dataPush()` of a list give the list back without the value. `set()` and `dataSet()` of a list that has items keep the value on the list, but it is not an item. You can still read it with `list["2026-01-01 00:00:00"]`, and `Object.entries(list)` shows it. A loop with `for...of`, `list.length`, `JSON.stringify(list)`, `collect(list)`, and functions here such as `get()`, `has()` and `values()` do not see it. Laravel stores the value under the text of the date. For that, use an object instead of the list, with `dataSet()` or with `set()` of `@tolki/obj`, and write the text yourself, as in `dataSet({}, "2026-01-01 00:00:00", 1)`. <!-- docs/php-parity/Arr/date-as-text.json, "set-utc", "push-date-key"; docs/php-parity/Helpers/date-as-text.json, "data_set-utc" -->
- `forget(date)` of a collection removes nothing. Laravel keeps the key that is the date's text too, but it removes the key that is the ISO text of the date, such as `2026-01-01T00:00:00.000000Z`. Pass the text itself. <!-- docs/php-parity/Collection/date-as-text.json, "forget-utc", "forget-iso-text-key-utc" -->
- Some calls throw nothing and leave the date out. `only([date])` and `flip()` skip the date, where PHP also gives a warning. <!-- docs/php-parity/Collection/date-as-text.json, "only-utc", "flip-utc" -->
- Most functions of `@tolki/str` that change or read one string do not take a `Date` as that string. `upper(date)` throws an error and `ucfirst(date)` gives an empty text, where Laravel gives the text of the date. Write `of(date).upper()`, which gives a text such as `2026-01-01 00:00:00`. <!-- docs/php-parity/Str/date-as-text.json, "upper-utc", "length-utc", "slug-utc", "of-utc" -->
- `trim()`, `ltrim()` and `rtrim()` of `@tolki/str` throw an error for a `Date` as the characters to remove, where Laravel uses its text, so write `trim(value, of(date).toString())`. <!-- docs/php-parity/Str/date-as-text.json, "trim", "ltrim", "rtrim" -->
- `collect(date)` is an empty collection. Laravel gives a collection with the ISO text of the date. Write `collect([date])`. <!-- docs/php-parity/Collection/date-as-text.json, "collect-date-utc" -->
- A date object of Luxon, Moment or Day.js is not a `Date`, so it keeps the text of its own `toString()`. Pass a `Date` instead: Luxon has `toJSDate()`, and Moment and Day.js have `toDate()`.

## Missing indexes

A JavaScript list can have an index that holds nothing, such as index 1 of `[1, , 3]`. `new Array(3)` and `delete list[1]` make such indexes too. PHP has no such thing: a key is in the array, or it is not. So the port reads `[1, , 3]` as PHP's `[0 => 1, 2 => 3]`. No callback runs for index 1, `keys` leaves it out, `has` gives `false` and `get` gives the default.

<!-- docs/php-parity/Arr/missing-index.json, "map-missing-index", "has", "has-nested", "get", "get-nested", "flatten-nested", "select", "push" -->
<!-- docs/php-parity/Collection/missing-index.json, "keys", "values" -->

An index that holds `undefined` is not missing. `[1, undefined, 3]` has three items, and a callback runs for each of them. At the end of a path with a dot, `get` gives the default for such an index and `has` gives `false`: `get([[1, undefined]], "0.1", "none")` gives `"none"`.

::: code-group

```js [@tolki/arr]
import { filter, get, has, keys, map, push, values } from "@tolki/arr";

const list = [1, , 3];

has(list, 1);
// => false

get(list, 1, "none");
// => "none"

keys(list);
// => [0, 2]

keys([1, undefined, 3]);
// => [0, 1, 2]

map(list, (value) => value * 2);
// => [2, , 6]

push(list, null, 4);
// => [1, , 3, 4]

filter(list, () => true);
// => [1, 3]

values(list);
// => [1, 3]
```

```js [@tolki/obj]
import { flatten, get, has, push } from "@tolki/obj";

const post = { tags: ["php", , "js"] };

has(post, "tags.1");
// => false

get(post, "tags.1", "none");
// => "none"

push(post, "tags", "css");
// => { tags: ["php", , "js", "css"] }

flatten(post);
// => ["php", "js"]
```

```js [@tolki/data]
import {
  dataFilter,
  dataGet,
  dataHas,
  dataKeys,
  dataMap,
  dataUnion,
  dataValues,
} from "@tolki/data";

const list = [1, , 3];

dataHas(list, 1);
// => false

dataGet(list, 1, "none");
// => "none"

dataKeys(list);
// => [0, 2]

dataMap(list, (value) => value * 2);
// => [2, , 6]

dataFilter(list, () => true);
// => [1, 3]

dataUnion(list, ["a", "b"]);
// => { 0: 1, 1: "b", 2: 3 }

dataValues(list);
// => [1, 3]
```

:::

These functions keep a missing index in the list that they return, as Laravel keeps the keys `0` and `2`. Missing indexes after the last item are left out of that list.

- `map`, `mapSpread` and `select` keep each result at the index of its item. <!-- docs/php-parity/Arr/missing-index.json, "map-missing-index", "mapSpread", "select" -->
- `set`, `add` and `push` write one place and leave the others as they are. <!-- docs/php-parity/Arr/missing-index.json, "set-missing-index", "add", "push" -->

In these places the result differs from Laravel's:

- Functions such as `filter`, `sort` and `slice` number the items of the new list from 0. Laravel keeps each item's key. <!-- docs/php-parity/Arr/missing-index.json, "sort-missing-index", "whereNotNull", "reject"; docs/php-parity/Collection/missing-index.json, "filter", "slice" -->
- `set`, `add`, `union` and `replace` put an item with the key `1` at index 1, between the others. Laravel puts it last. `dataUnion`, `dataReplace` and `dataReplaceRecursive` give an object for a list with a missing index, so that every key is the one Laravel gives. <!-- docs/php-parity/Arr/missing-index.json, "set-missing-index", "add"; docs/php-parity/Collection/missing-index.json, "union", "replace-missing-index", "replaceRecursive" -->
- `sortRecursive` and `sortRecursiveDesc` sort such a list by its keys, as Laravel does, but number the items from 0. `sortRecursive([3, , 1])` gives `[3, 1]`. To sort by value, pass `values(list)`. <!-- docs/php-parity/Arr/missing-index.json, "sortRecursive", "sortRecursive-nested", "sortRecursiveDesc" -->
- `forget` and `pull` number the items from 0 when they take one out: `forget([1, 2, , 4], 0)` gives `[2, 4]`. When the key is not there, they keep a missing index between items: `forget([1, , 3], 1)` gives `[1, , 3]`. Laravel keeps each key in both cases. <!-- docs/php-parity/Arr/missing-index.json, "forget", "forget-held", "pull", "pull-held" -->
- After `shift`, only a gap at the new start of the list is closed. From `[1, , 3]` it leaves `[3]`, and from `[1, 2, , 4]` it leaves `[2, , 4]`. Laravel numbers every item again. <!-- docs/php-parity/Collection/missing-index.json, "shift"; docs/php-parity/Collection/shift.json, "shift-negative-int-keys" -->

`values` gives the items as a list without gaps. A `Collection` keeps the keys `0` and `2` instead: see [Keys and order](../collections/differences.md#keys-and-order).

## Classes

Laravel names a class by a string, such as `Panel::class`, and JavaScript passes the class itself. `@tolki/arr`, `@tolki/obj` and `@tolki/data` never call a class written with `class` where Laravel takes a class name.

In a sort, and with `<` or `>` in a Collection's `where()`, a class comes after every number, string and list, where PHP reads its name as a string.

<!-- docs/php-parity/Collection/loose-equality.json, "where-component" -->

As a value, the class is compared like any other value. A plain function or an arrow function is still a callback. The port matches the class itself, where PHP also matches a string of its name. Where Laravel also accepts a callback, as in `contains`, `pluck`, `keyBy` and `sort`, a built-in constructor such as `Date` or `Array` is still called, and one that needs `new`, such as `Map`, throws. A function whose PHP parameter is typed `callable`, such as `where`, `reject` or `map`, throws a `TypeError` when it calls the class. With no item there is no call, so `where([], Panel)` returns `[]`, but PHP throws for a class name even for an empty array.

<!-- docs/php-parity/Collection/class-values.json, "contains-class-value", "toJson-class-item", "map-class-callable" -->
<!-- docs/php-parity/Arr/class-values.json, "where-class-callable", "reject-class-callable", "where-class-callable-empty" -->

::: code-group

```js [@tolki/arr]
import { contains } from "@tolki/arr";

class Panel {}

contains([1, Panel], Panel);
// => true
```

```js [@tolki/obj]
import { contains } from "@tolki/obj";

class Panel {}

contains({ a: 1, b: Panel }, Panel);
// => true
```

```js [@tolki/data]
import { dataContains } from "@tolki/data";

class Panel {}

dataContains([1, Panel], Panel);
// => true
```

:::

When you read by key path, a class finds nothing: `get` returns the default and `has` returns `false`. PHP looks up the class name, so its `data_get()` and `data_has()` find a key spelled like it. The port does not, because a minifier changes a class's name.

<!-- docs/php-parity/Arr/class-values.json, "get-class-key-default", "has-class-key" -->
<!-- docs/php-parity/Helpers/class-values.json, "data_get-class-key-default", "data_has-class-key", "data_get-class-key-matches-fqcn-key", "data_has-class-key-matches-fqcn-key" -->

::: code-group

```js [@tolki/arr]
import { get, has, pluck } from "@tolki/arr";

class Panel {}

get(["a"], Panel, "none");
// => "none"

has(["a"], Panel);
// => false

pluck([{ Panel: 1 }], Panel);
// => [null]
```

```js [@tolki/obj]
import { get, has } from "@tolki/obj";

class Panel {}

get({ Panel: 1 }, Panel, "none");
// => "none"

has({ Panel: 1 }, Panel);
// => false
```

```js [@tolki/data]
import { dataGet, dataHas } from "@tolki/data";

class Panel {}

dataGet({ Panel: 1 }, Panel, "none");
// => "none"

dataHas({ Panel: 1 }, Panel);
// => false
```

:::

For a class, PHP uses the class name in each of these cases, because a class name is a string there. This port does not. The `data` forms, such as `dataAdd`, behave the same way.

- `add`, `set` and `push` throw a `TypeError` for a class or any function used as the key.
- `except`, `forget` and, on rows, `select` throw a `TypeError` for a class, and `only` keeps nothing.
- `join` throws an `Error` when the items it joins are classes, and `keyBy` when the value it keys by is a class.
- `pluck` throws a `TypeError` when the value it keys by is a class.
- `pull` gives the default for a class and removes nothing, where PHP reads and removes the name's key.
- `flip` drops a class.
- These use a class's source text, not its name: the key or key prefix in `prepend`, `dot`, `prependKeysWith` and `combine`, the glue in `join`, and each class in a list passed to `toCssClasses` or `toCssStyles`.

<!-- docs/php-parity/Arr/class-values.json, "add-class-key-twice", "set-class-key", "push-class-key-twice", "except-class-key-held", "forget-class-key-held", "select-class-key-held", "only-class-key-held", "pull-class-key-held", "join-class-items", "pluck-class-value-as-key", "prepend-class-key", "dot-class-prefix", "prependKeysWith-class-prefix", "keyBy-class-value", "join-class-glue", "toCssClasses-class-item", "toCssStyles-class-item" -->
<!-- docs/php-parity/Collection/class-values.json, "flip-class-items", "combine-class-items" -->

`Collection` follows the same value rule. Some of its methods differ for a class used as a key: see [Values](../collections/differences.md#values).

## Exceptions

The errors Laravel throws exist here under the same names. `@tolki/utils` exports them, and each one extends `Error`, so `instanceof` tells them apart.

<!-- docs/php-parity/Arr/integer.json, "integer-string-value" -->
<!-- docs/php-parity/Arr/sole.json, "sole-none", "sole-multi-list" -->
<!-- docs/php-parity/Collection/ensure.json, "C32-A-ensure-scalar-message" -->
<!-- docs/php-parity/Collection/callback-truthiness.json, "C32-C-collection-callback-php-truthiness" -->

| Class                         | Thrown when                                                                  |
| ----------------------------- | ---------------------------------------------------------------------------- |
| `InvalidArgumentException`    | A typed getter (`string`, `integer`, `float`, `boolean`) finds another type. |
| `ItemNotFoundException`       | `sole` or `firstOrFail` finds no match.                                      |
| `MultipleItemsFoundException` | `sole` finds more than one match. It carries the number found as `count`.    |
| `UnexpectedValueException`    | `Collection.ensure` meets an item of a type you did not allow.               |

```js
import { sole } from "@tolki/arr";
import { integer } from "@tolki/obj";
import {
  InvalidArgumentException,
  ItemNotFoundException,
  MultipleItemsFoundException,
} from "@tolki/utils";

sole([1, 2], () => true);
// => throws MultipleItemsFoundException

integer({ a: "x" }, "a");
// => throws InvalidArgumentException

let caught;

try {
  sole([]);
} catch (error) {
  caught = error instanceof ItemNotFoundException;
}

caught;
// => true

try {
  sole([1, 2], () => true);
} catch (error) {
  caught = error instanceof MultipleItemsFoundException && error.count;
}

caught;
// => 2

try {
  integer({ a: "x" }, "a");
} catch (error) {
  caught = error instanceof InvalidArgumentException;
}

caught;
// => true
```
