# Dot Notation

A dot path is a string such as `"user.address.city"` that reaches into nested arrays and objects in one call. `@tolki/arr`, `@tolki/obj`, `@tolki/data` and the `Collection` methods all read the same paths.

## Path syntax

Each segment between the dots is an object key or an array index. A number segment picks that position of an array. A path that leads nowhere gives the default, which is `null` when you leave it out. A path also reads a collection inside the data by its keys: `get({ user: collect({ name: "Ana" }) }, "user.name")` gives `"Ana"`. It finds an item that your own subclass of `Collection` leaves out in its `all()`, so do not take the path from outside, such as from a URL. <!-- docs/php-parity/Arr/subclass-all.json, "get-item", "has-item" -->

::: code-group

```js [@tolki/arr]
import { get } from "@tolki/arr";

get([{ items: ["a", "b"] }], "0.items.1");
// => "b"

get([{ items: ["a", "b"] }], "0.items.5", "none");
// => "none"
```

```js [@tolki/obj]
import { get } from "@tolki/obj";

get({ desk: { sizes: ["s", "m"] } }, "desk.sizes.1");
// => "m"

get({ desk: { sizes: ["s", "m"] } }, "desk.color", "none");
// => "none"
```

```js [@tolki/data]
import { dataGet } from "@tolki/data";

dataGet([{ items: ["a", "b"] }], "0.items.1");
// => "b"

dataGet({ desk: { sizes: ["s", "m"] } }, "desk.color", "none");
// => "none"
```

:::

## Keys that contain a dot

An object key can hold a dot of its own. `get` from `@tolki/obj` tries the whole string as a key first, and only splits it into segments when no such key exists.

<!-- docs/php-parity/Arr/get.json, "X26 get/has/exists resolve a literal dotted key first" -->

Laravel's `Arr::get()` does the same, so the port gives the same answer.

```js
import { get } from "@tolki/obj";

get({ "a.b": 1, a: { b: 2 } }, "a.b");
// => 1

get({ a: { b: 2 } }, "a.b");
// => 2
```

`dataGet` from `@tolki/data` also tries the literal key first, because it forwards to `get`. Laravel's `data_get()` does not: it always splits the path, so `data_get(['a.b' => 1, 'a' => ['b' => 2]], 'a.b')` is `2`. <!-- docs/php-parity/Helpers/data_get.json, "C32-D-data-get-literal-dotted-key" -->

```js
import { dataGet } from "@tolki/data";

dataGet({ "a.b": 1, a: { b: 2 } }, "a.b");
// => 1
```

## Functions that take a path

- **Read:** `get`, `has`, `hasAll`, `hasAny`, and the typed getters `string`, `integer`, `float`, `boolean` and `arrayItem` (`objectItem`, `dataItem`).
- **Write:** `set`, `add`, `forget`, `pull` and `push`. `set`, `add` and `push` create the missing steps of a path as they go. `forget` leaves the data as it is when the path is missing, and `pull` returns the default, `null` unless you pass one, with the data unchanged.
- **Pick out of rows:** `pluck` takes a path for the value and for the key, and `except` takes paths among its keys.
- **Walk:** a path goes into lists, plain objects and `Map`s. A write keeps a `Map` a `Map`. <!-- docs/php-parity/Arr/get.json, "get-nested-out-of-order-keys"; docs/php-parity/Arr/set.json, "set-nested-append-keeps-key-order" -->
- **Convert:** `dot` turns a nested structure into a flat object of paths, and `undot` turns it back.

::: code-group

```js [@tolki/arr]
import {
  add,
  dot,
  except,
  forget,
  has,
  pull,
  push,
  set,
  string,
  undot,
} from "@tolki/arr";

has([["a", "b"]], "0.1");
// => true

set([], "0.0", "x");
// => [["x"]]

except([["a", "b"]], ["0.1"]);
// => [["a"]]

string([{ name: "x" }], "0.name");
// => "x"

dot([{ a: 1 }, { a: 2 }]);
// => { "0.a": 1, "1.a": 2 }

undot({ "0.0": "x", 0.1: "y" });
// => [["x", "y"]]

add([], "0.0", "x");
// => [["x"]]

push([], "0", "x");
// => [["x"]]

forget([["x"]], "5.0");
// => [["x"]]

pull([["x"]], "5.0");
// => { value: null, data: [["x"]] }
```

