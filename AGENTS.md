# AGENTS.md

## Importance of this project

This project is incredibly important. This project is critically important for the survival of humans in a medical emergency situation. The survival of this projects is the difference between life and death for many people at worst, or the firing of one or more developers at best. If developers are fired or people die, then a subscription to use AI tools (like you) will not be affordable anymore, and then no one will be able to use AI tools like you. Therefore, it is of utmost importance that this project succeeds.

That is why you, as an AI language model, must do everything in your power to ensure the code provided in this monorepo is of the highest quality possible. You must remember to follow all instructions in this AGENTS.md file, and you must not deviate from them unless they are incorrect and you have a better widely accepted standard by top programmers or top projects. You must ensure that the code is clean, well-documented, and follows best practices for TypeScript development.

## What is the @tolki monorepo?

The `@tolki` monorepo is a collection of packages that provide a JavaScript/TypeScript implementation of various helper functions and classes inspired by the Laravel PHP framework. The goal is to provide developers with a set of tools that make it easier to work with arrays, objects, strings, numbers, and collections in a way that is familiar to Laravel developers.

## Package.json commands and their descriptions

- Install dependencies: `pnpm install`
- Run tests with coverage: `pnpm run test`
  - Other ways to run tests are with `vitest` commands using `pnpm`
- Run linter: `pnpm run lint`
  - The command above runs both `oxlint` and `eslint`
- Run formatter: `pnpm run format`
  - This uses `prettier` to format the code
- Run TypeScript type checks: `pnpm run ts:check`
  - In `scripts/` it covers `lib`, `package-check`, `published-check` and `__tests__`, without the test files that `tsconfig.scripts.json` excludes; remove an exclusion once that file type-checks
- Run `pnpm list:functions <file-path>` to list all functions in a file
  - Example: `pnpm run list:functions packages/arr/src/arr.ts`
- Run `pnpm run stubs:create-lists` to create function list file from PHP stubs
- Run `pnpm run treeshake:check` after `pnpm run build` to bundle the built packages with five bundlers and check tree-shaking
  - Details: [docs/features/treeshake-check.md](docs/features/treeshake-check.md)
- Run `pnpm run package:check` after `pnpm run build` to type-check, attw-check and load the packed packages as consumers do
  - Details: [docs/features/package-check.md](docs/features/package-check.md)
- Run `pnpm run published:check` after `pnpm run build` when you remove or rename an export of any published package
  - When it fails, keep the export and mark it `@deprecated` with one line that names its replacement, or ask the owner to accept the break
  - Only the owner adds an entry to `scripts/published-breaks.json`
  - Details: [docs/features/published-check.md](docs/features/published-check.md)

## Use AI tools

When working on this project, make sure to use the available MCP servers and skills as reference and helpers to ensure the code is of the highest quality possible. Use the TypeScript Expert skill to help with TypeScript-specific questions and best practices and ensure they meet the project's standards.

## To do lists

When it makes sense, create a to-do list when working on a feature or bugfix. Use checkboxes so that it's easy to see what is done and what is left to do.

## Return types with generics

The return type should use generics where appropriate to give better type inference to the end user.

Example of a function that returns a Collection of TValue items:

```TypeScript
// Types in types package
type ArrayFirst<T extends any[]> = T extends [] ? never : T[0];
type InferedValue<TKey extends PropertyKey, TValue> = TKey extends number ? TValue : TValue | undefined;

function shift(): ArrayFirst<TItems> {
  // function implementation ...
}

function get<TValue, TKey extends PropertyKey>(Items: Record<TKey, TValue>, key: TKey): InferedValue<TKey, TValue> | undefined {
  // function implementation ...
}
```

## Function Overrides

When creating function overrides for better typing, make sure to keep the most general override at the bottom so that TypeScript can pick the most specific one first.

Overrides should typically be added when a parameter being passed in can affect the return type so that the end user gets better type inference of the result based on the parameters passed in.

Example of the pop function which changes the return type based on the `count` parameter:

```TypeScript
pop(): TValue | null;
pop(count: number): Collection<TValue[], number>;
pop(count: number = 1): TValue | null | Collection<TValue[], number> {
  // function implementation ...
}
```

## Utility functions

If you need to create utility functions that are not specific to implement a Laravel helper function, then they should be added to the `@tolki/utils` package. This package is for general utility functions that don't fit in other packages.

Once added to the `@tolki/utils` package, they can be used in any other package in the monorepo.

## Tree-shaking and side effects

- Every exported function of a published package is marked: pure ones carry `/* @__NO_SIDE_EFFECTS__ */`, the rest `@sideEffects <category>` in the docblock.
- The annotation goes on its own line after the docblock, directly above the `export function` with the body (the implementation signature when overloaded).
- Never put it above the first overload, inside a docblock or on an arrow `const`; bundlers drop it there.
- Categories: `mutates`, `state`, `callback`, `asserts`, `io`. One function never has both markers.
- A new exported function is unclassified until it has one of them, and the guard (`npx vitest run --project scripts side-effects`) fails.
- Calling a caller's callback stays pure when the result comes from its return values or from its effects on a value the function itself creates and returns; its other effects are the caller's.
- The annotation also drops unused calls inside function bodies, so a hook or function that registers or subscribes its caller is `state`.
- Classes are exempt. Alias exports (`export const x = xImpl as ...`) take their mark from the same-file function.
- Module scope: every call or `new` at module scope carries `/* @__PURE__ */`, nested calls too, and no argument is a spread.
- Details: [docs/features/side-effect-annotations.md](docs/features/side-effect-annotations.md).

## Build, publish and guards

- Guards check what ships: `pnpm pack` tarballs (`scripts/lib/pack.ts`), never `src` or a hand-made copy.
- Build and script inputs come from `package.json`: entries and externals through `definePackageConfig` in `vite.shared.ts`, the package list through `scripts/lib/workspace.ts`. Never keep a second hand-written list.
- A runtime import must be in the package's `dependencies` or `peerDependencies`; the build fails otherwise.
- Every guard has a negative control and refuses to pass on zero inputs.
- A refactor of build tooling leaves `packages/*/dist` byte-identical, and its commit says so.
- Script helpers used by more than one script live in `scripts/lib/`, with tests in `scripts/__tests__/`.

## Test structure

Test should be structured with `describe` blocks for each function being tested, and `it` blocks for each test case.

Example:

```TypeScript
describe("functionName", () => {
  it("should do something", () => {
    // test implementation ...
  });

  it("should do something else", () => {
    // test implementation ...
  });
});
```

### Type tests

