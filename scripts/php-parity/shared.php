<?php

/**
 * Helper functions and fixture classes the probe scripts share.
 */

declare(strict_types=1);

use Illuminate\Container\Container;
use Illuminate\Contracts\Support\Arrayable;
use Illuminate\Contracts\Support\Jsonable;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\LazyCollection;
use Illuminate\Support\Number;
use Illuminate\Support\Sleep;
use Illuminate\Support\Str;
use Illuminate\Support\Stringable;
use Illuminate\Tests\Support\TestArrayableObject;
use Illuminate\Tests\Support\TestJsonSerializeObject;
use Illuminate\Tests\Support\TestJsonSerializeWithScalarValueObject;
use Illuminate\Tests\Support\TestJsonableObject;
use Illuminate\Tests\Support\TestTraversableAndJsonSerializableObject;
use Illuminate\Translation\ArrayLoader;
use Illuminate\Translation\MessageSelector;
use Illuminate\Translation\Translator;
use Symfony\Component\VarDumper\VarDumper;

require_once repoRoot() . '/packages/collection/stubs/Common.php';

/** The one fixture every row that can use it uses: keys 0..3, values 10..40. */
function nums(): array
{
    return [10, 20, 30, 40];
}

/**
 * `Arr::push()` takes `$array` by reference AND returns `Arr::set()`'s value,
 * which is the INNERMOST container for a dotted key (Arr.php::push). The port
 * returns the whole array, so `after` is the row the TypeScript pins.
 */
function pushed(array $array, string|int|null $key, mixed ...$values): array
{
    $returned = Arr::push($array, $key, ...$values);

    return ['returned' => $returned, 'after' => $array];
}

// D1 — PHP 8 loose comparison. Every pair here becomes a literal in equality.spec.ts.
class StringableProbe
{
    public function __construct(private string $value)
    {
    }

    public function __toString(): string
    {
        return $this->value;
    }
}

/** A plain object with an own field, for the probes that write through a nested object. */
class D4Point
{
    public function __construct(public int $x) {}
}

/** A class whose name the class-value probes pass where Laravel takes a value, a key path or a callback. */
class Gh196Panel {}

/** Counts each call of useAsCallable(), and can answer false, so a probe sees which methods ask an override. */
class Gh196AskedCollection extends Collection
{
    public int $asked = 0;

    public bool $refuses = false;

    /** Determine if the given value is callable, but not a string. */
    protected function useAsCallable($value)
    {
        $this->asked++;

        return ! $this->refuses && parent::useAsCallable($value);
    }
}

/** Refuses in the new instances median() builds too, which setting `$refuses` on one instance does not reach. */
class Gh196RefusingCollection extends Gh196AskedCollection
{
    public bool $refuses = true;
}

/** Never finds the first item with first(), so a probe sees whether a method reads the items through it. */
class Gh196PastFirstCollection extends Collection
{
    /** Get the first item after the collection's first one passing the given truth test. */
    public function first(?callable $callback = null, $default = null)
    {
        return parent::first(
            fn ($item, $key) => $key > 0 && ($callback === null || $callback($item, $key)),
            $default,
        );
    }
}

/** Upper-cases each value valueRetriever() reads, so a probe sees which methods use an override of it. */
class Gh196UpperCasingCollection extends Collection
{
    /** Get a value retrieving callback. */
    protected function valueRetriever($value)
    {
        $retrieve = parent::valueRetriever($value);

        return fn (...$arguments) => strtoupper($retrieve(...$arguments));
    }
}

/** A Collection whose constructor keys its rows by id, so keys() and values() key their lists again. */
class Gh203KeyedRows extends Collection
{
    /** Key the items by id. */
    public function __construct($items = [])
    {
        parent::__construct(collect($this->getArrayableItems($items))->keyBy('id')->all());
    }
}

/** A model made from one row's attributes, or from whatever else it is handed. */
class Gh203Model
{
    public $n;

    /** Read the row's `n`, or hold the value itself. */
    public function __construct($attributes)
    {
        $this->n = is_array($attributes) ? $attributes['n'] : $attributes;
    }
}

/** A Collection whose constructor casts each item to a model, so keys() hands back models of its keys. */
class Gh203Models extends Collection
{
    /** Cast each item, keeping its key. */
    public function __construct($items = [])
    {
        parent::__construct(array_map(
            fn ($item) => $item instanceof Gh203Model ? $item : new Gh203Model($item),
            $this->getArrayableItems($items),
        ));
    }
}

/** A Collection whose all() hides the rows that are not live. */
class Gh203Published extends Collection
{
    /** Keep the live rows, each under its key. */
    public function all()
    {
        return array_filter($this->items, fn ($item) => $item['live']);
    }
}

/** A Collection whose all() upper-cases each row's `n`. */
class Gh203UpperCased extends Collection
{
    /** Upper-case each `n`, each row under its key. */
    public function all()
    {
        return array_map(fn ($item) => ['n' => strtoupper($item['n'])], $this->items);
    }
}

/** A Collection whose all() sorts its rows by key. */
class Gh203KeySorted extends Collection
{
    /** Sort a copy of the items by key. */
    public function all()
    {
        $items = $this->items;
        ksort($items);

        return $items;
    }
}

/** A Collection whose has() records the type of each key and gives one answer for all of them. */
class Gh203Has extends Collection
{
    public array $asked = [];

    /** Hold the items and the answer has() gives. */
    public function __construct($items = [], private mixed $answer = true)
    {
        parent::__construct($items);
    }

    /** Record the type of the key and give the answer. */
    public function has($key)
    {
        $this->asked[] = get_debug_type($key);

        return $this->answer;
    }

    /** Answer every key alike, so no key has to be stored. */
    public function offsetGet($key): mixed
    {
        return 'read';
    }
}

/** Rows that hold no key named after `Gh196Panel`. */
function gh196Rows(): array
{
    return [['a' => 2], ['a' => 1]];
}

/** A list holding the class name as a plain value. */
function gh196Values(): array
{
    return [1, Gh196Panel::class, 2];
}

/** Rethrow a TypeError without its ", called in <path>" tail, which would put an absolute path in a transcript. */
function withoutCallSite(callable $run): mixed
{
    try {
        return $run();
    } catch (TypeError $e) {
        throw new TypeError(explode(', called in', $e->getMessage())[0]);
    }
}

