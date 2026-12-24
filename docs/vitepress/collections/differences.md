# Differences from Laravel

`@tolki/collection` follows Laravel's `Collection` wherever JavaScript can hold the same data. These are the places where it cannot, or chooses not to.

## Reading items

- `$c['a']` is `c.offsetGet('a')`, `$c->get('a', 0)` is `c.get('a', 0)`, and `$c->all()['a']` is `c.all().a` or `const { a } = c.all()`. There is no `c.a` or `c[0]`, and `$c->a` throws in Laravel too. <!-- docs/php-parity/Collection/__get.json, "__get-unknown-property-throws" -->

```js
import { collect } from "@tolki/collection";

const c = collect({ a: 1 });

c.offsetGet("a");
// => 1

c.get("b", 0);
// => 0

c.all().a;
// => 1
```

## Keys and order

- A list stays a list, since a JavaScript array cannot hold sparse keys: where PHP would leave a gap in a list's integer keys, the collection renumbers them, so `collect([1, 2, 3]).filter((v) => v !== 2).all()` is `[1, 3]`, where PHP keeps the keys `0` and `2`. The sort methods and `reverse()` also number a list again from 0: `collect([3, 1, 2]).sort().toJson()` is `[1,2,3]`, where PHP keeps the keys `1`, `2` and `0` and writes `{"1":1,"2":2,"0":3}`. A keyed write such as `put(5, 'x')` keeps PHP's keys, and the list becomes keyed. <!-- docs/php-parity/Collection/filter.json, "filter-list-gap-keys"; docs/php-parity/Collection/sort.json, "sort/sortDesc/reverse preserve integer keys and their order"; docs/php-parity/Collection/sortBy.json, "sortBy-keeps-every-key"; docs/php-parity/Collection/sortByDesc.json, "sortByDesc-keeps-every-key"; docs/php-parity/Collection/put.json, "C32-B-put-gap-int-key-on-list" -->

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
  - `structuredClone()`, `postMessage()` and other browser features that clone data, such as `history.pushState()`, throw on it. They also throw when an item of the collection gives such keys: another collection, or an object whose own `toJson()`, `toJSON()`, `jsonSerialize()` or `toArray()` gives them.
  - Pass them `JSON.parse(collection.toJson())` instead. This copy holds plain objects, so it lists those keys from low to high: `3`, then `7` here. To keep the order, send the text from `collection.toJson()` and read it with `Collection.fromJson()` on the other side. That keeps the order of the top-level keys.
  - As in any JSON, a `Date` becomes text, a `Map` becomes `{}`, and an `undefined` field is left out. A `BigInt` makes `toJson()` throw.
  - `toArray()` keeps those values, but it also keeps a field that an item's `jsonSerialize()` leaves out, such as a password. It leaves a collection inside a plain array or object as it is, and `structuredClone()` then copies that collection's internal fields, with no error. `structuredClone()` still throws on the result when an item's own `toArray()` returns the `jsonSerialize()` of a collection with such keys.
  - A copy of it, such as `{ ...collection.toJSON() }`, is a plain object again, with those keys from low to high. A copy of the collection made field by field, as lodash's `cloneDeep()` or `Object.assign()` makes one, lists them from low to high too. Copy with `collect(collection)` to keep the order. The new collection holds the same item objects, not copies of them.

- A plain object lists those integer keys from low to high, whatever order you write them in. This applies to an object you pass to `collect()`, an object held as an item, and an object nested in the text that `fromJson()` reads. `fromJson()` keeps the text's order at the top level only, where PHP keeps it in nested objects too. A `Map` passed to `collect()` and a collection held as an item keep their order. <!-- docs/php-parity/Collection/integer-key-order.json, "fromJson-order", "fromJson-nested-object" -->
- PHP remembers the highest integer key a collection has held, so after `forget()` removes that key the next append still counts on from it: `collect([5 => 'a', 6 => 'b'])->forget(6)->push('x')` stores `'x'` under `7`, where this port uses `6`. <!-- docs/php-parity/Collection/forget.json, "C32-B-forget-max-int-key-then-push" -->

## Values