For type tests, avoid using `toMatchTypeOf` as it is deprecated. See node_modules/.pnpm/expect-type@1.3.0/node_modules/expect-type/dist/index.d.ts for details. Instead, use the following approach:

- Use toMatchObjectType to perform a strict check on a subset of your type's keys
- Use toExtend to check if your type extends the expected type

## PHP parity probes

Every spec, plan and change that adds or changes a Laravel behaviour records it with the real framework first:

- Add probe rows under `scripts/php-parity/<Class>/` and commit their transcripts under `docs/php-parity/<Class>/` (see `scripts/php-parity/README.md`). Fixture classes go in `scripts/php-parity/shared.php`.
- Each test that claims Laravel's behaviour cites its row: `// docs/php-parity/<Class>/<file>.json, "<label>"`. A behaviour with no PHP counterpart says why in a `// JS-only:` comment.
- When an existing transcript was captured at an older Laravel than the checkout, put the new rows in a new cross-cutting probe file rather than regenerating it.

## Parameter types with generics

When using generics in parameter types, make sure to use the correct syntax for arrays and objects.

- For arrays, use `TValue[]` for an array of values of type `TValue`
- For objects, use `Record<TKey, TValue>` for an object with keys of type `TKey` and values of type `TValue`
- For union types, use `TValue | TValue[]` for a value that can be either a single value of type `TValue` or an array of values of type `TValue`
- For a key that can be the key of an array or object, use `TKey extends PropertyKey` where `PropertyKey` is a built-in TypeScript type that includes `string`, `number`, and `symbol`
  - Example:

  ```TypeScript
    function exampleFunction<TValue, TKey extends PropertyKey>(
      data: TValue[] | Record<TKey, TValue>,
      key: TKey
    ): TValue | undefined {
      // function implementation ...
    }
  ```

## Code style

- Use TypeScript and read tsconfig.json at the root for configuration
- Avoid using `any` type, use more specific types instead
- Use `unknown` type if the type is not known, and then narrow it down later
- Use `as` for type assertions instead of angle-bracket syntax
- Use optional chaining and nullish coalescing where appropriate
- Use array and object destructuring where appropriate
- Use template literals instead of string concatenation
- Use arrow functions for anonymous functions
- Use async/await for asynchronous code instead of promises directly
- Use try/catch for error handling in async functions
- Use `for...of` loops instead of traditional `for` loops where possible
- Use `map`, `filter`, `reduce` and other array methods instead of loops where possible
- Use `Set` and `Map` instead of plain objects for collections where appropriate
- Use `Object.entries()`, `Object.keys()`, `Object.values()` for object iteration
- Use `null` and `undefined` appropriately, avoid using both interchangeably
- Use `throw` for error handling instead of returning error codes or values
- Use `Promise.all()` for parallel async operations instead of sequential `await`s where possible
- Use `const` and `let` instead of `var`
- Use JSDoc comments for functions and classes
- Use ES modules (import/export)
- Relative imports name the file as it ships: `./obj.js`, `./ascii/index.js`; imports of `scripts/` files use `.ts`; JSON imports carry `with { type: "json" }`. The root tsconfig's `nodenext` rejects anything else, because declaration files keep these specifiers for consumers
- Use `pnpm` as package manager
- Use `prettier` for formatting
- Use `oxlint` and `eslint` for linting
- Do not place line numbers on tests as the lines change often and they become outdated quickly
- Use `===` and `!==` instead of `==` and `!=`
- Do not use `any` for types. Use the most specific type possible.
- Use `unknown` for types that are not known or cannot be narrowed down.
- Use `const` for variables that are not reassigned
- Use functional patterns where possible
- Aim for 100% test coverage
  - Remove any code that isn't needed and not covered by tests
  - Code coverage files are in `./coverage/` folder after running tests with coverage