/** The out-of-order backing every order probe below starts from. */
function d8Base(): array
{
    return [2 => 'c', 0 => 'a', 1 => 'b'];
}

/** Capture the three views a Collection exposes, in one row. */
function d8Views(Collection $collection): array
{
    return [
        'all' => $collection->all(),
        'values' => $collection->values()->all(),
        'keys' => $collection->keys()->all(),
    ];
}

/** A real Arrayable: the interface PHP's `getArrayableItems` actually tests for. */
class D8Arrayable implements Arrayable
{
    public function toArray(): array
    {
        return [4, 5, 6];
    }
}

/** The out-of-order backing every order probe below starts from. */
function e0Base(): array
{
    return [2 => 'c', 0 => 'a', 1 => 'b'];
}

/** Capture the three views a Collection exposes, in one row. */
function e0Views(Collection $collection): array
{
    return [
        'all' => $collection->all(),
        'values' => $collection->values()->all(),
        'keys' => $collection->keys()->all(),
    ];
}

/** Record one `Collection::search` call under a label. */
function search(string $label, string $expression, array $items, mixed $needle, bool $strict): void
{
    probe($label, $expression, fn () => (new Collection($items))->search($needle, $strict));
}

// ---- 1. Traversable backing: what the JS Set and generator have to match.
/** The Traversable every probe below starts from, equal to the list [1, 2]. */
function traversable(): Generator
{
    yield 1;
    yield 2;
}

/** A generator over 1..$n that records each number it yields in $read, so a probe can count how far a caller read. */
function countedGenerator(int $n, array &$read): Generator
{
    for ($i = 1; $i <= $n; $i++) {
        $read[] = $i;

        yield $i;
    }
}

// ---- 4. An empty dot-path segment.
/** Run one `Arr::set` on a fresh empty array and record what it wrote. */
function setOn(string $label, string $expression, string $key): void
{
    probe($label, $expression, function () use ($key) {
        $target = [];
        Arr::set($target, $key, 9);

        return $target;
    });
}

const OUT_OF_ORDER = [2 => 'c', 0 => 'a', 1 => 'b'];

const MIXED = ['x' => 1, 0 => 2, 'y' => 3];

/**
 * Encode $value so JSON keeps its key order: each non-list array, at any depth, becomes a list of [key, value] pairs.
 *
 * @example pairs([2 => 'c', 0 => 'a']); -> [[2, 'c'], [0, 'a']]
 */
function arrayablePairs(mixed $value): mixed
{
    if ($value instanceof Arrayable) {
        $value = $value->toArray();
    }

    if (! is_array($value)) {
        return $value;
    }

    if (array_is_list($value)) {
        return array_map(arrayablePairs(...), $value);
    }

    $out = [];

    foreach ($value as $key => $item) {
        $out[] = [$key, arrayablePairs($item)];
    }

    return $out;
}

/** Hand $call a key-recording callback that answers $answer, and return the keys it saw in order. */
function keysSeen(callable $call, mixed $answer = true): array
{
    $seen = [];

    $call(function ($value, $key) use (&$seen, $answer) {
        $seen[] = $key;

        return $answer instanceof Closure ? $answer($value, $key) : $answer;
    });

    return $seen;
}

/** A stateful callback that answers true for its first $n calls and false after that. */
function firstVisits(int $n): Closure
{
    $calls = 0;

    return function () use (&$calls, $n): bool {
        return ++$calls <= $n;
    };
}

/**
 * Run $run, capturing every E_DEPRECATED it raises, and return the result together with
 * the messages. PHP 8.5 deprecates a null and a fractional float array key.
 */
function withDeprecations(callable $run): array
{
    $deprecations = [];

    set_error_handler(function (int $level, string $message) use (&$deprecations): bool {
        $deprecations[] = $message;

        return true;
    }, E_DEPRECATED);

    try {
        $result = $run();
    } finally {
        restore_error_handler();
    }

    return ['result' => $result, 'deprecations' => $deprecations];
}

/**
 * Run $draw 50 times and return the answer every run gave; throw if any two runs differ.
 *
 * A draw of every item is deterministic, since `Randomizer::pickArrayKeys` keeps the array's own order.
 */
function everyDrawAgrees(callable $draw): mixed
{
    $first = $draw();

    for ($run = 1; $run < 50; $run++) {
        if ($draw() !== $first) {
            throw new RuntimeException('Two draws differed, so this answer is not deterministic.');
        }
    }

    return $first;
}

/**
 * Probe one Collection mutator twice: what the call returns ("-returns"), and the
 * collection's items afterwards ("-remaining").
 */
function mutation(string $label, string $expression, array $items, callable $mutate): void
{
    probe("{$label}-returns", $expression, fn () => arrayablePairs($mutate(new Collection($items))));

    probe("{$label}-remaining", "{$expression}; \$c->all()", function () use ($items, $mutate) {
        $c = new Collection($items);
        $mutate($c);

        return arrayablePairs($c->all());
    });
}

/** Record [key, chunk handed in] for every chunkWhile callback call, answering $answer. */
function chunkWhileSeen(array $items, bool $answer): array
{
    $seen = [];

    (new Collection($items))->chunkWhile(function ($value, $key, $chunk) use (&$seen, $answer) {
        $seen[] = [$key, arrayablePairs($chunk->all())];

        return $answer;
    });

    return $seen;
}

/**
 * Encode $value so JSON keeps its key order: each non-list array, at any depth, becomes a list of [key, value] pairs.
 *
 * @example pairs(['b' => 1, 'a' => 2]); -> [['b', 1], ['a', 2]]
 */
function pairs(mixed $value): mixed
{
    if ($value instanceof Collection) {
        $value = $value->all();
    }

    if (! is_array($value)) {
        return $value;
    }

    if (array_is_list($value)) {
        return array_map(pairs(...), $value);
    }

    $out = [];

    foreach ($value as $key => $item) {
        $out[] = [$key, pairs($item)];
    }

    return $out;
}

/** Hand containsStrict a key-recording callback that answers $answer($value), and return the keys it saw in order. */
function containsStrictKeysSeen(Collection $collection, Closure $answer): array
{
    $seen = [];

    $collection->containsStrict(function ($value, $key) use (&$seen, $answer) {
        $seen[] = $key;

        return $answer($value);
    });

    return $seen;
}

// ---- Family A ------------------------------------------------------------

