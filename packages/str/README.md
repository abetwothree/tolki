<p align="center"><img src="https://raw.githubusercontent.com/abetwothree/tolki/refs/heads/master/docs/vitepress/public/tolki-logo-short.svg" width="50%" alt="Laravel Tolki JS Logo"></p>

# Tolki JS Str Package

This package provides string utility functions similar to Laravel's Str class facade.

## Documentation

The full documentation for the string utilities can be found at [https://tolki.abe.dev](https://tolki.abe.dev/strings/).

<!-- AUTO-GENERATED-DOCS:START -->

## String Utilities Installation

The [`@tolki/str`](https://www.npmjs.com/package/@tolki/str) package provides a variety of string manipulation utilities inspired by Laravel's Str class. You can install it via npm, yarn, or pnpm:

```bash [npm]
npm install @tolki/str
```

```bash [yarn]
yarn add @tolki/str
```

```bash [pnpm]
pnpm add @tolki/str
```

### Importing the Package

You can import individual functions or the whole package as a namespace. Both tree-shake the same way:

Importing individual functions:

```typescript
// Import individual functions
import { camel, chopEnd } from "@tolki/str";

// Example usage
const camelCaseString = camel("hello world"); // 'helloWorld'
const choppedString = chopEnd("HelloWorld", 5); // 'Hello'
```

Importing the package as a namespace:

```typescript
// Import the package as a namespace
import * as Str from "@tolki/str";

// Example usage
const camelCaseString = Str.camel("hello world"); // 'helloWorld'
const choppedString = Str.chopEnd("HelloWorld", 5); // 'Hello'
```

A namespace import that reads its members by name, such as `Str.camel(...)`, shakes exactly like named imports in Rollup, Rolldown (Vite 8), esbuild, webpack and Rspack: your bundle holds only the members you use. Passing the namespace object around, or reading a computed member such as `Str[name]`, keeps every function. See [Bundling and Tree-Shaking](https://tolki.abe.dev/tree-shaking.html#namespace-imports).

### Bundling

A helper call whose result nothing uses drops out of your bundle in Rollup, Rolldown (Vite 8), webpack and Rspack, because the helpers are marked as free of side effects. This holds for a call at the top level of a module too.

The exception is Vite 8 (Rolldown) and Rspack, where an unused top-level call to `uuid`, `uuid7`, `ulid`, `slug`, `ascii`, `markdown`, `inlineMarkdown`, `markDownRenderer`, `str`, `of`, `plural`, `singular`, `counted`, `isPlural`, `isSingular`, `pluralStudly`, `pluralPascal`, `matchCase` or `uncountable` drops the call but can keep the code of the package behind it (uuid, ulid, pluralize, markdown-it, transliteration). Writing `/* @__PURE__ */` before the call drops everything:

```typescript
export const id = /* @__PURE__ */ uuid();
```

esbuild doesn't follow the mark across files, so it needs the same comment on any helper call. [Bundling and Tree-Shaking](https://tolki.abe.dev/tree-shaking.html) covers every bundler.

The functions that set or clear a generator or the casing caches (`createRandomStringsUsing`, `createUuidsUsing`, `createUlidsUsing`, `freezeUuids`, `freezeUlids`, `flushCache`, `resetFactoryState` and the other `create*` helpers) change module state, and so does `inflector`, which registers the pluralizer's rules on the shared `pluralize` instance. A call to any of them is always kept.

## Tolki String Utilities List

### String Utilities List

These are the string utilities that can be used independently as single functions.

[after](#after) [afterLast](#afterlast) [apa](#apa) [ascii](#ascii) [before](#before) [beforeLast](#beforelast) [between](#between) [betweenFirst](#betweenfirst) [camel](#camel) [charAt](#charat) [chopEnd](#chopend) [chopStart](#chopstart) [contains](#contains) [containsAll](#containsall) [counted](#counted) [doesntContain](#doesntcontain) [deduplicate](#deduplicate) [doesntEndWith](#doesntendwith) [doesntStartWith](#doesntstartwith) [endsWith](#endswith) [excerpt](#excerpt) [finish](#finish) [fromBase64](#frombase64) [headline](#headline) [initials](#initials) [inlineMarkdown](#inlinemarkdown) [is](#is) [isAscii](#isascii) [isJson](#isjson) [isUrl](#isurl) [isUlid](#isulid) [isUuid](#isuuid) [kebab](#kebab) [lcfirst](#lcfirst) [length](#length) [limit](#limit) [lower](#lower) [markdown](#markdown) [mask](#mask) [match](#match) [matchAll](#matchall) [isMatch](#ismatch) [numbers](#numbers) [padBoth](#padboth) [padLeft](#padleft) [padRight](#padright) [pascal](#pascal) [pluralPascal](#pluralpascal) [password](#password) [plural](#plural) [pluralStudly](#pluralstudly) [position](#position) [random](#random) [remove](#remove) [repeat](#repeat) [replace](#replace) [replaceArray](#replacearray) [replaceFirst](#replacefirst) [replaceLast](#replacelast) [replaceMatches](#replacematches) [replaceStart](#replacestart) [replaceEnd](#replaceend) [reverse](#reverse) [singular](#singular) [slug](#slug) [snake](#snake) [squish](#squish) [start](#start) [startsWith](#startswith) [stripTags](#striptags) [studly](#studly) [substr](#substr) [substrCount](#substrcount) [substrReplace](#substrreplace) [swap](#swap) [take](#take) [title](#title) [toBase64](#tobase64) [transliterate](#transliterate) [trim](#trim) [ltrim](#ltrim) [rtrim](#rtrim) [ucfirst](#ucfirst) [ucsplit](#ucsplit) [ucwords](#ucwords) [upper](#upper) [ulid](#ulid) [unwrap](#unwrap) [uuid](#uuid) [uuid7](#uuid7) [wordCount](#wordcount) [wordWrap](#wordwrap) [words](#words) [wrap](#wrap) [str](#str) [of](#of)

### String Utilities Details

#### after

Return the remainder of a string after the first occurrence of a given value.

```javascript
import { after } from "@tolki/str";

const result = after("This is my name", "This is");

// result is " my name"
```

#### afterLast

Return the remainder of a string after the last occurrence of a given value.

```javascript
import { afterLast } from "@tolki/str";

const result = afterLast("App\Http\Controllers\Controller", "\\");

// result is "Controller"
```

#### apa

Convert the given string to [APA-style](https://apastyle.apa.org/style-grammar-guidelines/capitalization/title-case) title case.

```javascript
import { apa } from "@tolki/str";

const result = apa("Creating A Project");

// result is "Creating a Project"
```

#### ascii

Transliterate a UTF-8 value to ASCII.

Uses the [`transliteration`](https://www.npmjs.com/package/transliteration) package.

```javascript
import { ascii } from "@tolki/str";

const result = ascii("û");

// result is "u"
```

#### before

Get the portion of a string before the first occurrence of a given value.

```javascript
import { before } from "@tolki/str";

const result = before("This is my name", "my");

// result is "This is "
```

#### beforeLast

Get the portion of a string before the last occurrence of a given value.

```javascript
import { beforeLast } from "@tolki/str";

const result = beforeLast("This is my name", "is");

// result is "This "
```

#### between

Get the portion of a string between two given values.

```javascript
import { between } from "@tolki/str";

const result = between("This is my name", "This", "name");

// result is " is my "
```

#### betweenFirst

Get the smallest possible portion of a string between two given values.

```javascript
import { betweenFirst } from "@tolki/str";

const result = betweenFirst("[a] bc [d]", "[", "]");

// result is "a"
```

#### camel

Convert a value to camel case.

```javascript
import { camel } from "@tolki/str";

const result = camel("foo_bar");

// result is "fooBar"
```

#### charAt

Get the character at the specified index.

```javascript
import { charAt } from "@tolki/str";

const result = charAt("This is my name.", 6);

// result is "s"
```

#### chopStart

Remove the given string(s) if it exists at the start of the haystack.

```javascript
import { chopStart } from "@tolki/str";

const result = chopStart("https://laravel.com", "https://");

// result is "laravel.com"
```

You may also pass an array of string as the second argument:

```javascript
import { chopStart } from "@tolki/str";

const result = chopStart("http://laravel.com", ["https://", "http://"]);

// result is "laravel.com"
```

#### chopEnd

Remove the given string(s) if it exists at the end of the haystack.

```javascript
import { chopEnd } from "@tolki/str";

const result = chopEnd("app/Models/Photograph.php", ".php");

// result is "app/Models/Photograph"
```

You may also pass an array of string as the second argument:

```javascript
import { chopEnd } from "@tolki/str";

const result = chopEnd("laravel.com/index.php", ["/index.html", "/index.php"]);

// result is "laravel.com"
```

#### contains

Determine if a given string contains a given substring.

```javascript
import { contains } from "@tolki/str";

const result = contains("This is my name", "my");

// result is true
```

You may also pass an array of strings as the second argument:

```javascript
import { contains } from "@tolki/str";

const result = contains("This is my name", ["my", "foo"]);

// result is true
```

You may also disable case sensitivity by passing true as the third argument:

```javascript
import { contains } from "@tolki/str";

const result = contains("This is my name", "MY", true);

// result is true
```

#### containsAll

Determine if a given string contains all array values.

```javascript
import { containsAll } from "@tolki/str";

const result = containsAll("This is my name", ["my", "name"]);

// result is true
```

You may also disable case sensitivity by passing true as the second argument:

```javascript
import { containsAll } from "@tolki/str";

const result = containsAll("This is my name", ["MY", "NAME"], true);

// result is true
```

#### counted

Get the plural form of an English word with the count prepended.

```javascript
import { counted } from "@tolki/str";

const result = counted("order", 1);

// result is "1 order"

const result2 = counted("order", 1000);

// result2 is "1,000 orders"
```

You may also pass an array as the count, in which case its length is used:

```javascript
import { counted } from "@tolki/str";

const result = counted("order", ["a", "b"]);

// result is "2 orders"
```

#### doesntContain

Determine if a given string doesn't contain a given substring.

```javascript
import { doesntContain } from "@tolki/str";

const result = doesntContain("This is name", "my");

// result is true
```

You may also pass an array of strings as the second argument:

```javascript
import { doesntContain } from "@tolki/str";

const result = doesntContain("This is name", ["my", "framework"]);

// result is true
```

You may also disable case sensitivity by passing true as the third argument:

```javascript
import { doesntContain } from "@tolki/str";

const result = doesntContain("This is name", "MY", true);

// result is true
```

#### deduplicate

Replace consecutive instances of a given character with a single character in the given string.

```javascript
import { deduplicate } from "@tolki/str";

const result = deduplicate("The   Laravel   Framework");

// result is "The Laravel Framework"
```

You can specify which character to deduplicate as the second argument (defaults to space):

```javascript
import { deduplicate } from "@tolki/str";

const result = deduplicate("The---Laravel---Framework", "-");

// result is "The-Laravel-Framework"
```

You can also specify multiple characters to deduplicate by passing an array as the second argument:

```javascript
import { deduplicate } from "@tolki/str";

const result = deduplicate("The---Laravel   Framework", ["-", " "]);

// result is "The-Laravel Framework"
```

#### doesntEndWith

Determine if a given string doesn't end with a given substring.

```javascript
import { doesntEndWith } from "@tolki/str";

const result = doesntEndWith("This is my name", "dog");

// result is true
```

You may also pass an array of strings as the second argument. If the string ends with any of the substrings, the function will return false.

```javascript
import { doesntEndWith } from "@tolki/str";

const result = doesntEndWith("This is my name", ["this", "foo"]);

// result is true

const result2 = doesntEndWith("This is my name", ["name", "foo"]);

// result2 is false
```

#### doesntStartWith

Determine if a given string doesn't start with a given substring.

```javascript
import { doesntStartWith } from "@tolki/str";

const result = doesntStartWith("This is my name", "That");

// result is true
```

You may also pass an array of strings as the second argument. If the string starts with any of the substrings, the function will return false.

```javascript
import { doesntStartWith } from "@tolki/str";

const result = doesntStartWith("This is my name", ["this", "foo"]);

// result is true

const result2 = doesntStartWith("This is my name", ["name", "foo"]);

// result2 is true
```

#### endsWith

Determine if a given string ends with a given substring.

```javascript
import { endsWith } from "@tolki/str";

const result = endsWith("This is my name", "name");

// result is true
```

You may also pass an array of strings as the second argument to determine if the string ends with any of the substrings.

```javascript
import { endsWith } from "@tolki/str";

const result = endsWith("This is my name", ["name", "foo"]);

// result is true

const result2 = endsWith("This is my name", ["this", "foo"]);

// result2 is false
```

#### excerpt

Extracts an excerpt from text that matches the first instance of a phrase.

```javascript
import { excerpt } from "@tolki/str";

const result = excerpt("This is my name", "my", { radius: 3 });

// result is "...is my na..."
```

The radius option, which defaults to 100, allows you to define the number of characters that should appear on each side of the truncated string.

In addition, you may use the omission option to define the string that will be prepended and appended to the truncated string:

```javascript
import { excerpt } from "@tolki/str";

const result = excerpt("This is my name", "name", {
  radius: 3,
  omission: "(...) ",
});

// result is "(...) my name"
```

#### finish

Cap a string with a single instance of a given value.

```javascript
import { finish } from "@tolki/str";

const result = finish("this/string", "/");

// result is 'this/string/'

const result2 = finish("this/string/", "/");

// result2 is also 'this/string/'
```

#### fromBase64

Decode the given Base64 encoded string.

```javascript
import { fromBase64 } from "@tolki/str";

const result = fromBase64("TGFyYXZlbA==");

// result is 'Laravel'
```

#### headline

Convert the given string to proper case for each word.

```javascript
import { headline } from "@tolki/str";

const result = headline("steve_jobs");

// result is "Steve Jobs"

const result2 = headline("EmailNotificationSent");

// result2 is "Email Notification Sent"
```

#### initials

Get the "initials" representing each word in the provided string, optionally capitalizing.

```javascript
import { initials } from "@tolki/str";

const result = initials("taylor otwell");

// result is "to"

const result2 = initials("taylor otwell", true);

// result2 is "TO"
```

#### inlineMarkdown

Converts inline Markdown into HTML.

Uses the [`markdown-it`](https://www.npmjs.com/package/markdown-it) package.

```javascript
import { inlineMarkdown } from "@tolki/str";

const result = inlineMarkdown("This is **bold** and this is *italic*.");

// result is 'This is <strong>bold</strong> and this is <em>italic</em>.'
```

##### Inline Markdown Security

By default, the `inlineMarkdown` function disables raw HTML and unsafe links (e.g., `javascript:` URLs) to prevent XSS attacks. You can enable raw HTML by passing `{ html: true }` in the options.

```javascript
import { inlineMarkdown } from "@tolki/str";

const result = inlineMarkdown(
  "This is <strong>bold</strong> and this is <em>italic</em>.",
  { html: true },
);

// result is 'This is <strong>bold</strong> and this is <em>italic</em>.'
```

You can also enable unsafe links by passing `{ allowUnsafeLinks: true }` in the options.

```javascript
import { inlineMarkdown } from "@tolki/str";

const result = inlineMarkdown("[click me](javascript:alert(1))", {
  allowUnsafeLinks: true,
});

// result is '<a href="javascript:alert(1)">click me</a>'
```

#### is

Determine if a given string matches a given pattern.

```javascript
import { is } from "@tolki/str";

const result = is("foo*", "foobar");

// result is true

const result2 = is("baz*", "foobar");

// result2 is false
```

You can disable case sensitivity by passing true as the third argument:

```javascript
import { is } from "@tolki/str";

const result = is("*.jpg", "photo.JPG", true);

// result is true
```

#### isAscii

Determine if a given string is 7-bit ASCII.

```javascript
import { isAscii } from "@tolki/str";

const result = isAscii("Taylor");

// result is true

const result2 = isAscii("û");

// result2 is false
```

#### isJson

Determine if a given value is valid JSON.

```javascript
import { isJson } from "@tolki/str";

const result = isJson("[1,2,3]");

// result is true

const result2 = isJson('{"first": "John", "last": "Doe"}');

// result2 is true

const result3 = isJson('{first: "John", last: "Doe"}');

// result3 is false
```

#### isUrl

Determine if a given value is a valid URL.

```javascript
import { isUrl } from "@tolki/str";

const result = isUrl("https://example.com");

// result is true

const result2 = isUrl("tolki js");

// result2 is false
```

You may also specify an array of allowed protocols as the second argument:

```javascript
import { isUrl } from "@tolki/str";

const result = isUrl("https://example.com", ["https", "http"]);

// result is true

const result2 = isUrl("http://example.com", ["https"]);

// result2 is false
```

#### isUlid

Determine if a given value is a valid ULID.

```javascript
import { isUlid } from "@tolki/str";

const result = isUlid("01gd6r360bp37zj17nxb55yv40");

// result is true

const result2 = isUlid("tolkijs");

// result2 is false
```

#### isUuid

Determine if a given value is a valid UUID.

Uses the [`uuid`](https://www.npmjs.com/package/uuid) package.

```javascript
import { isUuid } from "@tolki/str";

const result = isUuid("a0a2a2d2-0b87-4a18-83f2-2529882be2de");

// result is true

const result2 = isUuid("tolkijs");

// result2 is false
```

You may also validate that the given UUID matches a UUID specification by version (1, 3, 4, 5, 6, 7, or 8):

```javascript
import { isUuid } from "@tolki/str";

const result = isUuid("a0a2a2d2-0b87-4a18-83f2-2529882be2de", 4);

// result is true

const result2 = isUuid("a0a2a2d2-0b87-4a18-83f2-2529882be2de", 5);

// result2 is false
```

#### kebab

Convert a string to kebab case.

```javascript
import { kebab } from "@tolki/str";

const result = kebab("fooBar");

// result is "foo-bar"
```

#### lcfirst

Make a string's first character lowercase.

```javascript
import { lcfirst } from "@tolki/str";

const result = lcfirst("Foo Bar");

// result is "foo Bar"
```

#### length

Return the length of the given string.

```javascript
import { length } from "@tolki/str";

const result = length("Tolki JS");

// result is 8
```

Characters are Unicode code points, as PHP's `mb_strlen` counts them, so an emoji counts as one.

#### limit

Limit the number of characters in a string.

```javascript
import { limit } from "@tolki/str";

const result = limit("The quick brown fox jumps over the lazy dog", 20);

// result is "The quick brown fox..."
```

The limit is a display width, as in Laravel: wide characters such as emoji and Chinese, Japanese or Korean characters count as two, so `limit("😀😀😀", 4)` gives `"😀😀..."`. A negative limit past the string's full width throws, as it does in PHP.

You may pass a third argument to specify the string to append to the truncated string (defaults to an ellipsis):

```javascript
import { limit } from "@tolki/str";

const result = limit(
  "The quick brown fox jumps over the lazy dog",
  20,
  " (...)",
);

// result is "The quick brown fox (...)"
```

You may also pass a fourth argument to indicate whether to avoid cutting off words (defaults to false):

```javascript
import { limit } from "@tolki/str";

const result = limit(
  "The quick brown fox jumps over the lazy dog",
  12,
  "...",
  true,
);

// result is "The quick..."
```

#### lower

Convert the given string to lower-case.

```javascript
import { lower } from "@tolki/str";

const result = lower("LARAVEL");

// result is "laravel"
```

#### markdown

Converts GitHub flavored Markdown into HTML.

Uses the [`markdown-it`](https://www.npmjs.com/package/markdown-it) package.

```javascript
import { markdown } from "@tolki/str";

const result = markdown("# Laravel");

// result is "<h1>Laravel</h1>"
```

##### Markdown Security

By default, the `markdown` function disables raw HTML and unsafe links (e.g., `javascript:` URLs) to prevent XSS attacks. You can enable raw HTML by passing `{ html: true }` in the options.

```javascript
import { markdown } from "@tolki/str";

const result = markdown(
  "This is <strong>bold</strong> and this is <em>italic</em>.",
  { html: true },
);

// result is '<p>This is <strong>bold</strong> and this is <em>italic</em>.</p>'
```

You can also enable unsafe links by passing `{ allowUnsafeLinks: true }` in the options.

```javascript
import { markdown } from "@tolki/str";

const result = markdown("[click me](javascript:alert(1))", {
  allowUnsafeLinks: true,
});

// result is '<p><a href="javascript:alert(1)">click me</a></p>'
```

#### mask

Masks a portion of a string with a repeated character.

```javascript
import { mask } from "@tolki/str";

const result = mask("taylor@example.com", "*", 3);

// result is "tay***************"
```

If needed, you may provide a negative value for the third argument, which instructs the function to begin masking from the end of the string. A fourth argument may also be provided to specify the number of masked characters.

```javascript
import { mask } from "@tolki/str";

const result = mask("taylor@example.com", "*", -15, 3);

// result is "tay***@example.com"
```

#### match

Get the string matching the given pattern.

```javascript
import { match } from "@tolki/str";

const result = match("/bar/", "foo bar");

// result is "bar"

const result2 = match("/foo (.*)/", "foo bar");

// result2 is "bar"
```

#### matchAll

Get the string(s) matching the given pattern.

```javascript
import { matchAll } from "@tolki/str";

const result = matchAll("/bar/", "bar foo bar");

// result is ["bar", "bar"]
```

If no matches are found, an empty array will be returned.

#### isMatch

Determine if a given string matches a given pattern.

```javascript
import { isMatch } from "@tolki/str";

const result = isMatch("/foo (.*)/", "foo bar");

// result is true

const result2 = isMatch("/foo (.*)/", "laravel");

// result2 is false
```

#### orderedUuid

This function is purposely not implemented. Use the `uuid7()` function instead to generate a UUIDv7, which is a time-ordered UUID.

See more details on this [StackOverflow discussion](https://stackoverflow.com/a/79196945).

#### numbers

Remove all non-numeric characters from a string.

```javascript
import { numbers } from "@tolki/str";

const result = numbers("(555) 123-4567");

// result is "5551234567"

const result2 = numbers("L4r4v3l!");

// result2 is "443"

const result3 = numbers(["(555) 123-4567", "L4r4v3l!"]);

// result3 is ["5551234567", "443"]
```

#### padBoth

Pad both sides of a string with another string to a certain length.

```javascript
import { padBoth } from "@tolki/str";

const result = padBoth("James", 10, "_");

// result is "__James___"

const result2 = padBoth("James", 10);

// result2 is "  James   "
```

The length counts characters, so an emoji counts as one. An empty pad string throws when the value needs padding, as it does in PHP.

#### padLeft

Pad the left side of a string with another string to a certain length.

```javascript
import { padLeft } from "@tolki/str";

const result = padLeft("James", 10, "-=");

// result is "-=-=-James"

const result2 = padLeft("James", 10);

// result2 is "     James"
```

The length counts characters, so an emoji counts as one. An empty pad string throws when the value needs padding, as it does in PHP.

#### padRight

Pad the right side of a string with another string to a certain length.

```javascript
import { padRight } from "@tolki/str";

const result = padRight("James", 10, "-");

// result is "James-----"

const result2 = padRight("James", 10);

// result2 is "James     "
```

The length counts characters, so an emoji counts as one. An empty pad string throws when the value needs padding, as it does in PHP.

#### pascal

Convert a value to Pascal case.

```javascript
import { pascal } from "@tolki/str";

const result = pascal("hello world");

// result is "HelloWorld"
```

#### pluralPascal

Pluralize the last word of an English, Pascal caps case string.

```javascript
import { pluralPascal } from "@tolki/str";

const result = pluralPascal("HelloWorld");

// result is "HelloWorlds"
```

#### password

`password`, `random`, `ulid`, `uuid`, and `uuid7` (along with their `createXUsing`/`createXNormally` testing helpers) generate a new value on every call, so a live playground would just show a different, unverifiable result each time you touch it — there's no live example for these.

Generate a random, secure password. It is 32 characters long by default and mixes letters, numbers and symbols; the other arguments turn letters, numbers, symbols and spaces on or off.

```javascript
import { password } from "@tolki/str";

const result = password();

// result is a random, secure password

const pin = password(6, false, true, false, false);

// pin is six random digits
```

The password includes at least one character from each set you turn on, if it is long enough to hold one of each. Turning every set off throws an `Error`.

#### plural

Get the plural form of an English word.

```javascript
import { plural } from "@tolki/str";

const result = plural("car");

// result is "cars"

const result2 = plural("child");

// result2 is "children"
```

You may provide a second argument to specify the count. If the count is 1, the singular form will be returned.

```javascript
import { plural } from "@tolki/str";

const result = plural("child", 2);

// result is "children"

const result2 = plural("child", 1);

// result2 is "child"
```

You pass a third argument to prepend the count to the resulting string.

```javascript
import { plural } from "@tolki/str";

const result = plural("car", 1000, true);

// result is "1,000 cars"
```

#### pluralStudly

Pluralize the last word of an English, studly caps case string.

```javascript
import { pluralStudly } from "@tolki/str";

const result = pluralStudly("VerifiedHuman");

// result is "VerifiedHumans"

const result2 = pluralStudly("UserFeedback");

// result2 is "UserFeedback"
```

#### position

Find the multi-byte safe position of the first occurrence of a given substring in a string.

```javascript
import { position } from "@tolki/str";

const result = position("Hello, World!", "Hello");

// result is 0

const result2 = position("Hello, World!", "W");

// result2 is 7
```

Positions count characters, so an emoji counts as one. An empty needle returns the offset, and an offset outside the string throws, as in PHP.

#### random

Generate a more truly "random" alpha-numeric string.

```javascript
import { random } from "@tolki/str";

const result = random(40);

// result is a random 40-character alpha-numeric string
```

During testing, you can use the `createRandomStringsUsing` function to provide a custom random string generator for predictable results.

```javascript
import { createRandomStringsUsing, random } from "@tolki/str";

createRandomStringsUsing((length) => "A".repeat(length));

const result = random(5);

// result is "AAAAA"
```

You can reset to the default random string generator by calling the `createRandomStringsNormally` function.

```javascript
import {
  createRandomStringsUsing,
  createRandomStringsNormally,
  random,
} from "@tolki/str";

createRandomStringsUsing((length) => "A".repeat(length));

const result = random(5);

// result is "AAAAA"

createRandomStringsNormally();

const result2 = random(5);

// result is a random 5-character alpha-numeric string
```

#### remove

Remove any occurrence of the given string in the subject.

```javascript
import { remove } from "@tolki/str";

const result = remove("e", "Peter Piper picked a peck of pickled peppers.");

// result is "Ptr Pipr pickd a pck of pickld ppprs."
```

You can pass false as the third argument to disable case sensitivity:

```javascript
import { remove } from "@tolki/str";

const result = remove(
  "e",
  "Peter Piper picked a peck of pickled peppers.",
  false,
);

// result is "Ptr Pipr pickd a pck of pickld ppprs."
```

The subject can also be a list, an object or a `Map` of strings, and the result keeps its shape and keys. A collection gives back what its `all()` holds, and any other iterable gives a list:

```javascript
import { remove } from "@tolki/str";

const result = remove("o", { first: "Foo", last: "Boo" });

// result is { first: "F", last: "B" }
```

#### repeat

Repeat the given string.

```javascript
import { repeat } from "@tolki/str";

const result = repeat("a", 5);

// result is "aaaaa"
```

#### replace

Replace the given value in the given string.

```javascript
import { replace } from "@tolki/str";

const result = replace("11.x", "12.x", "Laravel 11.x");

// result is "Laravel 12.x"
```

The replace function also accepts a fourth argument to disable case sensitivity:

```javascript
import { replace } from "@tolki/str";

const result = replace(
  "php",
  "Laravel",
  "PHP Framework for Web Artisans",
  false,
);

// result is "Laravel Framework for Web Artisans"
```

The subject can also be a list, an object or a `Map` of strings, and the result keeps its shape and keys. A collection gives back what its `all()` holds, and any other iterable gives a list:

```javascript
import { replace } from "@tolki/str";

const result = replace("o", "0", { first: "Foo", last: "Boo" });

// result is { first: "F00", last: "B00" }
```

#### replaceArray

Replace a given value in the string sequentially with an array.

```javascript
import { replaceArray } from "@tolki/str";

const result = replaceArray(
  "?",
  ["8:30", "9:00"],
  "The event will take place between ? and ?",
);

// result is "The event will take place between 8:30 and 9:00"
```

#### replaceFirst

Replace the first occurrence of a given value in the string.

```javascript
import { replaceFirst } from "@tolki/str";

const result = replaceFirst(
  "the",
  "a",
  "the quick brown fox jumps over the lazy dog",
);

// result is "a quick brown fox jumps over the lazy dog"
```

#### replaceLast

Replace the last occurrence of a given value in the string.

```javascript
import { replaceLast } from "@tolki/str";

const result = replaceLast(
  "the",
  "a",
  "the quick brown fox jumps over the lazy dog",
);

// result is "the quick brown fox jumps over a lazy dog"
```

#### replaceMatches

Replace the patterns matching the given regular expression.

```javascript
import { replaceMatches } from "@tolki/str";

const result = replaceMatches(/[^A-Za-z0-9]+/g, "", "(+1) 501-555-1000");

// result is "15015551000"
```

The `replaceMatches` function also accepts a closure as the second argument, allowing you to perform the replacement logic within the closure and return the replaced value.

```javascript
import { replaceMatches } from "@tolki/str";

const result = replaceMatches(
  /\d+/g,
  (matches) => `number ${matches[0]}`,
  "My numbers are 123 and 456.",
);

// result is "My numbers are number 123 and number 456."
```

The closure gets the whole match, then the text of each group. A group that took no part in the match is `""`, and such groups at the end are left out. <!-- docs/php-parity/Str/replaceMatches.json, "callback-group-missing-in-the-middle", "callback-group-missing-at-the-end" -->

```javascript
import { replaceMatches } from "@tolki/str";

replaceMatches(/(a)(b)?(c)/g, (matches) => JSON.stringify(matches), "ac");
// => '["ac","a","","c"]'

replaceMatches(/(a)(b)?/g, (matches) => JSON.stringify(matches), "a");
// => '["a","a"]'
```

In a replacement string, `$0` stands for the whole match and `$1` for its first group. `\1` and `${1}` mean the same as `$1`; use `${1}` when a digit follows. To write one of them as it is, put a backslash before it. Two backslashes give one. <!-- docs/php-parity/Str/replaceMatches.json, "two-groups", "every-spelling", "escaped-dollar", "escaped-backslash" -->

```javascript
import { replaceMatches } from "@tolki/str";

replaceMatches(/(\w+) (\w+)/g, "$2 $1", "Hello World");
// => "World Hello"

replaceMatches(/\d+/g, "<$0>", "Order 12");
// => "Order <12>"

replaceMatches(/(\d)/g, "${1}0", "4 and 5");
// => "40 and 50"

// A JavaScript string needs two backslashes to hold one.
replaceMatches(/(\d+)/g, "\\1 is \\$1", "7");
// => "7 is $1"
```

Pass a list of patterns to apply them one after the other. A list of replacements holds one text for each pattern, and a pattern without its own text is replaced by nothing. A string serves every pattern. <!-- docs/php-parity/Str/replaceMatches.json, "list-with-two-texts", "string-for-every-pattern" -->

```javascript
import { replaceMatches } from "@tolki/str";

replaceMatches([/a/g, /b/g, /c/g], ["X", "Y"], "abc");
// => "XY"

replaceMatches([/a/g, /b/g, /c/g], "X", "abc");
// => "XXX"
```

The subject can also be a list, an object or a `Map` of strings, and the result keeps its shape and keys. <!-- docs/php-parity/Str/replaceMatches.json, "list-subject", "keyed-subject" -->

```javascript
import { replaceMatches } from "@tolki/str";

replaceMatches(/o/g, "0", { first: "Foo", last: "Boo" });
// => { first: "F00", last: "B00" }
```

A `Map` from another frame, such as an iframe, is not read as one: `replaceMatches()`, `replace()` and `remove()` give a list for it and read each entry as the text `Array`. Copy it first, with `new Map(other)`.

These results differ from Laravel's:

- A pattern follows JavaScript's regular expressions, not PCRE's. A possessive quantifier such as `++` gives `null` ([#183](https://github.com/abetwothree/tolki/issues/183)). `$` does not match before a final line break. A flag that JavaScript does not have, such as `x`, is ignored. Only `/` delimits a string pattern, so `#a#` is plain text. <!-- docs/php-parity/Str/replaceMatches.json, "lazy-empty-matches", "end-before-a-final-line-break", "extended-flag", "other-delimiter", "possessive-quantifier" -->
- A closure finds a named group, such as `(?<word>a)`, under its number only. Laravel adds it under its name too. <!-- docs/php-parity/Str/replaceMatches.json, "callback-named-group" -->
- A group inside a repeat, such as `(?:(a)|b)+`, gives no text when the last round of the repeat did not use it. Laravel gives the text it matched in an earlier round. <!-- docs/php-parity/Str/replaceMatches.json, "repeated-group-keeps-its-text" -->
- One pattern with a list of replacements uses the first text. Laravel throws a `TypeError`. <!-- docs/php-parity/Str/replaceMatches.json, "one-pattern-with-a-list" -->
- A collection gives back what its `all()` holds, and any other iterable gives a list, with each text changed. Laravel changes the JSON text of a collection, and throws a `TypeError` for an iterator. <!-- docs/php-parity/Str/replaceMatches.json, "collection-subject", "iterator-subject" -->
- A pattern that is not a valid regular expression gives `null`, also for a list or an object of texts. Laravel gives `[]` for those after a PHP warning, which a full Laravel app turns into an exception. <!-- docs/php-parity/Str/replaceMatches.json, "string-subject-with-a-broken-pattern", "list-subject-with-a-broken-pattern", "keyed-subject-with-a-broken-pattern", "handleError-warning" -->

```javascript
import { replaceMatches } from "@tolki/str";

replaceMatches(/(?<word>a)/g, (matches) => `[${matches[1]}]`, "a");
// => "[a]"

replaceMatches(/(?:(a)|b)+/g, "[$1]", "ab");
// => "[]"

replaceMatches(/a/g, ["X"], "abc");
// => "Xbc"

replaceMatches("/(/", "X", ["a", "b"]);
// => null
```

TypeScript refuses the values below as the replacement. They matter in plain JavaScript and for data without types:

- A class is written as its source code. Laravel writes the name of the class. To write the name, pass it as a string. <!-- docs/php-parity/Str/replaceMatches.json, "replaceMatches-class-name" -->
- A `Date`, or an instance without a `toString()`, throws an `Error`. Laravel throws a `TypeError`. <!-- docs/php-parity/Str/replaceMatches.json, "object-replacement" -->

```javascript
import { replaceMatches } from "@tolki/str";

class Panel {}

replaceMatches(/a/g, Panel, "a") === String(Panel);
// => true

replaceMatches(/a/g, new Date(0), "a");
// => throws Error
```

#### replaceStart

Replace the first occurrence of the given value if it appears at the start of the string.

```javascript
import { replaceStart } from "@tolki/str";

const result = replaceStart("Hello", "Laravel", "Hello World");

// result is "Laravel World"

const result2 = replaceStart("World", "Laravel", "Hello World");

// result2 is "Hello World"
```

#### replaceEnd

Replace the last occurrence of a given value if it appears at the end of the string.

```javascript
import { replaceEnd } from "@tolki/str";

const result = replaceEnd("World", "Laravel", "Hello World");

// result is "Hello Laravel"

const result2 = replaceEnd("Hello", "Laravel", "Hello World");

// result2 is "Hello World"
```

#### reverse

Reverse the given string.

```javascript
import { reverse } from "@tolki/str";

const result = reverse("Hello World");

// result is "dlroW olleH"
```

#### singular

Get the singular form of an English word.

Uses the [`pluralize`](https://www.npmjs.com/package/pluralize) package.

```javascript
import { singular } from "@tolki/str";

const result = singular("cars");

// result is "car"

const result2 = singular("children");

// result2 is "child"
```

#### slug

Generate a URL-friendly "slug" from a given string.

```javascript
import { slug } from "@tolki/str";

const result = slug("Laravel 5 Framework", "-");

// result is "laravel-5-framework"
```

#### snake

Convert a string to snake case.

```javascript
import { snake } from "@tolki/str";

const result = snake("fooBar");

// result is "foo_bar"

const result2 = snake("fooBar", "-");

// result2 is "foo-bar"
```

#### squish

Remove all "extra" blank space from the given string.

```javascript
import { squish } from "@tolki/str";

const result = squish("    laravel    framework    ");

// result is "laravel framework"
```

#### start

Begin a string with a single instance of a given value.

```javascript
import { start } from "@tolki/str";

const result = start("this/string", "/");

// result is "/this/string"

const result2 = start("/this/string", "/");

// result2 is also '/this/string'
```

#### startsWith

Determine if a given string starts with a given substring.

```javascript
import { startsWith } from "@tolki/str";

const result = startsWith("This is my name", "This");

// result is true
```

The second argument may also be an array of strings to check against. If the string starts with any of the substrings, the function will return true.

```javascript
import { startsWith } from "@tolki/str";

const result = startsWith("This is my name", ["This", "That", "There"]);

// result is true
```

#### stripTags

Strip HTML tags from a string.

```javascript
import { stripTags } from "@tolki/str";

const result = stripTags("<p>Hello <strong>World</strong></p>");

// result is "Hello World"
```

#### studly

Convert a value to studly caps case.

```javascript
import { studly } from "@tolki/str";

const result = studly("foo_bar");

// result is "FooBar"
```

#### substr

Returns the portion of the string specified by the start and length parameters.

```javascript
import { substr } from "@tolki/str";

const result = substr("The Laravel Framework", 4, 7);

// result is "Laravel"
```

#### substrCount

Returns the number of substring occurrences.

```javascript
import { substrCount } from "@tolki/str";

const result = substrCount(
  "If you like ice cream, you will like snow cones.",
  "like",
);

// result is 2
```

Offsets and lengths count characters, so an emoji counts as one. An empty needle throws, as it does in PHP. <!-- docs/php-parity/Str/substrCount.json, "substrCount-laravel-multibyte", "substrCount-empty-needle" -->

#### substrReplace

Replace text within a portion of a string.

```javascript
import { substrReplace } from "@tolki/str";

const result = substrReplace("1300", ":", 2);

// result is "13:"

const result2 = substrReplace("1300", ":", 2, 0);

// result2 is "13:00"
```

You may also pass an array or plain object of strings as the first argument to replace text in each of them at once, keeping the keys intact:

```javascript
const results = substrReplace(["INV-1234", "INV-5678"], "****", 4, 4);

// results is ["INV-****", "INV-****"]
```

The `replace`, `offset`, and `length` arguments may each be given as an array to apply a different value to each string by position. When the first argument is a single string, an array of replacements uses only the first replacement, and an array `offset` or `length` throws a `TypeError`.

#### swap

Swap multiple keywords in a string with other keywords.

```javascript
import { swap } from "@tolki/str";

const result = swap(
  {
    Tacos: "Burritos",
    great: "fantastic",
  },
  "Tacos are great!",
);

// result is "Burritos are fantastic!"
```

#### take

Take the first or last {$limit} characters of a string.

```javascript
import { take } from "@tolki/str";

const result = take("Build something amazing!", 5);

// result is "Build"

const result2 = take("Build something amazing!", -5);

// result2 is "zing!"
```

#### title

Convert the given string to proper case.

```javascript
import { title } from "@tolki/str";

const result = title("a nice title uses the correct case");

// result is "A Nice Title Uses The Correct Case"
```

#### toBase64

Convert the given string to Base64 encoding.

```javascript
import { toBase64 } from "@tolki/str";

const result = toBase64("Laravel");

// result is "TGFyYXZlbA=="
```

#### trans

This function is purposely not implemented. Laravel's `Str::trans` resolves translation keys through the framework's localization system, which has no equivalent in this library. Use a JavaScript i18n library (such as [i18next](https://www.i18next.com/) or [FormatJS](https://formatjs.github.io/)) to translate strings instead.

#### transliterate

Transliterate a string to its closest ASCII representation.

Uses the [`any-ascii`](https://www.npmjs.com/package/any-ascii) package.

```javascript
import { transliterate } from "@tolki/str";

const result = transliterate("Æneid");

// result is "Aeneid"

const result2 = transliterate("ⓣⓔⓢⓣ@ⓛⓐⓡⓐⓥⓔⓛ.ⓒⓞⓜ");

// result2 is "test@laravel.com"
```

#### trim

Remove all whitespace from both ends of a string.

```javascript
import { trim } from "@tolki/str";

const result = trim(" foo bar ");

// result is "foo bar"
```

To trim other characters instead of whitespace, pass them as a second argument. `ltrim` and `rtrim` take it too. An empty string trims nothing, not even whitespace:

```javascript
import { trim } from "@tolki/str";

const result = trim("-foo  bar_", "-_");

// result is "foo  bar"

const result2 = trim(" foo bar ", "");

// result2 is " foo bar "
```

#### ltrim

Remove all whitespace from the beginning of a string.

```javascript
import { ltrim } from "@tolki/str";

const result = ltrim("  foo bar  ");

// result is "foo bar  "
```

#### rtrim

Remove all whitespace from the end of a string.

```javascript
import { rtrim } from "@tolki/str";

const result = rtrim("  foo bar  ");

// result is "  foo bar"
```

#### ucfirst

Make a string's first character uppercase.

```javascript
import { ucfirst } from "@tolki/str";

const result = ucfirst("foo bar");

// result is "Foo bar"
```

#### ucsplit

Split a string into pieces by uppercase characters.

```javascript
import { ucsplit } from "@tolki/str";

const result = ucsplit("FooBar");

// result is ["Foo", "Bar"]
```

#### ucwords

Uppercase the first letter of each word in a string.

```javascript
import { ucwords } from "@tolki/str";

const result = ucwords("laravel framework");

// result is "Laravel Framework"
```

#### upper

Convert the given string to upper-case.

```javascript
import { upper } from "@tolki/str";

const result = upper("laravel");

// result is "LARAVEL"
```

#### ulid

Generate a ULID (Universally Unique Lexicographically Sortable Identifier).

Uses the [`ulid`](https://www.npmjs.com/package/ulid) package.

```javascript
import { ulid } from "@tolki/str";

const result = ulid();

// result is "01F8MECHZX2D7J8F8C8D4B8F8C"
```

During testing, you can use the `createUlidsUsing` function to provide a custom ULID generator for predictable results.

```javascript
import { createUlidsUsing, ulid } from "@tolki/str";

createUlidsUsing(() => "custom-ulid");

const result = ulid();

// result is "custom-ulid"
```

You can reset to the default ULID generator by calling the `createUlidsNormally` function.

```javascript
import { createUlidsUsing, createUlidsNormally, ulid } from "@tolki/str";

createUlidsUsing(() => "custom-ulid");

const result = ulid();

// result is "custom-ulid"

createUlidsNormally();

const result2 = ulid();

// result is a randomly generated ULID
```

#### unwrap

Unwrap the string with the given strings.

```javascript
import { unwrap } from "@tolki/str";

const result = unwrap("-Laravel-", "-");

// result is "Laravel"

const result2 = unwrap('{framework: "Laravel"}', "{", "}");

// result2 is 'framework: "Laravel"'
```

#### uuid

Generate a UUID (version 4).

Uses the [`uuid`](https://www.npmjs.com/package/uuid) package.

```javascript
import { uuid } from "@tolki/str";

const result = uuid();

// result is a randomly generated UUID (version 4)
```

During testing, you can use the `createUuidsUsing` function to provide a custom UUID generator for predictable results.

```javascript
import { createUuidsUsing, uuid } from "@tolki/str";

createUuidsUsing(() => "custom-uuid");

const result = uuid();

// result is "custom-uuid"
```

You can reset to the default UUID generator by calling the `createUuidsNormally` function.

```javascript
import { createUuidsUsing, createUuidsNormally, uuid } from "@tolki/str";

createUuidsUsing(() => "custom-uuid");

const result = uuid();

// result is "custom-uuid"

createUuidsNormally();

const result2 = uuid();

// result is a randomly generated UUID
```

#### uuid7

Generate a UUID (version 7).

Uses the [`uuid`](https://www.npmjs.com/package/uuid) package.

```javascript
import { uuid7 } from "@tolki/str";

const result = uuid7();

// result is a randomly generated UUID (version 7)
```

The `uuid7()` function also uses the `createUuidsUsing` and `createUuidsNormally` functions for testing purposes, as described in the `uuid` function above.

#### wordCount

Get the number of words a string contains.

```javascript
import { wordCount } from "@tolki/str";

const result = wordCount("Hello, world!");

// result is 2
```

#### wordWrap

Wrap a string to a given number of characters.

The width is counted in characters rather than in UTF-16 code units, so
characters outside the Basic Multilingual Plane such as emoji each count as a
single character.

```javascript
import { wordWrap } from "@tolki/str";

const result = wordWrap(
  "The quick brown fox jumped over the lazy dog.",
  20,
  "<br />\n",
);

// result is:
/*
The quick brown fox<br />
jumped over the lazy<br />
dog.
*/

const result2 = wordWrap("😀😀😀😀", 2, "\n", true);

// result2 is "😀😀\n😀😀"
```

' },
{ name: 'cutLongWords', type: 'boolean', default: false },
]"
/>

#### words

Limit the number of words in a string.

```javascript
import { words } from "@tolki/str";

const result = words("Perfectly balanced, as all things should be.", 3, " >>>");

// result is "Perfectly balanced, as >>>"
```

#### wrap

Wrap the string with the given strings.

```javascript
import { wrap } from "@tolki/str";

const result = wrap("Laravel", '"');

// result is '"Laravel"'

const result2 = wrap("is", "This ", " Laravel!");

// result2 is 'This is Laravel!'
```

#### str

Using the `str` or `of` functions is discouraged for frontend projects because it will import the entire `Stringable` class, all of its methods, and all 3rd party dependencies into your final bundle, which may significantly increase its size.

For frontend projects, it is recommended to use the individual string functions instead for better tree-shaking and smaller bundle sizes. In Rolldown and Rspack, even an unused top-level `str(...)` or `of(...)` call can leave the class behind unless the call is written `/* @__PURE__ */`; see [Bundling and Tree-Shaking](https://tolki.abe.dev/tree-shaking.html#dependency-residue).

Also unlike the standalone functions on this page, `str`/`of` return a `Stringable` class instance rather than a plain value, so there's no live playground for them here — try the fluent methods it exposes (like `.append()` or `.snake()`) directly in your own code instead.

Get a new Stringable object from the given string.

```javascript
import { str } from "@tolki/str";

const result = str("Laravel").append(" Otwell");

// result is a Stringable class instance representing "Laravel Otwell"
```

If no string is provided, a Stringable class instance with an empty string will be returned.

```javascript
import { str } from "@tolki/str";

const result = str().append("FooBar").snake();

// result is a Stringable class instance representing "foo_bar"
```

`str()` always returns a Stringable, so pass it the string you want to work on, as in `str("FooBar").snake()`, or call the standalone function, `snake("FooBar")`. Laravel's `str()` with no argument forwards a call such as `str()->snake('FooBar')` to `Str::snake()`, but this package's `str()` does not.

#### of

The `of` function is an alias for the `str` function made for parity with Laravels' `Str::of` method. See the [str](#str) function documentation for details.

```javascript
import { of } from "@tolki/str";

const result = of("Laravel").upper();

// result is a Stringable class instance representing "LARAVEL"
```

## Tolki Stringable Utilities List

### Stringable Utilities List

`of(value)` returns a `Stringable` (so does `str(value)`), an object holding a string whose methods chain. Each method below has the same name as its Laravel `Stringable` counterpart and follows its behavior. Where a method differs, its section says how.

[after](#after-1) [afterLast](#afterlast-1) [apa](#apa-1) [append](#append) [ascii](#ascii-1) [basename](#basename) [before](#before-1) [beforeLast](#beforelast-1) [between](#between-1) [betweenFirst](#betweenfirst-1) [camel](#camel-1) [charAt](#charat-1) [chopEnd](#chopend-1) [chopStart](#chopstart-1) [contains](#contains-1) [containsAll](#containsall-1) [convertCase](#convertcase) [counted](#counted-1) [deduplicate](#deduplicate-1) [dirname](#dirname) [doesntContain](#doesntcontain-1) [doesntEndWith](#doesntendwith-1) [doesntStartWith](#doesntstartwith-1) [dump](#dump) [endsWith](#endswith-1) [exactly](#exactly) [excerpt](#excerpt-1) [explode](#explode) [finish](#finish-1) [fromBase64](#frombase64-1) [headline](#headline-1) [initials](#initials-1) [inlineMarkdown](#inlinemarkdown-1) [is](#is-1) [isAscii](#isascii-1) [isBlank](#isblank) [isEmpty](#isempty) [isJson](#isjson-1) [isMatch](#ismatch-1) [isNotBlank](#isnotblank) [isNotEmpty](#isnotempty) [isUlid](#isulid-1) [isUrl](#isurl-1) [isUuid](#isuuid-1) [jsonSerialize](#jsonserialize) [kebab](#kebab-1) [lcfirst](#lcfirst-1) [length](#length-1) [limit](#limit-1) [lower](#lower-1) [ltrim](#ltrim-1) [markdown](#markdown-1) [mask](#mask-1) [match](#match-1) [matchAll](#matchall-1) [newLine](#newline) [numbers](#numbers-1) [padBoth](#padboth-1) [padLeft](#padleft-1) [padRight](#padright-1) [pascal](#pascal-1) [pipe](#pipe) [plural](#plural-1) [pluralPascal](#pluralpascal-1) [pluralStudly](#pluralstudly-1) [position](#position-1) [prepend](#prepend) [remove](#remove-1) [repeat](#repeat-1) [replace](#replace-1) [replaceArray](#replacearray-1) [replaceEnd](#replaceend-1) [replaceFirst](#replacefirst-1) [replaceLast](#replacelast-1) [replaceMatches](#replacematches-1) [replaceStart](#replacestart-1) [reverse](#reverse-1) [rtrim](#rtrim-1) [scan](#scan) [singular](#singular-1) [slug](#slug-1) [snake](#snake-1) [split](#split) [squish](#squish-1) [start](#start-1) [startsWith](#startswith-1) [stripTags](#striptags-1) [studly](#studly-1) [substr](#substr-1) [substrCount](#substrcount-1) [substrReplace](#substrreplace-1) [swap](#swap-1) [take](#take-1) [test](#test) [title](#title-1) [toBase64](#tobase64-1) [toBoolean](#toboolean) [toDate](#todate) [toFloat](#tofloat) [toInteger](#tointeger) [toString](#tostring) [transliterate](#transliterate-1) [trim](#trim-1) [ucfirst](#ucfirst-1) [ucsplit](#ucsplit-1) [ucwords](#ucwords-1) [unless](#unless) [unwrap](#unwrap-1) [upper](#upper-1) [value](#value) [when](#when) [whenContains](#whencontains) [whenContainsAll](#whencontainsall) [whenDoesntEndWith](#whendoesntendwith) [whenDoesntStartWith](#whendoesntstartwith) [whenEmpty](#whenempty) [whenEndsWith](#whenendswith) [whenExactly](#whenexactly) [whenIs](#whenis) [whenIsAscii](#whenisascii) [whenIsUlid](#whenisulid) [whenIsUuid](#whenisuuid) [whenNotEmpty](#whennotempty) [whenNotExactly](#whennotexactly) [whenStartsWith](#whenstartswith) [whenTest](#whentest) [wordCount](#wordcount-1) [words](#words-1) [wordWrap](#wordwrap-1) [wrap](#wrap-1)

### Stringable Utilities Details

#### after

Return the remainder of a string after the first occurrence of a given value.

```javascript
import { of } from "@tolki/str";

of("This is my name").after("This is").toString();
// => " my name"
```

Fluent form of [`after()`](https://tolki.abe.dev/strings/string-utilities-list.html#after).

#### afterLast

Return the remainder of a string after the last occurrence of a given value.

```javascript
import { of } from "@tolki/str";

of("App\\Http\\Controllers\\Controller").afterLast("\\").toString();
// => "Controller"
```

Fluent form of [`afterLast()`](https://tolki.abe.dev/strings/string-utilities-list.html#afterlast).

#### apa

Convert the given string to APA-style title case.

```javascript
import { of } from "@tolki/str";

of("a nice title uses the correct case").apa().toString();
// => "A Nice Title Uses the Correct Case"
```

Fluent form of [`apa()`](https://tolki.abe.dev/strings/string-utilities-list.html#apa).

#### append

Append the given values to the string.

```javascript
import { of } from "@tolki/str";

of("Taylor").append(" Otwell").toString();
// => "Taylor Otwell"
```

#### ascii

Transliterate a UTF-8 value to ASCII.

```javascript
import { of } from "@tolki/str";

of("ü").ascii().toString();
// => "u"
```

Fluent form of [`ascii()`](https://tolki.abe.dev/strings/string-utilities-list.html#ascii).

#### basename

Get the trailing name component of the path.

```javascript
import { of } from "@tolki/str";

of("/foo/bar/baz").basename().toString();
// => "baz"

of("/foo/bar/baz.jpg").basename(".jpg").toString();
// => "baz"
```

#### before

Get the portion of a string before the first occurrence of a given value.

```javascript
import { of } from "@tolki/str";

of("This is my name").before("my name").toString();
// => "This is "
```

Fluent form of [`before()`](https://tolki.abe.dev/strings/string-utilities-list.html#before).

#### beforeLast

Get the portion of a string before the last occurrence of a given value.

```javascript
import { of } from "@tolki/str";

of("This is my name").beforeLast("is").toString();
// => "This "
```

Fluent form of [`beforeLast()`](https://tolki.abe.dev/strings/string-utilities-list.html#beforelast).

#### between

Get the portion of a string between two given values.

```javascript
import { of } from "@tolki/str";

of("This is my name").between("This", "name").toString();
// => " is my "
```

Fluent form of [`between()`](https://tolki.abe.dev/strings/string-utilities-list.html#between).

#### betweenFirst

Get the smallest possible portion of a string between two given values.

```javascript
import { of } from "@tolki/str";

of("[a] bc [d]").betweenFirst("[", "]").toString();
// => "a"
```

Fluent form of [`betweenFirst()`](https://tolki.abe.dev/strings/string-utilities-list.html#betweenfirst).

#### camel

Convert a value to camel case.

```javascript
import { of } from "@tolki/str";

of("foo_bar").camel().toString();
// => "fooBar"
```

Fluent form of [`camel()`](https://tolki.abe.dev/strings/string-utilities-list.html#camel).

#### charAt

Get the character at the specified index.

```javascript
import { of } from "@tolki/str";

of("This is my name.").charAt(6);
// => "s"
```

Fluent form of [`charAt()`](https://tolki.abe.dev/strings/string-utilities-list.html#charat).

#### chopEnd

Remove the given string if it exists at the end of the current string.

```javascript
import { of } from "@tolki/str";

of("https://laravel.com").chopEnd(".com").toString();
// => "https://laravel"

of("http://laravel.com").chopEnd([".com", ".io"]).toString();
// => "http://laravel"
```

Fluent form of [`chopEnd()`](https://tolki.abe.dev/strings/string-utilities-list.html#chopend).

#### chopStart

Remove the given string if it exists at the start of the current string.

```javascript
import { of } from "@tolki/str";

of("https://laravel.com").chopStart("https://").toString();
// => "laravel.com"

of("http://laravel.com").chopStart(["https://", "http://"]).toString();
// => "laravel.com"
```

Fluent form of [`chopStart()`](https://tolki.abe.dev/strings/string-utilities-list.html#chopstart).

#### contains

Determine if a given string contains a given substring.

```javascript
import { of } from "@tolki/str";

of("This is my name").contains("my");
// => true

of("This is my name").contains(["my", "foo"]);
// => true

of("This is my name").contains("MY", true);
// => true
```

Fluent form of [`contains()`](https://tolki.abe.dev/strings/string-utilities-list.html#contains).

#### containsAll

Determine if a given string contains all array values.

```javascript
import { of } from "@tolki/str";

of("This is my name").containsAll(["my", "name"]);
// => true

of("This is my name").containsAll(["MY", "NAME"], true);
// => true
```

Fluent form of [`containsAll()`](https://tolki.abe.dev/strings/string-utilities-list.html#containsall).

#### convertCase

Convert the case of a string.

```javascript
import { of, CaseTypes } from "@tolki/str";

of("Hello World").convertCase(CaseTypes.upper).toString();
// => "HELLO WORLD"
```

#### counted

Get the plural form of an English word with the count prepended.

```javascript
import { of } from "@tolki/str";

of("order").counted(1).toString();
// => "1 order"

of("order").counted(1000).toString();
// => "1,000 orders"
```

Fluent form of [`counted()`](https://tolki.abe.dev/strings/string-utilities-list.html#counted).

#### deduplicate

Replace consecutive instances of a given character with a single character.

```javascript
import { of } from "@tolki/str";

of("The   Laravel   Framework").deduplicate().toString();
// => "The Laravel Framework"

of("The---Laravel---Framework").deduplicate("-").toString();
// => "The-Laravel-Framework"
```

Fluent form of [`deduplicate()`](https://tolki.abe.dev/strings/string-utilities-list.html#deduplicate).

#### dirname

Get the parent directory's path.

```javascript
import { of } from "@tolki/str";

of("/foo/bar/baz").dirname().toString();
// => "/foo/bar"

of("/foo/bar/baz").dirname(2).toString();
// => "/foo"
```

#### doesntContain

Determine if a given string doesn't contain a given substring.

```javascript
import { of } from "@tolki/str";

of("This is name").doesntContain("my");
// => true

of("This is name").doesntContain(["my", "foo"]);
// => true

of("This is name").doesntContain("NAME", true);
// => false
```

Fluent form of [`doesntContain()`](https://tolki.abe.dev/strings/string-utilities-list.html#doesntcontain).

#### doesntEndWith

Determine if a given string doesn't end with a given substring.

```javascript
import { of } from "@tolki/str";

of("This is my name").doesntEndWith("dog");
// => true

of("This is my name").doesntEndWith(["this", "foo"]);
// => true

of("This is my name").doesntEndWith(["name", "foo"]);
// => false
```

Fluent form of [`doesntEndWith()`](https://tolki.abe.dev/strings/string-utilities-list.html#doesntendwith).

#### doesntStartWith

Determine if a given string doesn't start with a given substring.

```javascript
import { of } from "@tolki/str";

of("This is my name").doesntStartWith("That");
// => true

of("This is my name").doesntStartWith(["What", "That", "There"]);
// => true
```

Fluent form of [`doesntStartWith()`](https://tolki.abe.dev/strings/string-utilities-list.html#doesntstartwith).

#### dump

Dump the string.

```javascript
import { of } from "@tolki/str";

of("Laravel").dump();
```

#### endsWith

Determine if a given string ends with a given substring.

```javascript
import { of } from "@tolki/str";

of("This is my name").endsWith("name");
// => true

of("This is my name").endsWith(["name", "foo"]);
// => true

of("This is my name").endsWith(["this", "foo"]);
// => false
```

Fluent form of [`endsWith()`](https://tolki.abe.dev/strings/string-utilities-list.html#endswith).

#### exactly

Determine if the string is an exact match with the given value.

```javascript
import { of } from "@tolki/str";

of("Laravel").exactly("Laravel");
// => true
```

#### excerpt

Extracts an excerpt from text that matches the first instance of a phrase.

```javascript
import { of } from "@tolki/str";

of("This is my name").excerpt("my", { radius: 3 });
// => "...is my na..."

of("This is my name").excerpt("name", { radius: 3, omission: "(...) " });
// => "(...) my name"
```

Fluent form of [`excerpt()`](https://tolki.abe.dev/strings/string-utilities-list.html#excerpt).

#### explode

Explode the string into an array.

```javascript
import { of } from "@tolki/str";

of("foo bar baz").explode(" ");
// => ["foo", "bar", "baz"]
```

`explode` returns an array, where Laravel returns a collection.

#### finish

Cap a string with a single instance of a given value.

```javascript
import { of } from "@tolki/str";

of("this/string").finish("/").toString();
// => "this/string/"

of("this/string/").finish("/").toString();
// => "this/string/"
```

Fluent form of [`finish()`](https://tolki.abe.dev/strings/string-utilities-list.html#finish).

#### fromBase64

Decode the Base64 encoded string.

```javascript
import { of } from "@tolki/str";

String(of("TGFyYXZlbA==").fromBase64());
// => "Laravel"
```

With `strict` set to `true`, input that is not valid Base64 returns `false`, where Laravel returns an empty string.

Fluent form of [`fromBase64()`](https://tolki.abe.dev/strings/string-utilities-list.html#frombase64).

#### headline

Convert the given string to proper case for each word.

```javascript
import { of } from "@tolki/str";

of("taylor_otwell").headline().toString();
// => "Taylor Otwell"

of("EmailNotificationSent").headline().toString();
// => "Email Notification Sent"
```

Fluent form of [`headline()`](https://tolki.abe.dev/strings/string-utilities-list.html#headline).

#### initials

Convert the given string to only its initials.

```javascript
import { of } from "@tolki/str";

of("Taylor Otwell").initials().upper().toString();
// => "TO"
```

Fluent form of [`initials()`](https://tolki.abe.dev/strings/string-utilities-list.html#initials).

#### inlineMarkdown

Convert inline Markdown into HTML.

```javascript
import { of } from "@tolki/str";

of("**Laravel**").inlineMarkdown().toString();
// => "<strong>Laravel</strong>"
```

Fluent form of [`inlineMarkdown()`](https://tolki.abe.dev/strings/string-utilities-list.html#inlinemarkdown).

#### is

Determine if a given string matches a given pattern.

```javascript
import { of } from "@tolki/str";

of("foobar").is("foo*");
// => true

of("foobar").is("baz*");
// => false
```

Fluent form of [`is()`](https://tolki.abe.dev/strings/string-utilities-list.html#is).

#### isAscii

Determine if a given string is 7 bit ASCII.

```javascript
import { of } from "@tolki/str";

of("Taylor").isAscii();
// => true

of("ü").isAscii();
// => false
```

Fluent form of [`isAscii()`](https://tolki.abe.dev/strings/string-utilities-list.html#isascii).

#### isBlank

Determine if the given string is blank. A string is blank when it is empty or only spaces, tabs or line breaks. A non-breaking space or a zero-width space is not blank.

```javascript
import { of } from "@tolki/str";

of("   ").isBlank();
// => true

of("<p> </p>").stripTags().isBlank();
// => true

of("0").isBlank();
// => false

of("\u00A0").isBlank();
// => false
```

#### isEmpty

Determine if the given string is empty.

```javascript
import { of } from "@tolki/str";

of("  ").trim().isEmpty();
// => true

of("Laravel").trim().isEmpty();
// => false
```

#### isJson

Determine if a given string is valid JSON.

```javascript
import { of } from "@tolki/str";

of("[1,2,3]").isJson();
// => true

of('{"first": "John", "last": "Doe"}').isJson();
// => true

of('{first: "John", last: "Doe"}').isJson();
// => false
```

Fluent form of [`isJson()`](https://tolki.abe.dev/strings/string-utilities-list.html#isjson).

#### isMatch

Determine if a given string matches a given pattern.

```javascript
import { of } from "@tolki/str";

of("foo bar").isMatch("/foo (.*)/");
// => true

of("laravel").isMatch("/foo (.*)/");
// => false
```

Fluent form of [`isMatch()`](https://tolki.abe.dev/strings/string-utilities-list.html#ismatch).

#### isNotBlank

Determine if the given string is not blank.

```javascript
import { of } from "@tolki/str";

of("   ").isNotBlank();
// => false

of("Laravel").isNotBlank();
// => true
```

#### isNotEmpty

Determine if the given string is not empty.

```javascript
import { of } from "@tolki/str";

of("  ").trim().isNotEmpty();
// => false

of("Laravel").trim().isNotEmpty();
// => true
```

#### isUlid

Determine if a given string is a valid ULID.

```javascript
import { of } from "@tolki/str";

of("01gd6r360bp37zj17nxb55yv40").isUlid();
// => true

of("Taylor").isUlid();
// => false
```

Fluent form of [`isUlid()`](https://tolki.abe.dev/strings/string-utilities-list.html#isulid).

#### isUrl

Determine if a given value is a valid URL.

```javascript
import { of } from "@tolki/str";

of("http://example.com").isUrl();
// => true

of("Taylor").isUrl();
// => false

of("http://example.com").isUrl(["http", "https"]);
// => true
```

Fluent form of [`isUrl()`](https://tolki.abe.dev/strings/string-utilities-list.html#isurl).

#### isUuid

Determine if a given string is a valid UUID.

```javascript
import { of } from "@tolki/str";

of("5ace9ab9-e9cf-4ec6-a19d-5881212a452c").isUuid();
// => true

of("Taylor").isUuid();
// => false

of("a0a2a2d2-0b87-4a18-83f2-2529882be2de").isUuid(4);
// => true

of("a0a2a2d2-0b87-4a18-83f2-2529882be2de").isUuid(1);
// => false
```

Fluent form of [`isUuid()`](https://tolki.abe.dev/strings/string-utilities-list.html#isuuid).

#### jsonSerialize

Convert the object to a string when JSON encoded.

```javascript
import { of } from "@tolki/str";

of("Laravel").jsonSerialize();
// => "Laravel"
```

#### kebab

Convert a string to kebab case.

```javascript
import { of } from "@tolki/str";

of("fooBar").kebab().toString();
// => "foo-bar"
```

Fluent form of [`kebab()`](https://tolki.abe.dev/strings/string-utilities-list.html#kebab).

#### lcfirst

Make a string's first character lowercase.

```javascript
import { of } from "@tolki/str";

of("Foo Bar").lcfirst().toString();
// => "foo Bar"
```

Fluent form of [`lcfirst()`](https://tolki.abe.dev/strings/string-utilities-list.html#lcfirst).

#### length

Return the length of the given string.

```javascript
import { of } from "@tolki/str";

of("Laravel").length();
// => 7
```

Fluent form of [`length()`](https://tolki.abe.dev/strings/string-utilities-list.html#length).

#### limit

Limit the number of characters in a string.

```javascript
import { of } from "@tolki/str";

of("The quick brown fox jumps over the lazy dog").limit(20).toString();
// => "The quick brown fox..."

of("The quick brown fox jumps over the lazy dog")
  .limit(20, " (...)")
  .toString();
// => "The quick brown fox (...)"

of("The quick brown fox").limit(12, "...", true).toString();
// => "The quick..."
```

Fluent form of [`limit()`](https://tolki.abe.dev/strings/string-utilities-list.html#limit).

#### lower

Convert the given string to lower-case.

```javascript
import { of } from "@tolki/str";

of("LARAVEL").lower().toString();
// => "laravel"
```

Fluent form of [`lower()`](https://tolki.abe.dev/strings/string-utilities-list.html#lower).

#### ltrim

Left trim the string of the given characters.

```javascript
import { of } from "@tolki/str";

of("  Laravel  ").ltrim().toString();
// => "Laravel  "

of("/Laravel/").ltrim("/").toString();
// => "Laravel/"
```

Fluent form of [`ltrim()`](https://tolki.abe.dev/strings/string-utilities-list.html#ltrim).

#### markdown

Convert GitHub flavored Markdown into HTML.

```javascript
import { of } from "@tolki/str";

of("# Laravel").markdown().toString();
// => "<h1>Laravel</h1>\n"
```

Fluent form of [`markdown()`](https://tolki.abe.dev/strings/string-utilities-list.html#markdown).

#### mask

Masks a portion of a string with a repeated character.

```javascript
import { of } from "@tolki/str";

of("taylor@example.com").mask("*", 3).toString();
// => "tay***************"

of("taylor@example.com").mask("*", -15, 3).toString();
// => "tay***@example.com"

of("taylor@example.com").mask("*", 4, -4).toString();
// => "tayl**********.com"
```

Fluent form of [`mask()`](https://tolki.abe.dev/strings/string-utilities-list.html#mask).

#### match

Get the string matching the given pattern.

```javascript
import { of } from "@tolki/str";

of("foo bar").match("/bar/").toString();
// => "bar"

of("foo bar").match("/foo (.*)/").toString();
// => "bar"
```

Fluent form of [`match()`](https://tolki.abe.dev/strings/string-utilities-list.html#match).

#### matchAll

Get the string matching the given pattern.

```javascript
import { of } from "@tolki/str";

of("bar foo bar").matchAll("/bar/");
// => ["bar", "bar"]

of("bar fun bar fly").matchAll("/f(\\w*)/");
// => ["un", "ly"]
```

`matchAll` returns an array, where Laravel returns a collection.

Fluent form of [`matchAll()`](https://tolki.abe.dev/strings/string-utilities-list.html#matchall).

#### newLine

Append a new line to the string.

```javascript
import { of } from "@tolki/str";

of("Laravel").newLine().append("Framework").toString();
// => "Laravel\nFramework"
```

#### numbers

Remove all non-numeric characters from a string.

```javascript
import { of } from "@tolki/str";

of("(555) 123-4567").numbers().toString();
// => "5551234567"
```

Fluent form of [`numbers()`](https://tolki.abe.dev/strings/string-utilities-list.html#numbers).

#### padBoth

Pad both sides of the string with another.

```javascript
import { of } from "@tolki/str";

of("James").padBoth(10, "_").toString();
// => "__James___"

of("James").padBoth(10).toString();
// => "  James   "
```

Fluent form of [`padBoth()`](https://tolki.abe.dev/strings/string-utilities-list.html#padboth).

#### padLeft

Pad the left side of the string with another.

```javascript
import { of } from "@tolki/str";

of("James").padLeft(10, "-=").toString();
// => "-=-=-James"

of("James").padLeft(10).toString();
// => "     James"
```

Fluent form of [`padLeft()`](https://tolki.abe.dev/strings/string-utilities-list.html#padleft).

#### padRight

Pad the right side of the string with another.

```javascript
import { of } from "@tolki/str";

of("James").padRight(10, "-").toString();
// => "James-----"

of("James").padRight(10).toString();
// => "James     "
```

Fluent form of [`padRight()`](https://tolki.abe.dev/strings/string-utilities-list.html#padright).

#### pascal

Convert the string to Pascal case.

```javascript
import { of } from "@tolki/str";

of("foo bar").pascal().toString();
// => "FooBar"
```

Fluent form of [`pascal()`](https://tolki.abe.dev/strings/string-utilities-list.html#pascal).

#### pipe

Call the given callback and return a new string.

```javascript
import { of } from "@tolki/str";

of("foo")
  .pipe((str) => "bar")
  .toString();
// => "bar"

of("Laravel")
  .pipe((str) => str.upper())
  .toString();
// => "LARAVEL"
```

#### plural

Get the plural form of an English word.

```javascript
import { of } from "@tolki/str";

of("car").plural().toString();
// => "cars"

of("child").plural().toString();
// => "children"

of("child").plural(1).toString();
// => "child"

of("car").plural(1000, true).toString();
// => "1,000 cars"
```

Fluent form of [`plural()`](https://tolki.abe.dev/strings/string-utilities-list.html#plural).

#### pluralPascal

Pluralize the last word of an English, Pascal caps case string.

```javascript
import { of } from "@tolki/str";

of("VerifiedHuman").pluralPascal().toString();
// => "VerifiedHumans"
```

Fluent form of [`pluralPascal()`](https://tolki.abe.dev/strings/string-utilities-list.html#pluralpascal).

#### pluralStudly

Pluralize the last word of an English, studly caps case string.

```javascript
import { of } from "@tolki/str";

of("VerifiedHuman").pluralStudly().toString();
// => "VerifiedHumans"
```

Fluent form of [`pluralStudly()`](https://tolki.abe.dev/strings/string-utilities-list.html#pluralstudly).

#### position

Find the multi-byte safe position of the first occurrence of the given substring.

```javascript
import { of } from "@tolki/str";

of("Hello, World!").position("Hello");
// => 0

of("Hello, World!").position("W");
// => 7
```

Fluent form of [`position()`](https://tolki.abe.dev/strings/string-utilities-list.html#position).

#### prepend

Prepend the given values to the string.

```javascript
import { of } from "@tolki/str";

of("Framework").prepend("Laravel ").toString();
// => "Laravel Framework"
```

#### remove

Remove any occurrence of the given string in the subject.

```javascript
import { of } from "@tolki/str";

of("Arkansas is quite beautiful!").remove("quite ").toString();
// => "Arkansas is beautiful!"
```

Fluent form of [`remove()`](https://tolki.abe.dev/strings/string-utilities-list.html#remove).

#### repeat

Repeat the string.

```javascript
import { of } from "@tolki/str";

of("a").repeat(5).toString();
// => "aaaaa"
```

Fluent form of [`repeat()`](https://tolki.abe.dev/strings/string-utilities-list.html#repeat).

#### replace

Replace the given value in the given string.

```javascript
import { of } from "@tolki/str";

of("Laravel 6.x").replace("6.x", "7.x").toString();
// => "Laravel 7.x"
```

Fluent form of [`replace()`](https://tolki.abe.dev/strings/string-utilities-list.html#replace).

#### replaceArray

Replace a given value in the string sequentially with an array.

```javascript
import { of } from "@tolki/str";

of("The event will take place between ? and ?")
  .replaceArray("?", ["8:30", "9:00"])
  .toString();
// => "The event will take place between 8:30 and 9:00"
```

Fluent form of [`replaceArray()`](https://tolki.abe.dev/strings/string-utilities-list.html#replacearray).

#### replaceEnd

Replace the last occurrence of a given value if it appears at the end of the string.

```javascript
import { of } from "@tolki/str";

of("Hello World").replaceEnd("World", "Laravel").toString();
// => "Hello Laravel"

of("Hello World").replaceEnd("Hello", "Laravel").toString();
// => "Hello World"
```

Fluent form of [`replaceEnd()`](https://tolki.abe.dev/strings/string-utilities-list.html#replaceend).

#### replaceFirst

Replace the first occurrence of a given value in the string.

```javascript
import { of } from "@tolki/str";

of("the quick brown fox jumps over the lazy dog")
  .replaceFirst("the", "a")
  .toString();
// => "a quick brown fox jumps over the lazy dog"
```

Fluent form of [`replaceFirst()`](https://tolki.abe.dev/strings/string-utilities-list.html#replacefirst).

#### replaceLast

Replace the last occurrence of a given value in the string.

```javascript
import { of } from "@tolki/str";

of("the quick brown fox jumps over the lazy dog")
  .replaceLast("the", "a")
  .toString();
// => "the quick brown fox jumps over a lazy dog"
```

Fluent form of [`replaceLast()`](https://tolki.abe.dev/strings/string-utilities-list.html#replacelast).

#### replaceMatches

Replace the patterns matching the given regular expression.

```javascript
import { of } from "@tolki/str";

of("(+1) 501-555-1000").replaceMatches("/[^A-Za-z0-9]+/", "").toString();
// => "15015551000"
```

A pattern with a possessive quantifier such as `++` does not work yet, so Laravel's `/[^A-Za-z0-9]++/` example is written here with `+` ([#183](https://github.com/abetwothree/tolki/issues/183)).

Fluent form of [`replaceMatches()`](https://tolki.abe.dev/strings/string-utilities-list.html#replacematches).

#### replaceStart

Replace the first occurrence of the given value if it appears at the start of the string.

```javascript
import { of } from "@tolki/str";

of("Hello World").replaceStart("Hello", "Laravel").toString();
// => "Laravel World"

of("Hello World").replaceStart("World", "Laravel").toString();
// => "Hello World"
```

Fluent form of [`replaceStart()`](https://tolki.abe.dev/strings/string-utilities-list.html#replacestart).

#### reverse

Reverse the string.

```javascript
import { of } from "@tolki/str";

of("Hello World").reverse().toString();
// => "dlroW olleH"
```

Fluent form of [`reverse()`](https://tolki.abe.dev/strings/string-utilities-list.html#reverse).

#### rtrim

Right trim the string of the given characters.

```javascript
import { of } from "@tolki/str";

of("  Laravel  ").rtrim().toString();
// => "  Laravel"

of("/Laravel/").rtrim("/").toString();
// => "/Laravel"
```

Fluent form of [`rtrim()`](https://tolki.abe.dev/strings/string-utilities-list.html#rtrim).

#### scan

Parse input from a string to an array, according to a format.

```javascript
import { of } from "@tolki/str";

of("filename.jpg").scan("%[^.].%s");
// => ["filename", "jpg"]
```

`scan` returns an array, where Laravel returns a collection.

#### singular

Get the singular form of an English word.

```javascript
import { of } from "@tolki/str";

of("cars").singular().toString();
// => "car"

of("children").singular().toString();
// => "child"
```

Fluent form of [`singular()`](https://tolki.abe.dev/strings/string-utilities-list.html#singular).

#### slug

Generate a URL friendly "slug" from a given string.

```javascript
import { of } from "@tolki/str";

of("Laravel Framework").slug("-").toString();
// => "laravel-framework"
```

Fluent form of [`slug()`](https://tolki.abe.dev/strings/string-utilities-list.html#slug).

#### snake

Convert a string to snake case.

```javascript
import { of } from "@tolki/str";

of("fooBar").snake().toString();
// => "foo_bar"
```

Fluent form of [`snake()`](https://tolki.abe.dev/strings/string-utilities-list.html#snake).

#### split

Split a string using a regular expression or by length.

```javascript
import { of } from "@tolki/str";

of("one, two, three").split("[\\s,]+");
// => ["one", "two", "three"]
```

`split` returns an array, where Laravel returns a collection. It takes the pattern without the `/…/` delimiters Laravel's pattern has ([#185](https://github.com/abetwothree/tolki/issues/185)).

#### squish

Remove all "extra" blank space from the given string.

```javascript
import { of } from "@tolki/str";

of("    laravel    framework    ").squish().toString();
// => "laravel framework"
```

Fluent form of [`squish()`](https://tolki.abe.dev/strings/string-utilities-list.html#squish).

#### start

Begin a string with a single instance of a given value.

```javascript
import { of } from "@tolki/str";

of("this/string").start("/").toString();
// => "/this/string"

of("/this/string").start("/").toString();
// => "/this/string"
```

Fluent form of [`start()`](https://tolki.abe.dev/strings/string-utilities-list.html#start).

#### startsWith

Determine if a given string starts with a given substring.

```javascript
import { of } from "@tolki/str";

of("This is my name").startsWith("This");
// => true

of("This is my name").startsWith(["This", "That"]);
// => true
```

Fluent form of [`startsWith()`](https://tolki.abe.dev/strings/string-utilities-list.html#startswith).

#### stripTags

Strip HTML and PHP tags from the given string.

```javascript
import { of } from "@tolki/str";

of('<a href="https://laravel.com">Taylor <b>Otwell</b></a>')
  .stripTags()
  .toString();
// => "Taylor Otwell"
```

`stripTags` takes no allowed-tags argument, so it removes every tag, where Laravel keeps the tags you allow ([#184](https://github.com/abetwothree/tolki/issues/184)).

Fluent form of [`stripTags()`](https://tolki.abe.dev/strings/string-utilities-list.html#striptags).

#### studly

Convert a value to studly caps case.

```javascript
import { of } from "@tolki/str";

of("foo_bar").studly().toString();
// => "FooBar"
```

Fluent form of [`studly()`](https://tolki.abe.dev/strings/string-utilities-list.html#studly).

#### substr

Returns the portion of the string specified by the start and length parameters.

```javascript
import { of } from "@tolki/str";

of("Laravel Framework").substr(8).toString();
// => "Framework"

of("Laravel Framework").substr(8, 5).toString();
// => "Frame"
```

Fluent form of [`substr()`](https://tolki.abe.dev/strings/string-utilities-list.html#substr).

#### substrCount

Returns the number of substring occurrences.

```javascript
import { of } from "@tolki/str";

of("bannana").substrCount("an");
// => 2
```

Fluent form of [`substrCount()`](https://tolki.abe.dev/strings/string-utilities-list.html#substrcount).

#### substrReplace

Replace text within a portion of a string.

```javascript
import { of } from "@tolki/str";

of("1300").substrReplace(":", 2).toString();
// => "13:"

of("The Framework").substrReplace(" Laravel", 3, 0).toString();
// => "The Laravel Framework"
```

Fluent form of [`substrReplace()`](https://tolki.abe.dev/strings/string-utilities-list.html#substrreplace).

#### swap

Swap multiple keywords in a string with other keywords.

```javascript
import { of } from "@tolki/str";

of("Tacos are great!")
  .swap({
    Tacos: "Burritos",
    great: "fantastic",
  })
  .toString();
// => "Burritos are fantastic!"
```

Fluent form of [`swap()`](https://tolki.abe.dev/strings/string-utilities-list.html#swap).

#### take

Take the first or last `limit` characters.

```javascript
import { of } from "@tolki/str";

of("Build something amazing!").take(5).toString();
// => "Build"
```

Fluent form of [`take()`](https://tolki.abe.dev/strings/string-utilities-list.html#take).

#### test

Determine if the string matches the given pattern.

```javascript
import { of } from "@tolki/str";

of("Laravel Framework").test("/Laravel/");
// => true
```

#### title

Convert the given string to proper case.

```javascript
import { of } from "@tolki/str";

of("a nice title uses the correct case").title().toString();
// => "A Nice Title Uses The Correct Case"
```

Fluent form of [`title()`](https://tolki.abe.dev/strings/string-utilities-list.html#title).

#### toBase64

Convert the string to Base64 encoding.

```javascript
import { of } from "@tolki/str";

of("Laravel").toBase64().toString();
// => "TGFyYXZlbA=="
```

Fluent form of [`toBase64()`](https://tolki.abe.dev/strings/string-utilities-list.html#tobase64).

#### toBoolean

Get the underlying string value as a boolean.

```javascript
import { of } from "@tolki/str";

of("true").toBoolean();
// => true
```

#### toDate

Get the underlying string value as a Date instance.

```javascript
import { of } from "@tolki/str";

of("2026-01-02T03:04:05Z").toDate()?.toISOString();
// => "2026-01-02T03:04:05.000Z"
```

#### toFloat

Get the underlying string value as a float.

```javascript
import { of } from "@tolki/str";

of("3.14").toFloat();
// => 3.14
```

#### toInteger

Get the underlying string value as an integer.

```javascript
import { of } from "@tolki/str";

of("42").toInteger();
// => 42
```

#### toString

Get the underlying string value.

```javascript
import { of } from "@tolki/str";

of("Laravel").toString();
// => "Laravel"
```

#### transliterate

Transliterate a string to its closest ASCII representation.

```javascript
import { of } from "@tolki/str";

of("ⓣⓔⓢⓣ@ⓛⓐⓡⓐⓥⓔⓛ.ⓒⓞⓜ").transliterate().toString();
// => "test@laravel.com"
```

Fluent form of [`transliterate()`](https://tolki.abe.dev/strings/string-utilities-list.html#transliterate).

#### trim

Trim the string of the given characters.

```javascript
import { of } from "@tolki/str";

of("  Laravel  ").trim().toString();
// => "Laravel"

of("/Laravel/").trim("/").toString();
// => "Laravel"
```

Fluent form of [`trim()`](https://tolki.abe.dev/strings/string-utilities-list.html#trim).

#### ucfirst

Make a string's first character uppercase.

```javascript
import { of } from "@tolki/str";

of("foo bar").ucfirst().toString();
// => "Foo bar"
```

Fluent form of [`ucfirst()`](https://tolki.abe.dev/strings/string-utilities-list.html#ucfirst).

#### ucsplit

Split a string by uppercase characters.

```javascript
import { of } from "@tolki/str";

of("Foo Bar").ucsplit();
// => ["Foo ", "Bar"]
```

`ucsplit` returns an array, where Laravel returns a collection.

Fluent form of [`ucsplit()`](https://tolki.abe.dev/strings/string-utilities-list.html#ucsplit).

#### ucwords

Capitalize the first character of each word in a string.

```javascript
import { of } from "@tolki/str";

of("laravel framework").ucwords().toString();
// => "Laravel Framework"
```

Fluent form of [`ucwords()`](https://tolki.abe.dev/strings/string-utilities-list.html#ucwords).

#### unless

Apply the callback if the given "value" is (or resolves to) falsy.

```javascript
import { of } from "@tolki/str";

of("Taylor")
  .unless(false, (string) => string.append(" Otwell"))
  .toString();
// => "Taylor Otwell"
```

The value follows [PHP truthiness](https://tolki.abe.dev/arrays-objects/php-semantics.html#truthiness). `"0"`, `""`, `0`, `null`, `undefined`, `false` and an empty array, plain object, `Map` or `Set` are falsy. Any other object is truthy.

```javascript
import { of } from "@tolki/str";

of("Taylor")
  .unless("0", (string) => string.append(" Otwell"))
  .toString();
// => "Taylor Otwell"
```

When the second argument, `callback`, is `null` and would run, `unless` throws an `Error` with the message `Value of type null is not callable`. A `null` default does not throw. Laravel's one-argument `unless($value)` returns a proxy, which this port does not have, so that call throws in the same case. TypeScript rejects the one-argument call, because the callback argument is required and may be `null`.

```javascript
import { of } from "@tolki/str";

of("Taylor").unless(false, null);
// => throws Error
```

The result is whatever the callback returns. When the callback returns `null` or `undefined`, the result is the `Stringable` itself.

```javascript
import { of } from "@tolki/str";

of("Taylor").unless(false, (string) => string.length());
// => 6
```

#### unwrap

Unwrap the string with the given strings.

```javascript
import { of } from "@tolki/str";

of("-Laravel-").unwrap("-").toString();
// => "Laravel"

of('{framework: "Laravel"}').unwrap("{", "}").toString();
// => 'framework: "Laravel"'
```

Fluent form of [`unwrap()`](https://tolki.abe.dev/strings/string-utilities-list.html#unwrap).

#### upper

Convert the given string to upper-case.

```javascript
import { of } from "@tolki/str";

of("laravel").upper().toString();
// => "LARAVEL"
```

Fluent form of [`upper()`](https://tolki.abe.dev/strings/string-utilities-list.html#upper).

#### value

Get the underlying string value.

```javascript
import { of } from "@tolki/str";

of("Laravel").value();
// => "Laravel"
```

#### when

Apply the callback if the given "value" is (or resolves to) truthy.

```javascript
import { of } from "@tolki/str";

of("Taylor")
  .when(true, (string) => string.append(" Otwell"))
  .toString();
// => "Taylor Otwell"

of("Taylor")
  .when(
    false,
    (string) => string.append(" Otwell"),
    (string) => string.append(" Swift"),
  )
  .toString();
// => "Taylor Swift"
```

The value follows [PHP truthiness](https://tolki.abe.dev/arrays-objects/php-semantics.html#truthiness). `"0"`, `""`, `0`, `null`, `undefined`, `false` and an empty array, plain object, `Map` or `Set` are falsy. Any other object is truthy.

```javascript
import { of } from "@tolki/str";

of("Taylor")
  .when("0", (string) => string.append(" Otwell"))
  .toString();
// => "Taylor"
```

When the second argument, `callback`, is `null` and would run, `when` throws an `Error` with the message `Value of type null is not callable`. A `null` default does not throw. Laravel's one-argument `when($value)` returns a proxy, which this port does not have, so that call throws in the same case. TypeScript rejects the one-argument call, because the callback argument is required and may be `null`.

```javascript
import { of } from "@tolki/str";

of("Taylor").when(true, null);
// => throws Error
```

The result is whatever the callback returns. When the callback returns `null` or `undefined`, the result is the `Stringable` itself.

```javascript
import { of } from "@tolki/str";

of("Taylor").when(true, (string) => string.length());
// => 6
```

#### whenContains

Execute the given callback if the string contains a given substring.

```javascript
import { of } from "@tolki/str";

of("tony stark")
  .whenContains("tony", (string) => string.title())
  .toString();
// => "Tony Stark"

of("tony stark")
  .whenContains(["tony", "hulk"], (string) => string.title())
  .toString();
// => "Tony Stark"
```

#### whenContainsAll

Execute the given callback if the string contains all array values.

```javascript
import { of } from "@tolki/str";

of("tony stark")
  .whenContainsAll(["tony", "stark"], (string) => string.title())
  .toString();
// => "Tony Stark"
```

#### whenDoesntEndWith

Execute the given callback if the string doesn't end with a given substring.

```javascript
import { of } from "@tolki/str";

of("disney world")
  .whenDoesntEndWith("land", (string) => string.title())
  .toString();
// => "Disney World"
```

#### whenDoesntStartWith

Execute the given callback if the string doesn't start with a given substring.

```javascript
import { of } from "@tolki/str";

of("disney world")
  .whenDoesntStartWith("land", (string) => string.title())
  .toString();
// => "Disney World"
```

#### whenEmpty

Execute the given callback if the string is empty.

```javascript
import { of } from "@tolki/str";

of("  ")
  .trim()
  .whenEmpty((string) => string.prepend("Laravel"))
  .toString();
// => "Laravel"
```

#### whenEndsWith

Execute the given callback if the string ends with a given substring.

```javascript
import { of } from "@tolki/str";

of("disney world")
  .whenEndsWith("world", (string) => string.title())
  .toString();
// => "Disney World"
```

#### whenExactly

Execute the given callback if the string is an exact match with the given value.

```javascript
import { of } from "@tolki/str";

of("laravel")
  .whenExactly("laravel", (string) => string.title())
  .toString();
// => "Laravel"
```

#### whenIs

Execute the given callback if the string matches a given pattern.

```javascript
import { of } from "@tolki/str";

of("foo/bar")
  .whenIs("foo/*", (string) => string.append("/baz"))
  .toString();
// => "foo/bar/baz"
```

#### whenIsAscii

Execute the given callback if the string is 7 bit ASCII.

```javascript
import { of } from "@tolki/str";

of("laravel")
  .whenIsAscii((string) => string.title())
  .toString();
// => "Laravel"
```

#### whenIsUlid

Execute the given callback if the string is a valid ULID.

```javascript
import { of } from "@tolki/str";

of("01gd6r360bp37zj17nxb55yv40")
  .whenIsUlid((string) => string.substr(0, 8))
  .toString();
// => "01gd6r36"
```

#### whenIsUuid

Execute the given callback if the string is a valid UUID.

```javascript
import { of } from "@tolki/str";

of("a0a2a2d2-0b87-4a18-83f2-2529882be2de")
  .whenIsUuid((string) => string.substr(0, 8))
  .toString();
// => "a0a2a2d2"
```

#### whenNotEmpty

Execute the given callback if the string is not empty.

```javascript
import { of } from "@tolki/str";

of("Framework")
  .whenNotEmpty((string) => string.prepend("Laravel "))
  .toString();
// => "Laravel Framework"
```

#### whenNotExactly

Execute the given callback if the string is not an exact match with the given value.

```javascript
import { of } from "@tolki/str";

of("framework")
  .whenNotExactly("laravel", (string) => string.title())
  .toString();
// => "Framework"
```

#### whenStartsWith

Execute the given callback if the string starts with a given substring.

```javascript
import { of } from "@tolki/str";

of("disney world")
  .whenStartsWith("disney", (string) => string.title())
  .toString();
// => "Disney World"
```

#### whenTest

Execute the given callback if the string matches the given pattern.

```javascript
import { of } from "@tolki/str";

of("laravel framework")
  .whenTest("/laravel/", (string) => string.title())
  .toString();
// => "Laravel Framework"
```

#### wordCount

Get the number of words a string contains.

```javascript
import { of } from "@tolki/str";

of("Hello, world!").wordCount();
// => 2
```

Fluent form of [`wordCount()`](https://tolki.abe.dev/strings/string-utilities-list.html#wordcount).

#### words

Limit the number of words in a string.

```javascript
import { of } from "@tolki/str";

of("Perfectly balanced, as all things should be.").words(3, " >>>").toString();
// => "Perfectly balanced, as >>>"
```

Fluent form of [`words()`](https://tolki.abe.dev/strings/string-utilities-list.html#words).

#### wordWrap

Wrap a string to a given number of characters.

```javascript
import { of } from "@tolki/str";

of("The quick brown fox").wordWrap(10).toString();
// => "The quick\nbrown fox"
```

Fluent form of [`wordWrap()`](https://tolki.abe.dev/strings/string-utilities-list.html#wordwrap).

#### wrap

Wrap the string with the given strings.

```javascript
import { of } from "@tolki/str";

of("Laravel").wrap('"').toString();
// => '"Laravel"'

of("is").wrap("This ", " Laravel!").toString();
// => "This is Laravel!"
```

Fluent form of [`wrap()`](https://tolki.abe.dev/strings/string-utilities-list.html#wrap).

<!-- AUTO-GENERATED-DOCS:END -->
