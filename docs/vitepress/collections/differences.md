# Differences from Laravel

`@tolki/collection` follows Laravel's `Collection` wherever JavaScript can hold the same data. These are the places where it cannot, or chooses not to.

## Reading items

- `$c['a']` is `c.offsetGet('a')`, `$c->get('a', 0)` is `c.get('a', 0)`, and `$c->all()['a']` is `c.all().a` or `const { a } = c.all()`. There is no `c.a` or `c[0]`, and `$c->a` throws in Laravel too. <!-- docs/php-parity/Collection/__get.json, "__get-unknown-property-throws" -->
- `offsetGet()` gives `undefined` for a key that is not there, where PHP gives `null` with a warning. `get()` gives `null`, or the default that you pass. <!-- docs/php-parity/Collection/missing-index.json, "offsetGet-missing", "get-missing", "get-missing-default" -->

```js
import { collect } from "@tolki/collection";

const c = collect({ a: 1 });

c.offsetGet("a");
// => 1

c.offsetGet("b");
// => undefined

c.get("b", 0);
// => 0

c.all().a;
// => 1
```

## Keys and order

- A list stays a list. Where PHP would leave a gap in a list's integer keys, the collection numbers the items again, so `collect([1, 2, 3]).filter((v) => v !== 2).all()` is `[1, 3]`, where PHP keeps the keys `0` and `2`. The sort methods and `reverse()` also number a list again from 0: `collect([3, 1, 2]).sort().toJson()` is `[1,2,3]`, where PHP keeps the keys `1`, `2` and `0` and writes `{"1":1,"2":2,"0":3}`. A keyed write such as `put(5, 'x')` keeps PHP's keys, and the list becomes keyed. <!-- docs/php-parity/Collection/filter.json, "filter-list-gap-keys"; docs/php-parity/Collection/sort.json, "sort/sortDesc/reverse preserve integer keys and their order"; docs/php-parity/Collection/sortBy.json, "sortBy-keeps-every-key"; docs/php-parity/Collection/sortByDesc.json, "sortByDesc-keeps-every-key"; docs/php-parity/Collection/put.json, "C32-B-put-gap-int-key-on-list" -->

  ```js
  import { collect } from "@tolki/collection";

  collect([1, 2, 3])
    .filter((v) => v !== 2)
    .all();
  // => [1, 3]

  collect([3, 1, 2]).sort().toJson();
  // => '[1,2,3]'

  collect([1, 2]).put(5, "x").all();
  // => { 0: 1, 1: 2, 5: "x" }
  ```