class C32ASub extends Collection {}

class C32AArrayableAndJsonSerializable implements Arrayable, JsonSerializable {
    public function toArray() { return ['from' => 'toArray']; }
    public function jsonSerialize(): mixed { return ['from' => 'jsonSerialize']; }
}

class C32AArrayableAndJsonable implements Arrayable, Jsonable {
    public function toArray() { return ['from' => 'toArray']; }
    public function toJson($options = 0) { return '{"from":"toJson"}'; }
}

class C32ABadJsonable implements Jsonable {
    public function toJson($options = 0) { return 'not-json'; }
}

class C32AThrowingJsonable implements Jsonable {
    public function toJson($options = 0) { throw new RuntimeException('toJson failed'); }
}

class C32AJsonSerializeToString implements JsonSerializable {
    public function jsonSerialize(): string { return 'foobar'; }
}

class C32AParent {}

class C32AChild extends C32AParent {}

// ---- Family C ------------------------------------------------------------

enum C32StaffEnum
{
    case Taylor;
    case Joe;
}

/** The items ['a', 'b'] (or ['a'] alone), as a list or keyed 'x', 'y'. */
function c32c_items(bool $keyed, bool $one = false): array
{
    $items = $keyed ? ['x' => 'a', 'y' => 'b'] : ['a', 'b'];

    return $one ? array_slice($items, 0, 1, true) : $items;
}

/** What $run answers for a callback answering '0', [] and new DateTime('@0'), or the short name of what it throws. */
function c32c_truthiness(callable $run): array
{
    return array_map(function ($result) use ($run) {
        try {
            return pairs($run(fn () => $result));
        } catch (\Throwable $e) {
            return (new ReflectionClass($e))->getShortName();
        }
    }, ['0', [], new DateTime('@0')]);
}

/** Three Collection rows, 'k' => b, a, b and 'v' => 1, 2, 3, as a list or keyed 'x', 'y', 'z'. */
function c32c_rows(bool $keyed): Collection
{
    $rows = [new Collection(['k' => 'b', 'v' => 1]), new Collection(['k' => 'a', 'v' => 2]), new Collection(['k' => 'b', 'v' => 3])];

    return new Collection($keyed ? array_combine(['x', 'y', 'z'], $rows) : $rows);
}

/** What $run answers, or the class and message of what it throws. */
function c32c_outcome(callable $run): mixed
{
    try {
        return $run();
    } catch (\Throwable $e) {
        return [get_class($e), $e->getMessage()];
    }
}

/** The rows as a list, or keyed 'x', 'y', 'z' in order. */
function c32d_items(bool $keyed, array $rows): Collection
{
    return new Collection($keyed ? array_combine(array_slice(['x', 'y', 'z'], 0, count($rows)), $rows) : $rows);
}

/** The c32c rows as plain arrays, the shape a JS Map row stands for. */
function c32d_array_rows(bool $keyed): Collection
{
    $rows = [['k' => 'b', 'v' => 1], ['k' => 'a', 'v' => 2], ['k' => 'b', 'v' => 3]];

    return new Collection($keyed ? array_combine(['x', 'y', 'z'], $rows) : $rows);
}

/** An ArrayAccess that is not Enumerable, whose offsetExists is isset. */
class C32D_Access implements ArrayAccess
{
    public function __construct(private array $items) {}
    public function offsetExists(mixed $offset): bool { return isset($this->items[$offset]); }
    public function offsetGet(mixed $offset): mixed { return $this->items[$offset]; }
    public function offsetSet(mixed $offset, mixed $value): void { $this->items[$offset] = $value; }
    public function offsetUnset(mixed $offset): void { unset($this->items[$offset]); }
}

/** An ArrayAccess whose offsetExists gives the same answer for every offset. */
class C32D_AnsweringAccess implements ArrayAccess
{
    public function __construct(private array $items, private mixed $answer) {}
    #[\ReturnTypeWillChange]
    public function offsetExists(mixed $offset) { return $this->answer; }
    public function offsetGet(mixed $offset): mixed { return $this->items[$offset]; }
    public function offsetSet(mixed $offset, mixed $value): void { $this->items[$offset] = $value; }
    public function offsetUnset(mixed $offset): void { unset($this->items[$offset]); }
}

/** An object with one public property that holds null. */
class C32D_Point { public $p = null; }

/** An ArrayAccess row whose offsets answer apart from its public properties. */
class C32D_SelectAccess implements ArrayAccess
{
    public $a = 'prop-a';
    public $p = 'prop-p';
    public $q = null;
    public function __construct(private array $items) {}
    public function offsetExists(mixed $offset): bool { return array_key_exists($offset, $this->items); }
    public function offsetGet(mixed $offset): mixed { return $this->items[$offset]; }
    public function offsetSet(mixed $offset, mixed $value): void { $this->items[$offset] = $value; }
    public function offsetUnset(mixed $offset): void { unset($this->items[$offset]); }
}

/** An ArrayAccess row that counts the offsetExists and offsetGet calls it answers. */
class C32D_CountingAccess implements ArrayAccess
{
    public int $exists = 0;
    public int $gets = 0;
    public function __construct(private array $items) {}
    public function offsetExists(mixed $offset): bool { $this->exists++; return array_key_exists($offset, $this->items); }
    public function offsetGet(mixed $offset): mixed { $this->gets++; return $this->items[$offset]; }
    public function offsetSet(mixed $offset, mixed $value): void { $this->items[$offset] = $value; }
    public function offsetUnset(mixed $offset): void { unset($this->items[$offset]); }
}

// ---- Family E ------------------------------------------------------------

enum C32E_Pure { case A; }

enum C32E_Int: int { case A = 1; case B = 2; }

enum C32E_Str: string { case A = 'A'; case B = 'B'; }

enum C32E_Staff { case Taylor; case Joe; case James; }

class C32E_Args { public array $args; public function __construct(...$args) { $this->args = $args; } }

class C32E_Accessor { public function __construct(protected array $attributes) {}
    public function __get($k) { return $k === 'some' ? $this->attributes['some'] : null; }
    public function __isset($k) { return $k === 'some'; } }

/** Each entry as [key, gettype(key), value]; nested Collections become ['Collection' => entries], preserving order. */
function c32e_pairs($items): array { $out = []; foreach ($items as $k => $v) { $out[] = [$k, gettype($k), $v instanceof Collection ? ['Collection' => c32e_pairs($v)] : $v]; } return $out; }

