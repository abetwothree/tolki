# Tolki Stringable Utilities List

## Stringable Utilities List

`of(value)` returns a `Stringable` (so does `str(value)`), an object holding a string whose methods chain. Each method below has the same name as its Laravel `Stringable` counterpart and follows its behavior. Where a method differs, its section says how.

<div class="collection-method-list" markdown="1">

[after](#after) [afterLast](#afterlast) [apa](#apa) [append](#append) [ascii](#ascii) [basename](#basename) [before](#before) [beforeLast](#beforelast) [between](#between) [betweenFirst](#betweenfirst) [camel](#camel) [charAt](#charat) [chopEnd](#chopend) [chopStart](#chopstart) [contains](#contains) [containsAll](#containsall) [convertCase](#convertcase) [counted](#counted) [deduplicate](#deduplicate) [dirname](#dirname) [doesntContain](#doesntcontain) [doesntEndWith](#doesntendwith) [doesntStartWith](#doesntstartwith) [dump](#dump) [endsWith](#endswith) [exactly](#exactly) [excerpt](#excerpt) [explode](#explode) [finish](#finish) [fromBase64](#frombase64) [headline](#headline) [initials](#initials) [inlineMarkdown](#inlinemarkdown) [is](#is) [isAscii](#isascii) [isBlank](#isblank) [isEmpty](#isempty) [isJson](#isjson) [isMatch](#ismatch) [isNotBlank](#isnotblank) [isNotEmpty](#isnotempty) [isUlid](#isulid) [isUrl](#isurl) [isUuid](#isuuid) [jsonSerialize](#jsonserialize) [kebab](#kebab) [lcfirst](#lcfirst) [length](#length) [limit](#limit) [lower](#lower) [ltrim](#ltrim) [markdown](#markdown) [mask](#mask) [match](#match) [matchAll](#matchall) [newLine](#newline) [numbers](#numbers) [padBoth](#padboth) [padLeft](#padleft) [padRight](#padright) [pascal](#pascal) [pipe](#pipe) [plural](#plural) [pluralPascal](#pluralpascal) [pluralStudly](#pluralstudly) [position](#position) [prepend](#prepend) [remove](#remove) [repeat](#repeat) [replace](#replace) [replaceArray](#replacearray) [replaceEnd](#replaceend) [replaceFirst](#replacefirst) [replaceLast](#replacelast) [replaceMatches](#replacematches) [replaceStart](#replacestart) [reverse](#reverse) [rtrim](#rtrim) [scan](#scan) [singular](#singular) [slug](#slug) [snake](#snake) [split](#split) [squish](#squish) [start](#start) [startsWith](#startswith) [stripTags](#striptags) [studly](#studly) [substr](#substr) [substrCount](#substrcount) [substrReplace](#substrreplace) [swap](#swap) [take](#take) [test](#test) [title](#title) [toBase64](#tobase64) [toBoolean](#toboolean) [toDate](#todate) [toFloat](#tofloat) [toInteger](#tointeger) [toString](#tostring) [transliterate](#transliterate) [trim](#trim) [ucfirst](#ucfirst) [ucsplit](#ucsplit) [ucwords](#ucwords) [unless](#unless) [unwrap](#unwrap) [upper](#upper) [value](#value) [when](#when) [whenContains](#whencontains) [whenContainsAll](#whencontainsall) [whenDoesntEndWith](#whendoesntendwith) [whenDoesntStartWith](#whendoesntstartwith) [whenEmpty](#whenempty) [whenEndsWith](#whenendswith) [whenExactly](#whenexactly) [whenIs](#whenis) [whenIsAscii](#whenisascii) [whenIsUlid](#whenisulid) [whenIsUuid](#whenisuuid) [whenNotEmpty](#whennotempty) [whenNotExactly](#whennotexactly) [whenStartsWith](#whenstartswith) [whenTest](#whentest) [wordCount](#wordcount) [words](#words) [wordWrap](#wordwrap) [wrap](#wrap)

</div>

## Stringable Utilities Details

### after

Return the remainder of a string after the first occurrence of a given value.

```javascript
import { of } from "@tolki/str";

of("This is my name").after("This is").toString();
// => " my name"
```

Fluent form of [`after()`](./string-utilities-list.md#after).

### afterLast

Return the remainder of a string after the last occurrence of a given value.

```javascript
import { of } from "@tolki/str";

of("App\\Http\\Controllers\\Controller").afterLast("\\").toString();
// => "Controller"
```

Fluent form of [`afterLast()`](./string-utilities-list.md#afterlast).

### apa

Convert the given string to APA-style title case.

```javascript
import { of } from "@tolki/str";

of("a nice title uses the correct case").apa().toString();
// => "A Nice Title Uses the Correct Case"
```

Fluent form of [`apa()`](./string-utilities-list.md#apa).

### append

Append the given values to the string.

```javascript
import { of } from "@tolki/str";

of("Taylor").append(" Otwell").toString();
// => "Taylor Otwell"
```

### ascii

Transliterate a UTF-8 value to ASCII.

```javascript
import { of } from "@tolki/str";

of("ü").ascii().toString();
// => "u"
```

Fluent form of [`ascii()`](./string-utilities-list.md#ascii).

### basename

Get the trailing name component of the path.

```javascript
import { of } from "@tolki/str";

of("/foo/bar/baz").basename().toString();
// => "baz"

of("/foo/bar/baz.jpg").basename(".jpg").toString();
// => "baz"
```

### before

Get the portion of a string before the first occurrence of a given value.

```javascript
import { of } from "@tolki/str";

of("This is my name").before("my name").toString();
// => "This is "
```

Fluent form of [`before()`](./string-utilities-list.md#before).

### beforeLast

Get the portion of a string before the last occurrence of a given value.

```javascript
import { of } from "@tolki/str";

of("This is my name").beforeLast("is").toString();
// => "This "
```

Fluent form of [`beforeLast()`](./string-utilities-list.md#beforelast).

### between

Get the portion of a string between two given values.

```javascript
import { of } from "@tolki/str";

of("This is my name").between("This", "name").toString();
// => " is my "
```

Fluent form of [`between()`](./string-utilities-list.md#between).

### betweenFirst

Get the smallest possible portion of a string between two given values.

```javascript
import { of } from "@tolki/str";

of("[a] bc [d]").betweenFirst("[", "]").toString();
// => "a"
```

Fluent form of [`betweenFirst()`](./string-utilities-list.md#betweenfirst).

### camel

Convert a value to camel case.

```javascript
import { of } from "@tolki/str";

of("foo_bar").camel().toString();
// => "fooBar"
```

Fluent form of [`camel()`](./string-utilities-list.md#camel).

### charAt

Get the character at the specified index.

```javascript
import { of } from "@tolki/str";

of("This is my name.").charAt(6);
// => "s"
```

Fluent form of [`charAt()`](./string-utilities-list.md#charat).

### chopEnd

Remove the given string if it exists at the end of the current string.

```javascript
import { of } from "@tolki/str";

of("https://laravel.com").chopEnd(".com").toString();
// => "https://laravel"

of("http://laravel.com").chopEnd([".com", ".io"]).toString();
// => "http://laravel"
```

Fluent form of [`chopEnd()`](./string-utilities-list.md#chopend).

### chopStart

Remove the given string if it exists at the start of the current string.

```javascript
import { of } from "@tolki/str";

of("https://laravel.com").chopStart("https://").toString();
// => "laravel.com"

of("http://laravel.com").chopStart(["https://", "http://"]).toString();
// => "laravel.com"
```

Fluent form of [`chopStart()`](./string-utilities-list.md#chopstart).

### contains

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

Fluent form of [`contains()`](./string-utilities-list.md#contains).

### containsAll

Determine if a given string contains all array values.

```javascript
import { of } from "@tolki/str";

of("This is my name").containsAll(["my", "name"]);
// => true

of("This is my name").containsAll(["MY", "NAME"], true);
// => true
```

Fluent form of [`containsAll()`](./string-utilities-list.md#containsall).

### convertCase

Convert the case of a string.

```javascript
import { of, CaseTypes } from "@tolki/str";

of("Hello World").convertCase(CaseTypes.upper).toString();
// => "HELLO WORLD"
```

### counted

Get the plural form of an English word with the count prepended.

```javascript
import { of } from "@tolki/str";

of("order").counted(1).toString();
// => "1 order"

of("order").counted(1000).toString();
// => "1,000 orders"
```

Fluent form of [`counted()`](./string-utilities-list.md#counted).

### deduplicate

Replace consecutive instances of a given character with a single character.

```javascript
import { of } from "@tolki/str";

of("The   Laravel   Framework").deduplicate().toString();
// => "The Laravel Framework"

of("The---Laravel---Framework").deduplicate("-").toString();
// => "The-Laravel-Framework"
```

Fluent form of [`deduplicate()`](./string-utilities-list.md#deduplicate).

### dirname

Get the parent directory's path.

```javascript
import { of } from "@tolki/str";

of("/foo/bar/baz").dirname().toString();
// => "/foo/bar"

of("/foo/bar/baz").dirname(2).toString();
// => "/foo"
```

### doesntContain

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

Fluent form of [`doesntContain()`](./string-utilities-list.md#doesntcontain).

### doesntEndWith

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

Fluent form of [`doesntEndWith()`](./string-utilities-list.md#doesntendwith).

### doesntStartWith

Determine if a given string doesn't start with a given substring.

```javascript
import { of } from "@tolki/str";

of("This is my name").doesntStartWith("That");
// => true

of("This is my name").doesntStartWith(["What", "That", "There"]);
// => true
```

Fluent form of [`doesntStartWith()`](./string-utilities-list.md#doesntstartwith).

### dump

Dump the string.

```javascript
import { of } from "@tolki/str";

of("Laravel").dump();
```

### endsWith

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

Fluent form of [`endsWith()`](./string-utilities-list.md#endswith).

### exactly

Determine if the string is an exact match with the given value.

```javascript
import { of } from "@tolki/str";

of("Laravel").exactly("Laravel");
// => true
```

### excerpt

Extracts an excerpt from text that matches the first instance of a phrase.

```javascript
import { of } from "@tolki/str";

of("This is my name").excerpt("my", { radius: 3 });
// => "...is my na..."

of("This is my name").excerpt("name", { radius: 3, omission: "(...) " });
// => "(...) my name"
```

Fluent form of [`excerpt()`](./string-utilities-list.md#excerpt).

### explode

Explode the string into an array.

```javascript
import { of } from "@tolki/str";

of("foo bar baz").explode(" ");
// => ["foo", "bar", "baz"]
```

::: info
`explode` returns an array, where Laravel returns a collection.
:::

### finish

Cap a string with a single instance of a given value.

```javascript
import { of } from "@tolki/str";

of("this/string").finish("/").toString();
// => "this/string/"

of("this/string/").finish("/").toString();
// => "this/string/"
```

Fluent form of [`finish()`](./string-utilities-list.md#finish).

### fromBase64

Decode the Base64 encoded string.

```javascript
import { of } from "@tolki/str";

String(of("TGFyYXZlbA==").fromBase64());
// => "Laravel"
```

::: info
With `strict` set to `true`, input that is not valid Base64 returns `false`, where Laravel returns an empty string.
:::

Fluent form of [`fromBase64()`](./string-utilities-list.md#frombase64).

### headline

Convert the given string to proper case for each word.

```javascript
import { of } from "@tolki/str";

of("taylor_otwell").headline().toString();
// => "Taylor Otwell"

of("EmailNotificationSent").headline().toString();
// => "Email Notification Sent"
```

Fluent form of [`headline()`](./string-utilities-list.md#headline).

### initials

Convert the given string to only its initials.

```javascript
import { of } from "@tolki/str";

of("Taylor Otwell").initials().upper().toString();
// => "TO"
```

Fluent form of [`initials()`](./string-utilities-list.md#initials).

### inlineMarkdown

Convert inline Markdown into HTML.

```javascript
import { of } from "@tolki/str";

of("**Laravel**").inlineMarkdown().toString();
// => "<strong>Laravel</strong>"
```

Fluent form of [`inlineMarkdown()`](./string-utilities-list.md#inlinemarkdown).

### is

Determine if a given string matches a given pattern.

```javascript
import { of } from "@tolki/str";

of("foobar").is("foo*");
// => true

of("foobar").is("baz*");
// => false
```

Fluent form of [`is()`](./string-utilities-list.md#is).

### isAscii

Determine if a given string is 7 bit ASCII.

```javascript
import { of } from "@tolki/str";

of("Taylor").isAscii();
// => true

of("ü").isAscii();
// => false
```

Fluent form of [`isAscii()`](./string-utilities-list.md#isascii).

### isBlank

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

### isEmpty

Determine if the given string is empty.

```javascript
import { of } from "@tolki/str";

of("  ").trim().isEmpty();
// => true

of("Laravel").trim().isEmpty();
// => false
```

### isJson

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

Fluent form of [`isJson()`](./string-utilities-list.md#isjson).

### isMatch

Determine if a given string matches a given pattern.

```javascript
import { of } from "@tolki/str";

of("foo bar").isMatch("/foo (.*)/");
// => true

of("laravel").isMatch("/foo (.*)/");
// => false
```

Fluent form of [`isMatch()`](./string-utilities-list.md#ismatch).

### isNotBlank

Determine if the given string is not blank.

```javascript
import { of } from "@tolki/str";

of("   ").isNotBlank();
// => false

of("Laravel").isNotBlank();
// => true
```

### isNotEmpty

Determine if the given string is not empty.

```javascript
import { of } from "@tolki/str";

of("  ").trim().isNotEmpty();
// => false

of("Laravel").trim().isNotEmpty();
// => true
```

### isUlid

Determine if a given string is a valid ULID.

```javascript
import { of } from "@tolki/str";

of("01gd6r360bp37zj17nxb55yv40").isUlid();
// => true

of("Taylor").isUlid();
// => false
```

Fluent form of [`isUlid()`](./string-utilities-list.md#isulid).

### isUrl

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

Fluent form of [`isUrl()`](./string-utilities-list.md#isurl).

### isUuid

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

Fluent form of [`isUuid()`](./string-utilities-list.md#isuuid).

### jsonSerialize

Convert the object to a string when JSON encoded.

```javascript
import { of } from "@tolki/str";

of("Laravel").jsonSerialize();
// => "Laravel"
```

### kebab

Convert a string to kebab case.

```javascript
import { of } from "@tolki/str";

of("fooBar").kebab().toString();
// => "foo-bar"
```

Fluent form of [`kebab()`](./string-utilities-list.md#kebab).

### lcfirst

Make a string's first character lowercase.

```javascript
import { of } from "@tolki/str";

of("Foo Bar").lcfirst().toString();
// => "foo Bar"
```

Fluent form of [`lcfirst()`](./string-utilities-list.md#lcfirst).

### length

Return the length of the given string.

```javascript
import { of } from "@tolki/str";

of("Laravel").length();
// => 7
```

Fluent form of [`length()`](./string-utilities-list.md#length).

### limit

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

Fluent form of [`limit()`](./string-utilities-list.md#limit).

### lower

Convert the given string to lower-case.

```javascript
import { of } from "@tolki/str";

of("LARAVEL").lower().toString();
// => "laravel"
```

Fluent form of [`lower()`](./string-utilities-list.md#lower).

### ltrim

Left trim the string of the given characters.

```javascript
import { of } from "@tolki/str";

of("  Laravel  ").ltrim().toString();
// => "Laravel  "

of("/Laravel/").ltrim("/").toString();
// => "Laravel/"
```

Fluent form of [`ltrim()`](./string-utilities-list.md#ltrim).

### markdown

Convert GitHub flavored Markdown into HTML.

```javascript
import { of } from "@tolki/str";

of("# Laravel").markdown().toString();
// => "<h1>Laravel</h1>\n"
```

Fluent form of [`markdown()`](./string-utilities-list.md#markdown).

### mask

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

Fluent form of [`mask()`](./string-utilities-list.md#mask).

### match

Get the string matching the given pattern.

```javascript
import { of } from "@tolki/str";

of("foo bar").match("/bar/").toString();
// => "bar"

of("foo bar").match("/foo (.*)/").toString();
// => "bar"
```

Fluent form of [`match()`](./string-utilities-list.md#match).

### matchAll

Get the string matching the given pattern.

```javascript
import { of } from "@tolki/str";

of("bar foo bar").matchAll("/bar/");
// => ["bar", "bar"]

of("bar fun bar fly").matchAll("/f(\\w*)/");
// => ["un", "ly"]
```

::: info
`matchAll` returns an array, where Laravel returns a collection.
:::

Fluent form of [`matchAll()`](./string-utilities-list.md#matchall).

### newLine

Append a new line to the string.

```javascript
import { of } from "@tolki/str";

of("Laravel").newLine().append("Framework").toString();
// => "Laravel\nFramework"
```

### numbers

Remove all non-numeric characters from a string.

```javascript
import { of } from "@tolki/str";

of("(555) 123-4567").numbers().toString();
// => "5551234567"
```

Fluent form of [`numbers()`](./string-utilities-list.md#numbers).

### padBoth

Pad both sides of the string with another.

```javascript
import { of } from "@tolki/str";

of("James").padBoth(10, "_").toString();
// => "__James___"

of("James").padBoth(10).toString();
// => "  James   "
```

Fluent form of [`padBoth()`](./string-utilities-list.md#padboth).

### padLeft

Pad the left side of the string with another.

```javascript
import { of } from "@tolki/str";

of("James").padLeft(10, "-=").toString();
// => "-=-=-James"

of("James").padLeft(10).toString();
// => "     James"
```

Fluent form of [`padLeft()`](./string-utilities-list.md#padleft).

### padRight

Pad the right side of the string with another.

```javascript
import { of } from "@tolki/str";

of("James").padRight(10, "-").toString();
// => "James-----"

of("James").padRight(10).toString();
// => "James     "
```

Fluent form of [`padRight()`](./string-utilities-list.md#padright).

### pascal

Convert the string to Pascal case.

```javascript
import { of } from "@tolki/str";

of("foo bar").pascal().toString();
// => "FooBar"
```

Fluent form of [`pascal()`](./string-utilities-list.md#pascal).

### pipe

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

### plural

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

Fluent form of [`plural()`](./string-utilities-list.md#plural).

### pluralPascal

Pluralize the last word of an English, Pascal caps case string.

```javascript
import { of } from "@tolki/str";

of("VerifiedHuman").pluralPascal().toString();
// => "VerifiedHumans"
```

Fluent form of [`pluralPascal()`](./string-utilities-list.md#pluralpascal).

### pluralStudly

Pluralize the last word of an English, studly caps case string.

```javascript
import { of } from "@tolki/str";

of("VerifiedHuman").pluralStudly().toString();
// => "VerifiedHumans"
```

Fluent form of [`pluralStudly()`](./string-utilities-list.md#pluralstudly).

### position

Find the multi-byte safe position of the first occurrence of the given substring.

```javascript
import { of } from "@tolki/str";

of("Hello, World!").position("Hello");
// => 0

of("Hello, World!").position("W");
// => 7
```

Fluent form of [`position()`](./string-utilities-list.md#position).

### prepend

Prepend the given values to the string.

```javascript
import { of } from "@tolki/str";

of("Framework").prepend("Laravel ").toString();
// => "Laravel Framework"
```

### remove

Remove any occurrence of the given string in the subject.

```javascript
import { of } from "@tolki/str";

of("Arkansas is quite beautiful!").remove("quite ").toString();
// => "Arkansas is beautiful!"
```

Fluent form of [`remove()`](./string-utilities-list.md#remove).

### repeat

Repeat the string.

```javascript
import { of } from "@tolki/str";

of("a").repeat(5).toString();
// => "aaaaa"
```

Fluent form of [`repeat()`](./string-utilities-list.md#repeat).

### replace

Replace the given value in the given string.

```javascript
import { of } from "@tolki/str";

of("Laravel 6.x").replace("6.x", "7.x").toString();
// => "Laravel 7.x"
```

Fluent form of [`replace()`](./string-utilities-list.md#replace).

### replaceArray

Replace a given value in the string sequentially with an array.

```javascript
import { of } from "@tolki/str";

of("The event will take place between ? and ?")
  .replaceArray("?", ["8:30", "9:00"])
  .toString();
// => "The event will take place between 8:30 and 9:00"
```

Fluent form of [`replaceArray()`](./string-utilities-list.md#replacearray).

### replaceEnd

Replace the last occurrence of a given value if it appears at the end of the string.

```javascript
import { of } from "@tolki/str";

of("Hello World").replaceEnd("World", "Laravel").toString();
// => "Hello Laravel"

of("Hello World").replaceEnd("Hello", "Laravel").toString();
// => "Hello World"
```

Fluent form of [`replaceEnd()`](./string-utilities-list.md#replaceend).

### replaceFirst

Replace the first occurrence of a given value in the string.

```javascript
import { of } from "@tolki/str";

of("the quick brown fox jumps over the lazy dog")
  .replaceFirst("the", "a")
  .toString();
// => "a quick brown fox jumps over the lazy dog"
```

Fluent form of [`replaceFirst()`](./string-utilities-list.md#replacefirst).

### replaceLast

Replace the last occurrence of a given value in the string.

```javascript
import { of } from "@tolki/str";

of("the quick brown fox jumps over the lazy dog")
  .replaceLast("the", "a")
  .toString();
// => "the quick brown fox jumps over a lazy dog"
```

Fluent form of [`replaceLast()`](./string-utilities-list.md#replacelast).

### replaceMatches

Replace the patterns matching the given regular expression.

```javascript
import { of } from "@tolki/str";

of("(+1) 501-555-1000").replaceMatches("/[^A-Za-z0-9]+/", "").toString();
// => "15015551000"
```

::: info
A pattern with a possessive quantifier such as `++` does not work yet, so Laravel's `/[^A-Za-z0-9]++/` example is written here with `+` ([#183](https://github.com/abetwothree/tolki/issues/183)).
:::

Fluent form of [`replaceMatches()`](./string-utilities-list.md#replacematches).

### replaceStart

Replace the first occurrence of the given value if it appears at the start of the string.

```javascript
import { of } from "@tolki/str";

of("Hello World").replaceStart("Hello", "Laravel").toString();
// => "Laravel World"

of("Hello World").replaceStart("World", "Laravel").toString();
// => "Hello World"
```

Fluent form of [`replaceStart()`](./string-utilities-list.md#replacestart).

### reverse

Reverse the string.

```javascript
import { of } from "@tolki/str";

of("Hello World").reverse().toString();
// => "dlroW olleH"
```

Fluent form of [`reverse()`](./string-utilities-list.md#reverse).

### rtrim

Right trim the string of the given characters.

```javascript
import { of } from "@tolki/str";

of("  Laravel  ").rtrim().toString();
// => "  Laravel"

of("/Laravel/").rtrim("/").toString();
// => "/Laravel"
```

Fluent form of [`rtrim()`](./string-utilities-list.md#rtrim).

### scan

Parse input from a string to an array, according to a format.

```javascript
import { of } from "@tolki/str";

of("filename.jpg").scan("%[^.].%s");
// => ["filename", "jpg"]
```

::: info
`scan` returns an array, where Laravel returns a collection.
:::

### singular

Get the singular form of an English word.

```javascript
import { of } from "@tolki/str";

of("cars").singular().toString();
// => "car"

of("children").singular().toString();
// => "child"
```

Fluent form of [`singular()`](./string-utilities-list.md#singular).

### slug

Generate a URL friendly "slug" from a given string.

```javascript
import { of } from "@tolki/str";

of("Laravel Framework").slug("-").toString();
// => "laravel-framework"
```

Fluent form of [`slug()`](./string-utilities-list.md#slug).

### snake

Convert a string to snake case.

```javascript
import { of } from "@tolki/str";

of("fooBar").snake().toString();
// => "foo_bar"
```

Fluent form of [`snake()`](./string-utilities-list.md#snake).

### split

Split a string using a regular expression or by length.

```javascript
import { of } from "@tolki/str";

of("one, two, three").split("[\\s,]+");
// => ["one", "two", "three"]
```

::: info
`split` returns an array, where Laravel returns a collection. It takes the pattern without the `/…/` delimiters Laravel's pattern has ([#185](https://github.com/abetwothree/tolki/issues/185)).
:::

### squish

Remove all "extra" blank space from the given string.

```javascript
import { of } from "@tolki/str";

of("    laravel    framework    ").squish().toString();
// => "laravel framework"
```

Fluent form of [`squish()`](./string-utilities-list.md#squish).

### start

Begin a string with a single instance of a given value.

```javascript
import { of } from "@tolki/str";

of("this/string").start("/").toString();
// => "/this/string"

of("/this/string").start("/").toString();
// => "/this/string"
```

Fluent form of [`start()`](./string-utilities-list.md#start).

### startsWith

Determine if a given string starts with a given substring.

```javascript
import { of } from "@tolki/str";

of("This is my name").startsWith("This");
// => true

of("This is my name").startsWith(["This", "That"]);
// => true
```

Fluent form of [`startsWith()`](./string-utilities-list.md#startswith).

### stripTags

Strip HTML and PHP tags from the given string.

```javascript
import { of } from "@tolki/str";

of('<a href="https://laravel.com">Taylor <b>Otwell</b></a>')
  .stripTags()
  .toString();
// => "Taylor Otwell"
```

::: info
`stripTags` takes no allowed-tags argument, so it removes every tag, where Laravel keeps the tags you allow ([#184](https://github.com/abetwothree/tolki/issues/184)).
:::

Fluent form of [`stripTags()`](./string-utilities-list.md#striptags).

### studly

Convert a value to studly caps case.

```javascript
import { of } from "@tolki/str";

of("foo_bar").studly().toString();
// => "FooBar"
```

Fluent form of [`studly()`](./string-utilities-list.md#studly).

### substr

Returns the portion of the string specified by the start and length parameters.

```javascript
import { of } from "@tolki/str";

of("Laravel Framework").substr(8).toString();
// => "Framework"

of("Laravel Framework").substr(8, 5).toString();
// => "Frame"
```

Fluent form of [`substr()`](./string-utilities-list.md#substr).

### substrCount

Returns the number of substring occurrences.

```javascript
import { of } from "@tolki/str";

of("bannana").substrCount("an");
// => 2
```

Fluent form of [`substrCount()`](./string-utilities-list.md#substrcount).

### substrReplace

Replace text within a portion of a string.

```javascript
import { of } from "@tolki/str";

of("1300").substrReplace(":", 2).toString();
// => "13:"

of("The Framework").substrReplace(" Laravel", 3, 0).toString();
// => "The Laravel Framework"
```

Fluent form of [`substrReplace()`](./string-utilities-list.md#substrreplace).

### swap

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

Fluent form of [`swap()`](./string-utilities-list.md#swap).

### take

Take the first or last `limit` characters.

```javascript
import { of } from "@tolki/str";

of("Build something amazing!").take(5).toString();
// => "Build"
```

Fluent form of [`take()`](./string-utilities-list.md#take).

### test

Determine if the string matches the given pattern.

```javascript
import { of } from "@tolki/str";

of("Laravel Framework").test("/Laravel/");
// => true
```

### title

Convert the given string to proper case.

```javascript
import { of } from "@tolki/str";

of("a nice title uses the correct case").title().toString();
// => "A Nice Title Uses The Correct Case"
```

Fluent form of [`title()`](./string-utilities-list.md#title).

### toBase64

Convert the string to Base64 encoding.

```javascript
import { of } from "@tolki/str";

of("Laravel").toBase64().toString();
// => "TGFyYXZlbA=="
```

Fluent form of [`toBase64()`](./string-utilities-list.md#tobase64).

### toBoolean

Get the underlying string value as a boolean.

```javascript
import { of } from "@tolki/str";

of("true").toBoolean();
// => true
```

### toDate

Get the underlying string value as a Date instance.

```javascript
import { of } from "@tolki/str";

of("2026-01-02T03:04:05Z").toDate()?.toISOString();
// => "2026-01-02T03:04:05.000Z"
```

A text such as `2026-01-02 03:04:05` or `2026-01-02` names no time zone, so it is read in the zone that you set with [`useTimezone()`](../support/helpers-list.md#usetimezone) or [`withTimezone()`](../support/helpers-list.md#withtimezone). If you set none, a day alone is midnight in UTC, where Laravel takes midnight in the zone of your app: see [The time zone of a date](../arrays-objects/php-semantics.md#the-time-zone-of-a-date). Any other text, such as `July 1, 2026`, is read by JavaScript's own rules. <!-- docs/php-parity/Str/date-as-text.json, "toDate-round-trip-new-york", "toDate-day" -->

```javascript
import { of } from "@tolki/str";
import { withTimezone } from "@tolki/support";

withTimezone("America/New_York", () =>
  of("2026-01-02 03:04:05").toDate()?.toISOString(),
);
// => "2026-01-02T08:04:05.000Z"
```

### toFloat

Get the underlying string value as a float.

```javascript
import { of } from "@tolki/str";

of("3.14").toFloat();
// => 3.14
```

### toInteger

Get the underlying string value as an integer.

```javascript
import { of } from "@tolki/str";

of("42").toInteger();
// => 42
```

### toString

Get the underlying string value.

```javascript
import { of } from "@tolki/str";

of("Laravel").toString();
// => "Laravel"
```

### transliterate

Transliterate a string to its closest ASCII representation.

```javascript
import { of } from "@tolki/str";

of("ⓣⓔⓢⓣ@ⓛⓐⓡⓐⓥⓔⓛ.ⓒⓞⓜ").transliterate().toString();
// => "test@laravel.com"
```

Fluent form of [`transliterate()`](./string-utilities-list.md#transliterate).

### trim

Trim the string of the given characters.

```javascript
import { of } from "@tolki/str";

of("  Laravel  ").trim().toString();
// => "Laravel"

of("/Laravel/").trim("/").toString();
// => "Laravel"
```

Fluent form of [`trim()`](./string-utilities-list.md#trim).

### ucfirst

Make a string's first character uppercase.

```javascript
import { of } from "@tolki/str";

of("foo bar").ucfirst().toString();
// => "Foo bar"
```

Fluent form of [`ucfirst()`](./string-utilities-list.md#ucfirst).

### ucsplit

Split a string by uppercase characters.

```javascript
import { of } from "@tolki/str";

of("Foo Bar").ucsplit();
// => ["Foo ", "Bar"]
```

::: info
`ucsplit` returns an array, where Laravel returns a collection.
:::

Fluent form of [`ucsplit()`](./string-utilities-list.md#ucsplit).

### ucwords

Capitalize the first character of each word in a string.

```javascript
import { of } from "@tolki/str";

of("laravel framework").ucwords().toString();
// => "Laravel Framework"
```

Fluent form of [`ucwords()`](./string-utilities-list.md#ucwords).

### unless

Apply the callback if the given "value" is (or resolves to) falsy.

```javascript
import { of } from "@tolki/str";

of("Taylor")
  .unless(false, (string) => string.append(" Otwell"))
  .toString();
// => "Taylor Otwell"
```

The value follows [PHP truthiness](../arrays-objects/php-semantics.md#truthiness). `"0"`, `""`, `0`, `null`, `undefined`, `false` and an empty array, plain object, `Map` or `Set` are falsy. Any other object is truthy.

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

### unwrap

Unwrap the string with the given strings.

```javascript
import { of } from "@tolki/str";

of("-Laravel-").unwrap("-").toString();
// => "Laravel"

of('{framework: "Laravel"}').unwrap("{", "}").toString();
// => 'framework: "Laravel"'
```

Fluent form of [`unwrap()`](./string-utilities-list.md#unwrap).

### upper

Convert the given string to upper-case.

```javascript
import { of } from "@tolki/str";

of("laravel").upper().toString();
// => "LARAVEL"
```

Fluent form of [`upper()`](./string-utilities-list.md#upper).

### value

Get the underlying string value.

```javascript
import { of } from "@tolki/str";

of("Laravel").value();
// => "Laravel"
```

### when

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

The value follows [PHP truthiness](../arrays-objects/php-semantics.md#truthiness). `"0"`, `""`, `0`, `null`, `undefined`, `false` and an empty array, plain object, `Map` or `Set` are falsy. Any other object is truthy.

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

### whenContains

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

### whenContainsAll

Execute the given callback if the string contains all array values.

```javascript
import { of } from "@tolki/str";

of("tony stark")
  .whenContainsAll(["tony", "stark"], (string) => string.title())
  .toString();
// => "Tony Stark"
```

### whenDoesntEndWith

Execute the given callback if the string doesn't end with a given substring.

```javascript
import { of } from "@tolki/str";

of("disney world")
  .whenDoesntEndWith("land", (string) => string.title())
  .toString();
// => "Disney World"
```

### whenDoesntStartWith

Execute the given callback if the string doesn't start with a given substring.

```javascript
import { of } from "@tolki/str";

of("disney world")
  .whenDoesntStartWith("land", (string) => string.title())
  .toString();
// => "Disney World"
```

### whenEmpty

Execute the given callback if the string is empty.

```javascript
import { of } from "@tolki/str";

of("  ")
  .trim()
  .whenEmpty((string) => string.prepend("Laravel"))
  .toString();
// => "Laravel"
```

### whenEndsWith

Execute the given callback if the string ends with a given substring.

```javascript
import { of } from "@tolki/str";

of("disney world")
  .whenEndsWith("world", (string) => string.title())
  .toString();
// => "Disney World"
```

### whenExactly

Execute the given callback if the string is an exact match with the given value.

```javascript
import { of } from "@tolki/str";

of("laravel")
  .whenExactly("laravel", (string) => string.title())
  .toString();
// => "Laravel"
```

### whenIs

Execute the given callback if the string matches a given pattern.

```javascript
import { of } from "@tolki/str";

of("foo/bar")
  .whenIs("foo/*", (string) => string.append("/baz"))
  .toString();
// => "foo/bar/baz"
```

### whenIsAscii

Execute the given callback if the string is 7 bit ASCII.

```javascript
import { of } from "@tolki/str";

of("laravel")
  .whenIsAscii((string) => string.title())
  .toString();
// => "Laravel"
```

### whenIsUlid

Execute the given callback if the string is a valid ULID.

```javascript
import { of } from "@tolki/str";

of("01gd6r360bp37zj17nxb55yv40")
  .whenIsUlid((string) => string.substr(0, 8))
  .toString();
// => "01gd6r36"
```

### whenIsUuid

Execute the given callback if the string is a valid UUID.

```javascript
import { of } from "@tolki/str";

of("a0a2a2d2-0b87-4a18-83f2-2529882be2de")
  .whenIsUuid((string) => string.substr(0, 8))
  .toString();
// => "a0a2a2d2"
```

### whenNotEmpty

Execute the given callback if the string is not empty.

```javascript
import { of } from "@tolki/str";

of("Framework")
  .whenNotEmpty((string) => string.prepend("Laravel "))
  .toString();
// => "Laravel Framework"
```

### whenNotExactly

Execute the given callback if the string is not an exact match with the given value.

```javascript
import { of } from "@tolki/str";

of("framework")
  .whenNotExactly("laravel", (string) => string.title())
  .toString();
// => "Framework"
```

### whenStartsWith

Execute the given callback if the string starts with a given substring.

```javascript
import { of } from "@tolki/str";

of("disney world")
  .whenStartsWith("disney", (string) => string.title())
  .toString();
// => "Disney World"
```

### whenTest

Execute the given callback if the string matches the given pattern.

```javascript
import { of } from "@tolki/str";

of("laravel framework")
  .whenTest("/laravel/", (string) => string.title())
  .toString();
// => "Laravel Framework"
```

### wordCount

Get the number of words a string contains.

```javascript
import { of } from "@tolki/str";

of("Hello, world!").wordCount();
// => 2
```

Fluent form of [`wordCount()`](./string-utilities-list.md#wordcount).

### words

Limit the number of words in a string.

```javascript
import { of } from "@tolki/str";

of("Perfectly balanced, as all things should be.").words(3, " >>>").toString();
// => "Perfectly balanced, as >>>"
```

Fluent form of [`words()`](./string-utilities-list.md#words).

### wordWrap

Wrap a string to a given number of characters.

```javascript
import { of } from "@tolki/str";

of("The quick brown fox").wordWrap(10).toString();
// => "The quick\nbrown fox"
```

Fluent form of [`wordWrap()`](./string-utilities-list.md#wordwrap).

### wrap

Wrap the string with the given strings.

```javascript
import { of } from "@tolki/str";

of("Laravel").wrap('"').toString();
// => '"Laravel"'

of("is").wrap("This ", " Laravel!").toString();
// => "This is Laravel!"
```

Fluent form of [`wrap()`](./string-utilities-list.md#wrap).