- A missing index is not an item. `[1, , 3]` holds nothing at index 1, so it stands for PHP's `[0 => 1, 2 => 3]`. `collect()` makes a keyed collection of it, with the keys `0` and `2`, so `all()` gives an object. Call `values()` to get a list. `[1, undefined, 3]` holds an item at every index, so it stays a list. <!-- docs/php-parity/Collection/missing-index.json, "__construct", "all", "values", "toJson" -->

  ```js
  import { collect } from "@tolki/collection";

  collect([1, , 3]).all();
  // => { 0: 1, 2: 3 }

  collect([1, undefined, 3]).all();
  // => [1, undefined, 3]

  collect([1, , 3]).toJson();
  // => '{"0":1,"2":3}'

  collect([1, undefined, 3]).toJson();
  // => "[1,null,3]"

  collect([1, , 3]).values().all();
  // => [1, 3]

  collect(new Array(3)).all();
  // => []
  ```

  - When only the last indexes are missing, the collection is a list without them, because PHP has no key there: `collect([1, , ])` holds `[1]`, and `collect(new Array(3))` is empty. To call a function for each of three places, use `Collection.times(3, callback)`.
  - A write into the list that `all()` gives can leave a missing index in the collection, as `delete c.all()[1]` does. The collection then still holds a list. `collect(c)` makes a keyed collection of it.
  - The functions for plain lists follow the same rule: see [Missing indexes](../arrays-objects/php-semantics.md#missing-indexes).

- `duplicates()` and `chunk()` keep PHP's positional keys, because the keys are the answer, and so do `groupBy(key, true)` and `random(n, true)`, which ask for them. <!-- docs/php-parity/Collection/duplicates.json, "C32-D-duplicates-list-first-key"; docs/php-parity/Collection/chunk.json, "collection-chunk-last-chunk-keys"; docs/php-parity/Collection/groupBy.json, "C32-E-groupBy-preserve-keys-list-backing"; docs/php-parity/Collection/random.json, "C32-C-random-preserved-string-keys" -->
- `chunkBy()` and `chunkWhile()` do not follow `chunk()`: the chunks of a list are lists, so each one counts from 0 again, where PHP's later chunks keep the keys their items had. A keyed collection keeps its keys in each chunk. <!-- docs/php-parity/Collection/chunkBy.json, "chunkBy with a callback"; docs/php-parity/Collection/chunkWhile.json, "chunkWhile on equal adjacent elements"; docs/php-parity/Collection/integer-key-order.json, "chunkBy-keys", "chunkWhile-keys" -->

  ```js
  import { collect } from "@tolki/collection";

  collect([1, 2, 3, 4, 5]).chunk(2).toArray();
  // => [{ 0: 1, 1: 2 }, { 2: 3, 3: 4 }, { 4: 5 }]

  collect([1, 1, 2, 2, 3])
    .chunkBy((value) => value)
    .toArray();
  // => [[1, 1], [2, 2], [3]]

  collect({ a: 1, b: 1, c: 2 })
    .chunkBy((value) => value)
    .toArray();
  // => [{ a: 1, b: 1 }, { c: 2 }]
  ```

- A keyed collection keeps its object backing even when its keys run `0..n-1`: `collect({ 0: 'a', 1: 'b' })`'s `all()` and `toArray()` are `{ 0: 'a', 1: 'b' }`, where PHP's `all()` is the list `['a', 'b']`. `values()` gives the list, and `jsonSerialize()` answers it and `toJson()` writes `["a","b"]`, as PHP's do. <!-- docs/php-parity/Collection/all.json, "all-integer-keys-in-order-is-a-list"; docs/php-parity/Collection/toJson.json, "C32-A-toJson-integer-keys-in-order-are-a-list" -->

  ```js
  import { collect } from "@tolki/collection";

  const keyed = collect({ 0: "a", 1: "b" });

  keyed.all();
  // => { 0: "a", 1: "b" }

  keyed.values().all();
  // => ["a", "b"]

  keyed.toJson();
  // => '["a","b"]'
  ```

- A keyed collection keeps its keys in the order they were added, as Laravel does. The sort methods and `reverse()` change that order and keep every key. `all()` and `toArray()` give a plain object. A plain object always lists integer keys from 0 to 4,294,967,294 first, from low to high, even after a sort. When the order matters, loop over the collection, or use `keys()`, `values()`, `toJson()` or `JSON.stringify(collection)`. <!-- docs/php-parity/Collection/integer-key-order.json, "toJson-order", "sort-then-get", "sort-integer-keys", "reverse-integer-keys" -->

  ```js
  import { collect } from "@tolki/collection";

  const users = collect([
    { id: 7, name: "Bo" },
    { id: 3, name: "Al" },
  ]).keyBy("id");

  users.keys().all();
  // => [7, 3]

  users.toJson();
  // => '{"7":{"id":7,"name":"Bo"},"3":{"id":3,"name":"Al"}}'

  Object.keys(users.all());
  // => ["3", "7"]
  ```

  `toJSON()` and `jsonSerialize()` keep the collection's own order: `7`, then `3` here. When one of those integer keys comes after a larger one, or after a negative or string key, their result is not an ordinary object:
  - `structuredClone()`, `postMessage()` and other browser features that clone data, such as `history.pushState()`, throw on it. They also throw when something inside the collection gives such keys: a `Map` in arrays and plain objects at any depth, an item that is a collection, or an item whose own `toJson()`, `toJSON()`, `jsonSerialize()` or `toArray()` gives them. For `toJSON()`, the `Map` can also be in a public field of your own class.
  - They throw on the result of `toJSON()`, whatever its keys are, when it holds an object that is written through its `jsonSerialize()` inside an item. In the result of `jsonSerialize()`, they copy such an object with all its fields, such as a password. They copy a collection inside an item with its internal fields, and with no error.
  - Pass them `JSON.parse(collection.toJson())` instead. This copy holds plain objects, so it lists those keys from low to high: `3`, then `7` here. To keep the order, send the text from `collection.toJson()` and read it with `Collection.fromJson()` on the other side. That keeps the order of the top-level keys. For data that leads back to itself, `toJson()` throws too: see [JSON](#json).
  - As in any JSON, a `Date` becomes text, a `Set` becomes `{}`, and an `undefined` field is left out. A `BigInt` makes `toJson()` throw. [JSON](#json) tells what a `Map` becomes.
  - `toArray()` keeps those values, but it also keeps a field that an item's `jsonSerialize()` leaves out, such as a password. `structuredClone()` still throws on the result when an item's own `toArray()` returns the `jsonSerialize()` of a collection with such keys.
  - A copy of it, such as `{ ...collection.toJSON() }`, is a plain object again, with those keys from low to high. A copy of the collection made field by field, as lodash's `cloneDeep()` or `Object.assign()` makes one, lists them from low to high too. Copy with `collect(collection)` to keep the order. The new collection holds the same item objects, not copies of them.

- A plain object lists those integer keys from low to high, whatever order you write them in. This applies to an object you pass to `collect()`, an object held as an item, and an object nested in the text that `fromJson()` reads. `fromJson()` keeps the text's order at the top level only, where PHP keeps it in nested objects too. A `Map` passed to `collect()` and a collection held as an item keep their order. <!-- docs/php-parity/Collection/integer-key-order.json, "fromJson-order", "fromJson-nested-object" -->
- PHP remembers the highest integer key a collection has held, so after `forget()` removes that key the next append still counts on from it: `collect([5 => 'a', 6 => 'b'])->forget(6)->push('x')` stores `'x'` under `7`, where this port uses `6`. <!-- docs/php-parity/Collection/forget.json, "C32-B-forget-max-int-key-then-push" -->

## Values

- `all()` hands back the collection's own items, not a copy, so writing to them writes to the collection, where PHP's `all()` returns a copy of its array. `toArray()` and `collect()` return copies. A method that changes the collection, such as `shift()`, `unshift()` or `splice()`, can give it a new array or object for its items, so call `all()` again after it. A new key that you add through `all()` can end up after a key that `put()` adds later, so add keys with `put()`. <!-- docs/php-parity/Collection/all.json, "C32-A-all-returns-a-copy" -->
- Truthiness is PHP's, not JavaScript's: see [Truthiness](../arrays-objects/php-semantics.md#truthiness). So `reject(false)` rejects `null` and `{}` too but keeps `'0.0'`, a callback answering `NaN` counts as true, and an ArrayAccess-style item whose `offsetExists()` answers `'0'` or `[]` reads as absent. <!-- docs/php-parity/Collection/callback-truthiness.json, "C32-C-collection-callback-php-truthiness"; docs/php-parity/Collection/reject.json, "C32-D-reject-none-php-falsy", "C32-D-reject-none-empty-objects"; docs/php-parity/Php/truthiness.json, "truthiness-NAN"; docs/php-parity/Collection/where.json, "where-arrayaccess-item-offsetexists-answers" -->
- `contains()` with only a value, `whereIn()`, `unique()` and `chunkBy()` never match a number with an object. In PHP, `1 == $object` is true and raises a notice, which a Laravel app turns into an exception. `where()` does not match the two in Laravel either. <!-- docs/php-parity/Collection/item-keys.json, "contains-number-in-objects", "whereIn-number-object", "chunkBy-number-and-object", "unique-number-and-object", "where-number-object", "handleError-notice" -->
- `diff()`, `intersect()`, `diffAssoc()`, `intersectAssoc()`, `diffAssocUsing()` and `intersectAssocUsing()` compare the text of each value, as PHP does. An object of a class with its own `toString()`, such as a date, is compared by that text, so two dates of the same second match. The text of a date is the one that JavaScript gives it, not the `1970-01-01 00:00:00` that Laravel gives. An array, a plain object, a `Map`, a `Set` or an object without such a `toString()` matches only itself. In PHP the text of every array is `"Array"`, so `collect([[1], [2]]).diff([[1]])` keeps both items where PHP's keeps none, and an object without a `__toString()` throws an error. An object whose text cannot be had, such as a collection that holds a `bigint`, matches only itself, where Laravel passes on the error of a `__toString()`. <!-- docs/php-parity/Collection/diff.json, "diff-over-array-items-collapses-to-Array", "diff-object-items-cast-through-tostring", "diff-object-items-without-tostring-throw"; docs/php-parity/Collection/intersect.json, "intersect-over-array-items-collapses-to-Array"; docs/php-parity/Collection/diffAssoc.json, "diffAssoc-over-array-items-collapses-to-Array"; docs/php-parity/Collection/intersectAssoc.json, "intersectAssoc-over-array-items-collapses-to-Array"; docs/php-parity/Collection/loose-equality.json, "diff-dates-same-second", "diff-dates-other-milliseconds", "diff-dates-later-second", "diff-date-and-its-text", "diff-two-text-objects"; docs/php-parity/Collection/loose-equality.json, "diff-object-whose-text-throws" -->

  ```js
  import { collect } from "@tolki/collection";

  collect([[1], [2]])
    .diff([[1]])
    .all();
  // => [[1], [2]]
  ```

- `diff()`, `intersect()`, `diffAssoc()`, `intersectAssoc()`, `diffAssocUsing()` and `intersectAssocUsing()` take the text of a number from JavaScript, not from PHP. So `Infinity` does not match `"INF"`, `1.5e25` does not match `"1.5E+25"`, and `0.1 + 0.2` does not match `"0.3"`. PHP matches all three. <!-- docs/php-parity/Collection/loose-equality.json, "diff-INF-and-its-text", "diff-1.5e25-and-its-text", "diff-sum-and-0.3" -->

- Your own subclass can leave items out in its `all()` method, and Laravel's rule for it holds here too. `toJson()`, `dot()`, `undot()` and `combine()` show only what `all()` gives, and so does a method that takes the collection as its argument, such as `merge()` or `diff()`. A `for...of` loop, `each()`, `map()` and `count()` read every item that the collection holds. `concat()` loops over its argument, so it adds the items that `all()` leaves out. Pass it `user.all()` to keep them out. `get()` and `has()` find every item by its key, and so does a path in `@tolki/obj`, such as `get({ user }, "user.password")`. Do not pass them a key or a path from outside, such as from a URL. <!-- docs/php-parity/Collection/subclass-all.json, "toJson", "dot-subclass", "undot", "combine", "merge", "diff", "each", "map-subclass", "count", "concat"; docs/php-parity/Arr/subclass-all.json, "get", "has", "get-item", "has-item" -->

  ```js
  import { Collection, collect } from "@tolki/collection";

  class PublicUser extends Collection {
    all() {
      const { password, ...shown } = super.all();

      return shown;
    }
  }

  const user = new PublicUser({ id: 1, password: "secret" });

  user.toJson();
  // => '{"id":1}'

  collect({ role: "admin" }).merge(user).all();
  // => { role: "admin", id: 1 }

  collect(["admin"]).concat(user).all();
  // => ["admin", 1, "secret"]

  collect(["admin"]).concat(user.all()).all();
  // => ["admin", 1]
  ```

- Laravel names a class by a string, `Panel::class`, and JavaScript passes the class itself. Where Laravel takes a class name as a value, as in `contains()`, `search()`, `reject()` and `skipUntil()`, a class written with the `class` keyword is compared like any other value and is never called. The port matches the class itself, not a string of its name. PHP's class name is a string, so its `contains(Panel::class)` finds the string `"Panel"`. Where Laravel also accepts a callback, as in `contains()`, `where()`, `sortBy()`, `pluck()` and `keyBy()`, a built-in constructor such as `Date` or `Array` is still called, and one that needs `new`, such as `Map`, throws. A method whose PHP parameter is typed `callable`, such as `filter()` or `map()`, throws a `TypeError` when it calls the class. A method that calls it once per item makes no call when there is no item, so `collect([]).filter(Panel)` gives an empty collection, but PHP throws for a class name even then. <!-- docs/php-parity/Collection/class-values.json, "contains-class-value", "toJson-class-item", "search-class-value", "reject-class-value", "skipUntil-class-value", "filter-class-callable", "map-class-callable", "filter-class-callable-empty" -->

  ```js
  import { collect } from "@tolki/collection";

  class Panel {}

  collect([1, Panel]).contains(Panel);
  // => true

  collect(["Panel"]).contains(Panel);
  // => false
  ```

- Where Laravel takes a class name as a key path, as in `where()`, `pluck()`, `groupBy()` and `sortBy()`, a class finds nothing. PHP looks up the class name, so it finds a key spelled like it. This port does not use `Panel.name`, because a minifier changes a class's name. <!-- docs/php-parity/Collection/class-values.json, "where-class-key", "where-class-key-matches-fqcn-key" -->
- Where PHP uses the class name as text or as an array key, this port does not. Pass the string yourself, such as `Panel.name` if your build keeps class names. <!-- docs/php-parity/Collection/class-values.json, "implode-class-glue", "join-class-glue", "implode-class-items", "countBy-class-items", "mode-class-items", "groupBy-class-value", "keyBy-class-value", "pluck-class-value-as-key", "flip-class-items", "prepend-class-key", "combine-class-items", "has-class-key", "hasAny-class-key-held", "get-class-key-held", "pull-class-key-held", "getOrPut-class-key-held", "except-class-key-held", "forget-class-key-held", "put-class-key-held", "select-class-key-held", "only-class-key-held", "toJson-class-item", "toJson-class-item-keyed"; docs/php-parity/Arr/class-values.json, "except-closure-key"; docs/php-parity/Collection/hasAny.json, "C32-B-hasAny-empty-reads-no-key" -->
  - `implode(Panel)` and `join(Panel)` on a collection of strings or numbers glue them with the class's source text, where PHP glues them with the class name.
  - `countBy()` and `mode()` on a collection that holds classes throw a `TypeError`, where PHP counts each name.
  - `implode(",")` and `join(",")` on a collection that holds classes throw an `Error`.
  - `groupBy()`, `keyBy()` and `pluck(value, key)` throw when the value they key by is a class.
  - `flip()` drops a class.
  - `prepend(value, Panel)`, and `combine()` on a collection of classes, use the class's source text as the key.
  - `has(Panel)`, `hasAny(Panel)`, `get(Panel)`, `pull(Panel)`, `getOrPut(Panel, value)`, `except(Panel)`, `forget(Panel)`, `put(Panel, value)` and, on rows, `select(Panel)` throw the `TypeError` PHP throws for a closure used as an array key, where PHP uses the name as the key. On an empty collection, `hasAny(Panel)` gives `false`, as in PHP.
  - `only(Panel)` keeps nothing, where PHP keeps the name's key.
  - `toJson()` writes `null` for a class in a list and leaves it out of a keyed collection, where PHP writes the name.

A `Map` or `Set` from another frame, such as an iframe, is not read as one: `collect(other)` makes a list of pairs from such a `Map`, and `filter()` keeps an empty one among the items. Copy it first, with `new Map(other)` or `new Set(other)`.

## JSON

`toJson()`, `toPrettyJson()`, `JSON.stringify(collection)` and the string cast write three things as PHP's `json_encode()` does, at any depth: an object with a `jsonSerialize()`, a `Map`, and a list with a missing index. A `Date` becomes an ISO text, where PHP writes the fields of a `DateTime`. These rules are special to JavaScript, or differ from Laravel. <!-- docs/php-parity/Collection/json-nested.json, "toJson-date-in-item" -->

- An object of your own class with a `jsonSerialize()` method is written through that method at any depth, as in Laravel. A field that it leaves out, such as a password, does not reach the text. In a plain object, a function with that name is data and is not called. <!-- docs/php-parity/Collection/json-nested.json, "toJson-user-item", "toJson-user-in-item", "toJson-user-three-levels-down" -->
- JavaScript also has `toJSON()`. When an object has both methods, the one that is nearer to the object's own class writes it: a method of the class itself comes before a method of its parent class. When one class defines both, `jsonSerialize()` writes the object. The same rule picks the method of your own subclass of `Collection` when it is inside another collection.

  ```js
  import { collect } from "@tolki/collection";

  class User {
    id = 1;
    password = "secret";

    jsonSerialize() {
      return { id: this.id };
    }
  }

  collect([{ user: new User() }]).toJson();
  // => '[{"user":{"id":1}}]'

  class Guest extends User {
    toJSON() {
      return { guest: true };
    }
  }

  collect([{ user: new Guest() }]).toJson();
  // => '[{"user":{"guest":true}}]'
  ```

- What a `toJSON()` or a replacer of yours gives is not converted. `JSON.stringify()` does not call a `jsonSerialize()` in it, so a password does reach the text. It writes a `Map` in it as `{}`, and a missing index as `null`. Let a collection convert what you give:
  - In a `toJSON()`, write `return collect({ user: this.user }).toJSON()`, not `return { user: this.user }`.
  - In a replacer, do the same with each object that you give, for example when you turn a `Set` into a list: `value instanceof Set ? collect([...value]).toJSON() : value`. Without a replacer, a `Set` is written as `{}`.
  - In a `jsonSerialize()`, you do not need this, because a collection converts what that method gives. Give your objects and collections as they are, as in `{ replies: this.replies }`. A call to `toJSON()` there gives the same text, but makes deep data much slower to write.

- In your own subclass of `Collection`, override `jsonSerialize()` to change its JSON, and build the answer from `super.jsonSerialize()`. `toJson()`, `toPrettyJson()`, `JSON.stringify(collection)` and the string cast all use it, and convert the objects in your answer.

  ```js
  import { Collection } from "@tolki/collection";

  class User {
    id = 1;
    password = "secret";

    jsonSerialize() {
      return { id: this.id };
    }
  }

  class Page extends Collection {
    jsonSerialize() {
      return { data: super.jsonSerialize() };
    }
  }

  const page = new Page([{ user: new User() }]);

  page.toJson();
  // => '{"data":[{"user":{"id":1}}]}'

  JSON.stringify(page);
  // => '{"data":[{"user":{"id":1}}]}'
  ```

- `toJson()` of a collection does not call an overridden `toJSON()`, but `JSON.stringify(collection)` does. It writes the objects that your `toJSON()` gives with all their fields, such as a password. If you need a `toJSON()`, build its answer from `super.toJSON()`.

  ```js
  import { Collection } from "@tolki/collection";

  class User {
    id = 1;
    password = "secret";

    jsonSerialize() {
      return { id: this.id };
    }
  }

  class Unsafe extends Collection {
    toJSON() {
      return { data: this.all() };
    }
  }

  JSON.stringify(new Unsafe([new User()]));
  // => '{"data":[{"id":1,"password":"secret"}]}'

  class Safe extends Collection {
    toJSON() {
      return { data: super.toJSON() };
    }
  }

  JSON.stringify(new Safe([new User()]));
  // => '{"data":[{"id":1}]}'

  new Safe([new User()]).toJson();
  // => '[{"id":1}]'
  ```

  In `super.toJSON()`, an object with a `jsonSerialize()` inside an item is a stand-in for your own object. It reads and changes your object, but it is not `===` it, and a `Set` of your objects does not find it. Compare by a field, such as `id`. The stand-in still has every field, such as the password, so do not copy its fields into your answer.

- `jsonSerialize()` called on its own converts each item that is a collection, or that has a method such as `jsonSerialize()` or `toArray()`. It also converts a `Map` in arrays and plain objects at any depth. It leaves an object of your own class further down as it is, as in Laravel. PHP's `json_encode()` converts such an object later, but `JSON.stringify()` writes every field of it. Pass `JSON.stringify()` the collection itself, or the result of `toJSON()`. <!-- docs/php-parity/Collection/json-nested.json, "jsonSerialize-user-item", "jsonSerialize-user-in-item" -->
- A `Map` at any depth is written as the PHP array that it stands for. It is a list when its keys are 0, 1, 2 and so on, in that order, and when it is empty. Any other `Map` is an object, with its keys in the order of the `Map`. A list with a missing index is an object too. What a `toJSON()` or a replacer gives is not converted, as said above. <!-- docs/php-parity/Collection/json-nested.json, "toJson-array-in-item", "toJson-list-item", "toJson-empty-in-item", "toJson-out-of-order-in-item", "toJson-missing-index-in-item" -->
- A plain object inside the collection is always written as an object. When it is empty, or its keys are 0, 1, 2 and so on, PHP writes a list. Use an array, a `Map` or a collection where you need a list. <!-- docs/php-parity/Collection/json-nested.json, "toJson-empty-in-item", "toJson-list-item" -->

  ```js
  import { collect } from "@tolki/collection";

  collect([{ sizes: new Map([["s", 1]]) }]).toJson();
  // => '[{"sizes":{"s":1}}]'

  collect([{ sizes: new Map() }]).toJson();
  // => '[{"sizes":[]}]'

  collect([{ sizes: {} }]).toJson();
  // => '[{"sizes":{}}]'

  collect([{ sizes: [1, , 3] }]).toJson();
  // => '[{"sizes":{"0":1,"2":3}}]'
  ```

- Laravel's `toJson()` gives `false` for data of more than 512 levels, where the collection itself is the first level. This package writes the text. It throws a `RangeError` for thousands of collections inside each other. <!-- docs/php-parity/Collection/json-nested.json, "toJson-512-levels", "toJson-513-levels" -->
- Data that leads back to itself, such as a comment and its author that hold each other, makes `toJson()` throw a `TypeError` or a `RangeError`. Laravel's gives `false`. Leave out the way back in `jsonSerialize()`: give an `author_id`, not the author. <!-- docs/php-parity/Collection/json-nested.json, "toJson-circular-objects" -->
  - A replacer can leave it out by its key. One that skips the objects it has seen, with a `WeakSet`, can still end in a `RangeError`.
- Data without an end, such as a getter that makes the next page at each read, makes `toJson()` throw a `RangeError`. Pass a list of keys without that field. A replacer function cannot leave the field out, because `toJson()` reads each field before it calls the function. The list does not help when the data is in a collection inside an item: give the `all()` of that collection there, as in `{ pages: pages.all() }`.
  - `jsonSerialize()` and `toJSON()` read every field too, so an override that calls `super.jsonSerialize()` throws, also with a list of keys. Read `this.all()` in it instead.
- A short list of keys, as in `toJson(["id", "title"])`, is the quick way to leave fields out, because `toJson()` reads only the fields that it names. It also leaves them out of a collection inside an item, but there every field is still read. `JSON.stringify(collection, keys)` reads every field too, so call `collection.toJson(keys)`.
- A replacer function can be slow when many objects with a `jsonSerialize()`, inside your items, share one large object. When 3,000 such comments share a post that holds 3,000 viewers, the post is converted again for each comment. That can take a second or more, even when the function leaves the post out. Pass a list of keys instead.
- A replacer function gets the converted values: what `jsonSerialize()` gives and not the object, and a list or an object and not the `Map`. So look at the key, or test `this[key]`, not `value`. Inside an item, `this[key] instanceof Date` and `this[key] instanceof User` both work, but `this[key] === user` does not. A `Map` is already converted there. So is an item itself, such as the `Date` in `collect({ day })`.

  ```js
  import { collect } from "@tolki/collection";

  const day = new Date(0);

  collect([{ day }]).toJson(function (key, value) {
    return this[key] instanceof Date ? "a date" : value;
  });
  // => '[{"day":"a date"}]'
  ```

- A replacer function, and a `toJSON()` of yours that reads `super.toJSON()`, find a copy of an object of your own class when something in the object is converted, such as a `Map` or an object with a `jsonSerialize()`. A getter or a method of the class runs on that copy. It throws a `TypeError` for a private field, does not find a field that is not enumerable, and finds a list or an object where the class has a `Map`. Give the class a `jsonSerialize()` that returns the value, or pass a list of keys that names the getter. The list reads it on the object itself, but not in a collection inside an item: give the `all()` of that collection there.

  ```js
  import { collect } from "@tolki/collection";

  class Cart {
    #cents = 500;
    sizes = new Map([["s", 1]]);

    get total() {
      return this.#cents / 100;
    }
  }

  const carts = collect([{ cart: new Cart() }]);

  carts.toJson((key, value) => (key === "cart" ? value.total : value));
  // => throws TypeError

  carts.toJson(["cart", "total"]);
  // => '[{"cart":{"total":5}}]'

  class SafeCart extends Cart {
    jsonSerialize() {
      return { total: this.total };
    }
  }

  collect([{ cart: new SafeCart() }]).toJson();
  // => '[{"cart":{"total":5}}]'
  ```

- `toJson()` can read a getter in your data twice, so a getter should give the same value each time. When a getter makes a text itself, as with `JSON.stringify(this.user)`, the text holds every field of the user, such as the password. When the user has a `jsonSerialize()`, let the getter give `this.user`. For a text, let it give `collect({ user: this.user }).toJson()`, which is `{"user":{"id":1}}`.
- `toJson()` writes `/` and non-ASCII characters as they are, where PHP's `json_encode()` escapes them (`\/`, `\u00e9`); both decode to the same value. <!-- docs/php-parity/Collection/toJson.json, "C32-A-toJson-escapes-slash-and-unicode" -->

  ```js
  import { collect } from "@tolki/collection";

  collect(["a/b", "é"]).toJson();
  // => '["a/b","é"]'
  ```

## JavaScript-only additions

- `length`, `[Symbol.iterator]` (so `for...of` and spreading work), `toJSON()` (so `JSON.stringify(c)` encodes the items) and `[Symbol.toPrimitive]` (the count for `+c`, and the JSON for `` `${c}` ``, as PHP's string cast gives). <!-- docs/php-parity/Collection/__toString.json, "C32-A-string-concat-is-json" -->
- `toJson(replacer, space)` and `toPrettyJson(replacer, space)` take `JSON.stringify()`'s arguments in place of PHP's flags.
- `reduceInto()`'s callback may return the new accumulator, since JavaScript cannot pass a primitive by reference.
- `avg()` and `average()` hand their callback the key as well.
- `keyBy()`, `groupBy()` and `countBy()` read an `@tolki/enum` case as its value, as PHP's `enum_value()` does. <!-- docs/php-parity/Collection/keyBy.json, "C32-E-keyBy-enum-keys"; docs/php-parity/Collection/groupBy.json, "C32-E-groupBy-backed-enum-key"; docs/php-parity/Collection/countBy.json, "C32-E-countBy-key-backed-enum" -->
- `eachSpread()` and `mapSpread()` hand the callback a scalar row whole, and only the key for a `null` row. Laravel throws for both. <!-- docs/php-parity/Collection/eachSpread.json, "C32-E-eachSpread-scalar-row"; docs/php-parity/Collection/mapSpread.json, "C32-E-mapSpread-scalar-row"; docs/php-parity/Collection/spread-null-row.json, "eachSpread-null-row", "mapSpread-null-row" -->
- `eachSpread()` and `mapSpread()` spread a string-keyed row (a plain object, a `Map` or a collection) by its values, where PHP throws `Cannot use positional argument after named argument during unpacking`. <!-- docs/php-parity/Collection/eachSpread.json, "C32-E-eachSpread-string-keyed-row", "C32-E-eachSpread-string-keyed-collection-row"; docs/php-parity/Collection/mapSpread.json, "C32-E-mapSpread-string-keyed-row", "C32-E-mapSpread-string-keyed-collection-row" -->
- `ensure()` also takes JavaScript's `typeof` names (`'number'`, `'object'`, …) beside PHP's `get_debug_type()` names and classes.
- A `Map` is accepted wherever PHP takes an array. `undefined` reads as `null` through a path, in the loose comparisons of `contains()`, `search()` and `where()`, in the order of a sort, and in truthiness (`whereNull('a')` matches `{ a: undefined }`), but an `undefined` item compared strictly, or by the string cast of `diff()` and `intersect()`, is not `null`: keyless `whereNull()` and `containsStrict(null)` skip it, and `diff([null])` keeps it.

## Not portable

- Higher-order proxies (`$c->map->name`, `proxy()`, and the one-argument `when()` and `unless()`), `Macroable` (`macro()`), `lazy()` and `LazyCollection`, `dd()`, `getCachingIterator()`, and PHP's sort flags: every sort takes only a direction.
- `fromJson()` takes `depth` and `flags` for PHP's signature and ignores them. A `WeakMap` cannot be iterated, so it makes an empty collection. An `@tolki/enum` case is a plain object, so `collect()` reads it as a record of its fields, where PHP wraps an enum case as one item. <!-- docs/php-parity/Collection/__construct.json, "construct-enum-case-is-one-item" -->
- Paths read only an object's own fields, so a class getter reads as absent.

## TypeScript limits

- In-place writes cannot narrow the variable they are called on: `c.put('x', 1)` returns the widened type while `c` keeps its declared one, and `c` still names the keys `forget()`, `pull()` or `offsetUnset()` removed.
- There is deliberately no index signature, so `c.a` is a compile error and `c[0]` is untyped (an error under `noImplicitAny`); read items as shown under Reading items.
- TypeScript cannot see a missing index, so it types `collect([1, , 3]).all()` as a list, though it gives an object. Call `values()` first to get a list.
- A subclass's static factory is typed as the base class: `Sub.make([1])` is a `Collection<number>` to TypeScript, though it returns a `Sub`.
- PHP's `int` and `float` are both `number`, so `ensure('int')` and `ensure('float')` narrow to the same type.
- `new Collection(x)` types only what the class's own type parameters can say, since a constructor cannot declare its own: a `Map<string, V>` stays keyed by `string` (PHP stores a numeric string key as an integer), a record with integer keys gets the list shape (`new Collection({ 1: 'a' })`), a Jsonable is typed by its own members and a JsonSerializable answering a scalar by that scalar's, and a list-or-record union takes its key type's default shape. `collect()` and `make()` type all of these exactly.
- A class operand whose only named members are getters (`class G { get name() { … } }`) is typed as holding `name`, so `merge()`, `union()`, `replace()` and `replaceRecursive()` claim a keyed result, while the runtime copies no own field and keeps a list.
- A class instance's methods are typed as items: `collect(new User())` includes `greet()` in its value and key types, though only own fields are copied, since TypeScript cannot tell a method from a function-valued field.
- A class instance row in `mapSpread()` or `eachSpread()` is typed as spreading its fields, as a plain object row is, though the runtime passes the instance whole.
- Spread rows of varying length (list rows of different lengths, or a row that may be `null`) type every callback parameter as present, each an item or the key; a shorter row's key arrives in an earlier parameter, and the ones after it are `undefined`.
- A union of two collection types cannot call an overloaded method: `(cond ? collect([1]) : collect({ a: 'x' })).filter(cb)` does not compile. Wrap the union instead: `collect(cond ? [1] : { a: 'x' })` merges its members into one collection type.
- `partition()`'s `[0]` and `[1]` survive a method that returns `this`: `c.partition(cb).filter(cb2)[0]` compiles, though the filtered collection has no such member.
- `select()` offers a primitive's or a class item's prototype members as keys (`collect(['ab']).select('length')`) and types a class item's methods as selected, though only own fields are copied.
- On a wide item type (`Collection<unknown>`, or `object`, `{}` or `Function` items), a mis-typed `contains()` or `every()` callback such as `(v: string) => …` compiles; a narrower item type rejects it.
- A misspelt `ensure()` type name compiles, since any string may name a class: `ensure('interger')` narrows the items to `object`, and the runtime throws for the items it rejects.
- `Collection.wrap()` of a class instance, an `Error` or a typed array is typed as keyed by its members, as a plain object is, though the runtime wraps it as one item.
- A plain object with an `all()` member is typed as Collection-like by `flatten()`, `mapSpread()` and `eachSpread()`, and the operand methods (`merge()`, `mergeRecursive()`, `concat()`, `union()`, `replace()`, `replaceRecursive()`, `zip()`, `crossJoin()`, `combine()`, `diffUsing()`, `intersectUsing()`) type none of its function-valued members, while the runtime treats every plain object as data: `collect([1]).merge({ all: () => ['s'] })` is typed as holding numbers alone but keeps the function under the key `'all'`.
- A plain object with a `toArray()` member is typed as an Arrayable by `collect()` and by `toArray()`'s item conversion (`collect([{ toArray: () => [9] }]).toArray()` is typed `number[][]`), though at runtime it is data and comes back unchanged. The operand methods likewise type a plain object with a `toArray()`, `toJson()` or `jsonSerialize()` member as the items that member would hand over: `collect([1]).merge({ toArray: () => ['s'] })` is typed `Collection<string | number, number, "list">`, while the runtime keeps the function under the key `'toArray'`.
- A `symbol` key compiles in `put()` and `prepend()` on a collection typed with `PropertyKey` keys, such as `Collection.fromJson('{}')`, and the runtime stores it under its string form, `'Symbol(s)'`.
