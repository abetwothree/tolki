# PHP Semantics

These packages port Laravel, so where JavaScript and PHP disagree about what is equal, what is true or what a key is, the port follows PHP. That keeps a result the same as the one Laravel gives. This page lists the six places it matters. The helpers behind them live in `@tolki/utils`.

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

## Truthiness

Wherever a callback or a value is tested for being true, PHP's rule applies, not JavaScript's. The tests are `filter()` with no callback, `Collection`'s `reject()` with no argument, `Collection`'s `where` without an operator, and what a callback to `first`, `where`, `reject`, `every`, `some` or `sole` answers.

<!-- docs/php-parity/Php/truthiness.json, "truthiness-the-string-zero", "truthiness-the-string-0.0", "truthiness-an-empty-string", "truthiness-integer-zero", "truthiness-null", "truthiness-an-empty-array", "truthiness-an-array-holding-zero", "truthiness-NAN", "truthiness-an-empty-object" -->

In PHP the string `"0"`, the empty string, `0`, `null`, `false` and the empty array are false. The string `"0.0"`, `NaN` and a non-empty array are true. The port keeps the same list and adds the JavaScript containers that have no PHP twin: an empty plain object, an empty `Map` and an empty `Set` are false. Any other object is true, however empty.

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