/** Every argument list eachSpread() hands its callback, in the order it calls it. */
function c32e_each_spread_args(Collection $c): array { $seen = []; $c->eachSpread(function (...$a) use (&$seen) { $seen[] = $a; }); return $seen; }

// ---- Family H ------------------------------------------------------------

class C32HUser { public function __construct(public $email) {} }

class C32HToString { public function __construct(public $v) {} public function __toString(): string { return 'S:'.$this->v; } }

class Task33Basket extends Collection {}

/**
 * Encode $value so JSON keeps what it is: a LazyCollection as ['lazy' => items], a Collection as
 * ['collection' => items], and a keyed array as a list of [key, value] pairs, since a JSON object loses key order.
 */
function shown(mixed $value): mixed
{
    if ($value instanceof LazyCollection) {
        return ['lazy' => shown($value->all())];
    }

    if ($value instanceof Collection) {
        return ['collection' => shown($value->all())];
    }

    if (! is_array($value)) {
        return $value;
    }

    if (array_is_list($value)) {
        return array_map(shown(...), $value);
    }

    $out = [];

    foreach ($value as $key => $item) {
        $out[] = [$key, shown($item)];
    }

    return $out;
}

/** What shift(...$count) answers on a collection of $items, and what the collection holds after. */
function shifted(mixed $items, mixed ...$count): array
{
    $collection = new Collection($items);

    return ['returned' => shown($collection->shift(...$count)), 'left' => $collection->all()];
}

/** Run each [$value, $charlist] case through Str::$method, recording [$value, $charlist, result]. */
function trimmed(string $method, array $cases): array
{
    return array_map(
        fn (array $case) => [...$case, $case[1] === null ? Str::$method($case[0]) : Str::$method(...$case)],
        $cases,
    );
}

/** Collapse a sorted list of code points into "XXXX" and "XXXX-YYYY" hex ranges. */
function codePointRanges(array $codePoints): array
{
    $ranges = [];

    foreach ($codePoints as $codePoint) {
        $last = array_key_last($ranges);

        if ($last !== null && $ranges[$last][1] === $codePoint - 1) {
            $ranges[$last][1] = $codePoint;
        } else {
            $ranges[] = [$codePoint, $codePoint];
        }
    }

    return array_map(
        fn (array $range) => $range[0] === $range[1] ? sprintf('%04X', $range[0]) : sprintf('%04X-%04X', ...$range),
        $ranges,
    );
}

/** The numbers every plural-rule row is asked about: integers, fractions and negatives. */
function langPluralNumbers(): array
{
    return [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 19, 20, 21, 22, 25, 100, 101, 102, 103, 104, 111, 112, 0.5, 1.5, 2.75, -1, -2, -11, -21];
}

/** Every locale `MessageSelector::getPluralIndex()` has a `case` for, in source order. */
function langSelectorLocales(): array
{
    $source = file_get_contents((new ReflectionClass(MessageSelector::class))->getFileName());
    preg_match_all("/case '([A-Za-z_]+)':/", $source, $matches);

    return $matches[1];
}

/** A Translator over the per-locale lines shape: an array is a group, anything else a JSON line. */
function langTranslator(array $lines, string $locale = 'en', ?string $fallback = null): Translator
{
    $loader = new ArrayLoader;

    foreach ($lines as $lineLocale => $entries) {
        $json = [];

        foreach ($entries as $key => $value) {
            if (! is_array($value)) {
                $json[$key] = $value;
            } elseif (str_contains((string) $key, '::')) {
                [$namespace, $group] = explode('::', (string) $key, 2);
                $loader->addMessages((string) $lineLocale, $group, $value, $namespace);
            } else {
                $loader->addMessages((string) $lineLocale, (string) $key, $value);
            }
        }

        $loader->addMessages((string) $lineLocale, '*', $json, '*');
    }

    $translator = new Translator($loader, $locale);

    if ($fallback !== null) {
        $translator->setFallback($fallback);
    }

    return $translator;
}

/** Make `__()`, `trans()` and `trans_choice()` read $translator. */
function langBind(Translator $translator): void
{
    Container::setInstance($container = new Container);
    $container->instance('translator', $translator);
}

class LangMoney
{
    public function __construct(public int $cents) {}

    public function __toString(): string
    {
        return '$' . $this->cents;
    }
}

class LangEuro extends LangMoney {}

class LangOpaque {}

/**
 * Run $run and return its result, or the class and message of what it throws, so one row can hold both.
 */
function attempt(callable $run): mixed
{
    try {
        return $run();
    } catch (Throwable $e) {
        return [get_class($e), $e->getMessage()];
    }
}

/** The numbers the Number::ordinal() probes convert; whole numbers stay PHP ints, as JavaScript's map to ints. */
function numberOrdinalInputs(): array
{
    return [
        0, 1, 2, 3, 4, 5, 6, 10, 11, 12, 13, 20, 21, 22, 23, 24, 25, 100, 101, 102, 103, 104, 111, 112, 121,
        1000, 1001, 1002, 1234567, 123456789012, -0.0, -1, -2, -11, -21, -1.5, 0.4, 0.5, 0.95, 1.4, 1.5,
        2.5, 3.5, 21.7, 1.25, 1.05, 12345.67, INF, NAN,
    ];
}

/** One locale per ICU ordinal rule set, plus the digit, grouping, script and fallback variants. */
function numberOrdinalLocales(): array
{
    return [
        'en', 'en_IN', 'bn', 'mr', 'agq', 'hi_Latn', 'de', 'fa', 'ccp', 'az_Cyrl', 'uz_Cyrl', 'fr', 'ar', 'ar_EG',
        'el', 'he', 'es', 'es_419', 'es_MX', 'ja', 'yue', 'zh_Hant_TW', 'pt', 'pt_BR', 'nl', 'ru', 'ca', 'it', 'ms',
        'ta', 'kk', 'ko', 'sv', 'af', 'az', 'ee', 'ga', 'ro', 'am', 'bg', 'fil', 'gu', 'hi', 'id', 'km', 'ky', 'lo',
        'th', 'uk', 'vi',
    ];
}