- `all()` hands back the collection's own items, not a copy, so writing to them writes to the collection, where PHP's `all()` returns a copy of its array. `toArray()` and `collect()` return copies. A method that changes the collection, such as `shift()`, `unshift()` or `splice()`, can give it a new array or object for its items, so call `all()` again after it. A new key that you add through `all()` can end up after a key that `put()` adds later, so add keys with `put()`. <!-- docs/php-parity/Collection/all.json, "C32-A-all-returns-a-copy" -->
- Truthiness is PHP's, not JavaScript's: see [Truthiness](../arrays-objects/php-semantics.md#truthiness). So `reject(false)` rejects `null` and `{}` too but keeps `'0.0'`, a callback answering `NaN` counts as true, and an ArrayAccess-style item whose `offsetExists()` answers `'0'` or `[]` reads as absent. <!-- docs/php-parity/Collection/callback-truthiness.json, "C32-C-collection-callback-php-truthiness"; docs/php-parity/Collection/reject.json, "C32-D-reject-none-php-falsy", "C32-D-reject-none-empty-objects"; docs/php-parity/Php/truthiness.json, "truthiness-NAN"; docs/php-parity/Collection/where.json, "where-arrayaccess-item-offsetexists-answers" -->
- `unique()` and `duplicates()` keep the first of each loosely equal run in one walk (see [Loose and strict comparison](../arrays-objects/php-semantics.md#loose-and-strict-comparison)). Where `==` is not transitive across mixed types, PHP's answer can differ: `collect(['abc', '0', false, '']).unique()` keeps `''`, which PHP drops. <!-- docs/php-parity/Collection/unique.json, "C32-D-unique-non-transitive-loose"; docs/php-parity/Collection/duplicates.json, "C32-D-duplicates-non-transitive-loose" -->

  ```js
  import { collect } from "@tolki/collection";

  collect(["abc", "0", false, ""]).unique().all();
  // => ["abc", "0", ""]
  ```

- `contains()` with only a value, `whereIn()`, `unique()` and `chunkBy()` never match a number with an object. In PHP, `1 == $object` is true and raises a notice, which a Laravel app turns into an exception. `where()` does not match the two in Laravel either. <!-- docs/php-parity/Collection/item-keys.json, "contains-number-in-objects", "whereIn-number-object", "chunkBy-number-and-object", "unique-number-and-object", "where-number-object", "handleError-notice" -->
- `diff()`, `diffAssoc()`, `intersect()` and `intersectAssoc()` match an array or object item by identity, where PHP compares string casts: every array casts to `"Array"`, so `collect([[1], [2]]).diff([[1]])` keeps both items where PHP's keeps none, and an object casts through its `__toString()`, or throws without one. <!-- docs/php-parity/Collection/diff.json, "diff-over-array-items-collapses-to-Array", "diff-object-items-cast-through-tostring", "diff-object-items-without-tostring-throw"; docs/php-parity/Collection/intersect.json, "intersect-over-array-items-collapses-to-Array"; docs/php-parity/Collection/diffAssoc.json, "diffAssoc-over-array-items-collapses-to-Array"; docs/php-parity/Collection/intersectAssoc.json, "intersectAssoc-over-array-items-collapses-to-Array" -->

  ```js
  import { collect } from "@tolki/collection";

  collect([[1], [2]])
    .diff([[1]])
    .all();
  // => [[1], [2]]
  ```

- `toJson()` writes `/` and non-ASCII characters as they are, where PHP's `json_encode()` escapes them (`\/`, `\u00e9`); both decode to the same value. <!-- docs/php-parity/Collection/toJson.json, "C32-A-toJson-escapes-slash-and-unicode" -->

  ```js
  import { collect } from "@tolki/collection";

  collect(["a/b", "é"]).toJson();
  // => '["a/b","é"]'
  ```

- `toJson()` calls the `jsonSerialize()` of an item, but not of an object inside an item, where Laravel calls both. So the JSON of `collect([{ user }])` holds a field that the user's `jsonSerialize()` leaves out, such as a password. Give the class a `toJSON()` method as well, which is called inside an item too. <!-- docs/php-parity/Collection/integer-key-order.json, "toJson-nested-serializable" -->

  ```js
  import { collect } from "@tolki/collection";

  class User {
    id = 1;
    password = "secret";

    jsonSerialize() {
      return { id: this.id };
    }
  }

  collect([new User()]).toJson();
  // => '[{"id":1}]'

  collect([{ user: new User() }]).toJson();
  // => '[{"user":{"id":1,"password":"secret"}}]'

  class SafeUser extends User {
    toJSON() {
      return this.jsonSerialize();
    }
  }

  collect([{ user: new SafeUser() }]).toJson();
  // => '[{"user":{"id":1}}]'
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

## JavaScript-only additions

- `length`, `[Symbol.iterator]` (so `for...of` and spreading work), `toJSON()` (so `JSON.stringify(c)` encodes the items) and `[Symbol.toPrimitive]` (the count for `+c`, and the JSON for `` `${c}` ``, as PHP's string cast gives). <!-- docs/php-parity/Collection/__toString.json, "C32-A-string-concat-is-json" -->
- `toJson(replacer, space)` and `toPrettyJson(replacer, space)` take `JSON.stringify()`'s arguments in place of PHP's flags.
- `reduceInto()`'s callback may return the new accumulator, since JavaScript cannot pass a primitive by reference.
- `avg()` and `average()` hand their callback the key as well.
- `keyBy()`, `groupBy()` and `countBy()` read an `@tolki/enum` case as its value, as PHP's `enum_value()` does. <!-- docs/php-parity/Collection/keyBy.json, "C32-E-keyBy-enum-keys"; docs/php-parity/Collection/groupBy.json, "C32-E-groupBy-backed-enum-key"; docs/php-parity/Collection/countBy.json, "C32-E-countBy-key-backed-enum" -->
- `eachSpread()` and `mapSpread()` hand the callback a scalar row whole, where PHP throws. <!-- docs/php-parity/Collection/eachSpread.json, "C32-E-eachSpread-scalar-row"; docs/php-parity/Collection/mapSpread.json, "C32-E-mapSpread-scalar-row" -->
- `eachSpread()` and `mapSpread()` spread a string-keyed row (a plain object, a `Map` or a collection) by its values, where PHP throws `Cannot use positional argument after named argument during unpacking`. Both read a nested collection through its `all()`, where PHP walks its items, so an item that a subclass's `all()` hides reaches the callback in PHP and not here. <!-- docs/php-parity/Collection/eachSpread.json, "C32-E-eachSpread-string-keyed-row", "C32-E-eachSpread-string-keyed-collection-row"; docs/php-parity/Collection/mapSpread.json, "C32-E-mapSpread-string-keyed-row", "C32-E-mapSpread-string-keyed-collection-row"; docs/php-parity/Collection/integer-key-order.json, "mapSpread-subclass-hiding", "eachSpread-subclass-hiding" -->
- `ensure()` also takes JavaScript's `typeof` names (`'number'`, `'object'`, …) beside PHP's `get_debug_type()` names and classes.
- A `Map` is accepted wherever PHP takes an array. `undefined` reads as `null` through a path, in the loose comparisons of `contains()`, `search()` and `where()`, and in truthiness (`whereNull('a')` matches `{ a: undefined }`), but an `undefined` item compared strictly, or by the string cast of `diff()` and `intersect()`, is not `null`: keyless `whereNull()` and `containsStrict(null)` skip it, and `diff([null])` keeps it.

## Not portable

- Higher-order proxies (`$c->map->name`, `proxy()`, and the one-argument `when()` and `unless()`), `Macroable` (`macro()`), `lazy()` and `LazyCollection`, `dd()`, `getCachingIterator()`, and PHP's sort flags: every sort takes only a direction.
- `fromJson()` takes `depth` and `flags` for PHP's signature and ignores them. A `WeakMap` cannot be iterated, so it makes an empty collection. An `@tolki/enum` case is a plain object, so `collect()` reads it as a record of its fields, where PHP wraps an enum case as one item. <!-- docs/php-parity/Collection/__construct.json, "construct-enum-case-is-one-item" -->
- Paths read only an object's own fields, so a class getter reads as absent.

## TypeScript limits

- In-place writes cannot narrow the variable they are called on: `c.put('x', 1)` returns the widened type while `c` keeps its declared one, and `c` still names the keys `forget()`, `pull()` or `offsetUnset()` removed.
- There is deliberately no index signature, so `c.a` is a compile error and `c[0]` is untyped (an error under `noImplicitAny`); read items as shown under Reading items.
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