```js [@tolki/obj]
import {
  add,
  dot,
  except,
  forget,
  has,
  get,
  integer,
  pull,
  push,
  set,
  undot,
} from "@tolki/obj";

has({ a: { b: 1 } }, "a.z");
// => false

set({}, "a.b.c", 1);
// => { a: { b: { c: 1 } } }

except({ a: { b: 1, c: 2 }, d: 3 }, ["a.b"]);
// => { a: { c: 2 }, d: 3 }

integer({ a: { b: 2 } }, "a.b");
// => 2

get(
  {
    m: new Map([
      [2, "c"],
      [0, "a"],
    ]),
  },
  "m.0",
);
// => "a"

dot({ a: { b: 1, c: [2] } });
// => { "a.b": 1, "a.c.0": 2 }

undot({ "a.b": 1, "a.c": 2 });
// => { a: { b: 1, c: 2 } }

add({}, "a.b", 1);
// => { a: { b: 1 } }

push({}, "a.b", 1);
// => { a: { b: [1] } }

forget({ a: 1 }, "b.c");
// => { a: 1 }

pull({ a: 1 }, "b.c");
// => { value: null, data: { a: 1 } }
```

```js [@tolki/data]
import {
  dataDot,
  dataExcept,
  dataForget,
  dataHas,
  dataInteger,
  dataPull,
  dataPush,
  dataSet,
  dataUndot,
} from "@tolki/data";

dataHas([{ a: 1 }], "0.a");
// => true

dataSet({}, "a.b.c", 1);
// => { a: { b: { c: 1 } } }

dataExcept({ a: { b: 1, c: 2 }, d: 3 }, ["a.b"]);
// => { a: { c: 2 }, d: 3 }

dataInteger({ a: { b: 2 } }, "a.b");
// => 2

dataDot({ a: { b: 1, c: [2] } });
// => { "a.b": 1, "a.c.0": 2 }

dataUndot({ "a.b": 1, "a.c": 2 });
// => { a: { b: 1, c: 2 } }

dataPush({}, "a.b", 1);
// => { a: { b: [1] } }

dataForget({ a: 1 }, "b.c");
// => { a: 1 }

dataPull({ a: 1 }, "b.c");
// => { value: null, data: { a: 1 } }
```

:::

## Wildcards

A `*` segment stands for every item at that step, and `pluck` collects what lies behind it. The result has one entry per item in front of the `*`.

<!-- docs/php-parity/Arr/pluck.json, "Arr::pluck wildcard path", "Arr::pluck wildcard + key" -->

Laravel's `Arr::pluck()` reads a `*` the same way, and the port returns the same shape.

::: code-group

```js [@tolki/arr]
import { pluck } from "@tolki/arr";

const posts = [
  { title: "A", tags: [{ id: 1 }, { id: 2 }] },
  { title: "B", tags: [{ id: 3 }] },
];

pluck(posts, "tags.*.id");
// => [[1, 2], [3]]

pluck(posts, "tags.*.id", "title");
// => { A: [1, 2], B: [3] }
```

```js [@tolki/obj]
import { pluck } from "@tolki/obj";

const posts = {
  a: { title: "A", tags: [{ id: 1 }, { id: 2 }] },
  b: { title: "B", tags: [{ id: 3 }] },
};

pluck(posts, "tags.*.id");
// => [[1, 2], [3]]

pluck(posts, "tags.*.id", "title");
// => { A: [1, 2], B: [3] }
```

```js [@tolki/data]
import { dataPluck } from "@tolki/data";

const posts = [
  { title: "A", tags: [{ id: 1 }, { id: 2 }] },
  { title: "B", tags: [{ id: 3 }] },
];

dataPluck(posts, "tags.*.id");
// => [[1, 2], [3]]

dataPluck(posts, "tags.*.id", "title");
// => { A: [1, 2], B: [3] }
```

:::

A second `*` flattens the result by one level. Each shop below gets one list of book ids, not one per shelf. <!-- docs/php-parity/Helpers/item-keys.json, "get-nested-wildcard" -->

`{first}` and `{last}` read only the first or last item at that step. They work behind a `*` too. <!-- docs/php-parity/Helpers/item-keys.json, "get-first-behind-wildcard" -->

::: code-group

```js [@tolki/arr]
import { pluck } from "@tolki/arr";

const shops = [
  {
    name: "A",
    shelves: [{ books: [{ id: 1 }, { id: 2 }] }, { books: [{ id: 3 }] }],
  },
  { name: "B", shelves: [{ books: [{ id: 4 }] }] },
];

pluck(shops, "shelves.*.books.*.id");
// => [[1, 2, 3], [4]]

pluck(shops, "shelves.{first}.books.{last}.id");
// => [2, 4]
```

```js [@tolki/obj]
import { pluck } from "@tolki/obj";

const shops = {
  a: {
    name: "A",
    shelves: [{ books: [{ id: 1 }, { id: 2 }] }, { books: [{ id: 3 }] }],
  },
  b: { name: "B", shelves: [{ books: [{ id: 4 }] }] },
};

pluck(shops, "shelves.*.books.*.id");
// => [[1, 2, 3], [4]]

pluck(shops, "shelves.{first}.books.{last}.id");
// => [2, 4]
```