/** A number as a string JSON can hold: INF, -INF, NAN and -0 by name, any other number as json_encode() writes it. */
function numberSpelling(int|float $number): string
{
    return match (true) {
        is_nan($number) => 'NAN',
        is_infinite($number) => $number > 0 ? 'INF' : '-INF',
        $number === -0.0 && fdiv(1, $number) < 0 => '-0',
        default => (string) json_encode($number),
    };
}

/** An object with `__invoke()`, which `value()` returns as is because only a Closure counts. */
class SupportTestInvokable
{
    public function __invoke(): string
    {
        return 'called';
    }
}

/** A Countable with no `__toString()`, so `blank()` can only decide it by its count. */
class SupportTestCountable implements Countable
{
    public function __construct(private int $count) {}

    public function count(): int
    {
        return $this->count;
    }
}

/** A class with only `__toString()`, which PHP turns into a Stringable on its own. */
class SupportTestToString
{
    public function __construct(private string $text) {}

    public function __toString(): string
    {
        return $this->text;
    }
}

/** An object with a Closure of its own before its number, as a class field of JavaScript makes one. */
class Gh201ClosureFirst
{
    public Closure $toggle;

    public int $n;

    public function __construct(int $n)
    {
        $this->toggle = function (): void {};
        $this->n = $n;
    }
}

/** The same object with its Closure after its number. */
class Gh201ClosureLast
{
    public int $n;

    public Closure $toggle;

    public function __construct(int $n)
    {
        $this->n = $n;
        $this->toggle = function (): void {};
    }
}

/** A class whose `__toString()` throws. */
class Gh201Mute
{
    public function __toString(): string
    {
        throw new RuntimeException('no text');
    }
}

/** A class that counts how often its text is read, and gives the number as the text. */
class Gh201Reads
{
    private int $count = 0;

    public function __toString(): string
    {
        return ++$this->count . '-';
    }
}

enum SupportTestEnum: string
{
    case A = 'a';
}

enum SupportTestMarkupEnum: string
{
    case Bold = '<b>';
}

enum SupportTestIntEnum: int
{
    case Admin = 1;
}

/** An Htmlable whose `toHtml()` answers a fixed value, which `e()` returns unescaped. */
class SupportTestHtmlable implements \Illuminate\Contracts\Support\Htmlable
{
    public function __construct(private ?string $html) {}

    public function toHtml()
    {
        return $this->html;
    }
}

/** A DeferringDisplayableValue that resolves to a fixed value, which `e()` then escapes. */
class SupportTestDeferring implements \Illuminate\Contracts\Support\DeferringDisplayableValue
{
    public function __construct(private mixed $value) {}

    public function resolveDisplayableValue()
    {
        return $this->value;
    }
}

/** A fluent setter for `tap()`, whose proxy forwards the call and returns the object. */
class SupportTestNamed
{
    public ?string $name = null;

    public function setName(string $name): static
    {
        $this->name = $name;

        return $this;
    }
}

/** Runs `retry()` with sleeping faked, and reports the outcome, the attempts seen and each sleep in milliseconds. */
function retryProbe(callable $retry, int $failures, string $error = RuntimeException::class): array
{
    $sleeps = [];
    $attempts = [];

    Sleep::fake();
    Sleep::whenFakingSleep(function ($duration) use (&$sleeps): void {
        $sleeps[] = intdiv((int) $duration->totalMicroseconds, 1000);
    });

    $callback = function (int $attempt) use (&$attempts, $failures, $error): int {
        $attempts[] = $attempt;

        if ($attempt <= $failures) {
            throw new $error("failed {$attempt}");
        }

        return $attempt;
    };

    try {
        $outcome = ['value' => $retry($callback)];
    } catch (Throwable $e) {
        $outcome = ['threw' => get_class($e), 'message' => $e->getMessage()];
    } finally {
        Sleep::fake(false);
    }

    return $outcome + ['attempts' => $attempts, 'sleeps' => $sleeps];
}

// ---- GH-203: how data_get() reads an item's key -------------------------

/** An object row with public properties `a` and `id`. */
class Gh203Item
{
    /** Hold one row's value and index. */
    public function __construct(public $a, public $id) {}
}

/** An IteratorAggregate whose public property is not among the items it iterates. */
class Gh203Items implements IteratorAggregate
{
    public $own = 'own';

    /** Hold the items to iterate. */
    public function __construct(private array $items) {}

    /** Iterate the items. */
    public function getIterator(): Iterator
    {
        return new ArrayIterator($this->items);
    }
}

/** An iterable ArrayAccess over a list of rows, with a public property that is not one of them. */
class Gh203IterableAccess implements ArrayAccess, IteratorAggregate
{
    public $own = 'own';

    /** Hold the rows to read and iterate. */
    public function __construct(private array $items) {}

    /** Iterate the rows. */
    public function getIterator(): Iterator
    {
        return new ArrayIterator($this->items);
    }

    /** Determine whether an offset is held. */
    public function offsetExists(mixed $offset): bool
    {
        return array_key_exists($offset, $this->items);
    }

    /** Get the row at an offset. */
    public function offsetGet(mixed $offset): mixed
    {
        return $this->items[$offset];
    }

    /** Store a row at an offset. */
    public function offsetSet(mixed $offset, mixed $value): void
    {
        $this->items[$offset] = $value;
    }

    /** Remove an offset. */
    public function offsetUnset(mixed $offset): void
    {
        unset($this->items[$offset]);
    }
}

/** An iterable ArrayAccess over two items that holds every key but "" and answers with the type of the key it gets. */
class Gh203KeyTypes implements ArrayAccess, IteratorAggregate
{
    /** Iterate two items, under the keys 0 and 1. */
    public function getIterator(): Iterator
    {
        return new ArrayIterator([10, 20]);
    }

    /** Determine whether an offset is held, which "" alone is not, so a null cast to it shows. */
    public function offsetExists(mixed $offset): bool
    {
        return $offset !== '';
    }

    /** Get the type of the offset. */
    public function offsetGet(mixed $offset): mixed
    {
        return get_debug_type($offset);
    }

    /** Store nothing. */
    public function offsetSet(mixed $offset, mixed $value): void {}

    /** Remove nothing. */
    public function offsetUnset(mixed $offset): void {}
}

/** An Arrayable whose toArray() keys differ from its public property. */
class Gh203Arrayable implements Arrayable
{
    public $p = 5;

    /** Get the instance as an array. */
    public function toArray(): array
    {
        return ['x' => 10, 'y' => 20];
    }
}

