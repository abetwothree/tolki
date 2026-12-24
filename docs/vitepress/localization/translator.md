# Translator Reference

These are the exports of `@tolki/lang`: the `Translator` class with Laravel's public methods, the stateless functions, and the helpers `__`, `trans` and `transChoice` that `createHelpers` binds to a translator. Sections are alphabetical. Methods are called on a translator, so each example builds one from a small lines object. See [Installation & Usage](./index.md) for the shape of the lines.

## Translator Reference

<div class="collection-method-list" markdown="1">

[\_\_](#__) [addLines](#addlines) [array](#array) [bindLang](#bindlang) [choice](#choice) [choose](#choose) [createHelpers](#createhelpers) [createLang](#createlang) [determineLocalesUsing](#determinelocalesusing) [get](#get) [getFallback](#getfallback) [getLocale](#getlocale) [getPluralIndex](#getpluralindex) [handleMissingKeysUsing](#handlemissingkeysusing) [has](#has) [hasForLocale](#hasforlocale) [htmlLocale](#htmllocale) [locale](#locale) [localeTag](#localetag) [makeReplacements](#makereplacements) [normalizeLocale](#normalizelocale) [normalizeLocalesUsing](#normalizelocalesusing) [parseKey](#parsekey) [setFallback](#setfallback) [setLoaded](#setloaded) [setLocale](#setlocale) [string](#string) [stringable](#stringable) [trans](#trans) [transChoice](#transchoice) [Translator](#translator)

</div>

## Translator Details

### \_\_

Translate the given message. Exported as `__` from the object that `createHelpers` returns. It answers `null` for a `null` key.

Laravel: [`__()`](https://laravel.com/docs/localization#retrieving-translation-strings)

<!-- docs/php-parity/Helpers/__.json, "underscore-translates"; docs/php-parity/Helpers/__.json, "underscore-null-key" -->

```js
import { Translator, createHelpers } from "@tolki/lang";

const { __ } = createHelpers(
  new Translator({ en: { messages: { welcome: "Welcome, :name" } } }, "en"),
);

__("messages.welcome", { name: "ann" });
// => "Welcome, ann"

__(null);
// => null
```

### addLines

Add translation lines to the given locale.

Exported as the `addLines` method of `Translator`. Lines are keyed `group.item`, and the group `*` adds a JSON line. A key without a dot writes the item `""` of a group with that name, so `get("nodot")` answers `{ "": "v" }`. A package group takes its namespace as the third argument. The call merges into the lines the translator already holds and never changes the object you passed to the constructor. A JSON line's key is taken literally, dots included. <!-- docs/php-parity/Translator/addLines.json, "add-lines-merges-into-a-loaded-group"; docs/php-parity/Translator/addLines.json, "add-lines-json-group"; docs/php-parity/Translator/addLines.json, "add-lines-namespace"; docs/php-parity/Translator/addLines.json, "add-lines-key-without-dot" -->

Laravel: [`addLines()`](https://api.laravel.com/docs/master/Illuminate/Translation/Translator.html#method_addLines)

```js
import { Translator } from "@tolki/lang";

const lines = { en: { messages: { welcome: "Welcome" } } };
const translator = new Translator(lines, "en");

translator.addLines({ "messages.bye": "Bye", "*.Hello": "Hola" }, "en");
translator.addLines({ "mail.sent": "Sent" }, "en", "courier");

translator.get("messages");
// => { welcome: "Welcome", bye: "Bye" }

translator.get("Hello");
// => "Hola"

translator.get("courier::mail.sent");
// => "Sent"

lines;
// => { en: { messages: { welcome: "Welcome" } } }

translator.addLines({ nodot: "v" }, "en");

translator.get("nodot");
// => { "": "v" }
```

### array

Get the specified array translation value.

Exported as the `array` method of `Translator`. It answers a copy of the group, typed exactly, and throws `InvalidArgumentException` when the key names a line or nothing. <!-- docs/php-parity/Translator/array.json, "array-returns-group"; docs/php-parity/Translator/array.json, "array-throws-for-line"; docs/php-parity/Translator/array.json, "array-throws-for-missing-key" -->

Laravel: [`array()`](https://api.laravel.com/docs/master/Illuminate/Translation/Translator.html#method_array)

```js
import { Translator } from "@tolki/lang";

const translator = new Translator(
  { en: { g: { list: ["a", "b"], a: "A" } } },
  "en",
);

translator.array("g.list");
// => ["a", "b"]

translator.array("g.a");
// => throws InvalidArgumentException

translator.array("g.missing");
// => throws InvalidArgumentException
```

### bindLang

Wrap a lang's reads so each one reports to a tracker first.

<Badge type="info" text="JS only" />

Exported as `bindLang` from `@tolki/lang`. It takes a lang and a `track` function, calls `track()` before every read, and answers what the lang answers. The reads are `__`, `trans`, `transChoice`, `has`, `hasForLocale`, `getLocale`, `getFallback`, `isLocale` and `isLoaded`. The Vue, React and Svelte entries are built on it: the tracker is how a view learns what it reads.

```js
import { bindLang, createLang } from "@tolki/lang";

const lang = createLang({ locale: "en", lines: { en: { Hi: "Hi" } } });

let reads = 0;
const tracked = bindLang(lang, () => {
  reads += 1;
});

tracked.__("Hi");
// => "Hi"

tracked.getLocale();
// => "en"

reads;
// => 2
```

### choice

Get a translation according to an integer value.

Exported as the `choice` method of `Translator`. It reads the line with `get()`, adds `count` to the replacements unless you gave one, and picks the form with [`choose`](#choose) for the first locale that has the key, trying the requested locale and then the locales [`determineLocalesUsing`](#determinelocalesusing) gives, or the fallback locale. A key that names a group throws `TypeError`, as PHP's `explode()` does. With no fallback locale set, a key with no line uses plural index 0. <!-- docs/php-parity/Translator/choice.json, "choice-fills-count"; docs/php-parity/Translator/choice.json, "choice-determined-locale-group-zero"; docs/php-parity/Translator/choice.json, "choice-on-a-group-throws"; docs/php-parity/Translator/choice.json, "choice-without-fallback-uses-first-form" -->

Laravel: [`choice()`](https://laravel.com/docs/localization#pluralization)

```js
import { Translator } from "@tolki/lang";

const translator = new Translator(
  { en: { apples: "{0} none|[1,*] :count apples", g: { a: "A" } } },
  "en",
);

translator.choice("apples", 5);
// => "5 apples"

translator.choice("apples", 0);
// => "none"

translator.choice("g", 2);
// => throws TypeError
```

A countable number is counted: an array, a `Map`, a `Set` or an instance of a class with a `count()` method. A plain object counts its keys. <!-- docs/php-parity/Translator/choice.json, "choice-counts-list"; docs/php-parity/Translator/choice.json, "choice-counts-collection"; docs/php-parity/Translator/choice.json, "choice-counts-assoc-array" -->

```js
import { Translator } from "@tolki/lang";

const translator = new Translator(
  { en: { apples: "one|:count apples" } },
  "en",
);

translator.choice("apples", ["a", "b", "c"]);
// => "3 apples"
```

A `Map` or `Set` from another frame, such as an iframe, is not read as one: `choice()` counts it as 0. Copy it first, with `new Map(other)` or `new Set(other)`.

### choose

Select a proper translation string based on the given number.

Exported as `choose` from `@tolki/lang`. It splits the line on `|`, takes the first segment whose `{n}` or `[from,to]` condition matches, and otherwise picks the form the locale's plural rule gives. Pass the locale spelled as Laravel does, `en_US` and not `en-US`. See [`normalizeLocale`](#normalizelocale). <!-- docs/php-parity/MessageSelector/choose.json, "choose-laravel-data-00"; docs/php-parity/MessageSelector/choose.json, "choose-hyphen-locale" -->

Whitespace may pad a condition and its brackets, so `{0} none | { 1 } one` reads both conditions. Only spaces, tabs and line breaks count: a non-breaking space before a condition leaves the segment as text. <!-- docs/php-parity/MessageSelector/choose.json, "choose-condition-with-spaces-matches"; docs/php-parity/MessageSelector/choose.json, "choose-condition-after-nbsp-is-text" -->

Laravel: [`MessageSelector::choose()`](https://laravel.com/docs/localization#pluralization)

```js
import { choose } from "@tolki/lang";

choose("{0} none|{1} one|[2,*] many", 0, "en");
// => "none"

choose("{0} none|{1} one|[2,*] many", 1, "en");
// => "one"

choose("{0} none|{1} one|[2,*] many", 5, "en");
// => "many"

choose("item|items", 5, "en");
// => "items"

choose("{0} none | { 1 } one", 1, "en");
// => "one"
```

### createHelpers

Create `__`, `trans` and `transChoice` bound to one translator.

Exported as `createHelpers` from `@tolki/lang`. It keeps no state of its own, so two translators in two requests never share a locale.

Laravel: [`__()`, `trans()` and `trans_choice()`](https://laravel.com/docs/localization#retrieving-translation-strings)

```js
import { Translator, createHelpers } from "@tolki/lang";

const { __, trans, transChoice } = createHelpers(
  new Translator({ en: { Hi: "Hi", apples: "one|:count apples" } }, "en"),
);

__("Hi");
// => "Hi"

trans("Hi");
// => "Hi"

transChoice("apples", 2);
// => "2 apples"
```

### createLang

Create a translator that loads locales on demand and tells subscribers when its answers change.

<Badge type="info" text="JS only" />

Exported as `createLang` from `@tolki/lang`. The options are the starting `locale`, an optional `fallback`, the `lines` at hand, a `load` function that fetches a locale's lines, at once or as a promise, and an optional [normalizeLocalesUsing](#normalizelocalesusing) callback. A module namespace from `import()` is unwrapped to its default export. It answers the helpers `__`, `trans` and `transChoice`, the reads `has`, `hasForLocale`, `getLocale`, `getFallback`, `isLocale` and `isLoaded`, and the `translator` behind them.

- `ready` is a promise that settles once the starting locale and the fallback are loaded. It rejects when a load fails.
- `setLocale(locale)` and `setFallback(locale)` load the locale before they switch, and the last call wins. A failed load rejects and changes nothing. `setFallback(null)` clears the fallback.
- `load(locale)` fetches a locale without switching, and notifies subscribers only when it loaded something new.
- `subscribe(listener)` calls the listener after each change and returns a function that stops the calls. `getVersion()` counts the changes.

**Warning:** A listener that throws never stops a switch. Its error is rethrown in a microtask, which a browser reports as an uncaught error and Node treats as an uncaught exception, so a listener on a server must not throw.

A loaded file replaces each top-level key it holds, a group, a `namespace::group` or a JSON line. Lines added earlier with `addLines()` under other keys survive. A locale that holds `/`, `\`, `..` or a NUL byte throws `InvalidArgumentException` from `createLang`, `setLocale`, `setFallback` and `load`, without calling the loader. A synchronous loader that throws makes `createLang` throw. See [Loading locales on demand](./index.md#loading-locales-on-demand).

```js
import { createLang } from "@tolki/lang";

const files = {
  en: { Welcome: "Welcome" },
  es: { Welcome: "Bienvenido" },
};

const lang = createLang({
  locale: "en",
  load: async (locale) => files[locale],
});

await lang.ready;

let changes = 0;
lang.subscribe(() => {
  changes += 1;
});

lang.translator.addLines({ "extra.x": "X" }, "es");

await lang.setLocale("es");

lang.__("Welcome");
// => "Bienvenido"

lang.__("extra.x");
// => "X"

changes;
// => 1

lang.getVersion();
// => 2
```

With `normalizeLocalesUsing`, `createLang` converts the starting locale, the fallback, the keys of `lines` and every locale you pass to `setLocale`, `setFallback`, `load`, `isLocale` and `isLoaded`. The loader and the path check see the converted locale.

```js
import { createLang, normalizeLocale } from "@tolki/lang";

const lang = createLang({
  locale: "pt-BR",
  lines: { pt_BR: { Hello: "Olá" } },
  normalizeLocalesUsing: normalizeLocale,
});

lang.getLocale();
// => "pt_BR"

lang.__("Hello");
// => "Olá"
```

### determineLocalesUsing

Specify a callback that should be invoked to determine the applicable locale array.

Exported as the `determineLocalesUsing` method of `Translator`. The callback receives the locales a lookup would read, the locale and the fallback, and answers the ones it reads. Duplicates are dropped. <!-- docs/php-parity/Translator/determineLocalesUsing.json, "determine-locales-receives-locales"; docs/php-parity/Translator/determineLocalesUsing.json, "determine-locales-adds-locale"; docs/php-parity/Translator/determineLocalesUsing.json, "determine-locales-receives-duplicates" -->

Laravel: [`determineLocalesUsing()`](https://api.laravel.com/docs/master/Illuminate/Translation/Translator.html#method_determineLocalesUsing)

```js
import { Translator } from "@tolki/lang";

const translator = new Translator({ en: { g: { a: "A" } }, es: {} }, "es");

translator.get("g.a");
// => "g.a"

translator.determineLocalesUsing((locales) => [...locales, "en"]);

translator.get("g.a");
// => "A"
```

### get

Get the translation for the given key.

Exported as the `get` method of `Translator`. A key is a JSON line's whole key, or `group.item` (`ns::group.item` for a package). It answers the line with its placeholders replaced, a copy of the group for a group key, and the key itself when nothing matches. <!-- docs/php-parity/Translator/get.json, "get-json-line-replaces"; docs/php-parity/Translator/get.json, "get-missing-returns-key"; docs/php-parity/Translator/get.json, "get-whole-group-walks-replacements" -->

Laravel: [`get()`](https://laravel.com/docs/localization#retrieving-translation-strings)

```js
import { Translator } from "@tolki/lang";

const translator = new Translator(
  {
    en: {
      Hello: "Hello, :name",
      messages: { welcome: "Welcome, :name", bye: "Bye, :name" },
    },
  },
  "en",
);

translator.get("Hello", { name: "ann" });
// => "Hello, ann"

translator.get("messages.welcome", { name: "ann" });
// => "Welcome, ann"

translator.get("messages", { name: "ann" });
// => { welcome: "Welcome, ann", bye: "Bye, ann" }

translator.get("messages.missing");
// => "messages.missing"
```

A placeholder matches its name in three cases: `:name`, `:Name` and `:NAME`. The longest name is replaced first. <!-- docs/php-parity/Translator/makeReplacements.json, "replace-case-variants"; docs/php-parity/Translator/makeReplacements.json, "replace-longest-key-first" -->

Laravel: [`Replacing Parameters In Translation Strings`](https://laravel.com/docs/localization#replacing-parameters-in-translation-strings)

```js
import { Translator } from "@tolki/lang";

const translator = new Translator({ en: {} }, "en");

translator.get(":name :Name :NAME", { name: "ann" });
// => "ann Ann ANN"
```

The values print as PHP prints them: `null` is empty, `true` is `1`, `false` is empty, and a float such as `0.1 + 0.2` is `0.3`. <!-- docs/php-parity/Translator/makeReplacements.json, "replace-null-is-empty"; docs/php-parity/Translator/makeReplacements.json, "replace-bools"; docs/php-parity/Translator/makeReplacements.json, "replace-float" -->

```js
import { Translator } from "@tolki/lang";

const translator = new Translator({ en: {} }, "en");

translator.get(":a|:b|:c|:d", { a: null, b: true, c: false, d: 0.1 + 0.2 });
// => "|1||0.3"
```

### getFallback

Get the fallback locale being used.

Exported as the `getFallback` method of `Translator`. A new translator has none, so it answers `null`. <!-- docs/php-parity/Translator/getFallback.json, "fallback-starts-null"; docs/php-parity/Translator/getFallback.json, "fallback-is-set" -->

Laravel: [`getFallback()`](https://api.laravel.com/docs/master/Illuminate/Translation/Translator.html#method_getFallback)

```js
import { Translator } from "@tolki/lang";

const translator = new Translator({}, "en");

translator.getFallback();
// => null

translator.setFallback("es");

translator.getFallback();
// => "es"
```

### getLocale

Get the default locale being used.

Exported as the `getLocale` method of `Translator`, and as `locale`.

Laravel: [`getLocale()`](https://api.laravel.com/docs/master/Illuminate/Translation/Translator.html#method_getLocale)

<!-- docs/php-parity/Translator/getLocale.json, "get-locale-reads-current" -->

```js
import { Translator } from "@tolki/lang";

new Translator({}, "es").getLocale();
// => "es"
```

### getPluralIndex

Get the index to use for pluralization.

Exported as `getPluralIndex` from `@tolki/lang`. The rule comes from Laravel's table of locales, and an unknown or `null` locale gets the default rule, which is always index 0. The table spells locales `en_US`, so `en-US` is unknown. <!-- docs/php-parity/MessageSelector/getPluralIndex.json, "plural-index-ru"; docs/php-parity/MessageSelector/getPluralIndex.json, "plural-index-en-US"; docs/php-parity/MessageSelector/getPluralIndex.json, "plural-index-null-number" -->

Laravel: [`MessageSelector::getPluralIndex()`](https://laravel.com/docs/localization#pluralization-language)

```js
import { getPluralIndex } from "@tolki/lang";

getPluralIndex("en", 1);
// => 0

getPluralIndex("en", 5);
// => 1

getPluralIndex("ru", 2);
// => 1

getPluralIndex("en-US", 5);
// => 0
```

### handleMissingKeysUsing

Register a callback that is responsible for handling missing translation keys.

Exported as the `handleMissingKeysUsing` method of `Translator`, which answers the translator. The callback receives the key, the replacements, the locale and whether the fallback was read, and its answer takes the place of the key, with the replacements applied. It does not run for a found line, and `null` stops it. <!-- docs/php-parity/Translator/handleMissingKeysUsing.json, "missing-key-handler-receives-arguments"; docs/php-parity/Translator/handleMissingKeysUsing.json, "missing-key-handler-result-is-replaced"; docs/php-parity/Translator/handleMissingKeysUsing.json, "missing-key-handler-skipped-for-a-found-line"; docs/php-parity/Translator/handleMissingKeysUsing.json, "missing-key-handler-null-keeps-key" -->

Laravel: [`handleMissingKeysUsing()`](https://api.laravel.com/docs/master/Illuminate/Translation/Translator.html#method_handleMissingKeysUsing)

```js
import { Translator } from "@tolki/lang";

const translator = new Translator({ en: { Hi: "Hi" } }, "en");

translator.handleMissingKeysUsing(() => "Missing :x");

translator.get("nope", { x: "1" });
// => "Missing 1"

translator.get("Hi");
// => "Hi"

translator.handleMissingKeysUsing(null);

translator.get("nope");
// => "nope"
```

If the callback throws, it is switched off, because PHP resets its guard flag without `finally`. <!-- docs/php-parity/Translator/handleMissingKeysUsing.json, "missing-key-handler-throw-disables-it" -->

### has

Determine if a translation exists.

Exported as the `has` method of `Translator`. It reads the fallback locale unless you pass `false` as the third argument. A group line that is equal to its key does not count. The missing-key callback does not run. <!-- docs/php-parity/Translator/has.json, "has-reads-fallback"; docs/php-parity/Translator/has.json, "has-group-line-equal-to-key"; docs/php-parity/Translator/has.json, "has-skips-missing-key-handler" -->

Laravel: [`has()`](https://api.laravel.com/docs/master/Illuminate/Translation/Translator.html#method_has)

```js
import { Translator } from "@tolki/lang";

const translator = new Translator(
  { en: { g: { a: "A" } }, es: { g: { b: "B" } } },
  "es",
);

translator.setFallback("en");

translator.has("g.a");
// => true

translator.has("g.a", null, false);
// => false

translator.has("g.z");
// => false
```

### hasForLocale

Determine if a translation exists for a given locale.

Exported as the `hasForLocale` method of `Translator`. The fallback locale is ignored. <!-- docs/php-parity/Translator/hasForLocale.json, "has-for-locale-ignores-fallback" -->

Laravel: [`hasForLocale()`](https://api.laravel.com/docs/master/Illuminate/Translation/Translator.html#method_hasForLocale)

```js
import { Translator } from "@tolki/lang";

const translator = new Translator(
  { en: { g: { a: "A" } }, es: { g: { b: "B" } } },
  "es",
);

translator.setFallback("en");

translator.hasForLocale("g.a");
// => false

translator.hasForLocale("g.b");
// => true
```

### htmlLocale

Read the locale the page declares on its `<html lang>`.

<Badge type="info" text="JS only" />

Exported as `htmlLocale` from `@tolki/lang`. Pass the locales your lines hold. The tag must match one of them, ignoring case and treating `-` and `_` alike, and it answers the list's own spelling: `<html lang="pt-BR">` answers `pt_BR` when the list holds `pt_BR`, and `<html lang="sr-Latn">` answers `sr_Latn`. It answers `null` without a document, for an empty `lang`, or when no listed locale matches. Without a list, it answers the tag run through [`normalizeLocale`](#normalizelocale).

It needs a document, so the example does not run in Node.

```js
import { htmlLocale } from "@tolki/lang";

// With <html lang="pt-BR">:
htmlLocale(["pt_BR", "en"]); // "pt_BR"
htmlLocale(["en", "es"]); // null
htmlLocale(); // "pt_BR"

// With <html lang="sr-Latn">:
htmlLocale(["sr_Latn", "en"]); // "sr_Latn"
```

### locale

Get the default locale being used.

Exported as the `locale` method of `Translator`, an alias of [`getLocale`](#getlocale).

Laravel: [`locale()`](https://api.laravel.com/docs/master/Illuminate/Translation/Translator.html#method_locale)

<!-- docs/php-parity/Translator/getLocale.json, "locale-alias-reads-current" -->

```js
import { Translator } from "@tolki/lang";

new Translator({}, "es").locale();
// => "es"
```

### localeTag

<Badge type="info" text="JS only" />

Turn a locale spelled as Laravel does into the BCP 47 tag `Intl` reads.

Exported as `localeTag` from `@tolki/lang` and `@tolki/num`. A tag `Intl` cannot read comes back with only its underscores replaced.

```js
import { localeTag } from "@tolki/lang";

localeTag("pt_BR");
// => "pt-BR"

localeTag("zh_hant_tw");
// => "zh-Hant-TW"

new Date(Date.UTC(2026, 0, 2)).toLocaleDateString(localeTag("pt_BR"), {
  timeZone: "UTC",
});
// => "02/01/2026"
```

### makeReplacements

Make the place-holder replacements on a line.

Exported as `makeReplacements` from `@tolki/lang`. It replaces `:name`, `:Name` and `:NAME`, and a function value formats the text between `<name>` and `</name>`. The values are cast as PHP casts them. An array, or an object with no string form, throws `TypeError`. See [Differences from Laravel](./differences.md#objects-need-a-handler). <!-- docs/php-parity/Translator/makeReplacements.json, "replace-case-variants"; docs/php-parity/Translator/makeReplacements.json, "replace-tag"; docs/php-parity/Translator/makeReplacements.json, "replace-array-value-throws" -->

Laravel: [`makeReplacements()`](https://laravel.com/docs/localization#replacing-parameters-in-translation-strings)

```js
import { makeReplacements } from "@tolki/lang";

makeReplacements("Hello :name", { name: "ann" });
// => "Hello ann"

makeReplacements(":Name :NAME", { name: "ann" });
// => "Ann ANN"

makeReplacements("<b>hi</b>", { b: (text) => `[${text}]` });
// => "[hi]"

makeReplacements(":a", { a: [1] });
// => throws TypeError
```

::: warning
Tag callbacks and placeholder values are inserted unescaped, as in PHP, so never pass a line built from untrusted values to `v-html` or `dangerouslySetInnerHTML`. <!-- docs/php-parity/Translator/makeReplacements.json, "replace-value-keeps-html"; docs/php-parity/Translator/makeReplacements.json, "replace-tag" -->
:::

A list of values replaces `:0`, `:1` and so on. <!-- docs/php-parity/Translator/makeReplacements.json, "replace-list" -->

```js
import { makeReplacements } from "@tolki/lang";

makeReplacements(":0 and :1", ["tea", "milk"]);
// => "tea and milk"
```

### normalizeLocale

<Badge type="info" text="JS only" />

Turn a BCP 47 tag into the spelling Laravel's plural table uses.

Exported as `normalizeLocale` from `@tolki/lang`.

```js
import { normalizeLocale } from "@tolki/lang";

normalizeLocale("en-US");
// => "en_US"

normalizeLocale("pt-br");
// => "pt_BR"

normalizeLocale("fr");
// => "fr"

normalizeLocale("zh-hant-tw");
// => "zh_Hant_TW"
```

### normalizeLocalesUsing

<Badge type="info" text="JS only" />

Specify a callback that converts every locale the translator is given, such as `normalizeLocale`.

Exported as the `normalizeLocalesUsing` method of `Translator`. It is off by default, so a locale reads only the lines keyed with its exact spelling, as in Laravel. Once set, it converts the default locale, the fallback, and the locale you pass to any method. A locale then reads one key of your lines: the key spelled exactly as the converted locale, or else the first key that converts to it. Lines under other spellings are not read. The callback must give the same answer for its own answer, as `normalizeLocale` and `localeTag` do. Pass `null` to turn it off. <!-- docs/php-parity/Translator/get.json, "get-hyphen-locale-misses-underscore-lines"; docs/php-parity/Translator/choice.json, "choice-underscore-locale-uses-its-rule" -->

```js
import { normalizeLocale, Translator } from "@tolki/lang";

const translator = new Translator(
  { pt_BR: { messages: { apples: "uma maçã|:count maçãs" } } },
  "pt-BR",
).normalizeLocalesUsing(normalizeLocale);

translator.getLocale();
// => "pt_BR"

translator.choice("messages.apples", 2);
// => "2 maçãs"
```

### parseKey

Parse a key into namespace, group, and item.

Exported as the `parseKey` method of `Translator`. A key without a namespace has `*` for one, and a key that names a whole group has `null` for its item. <!-- docs/php-parity/Translator/parseKey.json, "parse-key-namespaced"; docs/php-parity/Translator/parseKey.json, "parse-key-group-only" -->

Laravel: [`parseKey()`](https://api.laravel.com/docs/master/Illuminate/Support/NamespacedItemResolver.html#method_parseKey)

```js
import { Translator } from "@tolki/lang";

const translator = new Translator({}, "en");

translator.parseKey("courier::mail.sent");
// => ["courier", "mail", "sent"]

translator.parseKey("messages");
// => ["*", "messages", null]

translator.parseKey("messages.welcome");
// => ["*", "messages", "welcome"]
```

### setFallback

Set the fallback locale being used.

Exported as the `setFallback` method of `Translator`. Pass `null` for none.

Laravel: [`setFallback()`](https://api.laravel.com/docs/master/Illuminate/Translation/Translator.html#method_setFallback)

<!-- docs/php-parity/Translator/getFallback.json, "fallback-is-set" -->

```js
import { Translator } from "@tolki/lang";

const translator = new Translator({ en: { Hi: "Hi" } }, "es");

translator.get("Hi");
// => "Hi"

translator.setFallback("en");

translator.getFallback();
// => "en"
```

### setLoaded

Set the loaded translation lines.

Exported as the `setLoaded` method of `Translator`. It replaces every line the translator holds. <!-- docs/php-parity/Translator/setLoaded.json, "set-loaded-replaces-lines" -->

Laravel: [`setLoaded()`](https://api.laravel.com/docs/master/Illuminate/Translation/Translator.html#method_setLoaded)

```js
import { Translator } from "@tolki/lang";

const translator = new Translator({ en: { Hi: "Hi" } }, "en");

translator.setLoaded({ en: { Hi: "Hello" } });

translator.get("Hi");
// => "Hello"
```

### setLocale

Set the default locale.

Exported as the `setLocale` method of `Translator`. A locale that holds `/`, `\`, `..` or a NUL byte throws `InvalidArgumentException`, and a region such as `en-US` is accepted. <!-- docs/php-parity/Translator/setLocale.json, "set-locale-accepts-region"; docs/php-parity/Translator/setLocale.json, "set-locale-rejects-parent-path"; docs/php-parity/Translator/setLocale.json, "set-locale-keeps-previous-locale" -->

Laravel: [`setLocale()`](https://api.laravel.com/docs/master/Illuminate/Translation/Translator.html#method_setLocale)

```js
import { Translator } from "@tolki/lang";

const translator = new Translator({}, "en");

translator.setLocale("pt-BR");

translator.getLocale();
// => "pt-BR"

translator.setLocale("../etc");
// => throws InvalidArgumentException

translator.getLocale();
// => "pt-BR"
```

### string

Get the specified string translation value.

Exported as the `string` method of `Translator`. It throws `InvalidArgumentException` when the key names a group. A key with no line answers the key. <!-- docs/php-parity/Translator/string.json, "string-returns-line"; docs/php-parity/Translator/string.json, "string-throws-for-group"; docs/php-parity/Translator/string.json, "string-returns-missing-key" -->

Laravel: [`string()`](https://api.laravel.com/docs/master/Illuminate/Translation/Translator.html#method_string)

```js
import { Translator } from "@tolki/lang";

const translator = new Translator({ en: { g: { a: "A" } } }, "en");

translator.string("g.a");
// => "A"

translator.string("g.zzz");
// => "g.zzz"

translator.string("g");
// => throws InvalidArgumentException
```

### stringable

Add a handler to be executed in order to format a given class to a string during translation replacements.

Exported as the `stringable` method of `Translator`. It takes the class and the handler. The handler runs for exact instances of the class, not for a subclass, and its output is cased like any other value. The handler of `Date` also gets a `Date` from another frame, such as an iframe. <!-- docs/php-parity/Translator/stringable.json, "stringable-handler-formats-its-class"; docs/php-parity/Translator/stringable.json, "stringable-handler-output-is-cased"; docs/php-parity/Translator/stringable.json, "stringable-handler-skips-a-subclass" -->

Laravel: [`Object Replacement Formatting`](https://laravel.com/docs/localization#object-replacement-formatting)

```js
import { Translator } from "@tolki/lang";

class Money {
  constructor(cents) {
    this.cents = cents;
  }
}

const translator = new Translator({ en: {} }, "en");

translator.stringable(Money, (money) => `$${money.cents / 100}`);

translator.get("Total: :total", { total: new Money(550) });
// => "Total: $5.5"
```

### trans

Translate the given message. Exported as `trans` from the object that `createHelpers` returns. With no key it answers the translator.

Laravel: [`trans()`](https://laravel.com/docs/localization#retrieving-translation-strings)

<!-- docs/php-parity/Helpers/trans.json, "trans-translates"; docs/php-parity/Helpers/trans.json, "trans-without-key-returns-translator" -->

```js
import { Translator, createHelpers } from "@tolki/lang";

const translator = new Translator({ en: { Hi: "Hi" } }, "en");
const { trans } = createHelpers(translator);

trans("Hi");
// => "Hi"

trans() === translator;
// => true
```

### transChoice

Translates the given message based on a count. Exported as `transChoice` from the object that `createHelpers` returns, the port of `trans_choice()`. It calls [`choice`](#choice).

Laravel: [`trans_choice()`](https://laravel.com/docs/localization#pluralization)

<!-- docs/php-parity/Helpers/trans_choice.json, "trans-choice-with-fallback"; docs/php-parity/Helpers/trans_choice.json, "trans-choice-without-fallback" -->

```js
import { Translator, createHelpers } from "@tolki/lang";

const translator = new Translator(
  { en: { apples: "one|:count apples" } },
  "en",
);
const { transChoice } = createHelpers(translator);

transChoice("apples", 3);
// => "3 apples"
```

### Translator

Create a new translator instance.

Exported as the class `Translator` from `@tolki/lang`. It takes the lines, one object per locale, and the default locale. The lines you pass count as already loaded, and the translator never changes them. Every group `get()` returns is a fresh copy. A key, group or locale named `constructor` or `__proto__` reads only own data.

Laravel: [`Translator`](https://api.laravel.com/docs/master/Illuminate/Translation/Translator.html)

```js
import { Translator } from "@tolki/lang";

const lines = { en: { g: { a: "A" } } };
const translator = new Translator(lines, "en");

translator.get("g").a = "changed";

translator.get("g.a");
// => "A"

translator.get("constructor");
// => "constructor"
```