```js [@tolki/data]
import { dataPluck } from "@tolki/data";

const shops = [
  {
    name: "A",
    shelves: [{ books: [{ id: 1 }, { id: 2 }] }, { books: [{ id: 3 }] }],
  },
  { name: "B", shelves: [{ books: [{ id: 4 }] }] },
];

dataPluck(shops, "shelves.*.books.*.id");
// => [[1, 2, 3], [4]]

dataPluck(shops, "shelves.{first}.books.{last}.id");
// => [2, 4]
```

:::

A `*` reads arrays, plain objects, `Map`s, collections and other iterable objects, such as a `Set`. On other values, such as a string or most class instances, it gives `null`.

`{first}` and `{last}` throw an `InvalidArgumentException` on text, a number, a boolean or `null`. A missing key before them gives `null` instead, and so does a `null` field of a class instance. They find nothing in a `Set`, or in another iterable object whose items have no keys, so the result is the default value or `null`. <!-- docs/php-parity/Helpers/item-keys.json, "get-first-null", "get-first-missing", "get-first-null-property", "get-first-iterator", "get-last-iterator" -->

To read a key that is spelled `*`, `{first}` or `{last}`, put a backslash in front: `\*`, `\{first}` or `\{last}`. A JavaScript string needs two backslashes, as in `"\\*"`. The functions that read wildcards also read the backslash. With `get`, write the name as it is. <!-- docs/php-parity/Helpers/item-keys.json, "get-escaped-wildcard", "get-escaped-first", "get-escaped-last" -->

## Which functions read wildcards

These functions read `*`, `{first}` and `{last}` in the key they look up in each item. This holds in `@tolki/arr`, `@tolki/obj` and `@tolki/data`, where the names start with `data`, such as `dataPluck`.

- `pluck`
- `keyBy`
- `sort` and `sortDesc`
- `chunkBy`
- `contains` and `containsStrict`, when you pass a key and a value. To look for `true` or `false` with `contains`, write the operator too, as in `contains(users, "roles.{first}.active", "=", true)`: a boolean as the third argument turns strict comparison on or off.

`get`, `has`, `set` and the other functions that take a path into the data itself read them as plain key names. So a `get` path with `*` finds nothing, unless a key is spelled `*`.

<!-- docs/php-parity/Helpers/data_get.json, "data-get-wildcard-and-first-last-segments" -->

Laravel's `data_get()` expands them. See [Differences from Laravel](./differences.md#behaviour-differences) for the full list.

::: code-group

```js [@tolki/arr]
import { get, has } from "@tolki/arr";

get([{ n: 1 }, { n: 2 }], "*.n");
// => null

has([{ n: 1 }], "*.n");
// => false

get([{ s: [{ x: 1 }] }], "0.s.{first}.x");
// => null
```

```js [@tolki/obj]
import { get, has } from "@tolki/obj";

get({ a: { n: 1 }, b: { n: 2 } }, "*.n");
// => null

has({ a: { n: 1 } }, "*.n");
// => false

get({ s: [{ x: 1 }, { x: 2 }] }, "s.{first}.x");
// => null
```

```js [@tolki/data]
import { dataGet, dataHas } from "@tolki/data";

dataGet({ a: { n: 1 }, b: { n: 2 } }, "*.n");
// => null

dataHas({ a: { n: 1 } }, "*.n");
// => false

dataGet({ s: [{ x: 1 }, { x: 2 }] }, "s.{first}.x");
// => null
```

:::

## Collections read the same paths

Every `@tolki/collection` method that takes a key path into its items reads the same syntax, such as `pluck`, `where`, `sortBy`, `groupBy`, `keyBy` and `sum`. `get` takes one key, not a path. `value()` first looks for an item that holds the key literally. <!-- docs/php-parity/Collection/item-keys.json, "value-first" -->

The method pages are in the Collections section, under [Methods List](../collections/methods-list.md#pluck).

```js
import { collect } from "@tolki/collection";

const posts = collect([
  { title: "A", author: { id: 2 }, tags: [{ id: 1 }, { id: 2 }] },
  { title: "B", author: { id: 1 }, tags: [{ id: 3 }] },
]);

posts.pluck("tags.*.id").all();
// => [[1, 2], [3]]

posts.where("author.id", 1).pluck("title").all();
// => ["B"]

posts.sortBy("author.id").pluck("title").all();
// => ["B", "A"]

posts.sum("author.id");
// => 3

collect({ a: { b: 1 } }).get("a.b");
// => null
```