/** Each kind of row GH-203 checks: [four rows whose key reads 3, 1, 1, 2, the key, the value contains() looks for]. */
function gh203Kinds(): array
{
    $kind = fn (mixed $key, Closure $row, mixed $needle = 1): array => [
        array_map($row, [3, 1, 1, 2], [0, 1, 2, 3]), $key, $needle,
    ];

    return [
        'collection-item' => $kind('a', fn ($n, $id) => new Collection(['a' => $n, 'id' => $id])),
        'instance' => $kind('a', fn ($n, $id) => new Gh203Item($n, $id)),
        'access-item' => $kind('a', fn ($n, $id) => new C32D_Access(['a' => $n, 'id' => $id])),
        'nested-collection' => $kind('c.a', fn ($n, $id) => ['c' => new Collection(['a' => $n]), 'id' => $id]),
        'wildcard' => $kind('a.*.b', fn ($n, $id) => ['a' => [['b' => $n]], 'id' => $id], [1]),
        'first' => $kind('a.{first}.b', fn ($n, $id) => ['a' => [['b' => $n], ['b' => 0]], 'id' => $id]),
        'last' => $kind('a.{last}.b', fn ($n, $id) => ['a' => [['b' => 0], ['b' => $n]], 'id' => $id]),
        'escaped-wildcard' => $kind('\*', fn ($n, $id) => ['*' => $n, 'id' => $id]),
        'dotted-literal' => $kind('a.b', fn ($n, $id) => ['a.b' => $n, 'id' => $id]),
        'array-path' => $kind(['a', 'b'], fn ($n, $id) => ['a' => ['b' => $n], 'id' => $id]),
        'empty-key' => $kind('', fn ($n, $id) => ['' => $n, 'id' => $id]),
        'integer-key' => $kind(0, fn ($n, $id) => [$n, $id]),
        'null-key' => $kind(null, fn ($n) => $n),
    ];
}

/** Each key of $result with the index of its row in $rows, since a row of objects encodes as {}. */
function gh203At(array $rows, iterable $result): array
{
    $at = [];

    foreach ($result as $key => $row) {
        $at[] = [$key, array_search($row, $rows, true)];
    }

    return $at;
}

/** Run $run and return its result with the level and text of each notice it raises, such as ['E_NOTICE', '…']. */
function gh203WithNotices(callable $run): array
{
    $levels = [E_NOTICE => 'E_NOTICE', E_WARNING => 'E_WARNING', E_DEPRECATED => 'E_DEPRECATED'];
    $notices = [];

    set_error_handler(function (int $level, string $message) use ($levels, &$notices): bool {
        $notices[] = [$levels[$level] ?? $level, $message];

        return true;
    });

    try {
        $result = $run();
    } finally {
        restore_error_handler();
    }

    return ['result' => $result, 'notices' => $notices];
}

// GH-209

/** A Jsonable whose JSON object lists its integer keys out of ascending order. */
class Gh209Jsonable implements Jsonable
{
    /** Get the object as JSON. */
    public function toJson($options = 0)
    {
        return '{"2":"c","0":"a"}';
    }
}

/** A Jsonable that can also be iterated, over items its JSON does not list. */
class Gh209IterableJsonable extends ArrayObject implements Jsonable
{
    /** Get the object as JSON. */
    public function toJson($options = 0)
    {
        return '["decoded"]';
    }
}

/** A Jsonable that also serializes as items its JSON does not list. */
class Gh209SerializableJsonable extends Gh209Jsonable implements JsonSerializable
{
    /** Name the method that gave the items. */
    public function jsonSerialize(): mixed
    {
        return ['from' => 'jsonSerialize'];
    }
}

/** A JsonSerializable that serializes as whatever it was given, which it also holds in a public property. */
class Gh209JsonSerializable implements JsonSerializable
{
    /** Hold the value to serialize as. */
    public function __construct(public mixed $serialized) {}

    /** Give the value it was given. */
    public function jsonSerialize(): mixed
    {
        return $this->serialized;
    }
}

/** A JsonSerializable that leaves a public field out of its JSON. */
class Gh209User implements JsonSerializable
{
    public int $id = 1;

    public string $password = 'p';

    /** Give the fields without the password. */
    public function jsonSerialize(): mixed
    {
        return ['id' => $this->id];
    }
}

/** An Arrayable whose toArray() gives what the collection it holds gives from jsonSerialize(). */
class Gh209Arrayable implements Arrayable
{
    /** Hold the collection to read. */
    public function __construct(private Collection $held) {}

    /** Give the collection's JSON value. */
    public function toArray(): array
    {
        return $this->held->jsonSerialize();
    }
}

/** An Arrayable that can also be iterated, over items its toArray() does not list. */
class Gh209IterableArrayable extends Gh209Arrayable implements IteratorAggregate
{
    /** Iterate an item that toArray() leaves out. */
    public function getIterator(): Traversable
    {
        return new ArrayIterator(['iterated']);
    }
}

/** A Collection whose all() hides the key 0. */
class Gh209Hiding extends Collection
{
    /** Drop the key 0 from a copy of the items. */
    public function all()
    {
        $items = $this->items;
        unset($items[0]);

        return $items;
    }
}

/** A Collection whose all() changes the key 2 and adds the key 9. */
class Gh209Editing extends Collection
{
    /** Edit a copy of the items, where the key 2 keeps its place. */
    public function all()
    {
        return array_replace($this->items, [2 => 'C', 9 => 'z']);
    }
}

/** A Collection whose map() trims what the callback gives. */
class Gh209Trimming extends Collection
{
    /** Run a map over each of the items. */
    public function map(callable $callback)
    {
        return parent::map(fn ($value, $key) => trim($callback($value, $key)));
    }
}

/** The keys and values a collection holds, iterated, since a subclass's all() can hide some of them. */
function gh209Held(Collection $collection): array
{
    return [
        'values' => iterator_to_array($collection->values()),
        'keys' => iterator_to_array($collection->keys()),
    ];
}

/** A collection of the items dump() hands to VarDumper, caught by a handler so that nothing is printed. */
function gh209Dumped(Collection $collection): Collection
{
    $dumped = null;
    VarDumper::setHandler(function (mixed $value) use (&$dumped) {
        $dumped = $value;
    });

    try {
        $collection->dump();

        return new Collection($dumped);
    } finally {
        VarDumper::setHandler(null);
    }
}