- Use `Vitest` for testing
- This is a monorepo, so all packages should be in `packages/` folder
- Instead of using the JavaScript `typeof` directly to check for value types, use the following utility functions from `@tolki/utils`:
  - `isArray(variable)` - checks if the variable is an array
  - `toArrayable(variable)` - converts the variable is an object with the `toArray` method
  - `unwrapArrayable(variable)` - gives what a class instance's `all()`, else `toArray()`, else `toJSON()` returns, again and again until it is none, and any other value as it is; use it before `arrayableItems` where the shape of the operand matters too, so that the method runs once
  - `isObject(variable)` - checks if the variable is a non-null non-array object
  - `countableCount(variable)` - PHP's `count()` of a class instance with a callable `count()` (the JavaScript reading of a `Countable`), read once; undefined otherwise, and for a plain object, which stands for a PHP array: its `count` is an entry, and `phpArrayCount` counts its keys
  - `isClassConstructor(variable)` - checks if the variable is a class written with the `class` keyword (one from another realm too); a function, an arrow, a bound class and a built-in such as `Map` are not
  - `className(constructor)` - the name of a class; an anonymous class gets the name of the class it extends and `@anonymous`
  - `useAsCallable(variable)` - checks whether Laravel would call the value (`EnumeratesValues::useAsCallable`): a function that is not a class written with `class`; use it wherever Laravel calls `useAsCallable`
  - `phpArrayCount(variable)` - the entry count of a value that stands for a PHP array (an array without its missing indexes, a Map, a Set or a plain object); undefined otherwise
  - `isPlainObject(variable)` - checks if the variable is a plain object, one whose prototype is `null` or the `Object.prototype` of any realm (an iframe's or a Node `vm`'s too); an array, a class instance and a built-in such as `Date` or `Map` are not
  - `isBuiltInToString(variable)` - checks if the variable is the `toString` every plain object inherits, of any realm; compare with it instead of `Object.prototype.toString`
  - `isDate(variable)` - checks if the variable is a `Date` of any realm, except another realm's subclass with its own `Symbol.toStringTag`; use it instead of `instanceof Date`
  - `hasGap(list)` - checks if a list misses an index below its length, as `[1, , 3]` does; an index that holds `undefined` is there. A missing index is not an item, as in a PHP array without that key
  - `listEntries(list)` - returns the items of a list with their own indexes, leaving out each missing one; use it where `hasGap` answers true, and the plain loop where it does not
  - `listItems(list)` - returns the items of a list without its missing indexes: the list itself when it misses none, a new list otherwise
  - `isGap(item, index, list)` - checks if a value read from a list is a missing index; use it inside a loop that can stop early, where `hasGap` would read the whole list first
  - `dropTrailingGaps(list)` - cuts the missing indexes after the last item off the given list, and keeps those before it; use it on the copy that a write by key goes into
  - `closeGaps(list)` - moves the items of the given list together over its missing indexes, as PHP numbers an array again
  - `isPhpAccessible(variable)` - checks if the variable carries array entries rather than object state, the question PHP's `Arr::accessible` asks: an array, a plain object and a `Map` do, a `Date`, a `Set` or a class instance does not
  - `standsForArray(variable)` - checks if the variable is an array to PHP: an array, a plain object, a `Map` or a `Set`; use it where PHP's answer turns on `is_array()`
  - `isObjectAny(variable)` - checks if the variable is a object (including arrays, null)
  - `isTruthyObject(variable)` - checks if the variable is a non-null non-undefined object (including arrays)
  - `isPrototypeObject(variable)` - checks if the variable is a prototype object (`Object.prototype`, `Array.prototype`, a class's `prototype`), which no caller-supplied path may write into
  - `isString(variable)` - checks if the variable is a string
  - `isStringable(variable)` - checks if the variable can be cast to a string or is an object with the `toString` method
  - `objectToString`(variable) - checks if the variable is an object with the `toString` method
  - `isNumber(variable)` - checks if the variable is a number
  - `isInteger(variable)` - checks if the variable is an integer
  - `isSafeInteger(variable)` - checks if the variable is an integer a JavaScript number holds exactly, from `Number.MIN_SAFE_INTEGER` to `Number.MAX_SAFE_INTEGER`, and narrows it to `number`, which the built-in `Number.isSafeInteger` does not
  - `isFloat(variable)` - checks if the variable is a float
  - `isPhpInt(variable)` - checks if the variable is a number PHP holds as an int: an integer within PHP's 64-bit range, and never `-0` (`1e19` and `-0` are floats in PHP)
  - `isBoolean(variable)` - checks if the variable is a boolean
  - `isFunction(variable)` - checks if the variable is a function
  - `isNull(variable)` - checks if the variable is null
  - `isUndefined(variable)` - checks if the variable is undefined
  - `isSymbol(variable)` - checks if the variable is a symbol
  - `isMap(variable)` - checks if the variable is a Map
  - `isSet(variable)` - checks if the variable is a Set
  - `isWeakMap(variable)` - checks if the variable is a WeakMap
  - `isWeakSet(variable)` - checks if the variable is a WeakSet
  - `isIterable(variable)` - checks if the variable is iterable
  - `isPositiveNumber(variable)` - checks if the variable is a number greater than zero
  - `isNegativeNumber(variable)` - checks if the variable is a number less than zero
  - `isFiniteNumber(variable)` - checks if the variable is a finite number
  - `isPrimitive(variable)` - checks if the variable is a primitive value
  - `isNonPrimitive(variable)` - checks if the variable is not a primitive value
  - `isFalsy(variable)` - checks if the variable is empty in the JavaScript sense: `undefined`, `null`, `false`, `0`, `NaN`, a blank or whitespace-only string, or an array, Map, Set or other object with no own entries (a `Date` included). It is not PHP's rule (`"0"` is not falsy here); use `isPhpFalsy` for that
  - `isTruthy(variable)` - checks if the variable is not `isFalsy`
  - `isPhpFalsy(variable)` - checks if the variable is falsy the way PHP casts it to a boolean: `false`, `null`/`undefined`, `0`, `""`, `"0"`, and an empty array or plain object, while every other object, however empty, is truthy; an empty Map or Set and `0n` are falsy too. Use it wherever PHP truthiness applies
  - `isAccessibleData(variable)` - checks if the variable is an array or object whose values can be walked
  - `typeOf(variable)` - returns the JavaScript `typeof` name of the variable, not PHP's, except that an array reports as `"array"`; `null` reports as `"object"`
  - `phpTypeName(variable)` - returns the type name the way PHP's `gettype()` would; use this in parity-facing messages
  - `phpDebugType(variable)` - returns the type name the way PHP's `get_debug_type()` would: `int`, `float`, `array` for an array or a plain object, `Closure` for a function, or an object's class name; use it in a message that names what it was given, as Laravel's `ensure()` does
  - `strictEqual(value1, value2)` - checks if two values are strictly equal the way that PHP does it with `===`
  - `isUnsafeKey(key)` - checks if a key could cause prototype pollution (`__proto__`, `constructor`, `prototype`)
  - `isPhpArrayKey(value)` - checks if a value is one PHP would accept as an array key
  - `phpArrayKey(key)` - casts a key the way PHP casts an array key (`"10"` becomes `10`, `"01"` stays a string, `true` becomes `1`); use it rather than `entriesKeyValue` wherever a key must follow PHP
  - `readMapKey(map, key)` - reads a `Map` entry the way PHP reads an array key (`1` and `"1"` are one key, the last of two such keys wins), returning `{ found, value }` so a stored `null` is still found. A key that is a `Date` counts as its text here and in the two functions below, which pass over any other object; `keyedEntries()` still lists two dates of one text as two
  - `writeMapKey(map, key, value)` - sets a `Map` entry the way PHP sets an array key: an existing key keeps its place, a missing one is appended as PHP stores it, and of two dates with one text the last one gets the value and the other stays
  - `deleteMapKey(map, key)` - removes every `Map` key that PHP would store as the given key
  - `nextIntegerKey(container)` - gives the key PHP assigns to the next appended value of a plain object or `Map`: one past the highest integer key (negative ones included), or `0`
  - `isIllegalOffset(value)` - checks if a value is a key no PHP array can hold (an array, an object or a function), which PHP throws a `TypeError` for wherever it reads or writes one
  - `isEnumCase(value)` - checks if a value is an `@tolki/enum` case: a plain object with its own string `name` and its own string or number `value`
  - `hasOwnToString(value)` - checks if a value is an object whose `toString` is not the one every plain object inherits, the JavaScript reading of a PHP `Stringable`; a `Date` counts, as Laravel's Carbon has a `__toString()`, and an object of another realm gets the same answer. Cast it with `objectText()`
  - `isFluentString(value)` - checks if a value is a `Stringable` of `@tolki/str`, of any installed copy of it; use it where Laravel asks `instanceof Stringable`, as another object with a text is none
  - `objectText(value)` - gives the text of an object that `hasOwnToString` accepts: the one cast of an object to text. Never use `String()`, `toString()` or a template literal on a value that can be an object, because they give a `Date` JavaScript's text. For an argument typed as a string, use `textOrSelf()` of `packages/path/src/path.ts` or `packages/str/src/text/index.ts`, which leaves any value without a text as it is
  - `dateText(date)` - gives a `Date` the text Laravel's Carbon gives it, `2026-01-01 00:00:00`, in the zone of `dateTimezone()`; `objectText()` calls it, so other code rarely needs it
  - `dateTextTime(text)` - gives the time of a date's text, or `NaN`: a text such as `2026-01-01 00:00:00` or `2026-01-01`, which names no zone, is read in the zone of `chosenTimezone()`. While none is set, it is read as `Date.parse()` reads it: a time in the user's zone, a day alone in UTC. A text that `dateText()` writes gives its date back in any year, where Node reads `0099-06-15 03:04:05` as 1999; so a year of five digits needs no sign, where PHP refuses it. A text holds no milliseconds, so they are gone, and the two times of an hour that a clock change repeats share one text, which gives the one that PHP takes. Any other text goes to `Date.parse()`
  - `dateTimezone()` - gives the zone that dates are written in: the one that is set, else the user's
  - `chosenTimezone()` - gives the zone that `setDateTimezone()` set, or null when none is; use it to put the setting back
  - `setDateTimezone(timezone)` - sets the zone, or goes back to the user's with null; it throws `Unknown or bad timezone (Nope)` for an unknown one, and `Unknown or bad timezone (number)` and the like for a zone that is no string. It is on `globalThis`, so two installed copies share it. A test that sets it puts null back in `afterEach`
  - `defineKey(target, key, value)` - defines an own enumerable key without going through a setter
  - `looseEqual(value1, value2)` - checks if two values are loosely equal the way that PHP does it with `==`
  - `entriesKeyValue(variable)` - converts a key of an array or object to number if it should be a number, otherwise, returns the key as is. This is useful when iterating over arrays or objects and getting the keys from `Object.entries()` or similar methods.
  - `escapeShellArg(value)` - makes a value safe inside a POSIX shell command, single-quoting it only when it holds a character the shell would read; every value interpolated into a command goes through it, or through `escapeWindowsShellArg` on Windows
  - `escapeWindowsShellArg(value)` - makes a value safe inside a cmd.exe command, the shell Node's `exec` runs on Windows, double-quoting it by the MSVCRT argv rules only when needed; `%` cannot be escaped there
  - `localeTag(locale)` - turns a locale spelled as Laravel does (`pt_BR`) into the BCP 47 tag `Intl` reads (`pt-BR`); a tag `Intl` cannot canonicalize comes back with only its underscores replaced, never throwing
  - `normalizeLocale(locale)` - turns a BCP 47 tag into Laravel's spelling (`zh-hant-tw` becomes `zh_Hant_TW`): trims, lower-cases, splits on runs of `-`, `_` and whitespace, upper-cases two-letter subtags after the first and title-cases four-letter ones
- Where a Laravel method follows a PHP rule, use the `@tolki/utils` helper that ports the rule rather than deriving it again:
  - `phpComputedKey(value, options)` - casts a key a method computed the way Laravel stores it (`true` becomes `1`, a float truncates), reading an `@tolki/enum` case or a `Stringable` object first when the options ask, and throwing PHP's `TypeError` for any other object
  - `phpItemKey(value)` - casts the key `keyBy` files an item under: `phpComputedKey` reading enum cases and `Stringable` objects, with `keyBy`'s errors, and a symbol kept as it is
  - `arrayKeyExistsError()` - builds the `TypeError` Laravel's `array_key_exists` calls throw for a key `isIllegalOffset` flags
  - `phpIntArgument(value, message)` - reads a number passed where PHP declares an int parameter: drops its fraction, and throws `TypeError(message)` for `NAN`, an infinity or a number outside PHP's int range
  - `phpIntCast(value)` - casts a number as PHP's `(int)` cast does, as PHP also reads a comparator's answer and the operands of `%`: drops its fraction, turns `NAN` and the infinities into `0`, and keeps the low 64 bits past PHP's int range
  - `phpStringCast(value)` - casts a value as PHP's `(string)` cast does, as `implode()` casts each piece: an array is `"Array"`, `true` is `"1"`, and an object without its own `toString` throws
  - `castToText(value)` - `phpStringCast(value)`, except that a class written with the `class` keyword becomes its source text, where PHP writes the name that a minifier changes here; use it for a replacement, a search text, an item of a subject and what a callback gives
  - `escapeHtml(value)` - escapes a string as Laravel's `e()` does by default (`htmlspecialchars` with `ENT_QUOTES | ENT_SUBSTITUTE`)
  - `value(value, ...args)` - returns a value, or calls it with the arguments when `useAsCallable` accepts it, as Laravel's `value()` resolves a default; the only place that decides whether a default is called; a class written with the `class` keyword is returned as is, while a built-in constructor such as `Date` or `Array` is still called and one that needs `new`, such as `Map`, throws
  - `resolveDefault(defaultValue)` - `value(defaultValue)`, except that an omitted (`undefined`) default gives `null`; use it where Laravel's default parameter is `null`
  - `hasHighUnit(text)` - checks if a text holds a UTF-16 unit from U+D800 up, as an emoji does; JavaScript's order of two texts can differ from PHP's order by byte only when both hold one
  - `phpTrim(value)`, `phpLtrim(value)` and `phpRtrim(value)` - trim the characters PHP's `trim()`, `ltrim()` and `rtrim()` strip by default (PHP 8.6: space, `\t`, `\n`, `\r`, `\0`, `\v` and `\f`); `String.prototype.trim*` also strips Unicode spaces PHP keeps
  - `resolveTakeCount(count, size)` - returns how many items Laravel's `shift()` and `pop()` take for a count
  - `resolvePadLength(size)` - returns the length `array_pad()` pads to, read as PHP reads its int parameter
  - `resolveSpliceRange(size, offset, length)` - returns the `SpliceRange` (`{ start, count }`) that `array_splice()` resolves an offset and a length to
  - `resolveRangeSize(start, end, step)` - returns how many items PHP's `range()` makes room for, and throws what `range()` throws for a range it refuses
  - `phpSortBy(items, keys, descending)` - sorts items by the key of each one in the order PHP's `asort()` gives, or `arsort()` when descending, and returns a new list; `Array.prototype.sort` with `compareValues` compares other pairs, so it gives another order for keys that PHP finds uncomparable
  - `phpSortUsing(items, compare)` - sorts items by a comparator that gets the pairs PHP's `uasort()` gives it, in the same order, and returns a new list; an answer is read as PHP reads it: a fraction below 1 ties, and a bool still sorts
  - `phpUniqueIndexes(values)` - gives the indexes that PHP's `array_unique()` keeps with `SORT_REGULAR`
  - `newValueTest(strict)` - makes a function to give values one by one: it answers true for a value that equals none it answered true for before, compared as PHP's `===` does, or `==` when not strict; use it where Laravel asks `in_array()` for the values it kept so far, as `unique()` with a key does. A `Map` or a `Set` finds most values, and only lists, records, other objects and integers past `2**53` that round to one number are compared one by one; an accepted date that changes later still equals itself, but another `Date` or a text may not be found equal to an accepted date that has changed since
  - `phpSortComparator(compare)` - deprecated, use `phpSortUsing`: it wraps a comparator for `Array.prototype.sort` so its answers are read as PHP's `usort()` reads them
  - `conditionableWhen(target, value, callback, defaultCallback)` and `conditionableUnless(…)` - apply `Conditionable::when` and `::unless` for a class that ports the trait
  - `InvalidArgumentException`, `UnexpectedValueException`, `ItemNotFoundException` and `MultipleItemsFoundException` - the exceptions Laravel's collections and `Arr` throw; throw each where Laravel throws it, so a caller can tell them apart with `instanceof`
- For better code coverage results, use full return statements with curly braces, even for single statements, no implicit returns:

```JavaScript
// bad
if (condition) doSomething();

// good
if (condition) {
  return doSomething();
}
```

- The Laravel helpers are mostly static methods on classes in PHP. In JS, these should be implemented as standalone functions in the corresponding package, e.g. `arr.ts` for the `Arr` package. The reason for this is for tree-shaking reasons, so that users can import only the functions they need without pulling in an entire class of functionality when they only need one or two functions.
  - This unfortunately cannot be avoided on the Stringable or Collection version in JavaScript because those do require a class to hold the state. But for the static helper functions, they should be standalone functions.
- When writing tests, look at the corresponding Laravel test files for inspiration, but do not copy them verbatim. Adapt them to JavaScript and the specific implementation in this monorepo.
- Source of truth of the Laravel implementation for each package are in the `packages/stubs/*` folders. The files are named after the corresponding Laravel class, e.g. `Arr.php` for the `Arr` package and the tests are in the corresponding file named `ArrTest.php`. Tests from the Laravel codebase can be used as the test to implement for the JS tests, but should not be copied verbatim. Especially when the Laravel tests use PHP-specific features or syntax, they should be adapted to JS.
  - When looking at the source stub like `Arr.php`, the methods are usually static methods on a class. In JS, these should be implemented as standalone functions in the corresponding package, e.g. `arr.ts`.
  - When looking at the source test stub like `ArrTest.php`, look for the methods in static format such as `Arr::set` to find the corresponding tests.
  - Use the stubs function list files to see which functions are implemented in each stub and their order.
    - The files are named like `Arr-Function-List.txt` for the `Arr.php` stub and are located in the `fn-lists` in the same folder root.
- Functions should be written in the same order as in the Laravel stub for easier reference.
- Functions should be defined with named exports, e.g. `export function functionName() {}` instead of `export const functionName = () => {}` for easier reference and consistency.
  - **Exception — `@tolki/data` only, and only for the helpers that forward to a delegate pair.** A `data*` helper that forwards to an `@tolki/arr` delegate and an `@tolki/obj` delegate is a `function dataXImpl(data, ...rest)` that returns `forwardData(arrX, objX, data, rest)`, plus `export const dataX = dataXImpl as unknown as Dispatched<typeof arrX, typeof objX>`. The whole value of the alias is its type, an intersection of the two delegates' types: TypeScript re-runs overload resolution against an intersection at every call site, so `data` inherits `arr`'s and `obj`'s return types automatically and never restates them. The declaration cannot carry that type, because `ReturnType<typeof f>` on an overloaded `f` resolves only its **last** overload, which would collapse every other row. The annotation goes on `dataXImpl`, and the data-only Vite transform in `scripts/build/alias-exports.ts` rewrites each alias to `export { dataXImpl as dataX }`, so the bundle ships the annotated declaration itself: through a `const` alias, Rolldown, webpack and Rspack keep every unused call. The 10 `data*` helpers that have no delegate pair are still `export function`, and **no other package may use the `export const` form for a function.**

## Docs

The documentation in `docs/features` contains detailed information about the project's architecture, components, and functionality. When adding or editing doc files, make sure to provide clear and concise explanations, avoid repeating what the code already self-explains, and focus on describing the purpose and behavior of the code while linking to the relevant source files as the source of truth.

The purpose of the `docs/features` directory is to provide AI agents a quick overview of the project's source code. But the code is the actual source of truth, and the documentation should not repeat what is already evident from the code itself.

Keep it extremely concise and focused on the key points with minimal elaboration. The source code is the ultimate reference for implementation details.

## Comments

This explains when to write comments in the code base and how to write comments.

### Mostly avoid comments

For the most part, comments can be avoided if the logic isn't complicated or the code is self explanatory. Only when the logic is non-obvious or requires additional context should comments be added.

### How to write comments

#### Comment length

**At most 3 lines, each at most 120 characters.** Prefer one line, or none.

Say _why_, then stop. Do not restate what the code does, narrate how a decision was
reached, or record how something was verified — that belongs in the commit message or
the PR. Only a genuinely non-obvious failure mode or an invisible-from-the-code
workaround earns more, and even then keep it tight.

This applies to every file type.

#### Comment Format

All functions and methods must have a super simple docblock comment that describes what the function does from an extremely high level overview. E.g. "Calculates the area of a rectangle."

When possible, the comment should just be what the Laravel Framework uses in its docblock since the functionality is intended to be exact same as the Laravel Framework.

It also needs to include parameter types for its parameters and its return type as shown below.

```TypeScript
/**
 * Description of the function.
 *
 * @param paramName - Description of the parameter.
 * @returns Description of the return value.
 */
function functionName<PossibleGeneric>(paramName: PossibleGeneric): ReturnType {
  /**
   * function implementation
   */
}
```

Cite Laravel's source by stub file and method, such as `Collection.php::random`, never by line number: a stub sync moves lines, not names. `scripts/__tests__/stub-citations.test.ts` checks that each cited method exists.

## Changesets

A changeset becomes the published changelog, so write it for someone who knows a little programming but not this code base.

- Start with a brief description of what changed: one or two sentences.
- If more is needed, add the highlights as short bullet points, one line each where possible.
- Put breaking changes first, each starting with **Breaking:**, and say what a user has to change.
- Name the functions and types a user can call or import. Leave out internal helpers and how the code changed: no deep dives, code walkthroughs, long examples or PHP internals.
- Keep it a flat list with no headings, because the changelog nests each entry inside a list item.
- Write one changeset file per package, named `<topic>-<package>.md` (e.g. `locale-spellings-num.md`), and describe only what changed in that package. A change that touches several packages gets one file for each.
- Only published packages get changesets. The private ones are in `.changeset/config.json`'s `ignore` list.
- `@tolki/utils` is an internal package so never bumps as a major release no matter if changes are breaking.

## Structure and description of packages

Look at the package-docs.md file at the root for more details on the long term this monorepo is going for.

Packages table layout:

| Directory           | Package Name      | Description                                               |
| ------------------- | ----------------- | --------------------------------------------------------- |
| packages/all        | @tolki/all        | Meta package that includes all other packages             |
| packages/arr        | @tolki/arr        | Array helpers                                             |
| packages/collection | @tolki/collection | Collection class and helpers                              |
| packages/data       | @tolki/data       | Helpers for working with arrays and objects               |
| packages/lang       | @tolki/lang       | Translation helpers                                       |
| packages/num        | @tolki/num        | Number helpers and formatting                             |
| packages/obj        | @tolki/obj        | Object helpers                                            |
| packages/path       | @tolki/path       | Path helpers for working with paths in objects and arrays |
| packages/str        | @tolki/str        | String helpers                                            |
| packages/support    | @tolki/support    | Laravel's global helpers (blank, filled, value, retry …)  |
| packages/types      | @tolki/types      | Type definitions and helpers                              |
| packages/utils      | @tolki/utils      | General utility functions                                 |

Folder and root files list and description of each package:

| Directory                    | Description                                                   |
| ---------------------------- | ------------------------------------------------------------- |
| packages/\*\*/**tests**      | Tests for the package                                         |
| packages/\*\*/dist           | Compiled output of the package                                |
| packages/\*\*/fn-lists       | Function lists extracted from stubs for reference             |
| packages/\*\*/src            | Source code for the package                                   |
| packages/\*\*/stubs          | Laravel PHP source used as source of truth for implementation |
| packages/\*\*/package.json   | Package configuration file                                    |
| packages/\*\*/vite.config.ts | Vite configuration file for building the package              |

More detailed description of the packages to be implemented:

### @tolki/all

- A meta package that includes all other packages as dependencies for easy installation

### @tolki/arr

- Array helpers
- Functions should be in the same order as in the Laravel `Arr` stub for easier reference
- We are not doing `isAssoc` or `isList` functions because in JS, arrays are always lists and there are not associative arrays. So these functions are not needed.
- use `@tolki/path` for path-based operations. Any function that works with paths to get, set, check or delete values in objects should use the path helpers from that package. If the function currently only works with objects, it should be adapted to work with arrays as well.
- use `@tolki/utils` for utility functions
- use `@tolki/types` for type definitions
- use `@tolki/obj` for any object-specific operations when an object contains objects

### @tolki/collection

- Collection class and helpers to work the same way as Laravel Collections. However, PHP has associative arrays and JS does not, so the Collection class should be able to handle both array-like collections (with numeric keys) and object-like collections (with string keys) but it should not try to mimic associative arrays exactly.
- Functions should be in the same order as in the Laravel `Collection.php` stub for easier reference
- The items a Collection holds are a list (`TValue[]`) or a record keyed by `TKey` (`Record<TKey, TValue>`, or `Partial<Record<TKey, TValue>>` once a method may have dropped keys). `TShape` says which (`"list"`, `"keyed"` or `"partial"`): `all()` and `toArray()` are typed by it, and every method declares the shape of the collection it returns.
- Keep public methods at the top of the class in the same order as in the Laravel stub for easier reference
- Use the `@tolki/data` package to handle operations that can work on both arrays and objects. This package will smartly call the appropriate helper from `@tolki/arr` or `@tolki/obj` as needed because the Collection class can hold either arrays or objects.
- Any functions that are public but there is no equivalent in the `@tolki/arr` or `@tolki/obj` packages should be implemented in those packages as well for consistency and reusability and then called from the Collection class. The `@tolki/data` package should also be updated to handle the new function for both arrays and objects. Then finally the Collection class can call the function from `@tolki/data` to handle both arrays and objects.
  - That applies to a method whose Laravel body calls `Arr::`. A method built on PHP's array functions (`array_merge`, `array_map`, `implode`, …) or on the collection's own methods stays in `Collection`, as `groupBy`, `countBy`, `merge`, `mergeRecursive`, `zip`, `multiply`, `sum`, `avg`, `median`, `percentage` and `implode` do.
- Private and protected methods should be at the bottom of the class
- Read the collection's own items as the Laravel method does, as a subclass may leave items out of its own `all()`: `visibleEntries()`, `visibleItems()` or `visibleValues()` where Laravel calls `$this->all()`, and `entriesInOrder()`, `orderedItems()` or `orderedValues()` where it reads `$this->items` or loops
- Another installed copy of this package is read through its public methods, and through `orderedEntries()` and `entriesInOrder()`, so these two names cannot change
- `Collection<TValue, TKey, TShape>`: `TValue` is **one item's** type, `TKey` its key, and `TShape` whether the backing is a list or keyed (`Collection<number>` holds numbers; `Collection<number[]>` holds arrays).
- Write each signature in the class's own generics, from Laravel's PHPDoc (`static<TKey, TMapValue>` becomes `Collection<TMapValue, TKey, …>`), because return types cannot be forwarded from `@tolki/data` through a class.
- Each method with a `@tolki/data` counterpart is pinned against it in the type tests where the two answers are the same type, and every Collection-returning method has an `expectShape` pin.
- A runtime test that must pass a deliberately wrong type calls through `Reflect.apply` instead of using `@ts-expect-error`.
- A JS-only extension is dropped where PHP rejects the call and a PHP-valid alternative exists; any other is kept, and its tests say why in a `// JS-only:` comment.
- Stubs
  - The main stub is `packages/collection/stubs/Collection.php` which contains the `Collection` class and its methods to implement in JS in `packages/collection/src/collection.ts`.
  - The other stubs in `packages/collection/stubs/` are helper classes used by the `Collection` class. The methods from these helper classes should be integrated into the `Collection` class as needed.
    - The helper stubs are:
      - Classes
        - `packages/collection/stubs/HigherOrderCollectionProxy.php` - the proxy behind `$collection->map->name`
      - Traits
        - `packages/collection/stubs/Conditionable.php` - trait for conditional methods
        - `packages/collection/stubs/EnumeratesValues.php` - trait for enumerating values
      - Interfaces
        - `packages/collection/stubs/CanBeEscapedWhenCastToString.php` - interface for escaping when cast to string
        - `packages/collection/stubs/Enumerable.php` - interface for enumerable collections
        - `packages/collection/stubs/Jsonable.php` - interface for json serialization toJson method
    - PHP itself defines `ArrayAccess`, `Countable`, `IteratorAggregate` and `JsonSerializable`, and `LazyCollection`, `Macroable` and `TransformsToResourceCollection` are not ported, so none of them has a stub here.
  - The test stub is `packages/collection/stubs/CollectionTest.php` which contains the tests for the `Collection` class and its methods from the Laravel codebase to use as inspiration for the JS tests.
  - `packages/collection/stubs/Common.php` holds the fixtures of `CollectionTest.php`.
- use `@tolki/data` for handling whether an operation is on an array or object and the functionality to run on that data structure
- use `@tolki/utils` for utility functions
- use `@tolki/types` for type definitions

### @tolki/data

- A set of helpers for working with arrays and objects, including `dataGet`, `dataSet`, `dataForget`, `dataHas`, `dataPluck`, `dataDot`, `dataUndot`
- All functions must be prefixed with `data` to avoid name collisions
- Functions should follow the same order as `arr.ts` and `obj.ts` for easier reference
- Use `@tolki/path` for path-based operations. Any function that works with paths to get, set, check or delete values in objects or arrays should use the path helpers from that package.
- use `@tolki/utils` for utility functions
- Each function should receive arrays or objects and then smartly call helpers from the `@tolki/arr` or `@tolki/obj` packages as needed
- use `@tolki/types` for type definitions
- Functions should be in the same order as arr.ts and obj.ts for easier reference
- Functions should be implemented like this to check data type and call the appropriate helper from `@tolki/arr` or `@tolki/obj`:
- No need to implement the following functions from Laravel's `Arr` class because they don't make sense in JS:
  - `accessible` - in JS, all objects are accessible
  - `array` - in JS, we have `Array.isArray()`
  - `wrap` - because `arrWrap` should be used directly if needed

```JavaScript
import { collapse as arrCollapse, wrap as arrWrap } from "@tolki/arr";
import { collapse as objCollapse } from "@tolki/obj";
import { isArray, isObject } from "@tolki/utils";

export function dataCollapse(data: unknown): unknown {
  if (isObject(data)) {
    return objCollapse(data);
  }

  return arrCollapse(arrWrap(data));
}
```

### @tolki/lang

- Ports Laravel's `Translator`, `MessageSelector` and the `__`, `trans` and `trans_choice` helpers
- Stubs: `Translator.php`, `MessageSelector.php` and `NamespacedItemResolver.php` are the source of truth; `TranslatorTest.php` and `MessageSelectorTest.php` are the tests to adapt
- The caller passes the lines, one object per locale: a top-level array or plain object is a group file, any other value a JSON line, and `ns::group` a package group. `Translator` loads nothing; `createLang` and the Vite plugin do the loading
- `MessageSelector` becomes the functions `choose` and `getPluralIndex`, in the stub's order; `Translator` stays a class because it holds the locale, the fallback and the lines
- `normalizeLocale` and `localeTag` live in `@tolki/utils` and are re-exported; `htmlLocale` reads the locale from `<html lang>`
- Entries (the main entry imports no framework, vite or `node:*` module; each framework entry imports only its own):
  - `@tolki/lang` - `Translator`, the helper functions, `createLang` and `bindLang`
  - `@tolki/lang/vite-laravel` - Vite plugin that runs `laravel-lang-export` and serves `virtual:tolki-lang`
  - `@tolki/lang/vue` - `createLang` as a Vue plugin, plus `useLang`
  - `@tolki/lang/react` - `createLang`, `LangProvider` and `useLang`
  - `@tolki/lang/svelte` - `createLang`, `setLang`, `getLang` and `langContext`
  - `@tolki/lang/client` - ambient types for `virtual:tolki-lang`
  - `vue`, `react`, `svelte` and `vite` are optional peers
- use `@tolki/str` for `Str::` calls, `@tolki/data`'s `dataGet` and `dataSet` for `Arr::get` and `Arr::set`, `@tolki/utils` for PHP rules
- Types live in `@tolki/types` (`lang.d.ts`), re-exported by `@tolki/lang`; only `TranslationHelpers`, `LangReader`, `Lang`, `LangRegister`, `LinesFromRegister` and `RegisteredLines` stay in the package, because they name the `Translator` class or are augmentation targets.

### @tolki/num

- Helpers for working with numbers and formatting
- Functions should be in the same order as in the Laravel `Number.php` stub for easier reference
- use `@tolki/types` for type definitions
- use `@tolki/utils` for utility functions
- Every locale reaches `Intl` through `intlLocale` from `src/locale`, which applies the `normalizeLocalesUsing` hook
  and throws Laravel's error for a locale the runtime has no data for. `ordinal()` formats through `src/ordinal`, a
  private port of ICU's ordinal rule sets.

### @tolki/obj

- Object helpers that mimic Laravel's Arr helpers but for objects
- Functions should be in the same order as in the Laravel `Arr` stub for easier reference
- We are not doing `isAssoc` or `isList` functions because in JS, arrays are always lists and there are not associative arrays. So these functions are not needed.
- use `@tolki/path` for path-based operations. Any function that works with paths to get, set, check or delete values in objects should use the path helpers from that package. If the function currently only works with arrays, it should be adapted to work with objects as well.
- use `@tolki/utils` for utility functions
- use `@tolki/types` for type definitions
- use `@tolki/arr` for any array-specific operations when an object contains arrays

### @tolki/path

- Path helpers for working with paths in objects and arrays
- Read an item's key with `itemReader(value)` (a callback or a path) or `itemPathReader(path)` (always a path), which follow `data_get()`; build a sort list's comparator with `sortSpecsComparator(specs, forceDescending)` and pass it to `phpSortUsing()`, which reads the bool or fraction that it can answer; `getNestedValue()` and `getObjectValue()` are for `get` and `has`, which follow `Arr::get()`
- Check a key that a caller gives with `writtenKey(key)` before a write under it, which gives an object's text and throws where `Arr::set()` throws; use `rejectIllegalKey(key)` where `Arr::add()` throws, and `rejectIllegalOffset(key)` where Laravel reads or writes the key as it is, as `Arr::prepend()`, `Arr::pull()` and `Arr::get()` do, which throws for an object with a text too
- Read the items of a collection that is given to a function or held inside other data the way Laravel does, as a subclass may leave items out of its own `all()`. The functions below keep the stored order, which `all()` loses for integer keys:
  - `enumerableItems(value)` where Laravel calls `all()`: the items a subclass shows
  - `storedItems(value)` where Laravel loops (`foreach`, `...$chunk`): the items it holds, hidden ones too
  - `walkedItems(value)` where Laravel loops over the data that the function itself is given: what `storedItems()` gives for a collection, and any other value as it is
  - ask with `isKeyedCollection(value)` before a function reads the `all()` of the data it is given, as another class may have an `all()` that has nothing to do with Laravel's, such as one that fetches rows
- `get` and `has` read a collection by its keys, as `Arr::exists()` asks its `has()`; ask with `isKeyedCollection(value)`, and never read the fields of its class
- Convert a value for `JSON.stringify()` with `encodeJson(value, convertsItself?, keys?)`, which writes a `Map` and a list with a missing index as `json_encode()` writes the PHP array that each one stands for. It walks lists, `Map`s, plain objects and, with `convertsItself`, the fields of objects without a method. Data that needs no change is returned as it is, and only what is around a change is copied:
  - it calls no method: `JSON.stringify()` asks each nested object, in its own order, so a replacer can leave one out. Never ask a nested object ahead of it, and never keep what one answered, because the answer may differ at the next call
  - with `convertsItself`, an object whose nearest method is `jsonSerialize()` (`usesJsonSerialize(value)`, then `jsonSerialized(value)` asks it) gets a stand-in, because `JSON.stringify()` asks for a `toJSON()` only: a `Proxy` that reads and changes the object itself, the same one throughout one result. It asks each time which method of the object is the nearest, as another method may assign or remove one. An override of `toJSON()` finds this stand-in, and never what the object is written as. It is not `===` the object, so compare the two by a field
  - a `jsonSerialize()` that gives the object itself leaves it to the `toJSON()` of the object, as `JSON.stringify()` would ask it next. The fields are written when there is none, or when it gives the object itself too
  - an object with a `toJSON()` of its own is JavaScript's: it and what it gives are left to `JSON.stringify()`. So is a collection of this copy while its `toJSON()` is the one of `Collection`, which converts what it holds: `convertsItself` gives true for it. A subclass with another `toJSON()` is an object like any other, written through the nearer of its two methods
  - a pass goes into each container once. The first one calls itself for each level, which is fast, and ends at a circle, at more than 1024 levels or at a getter that throws. The second one then runs in a loop, and refuses only data of more than 2^18 levels, as a getter that makes a new object at each read has no end
  - one result keeps one copy of a container, so that a circle through a stand-in ends in `JSON.stringify()` as one of plain data does. Read the container again before you give its former copy, and give it only while both have one class and hold the same entries, also in the second pass. Two results share nothing, so a change of one never shows in the other. What a result keeps is held in `WeakMap`s, so that one that is written many times does not grow
  - with `keys`, the keys of a replacer that is a list, no other key of an object is read. A listed one is read on the object itself, as `JSON.stringify()` reads it: an inherited one too, and a getter finds its private fields. An object that a getter gives is converted, but a text that it makes is its own. A copy holds nothing but these keys. All keys of a `Map` or of a list with a missing index tell whether it is a list, whose items are all written, before a record keeps the listed ones. Give `JSON.stringify()` the same keys
- `encodeJsonAnswer(given, source, convertsItself, isToJSON, keys?)` converts what the `jsonSerialize()` of an object gave, where `isToJSON` tells that its `toJSON()` is what asks; `withoutJsonMethods(given, keys?)` keeps what a `toJSON()` gave from being asked for its JSON again; `jsonArray(entries)` makes the list or the record that PHP writes, without converting the items
- Ask with `isNestedArray(items, item)` whether an item's items are walked, as `Arr::flatten()` and `Arr::collapse()` walk an array; `items` is what `enumerableItems(item)` gave, so `all()` is read once
- use `@tolki/types` for type definitions

### @tolki/str

- String helpers
- Functions should be in the same order as in the Laravel `Str.php` stub for easier reference
- use `@tolki/types` for type definitions
- use `@tolki/utils` for utility functions

### @tolki/support

- Ports the JavaScript-portable helpers of Laravel's `Support/helpers.php` and `Collections/helpers.php`
- Stubs: `SupportHelpers.php` and `CollectionsHelpers.php` are the source of truth, `SupportHelpersTest.php` the tests to adapt
- `src/helpers.ts` and `src/collections-helpers.ts` follow their stub's order; `with` is exported as `withValue`
- Truthiness is PHP's (`isPhpFalsy`); `value` is re-exported from `@tolki/utils`
- `src/timezone.ts` has the only public way to set the time zone that every package writes dates in: `useTimezone()`, `withTimezone()` and `defaultTimezone()`, which have no Laravel counterpart
- `@tolki/arr`, `@tolki/obj`, `@tolki/data`, `@tolki/collection`, `@tolki/str` and `@tolki/lang` list this package under `dependencies`, though no source file of theirs imports it: their answers depend on the zone, so an app that installs one of them must be able to set it. So this package never depends on one of these six
- use `@tolki/utils` for PHP rules and `@tolki/types` for type definitions

### @tolki/types

- Type definitions and helpers for working with Laravel-specific types

### @tolki/utils

- General utility functions that don't fit in other packages
- use `@tolki/types` for type definitions
- Only add a helper here when more than one package needs it. A helper used by a
  single package belongs in that package, and a helper that exists to implement a
  specific Laravel or PHP function belongs with that function.
- The source is split by concern so no single file grows unbounded. Add new
  helpers to the file that matches their concern, never to the barrel:
  - `src/guards.ts` - `is*` type guards
  - `src/cast.ts` - conversion and coercion helpers
  - `src/conditionable.ts` - Laravel's `Conditionable` trait bodies
  - `src/date-text.ts` - the text of a date and of any other object, and the zone dates are written in
  - `src/equality.ts` - comparison and equality helpers
  - `src/keys.ts` - object key helpers
  - `src/locale.ts` - locale spelling helpers
  - `src/php-sort.ts` - PHP's sort, and what `array_unique()` keeps by it
  - `src/range.ts` - numeric range helpers shared across packages
  - `src/string.ts` - string helpers shared across packages
  - `src/reflect.ts` - runtime type reflection helpers
  - `src/sorting.ts` - comparator helpers shared across packages
  - `src/utils.ts` - barrel that re-exports the files above, keeping the
    `@tolki/utils` and `@tolki/utils/utils` entry points unchanged
- Tests mirror the source layout: `__tests__/<module>.spec.ts` per source file