/** The outer keys of a collection of collections, and the views of each part in order. */
function gh209Parts(Collection $parts): array
{
    return [
        'keys' => $parts->keys()->all(),
        'parts' => array_values(array_map(d8Views(...), $parts->all())),
    ];
}

/** Each argument of one callback call with its PHP type. */
function gh209Arguments(array $arguments): array
{
    return array_map(fn (mixed $argument) => ['value' => $argument, 'type' => gettype($argument)], $arguments);
}

// GH-201

/** A Collection whose all() leaves out the key `secret`. */
class Gh201PublicUser extends Collection
{
    /** Drop the secret from a copy of the items. */
    public function all()
    {
        return array_diff_key($this->items, ['secret' => true]);
    }
}

/** A Collection with a public field, which http_build_query() reads off an object. */
class Gh201PagedCollection extends Collection
{
    public int $page = 2;
}

/** A Collection whose all() gives only its first two items. */
class Gh201FirstTwo extends Collection
{
    /** Cut a copy of the items to the first two, each under its key. */
    public function all()
    {
        return array_slice($this->items, 0, 2, true);
    }
}

/** A Collection whose all() gives the collection itself, and no array. */
class Gh201Itself extends Collection
{
    /** Hand out the collection. */
    public function all()
    {
        return $this;
    }
}

/** A Collection that adds a "!" to a copy of every value it is given. */
class Gh201Loud extends Collection
{
    /** Read the items as every collection does, then change them. */
    protected function getArrayableItems($items)
    {
        return array_map(fn (mixed $value) => $value . '!', parent::getArrayableItems($items));
    }
}

/** A JsonSerializable that leaves its public token out of its JSON. */
class Gh201User implements JsonSerializable
{
    public string $token = 't';

    /** Hold the user's id. */
    public function __construct(public int $id) {}

    /** Give the fields without the token. */
    public function jsonSerialize(): mixed
    {
        return ['id' => $this->id];
    }
}

/** A user whose only way to leave the token out is toArray(). */
class Gh201ArrayableUser implements Arrayable
{
    public string $token = 't';

    /** Hold the user's id. */
    public function __construct(public int $id) {}

    /** Give the fields without the token. */
    public function toArray(): array
    {
        return ['id' => $this->id];
    }
}

/** A user whose only way to leave the token out is toJson(). */
class Gh201JsonableUser implements Jsonable
{
    public string $token = 't';

    /** Hold the user's id. */
    public function __construct(public int $id) {}

    /** Give the fields without the token, as JSON. */
    public function toJson($options = 0)
    {
        return json_encode(['id' => $this->id], $options);
    }
}

/** An object without a method, which json_encode() writes by its public field. */
class Gh201Holder
{
    /** Hold any value. */
    public function __construct(public mixed $held) {}
}

/** A JsonSerializable that serializes as itself. */
class Gh201SelfSerializable implements JsonSerializable
{
    /** Hold a value beside the methods. */
    public function __construct(public mixed $held) {}

    /** Give the object itself. */
    public function jsonSerialize(): mixed
    {
        return $this;
    }
}

/** A JsonSerializable that serializes as itself, with the number of times it was asked. */
class Gh201CountingSerializable implements JsonSerializable
{
    public int $calls = 0;

    /** Count the call, and give the object itself. */
    public function jsonSerialize(): mixed
    {
        $this->calls++;

        return $this;
    }
}

/** A Collection with a jsonSerialize() of its own, which adds its owner to the items. */
class Gh201Page extends Collection
{
    /** Put the items beside a user. */
    public function jsonSerialize(): array
    {
        return ['data' => parent::jsonSerialize(), 'owner' => new Gh201User(9)];
    }
}

/** Wrap an empty list in lists, or in collections, until it is the given number of levels deep, and count its JSON. */
function gh201NestedLength(int $levels, bool $inCollections): int|false
{
    $nested = $inCollections ? new Collection([]) : [];

    for ($level = 2; $level < $levels; $level++) {
        $nested = $inCollections ? new Collection([$nested]) : [$nested];
    }

    $json = (new Collection([$nested]))->toJson();

    return is_string($json) ? strlen($json) : $json;
}

/** The views of an array or a collection, or of each part when every item is a collection; else the value itself. */
function gh201Shown(mixed $value): mixed
{
    if (is_array($value)) {
        return d8Views(new Collection($value));
    }

    if (! $value instanceof Collection) {
        return $value;
    }

    $holdsCollections = $value->isNotEmpty() && $value->every(fn (mixed $item) => $item instanceof Collection);

    return $holdsCollections ? gh209Parts($value) : d8Views($value);
}

/** What $call answers when it is handed a callback that answers through $answer, and the arguments of each call. */
function gh201WithCalls(Closure $answer, Closure $call): array
{
    $calls = [];

    // The arguments are shown at once, since chunkWhile() adds to its chunk after the call.
    $result = $call(function (mixed ...$arguments) use ($answer, &$calls): mixed {
        $calls[] = array_map(
            fn (mixed $argument) => $argument instanceof Collection ? gh201Shown($argument) : $argument,
            $arguments,
        );

        return $answer(...$arguments);
    });

    return ['result' => gh201Shown($result), 'calls' => $calls];
}

/** What $call answers when it is handed <=>, and the distinct values it compared, sorted, since PHP picks the pairs. */
function gh201WithCompared(Closure $call): array
{
    $compared = [];
    $result = $call(function (mixed $a, mixed $b) use (&$compared): int {
        array_push($compared, $a, $b);

        return $a <=> $b;
    });
    sort($compared);

    return ['result' => gh201Shown($result), 'compared' => array_values(array_unique($compared))];
}

/** What $mutate answers on a collection or an array of $items, and what is left in it after. */
function gh201Mutated(array|Collection $items, Closure $mutate): array
{
    $returned = $mutate($items);

    return ['returned' => gh201Shown($returned), 'after' => gh201Shown($items)];
}

/** Name the class of each object in $value, since emit() would write the object through its own jsonSerialize(). */
function gh201Objects(mixed $value): mixed
{
    return match (true) {
        is_object($value) => 'object(' . $value::class . ')',
        is_array($value) => array_map(gh201Objects(...), $value),
        default => $value,
    };
}

/** Draw $size whole numbers, each JavaScript's Math.floor(next() * $below), where next is mulberry32($seed). */
function gh201Drawn(int $seed, int $size, int $below): array
{
    // Math.imul() in two halves, since a whole product of two 32-bit numbers can turn into a float.
    $multiply = fn (int $a, int $b): int =>
        (($a & 0xFFFF) * $b + (((($a >> 16) * $b) & 0xFFFF) << 16)) & 0xFFFFFFFF;
    $drawn = [];

    while (count($drawn) < $size) {
        $seed = ($seed + 0x6D2B79F5) & 0xFFFFFFFF;
        $mixed = $multiply($seed ^ ($seed >> 15), $seed | 1);
        $mixed ^= ($mixed + $multiply($mixed ^ ($mixed >> 7), $mixed | 61)) & 0xFFFFFFFF;
        $drawn[] = (($mixed ^ ($mixed >> 14)) * $below) >> 32;
    }

    return $drawn;
}

/** The order uasort() puts the places 0 to $size - 1 in, as `1,0`, and each pair $compare got, as `0,1;1,2`. */
function gh201Uasorted(int $size, Closure $compare): array
{
    $places = range(0, $size - 1);
    $pairs = [];

    uasort($places, function (int $a, int $b) use ($compare, &$pairs): int|bool {
        $pairs[] = "{$a},{$b}";

        return $compare($a, $b);
    });

    return ['order' => implode(',', $places), 'pairs' => implode(';', $pairs)];
}

/** What $run answers, or its `result` and its `notices` when PHP raises any: Laravel throws a notice and a warning. */
function gh201Noted(Closure $run): mixed
{
    $noted = gh203WithNotices($run);

    return $noted['notices'] === [] ? $noted['result'] : $noted;
}

/** What $a <=> $b, $b <=> $a and $a == $b answer. */
function gh201Ranked(mixed $a, mixed $b): array
{
    return [gh201Noted(fn () => $a <=> $b), gh201Noted(fn () => $b <=> $a), gh201Noted(fn () => $a == $b)];
}

/** What each method that compares with == answers for a collection of $a and the value $b; diff() compares text. */
function gh201LooselyEqual(mixed $a, mixed $b): array
{
    $items = new Collection([$a]);
    $rows = new Collection([['v' => $a]]);

    return array_map(gh201Noted(...), [
        'unique()' => fn () => (new Collection([$a, $b]))->unique()->keys()->all(),
        "unique('v')" => fn () => (new Collection([['v' => $a], ['v' => $b]]))->unique('v')->keys()->all(),
        'duplicates()' => fn () => (new Collection([$a, $b]))->duplicates()->keys()->all(),
        'contains($b)' => fn () => $items->contains($b),
        'search($b)' => fn () => $items->search($b),
        "where('v', \$b)" => fn () => $rows->where('v', $b)->keys()->all(),
        "whereIn('v', [\$b])" => fn () => $rows->whereIn('v', [$b])->keys()->all(),
        'diff([$b])' => fn () => attempt(fn () => $items->diff([$b])->keys()->all()),
    ]);
}

/** Lists that PHP sorts in its own way: arrays with other keys, arrays among scalars, and text above U+D800. */
function gh201ListsToSort(): array
{
    $arrays = [['a' => 1], ['b' => 1], ['c' => 1]];
    $mixed = [['a' => 1], 10, '1a', [1], '9', ['b' => 1], 5, 'z'];
    $drawn = fn (array $pool): array => array_map(
        fn (int $place) => $pool[$place],
        gh201Drawn(count($pool), 20, count($pool)),
    );

    return [
        'two-arrays' => [['a' => 1], ['b' => 1]],
        'three-arrays' => $arrays,
        'seven-arrays' => [[2], [1], [2], [1], [1], [2], ['c' => 1]],
        'twenty-arrays' => $drawn($arrays),
        'array-and-number' => [[1], 5],
        'array-and-two-numbers' => [[1], 5, 3],
        'mixed-items' => $mixed,
        'twenty-mixed-items' => $drawn($mixed),
        'emoji-and-FFFD' => ["\u{1F600}", "\u{FFFD}"],
    ];
}

/** Rows that hold each of $items under `k`. */
function gh201RowsOf(array $items): array
{
    return array_map(fn (mixed $item) => ['k' => $item], $items);
}

/** The keys that where('k', $operator, $value) leaves of $rows, for each operator, === and !== only when $strict. */
function gh201WhereKeys(array $rows, mixed $value, bool $strict = false): array
{
    $operators = ['=', '!=', '<', '>', '<=', '>=', '<=>', ...($strict ? ['===', '!=='] : [])];

    return array_combine($operators, array_map(
        fn (string $operator) => gh201Noted(
            fn () => (new Collection($rows))->where('k', $operator, $value)->keys()->all(),
        ),
        $operators,
    ));
}

/** 2026-01-01 00:00:00 UTC as the Carbon date that Laravel hands out, in $timezone. */
function carbonDate(string $timezone = 'UTC'): Carbon
{
    return Carbon::parse('2026-01-01T00:00:00Z')->setTimezone($timezone);
}

/** $value with each Carbon date as `Carbon(<its text>)`, since emit() would write every zone as UTC. */
function carbonShown(mixed $value): mixed
{
    return match (true) {
        $value instanceof Carbon => "Carbon({$value})",
        $value instanceof Collection => carbonShown($value->all()),
        $value instanceof Stringable => (string) $value,
        is_array($value) => array_map(carbonShown(...), $value),
        default => $value,
    };
}

/** What `Str::of($value)->toDate()` gives in an app whose zone is $timezone, as ISO text in UTC. */
function toDateIn(string $timezone, string|Carbon $value): string
{
    $before = date_default_timezone_get();
    date_default_timezone_set($timezone);

    try {
        return Str::of($value)->toDate()->utc()->format('Y-m-d\TH:i:s.v\Z');
    } finally {
        date_default_timezone_set($before);
    }
}

/** gh201Noted() without Carbon's own spl_object_hash() deprecation, which says nothing about the answer. */
function carbonNoted(Closure $run): mixed
{
    $noted = gh203WithNotices($run);
    $notices = array_values(array_filter(
        $noted['notices'],
        fn (array $notice) => ! str_contains($notice[1], 'spl_object_hash'),
    ));

    return $notices === [] ? $noted['result'] : ['result' => $noted['result'], 'notices' => $notices];
}
