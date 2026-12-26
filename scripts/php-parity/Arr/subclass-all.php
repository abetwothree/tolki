<?php

/**
 * Ground truth for whether each Arr method reads a Collection subclass through its all() or its stored items, and for
 * what push() keeps of a collection that the data holds.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Arr;
use Illuminate\Support\Collection;

// Gh201PublicUser hides `secret` from all(), and Gh201FirstTwo everything after its first two items.
$secretFirst = "new Gh201PublicUser(['secret' => 'x', 'id' => 1])";
$secretLast = "new Gh201PublicUser(['id' => 1, 'secret' => 'x'])";
$three = 'new Gh201FirstTwo([1, 2, 3])';
$f = fn () => new Gh201PublicUser(['secret' => 'x', 'id' => 1]);
$l = fn () => new Gh201PublicUser(['id' => 1, 'secret' => 'x']);
$t = fn () => new Gh201FirstTwo([1, 2, 3]);

// Each method over the subclass itself, then over an array that holds one.
// A bare name that a comment elsewhere quotes as a word would fail the citation guard as a label, so it gets a suffix.
$answers = [
    'first' => ["Arr::first({$secretFirst})", fn () => Arr::first($f())],
    'first-first-two' => ["Arr::first({$three})", fn () => Arr::first($t())],
    'last-subclass' => ["Arr::last({$secretLast})", fn () => Arr::last($l())],
    'last-first-two' => ["Arr::last({$three})", fn () => Arr::last($t())],
    'get' => ["Arr::get({$secretLast}, 'secret', 'default')", fn () => Arr::get($l(), 'secret', 'default')],
    'get-first-two' => ["Arr::get({$three}, 2, 'default')", fn () => Arr::get($t(), 2, 'default')],
    'get-missing-key' => ["Arr::get({$secretLast}, 'none', 'default')", fn () => Arr::get($l(), 'none', 'default')],
    'get-first-two-missing-key' => ["Arr::get({$three}, 3, 'default')", fn () => Arr::get($t(), 3, 'default')],
    'get-item' => [
        "Arr::get(['user' => {$secretLast}], 'user.secret', 'default')",
        fn () => Arr::get(['user' => $l()], 'user.secret', 'default'),
    ],
    'has' => ["Arr::has({$secretLast}, 'secret')", fn () => Arr::has($l(), 'secret')],
    'has-first-two' => ["Arr::has({$three}, 2)", fn () => Arr::has($t(), 2)],
    'has-item' => [
        "Arr::has(['user' => {$secretLast}], 'user.secret')",
        fn () => Arr::has(['user' => $l()], 'user.secret'),
    ],
    'flatten' => ["Arr::flatten({$secretLast})", fn () => Arr::flatten($l())],
    'flatten-first-two' => ["Arr::flatten({$three})", fn () => Arr::flatten($t())],
    'flatten-item' => ["Arr::flatten([{$secretLast}])", fn () => Arr::flatten([$l()])],
    'flatten-item-first-two' => ["Arr::flatten([{$three}])", fn () => Arr::flatten([$t()])],
    'collapse' => [
        "Arr::collapse(new Gh201PublicUser(['id' => [1], 'secret' => ['x']]))",
        fn () => Arr::collapse(new Gh201PublicUser(['id' => [1], 'secret' => ['x']])),
    ],
    'collapse-first-two' => [
        'Arr::collapse(new Gh201FirstTwo([[1], [2], [3]]))',
        fn () => Arr::collapse(new Gh201FirstTwo([[1], [2], [3]])),
    ],
    'collapse-item' => ["Arr::collapse([{$secretLast}])", fn () => Arr::collapse([$l()])],
    'collapse-item-first-two' => ["Arr::collapse([{$three}])", fn () => Arr::collapse([$t()])],
    'from' => ["Arr::from({$secretLast})", fn () => Arr::from($l())],
    'from-first-two' => ["Arr::from({$three})", fn () => Arr::from($t())],
    'pluck' => [
        "Arr::pluck(new Gh201PublicUser(['id' => ['v' => 1], 'secret' => ['v' => 'x']]), 'v')",
        fn () => Arr::pluck(new Gh201PublicUser(['id' => ['v' => 1], 'secret' => ['v' => 'x']]), 'v'),
    ],
    'pluck-first-two' => [
        "Arr::pluck(new Gh201FirstTwo([['v' => 1], ['v' => 2], ['v' => 3]]), 'v')",
        fn () => Arr::pluck(new Gh201FirstTwo([['v' => 1], ['v' => 2], ['v' => 3]]), 'v'),
    ],
    'pluck-item' => ["Arr::pluck([{$secretLast}], 'secret')", fn () => Arr::pluck([$l()], 'secret')],
    'pluck-item-first-two' => ["Arr::pluck([{$three}], '2')", fn () => Arr::pluck([$t()], '2')],
];

// Methods that loop over what their callback returns, or that hand the data to a function of PHP.
// http_build_query() reads the public properties of an object, and a collection has none; reading them is deprecated.
$plain = "new Collection(['a' => 1])";
$c = fn () => new Collection(['a' => 1]);

$answers += [
    'mapWithKeys-collection' => ["Arr::mapWithKeys([1], fn () => {$plain})", fn () => Arr::mapWithKeys([1], $c)],
    'mapWithKeys-subclass' => ["Arr::mapWithKeys([1], fn () => {$secretLast})", fn () => Arr::mapWithKeys([1], $l)],
    'mapWithKeys-first-two' => ["Arr::mapWithKeys([1], fn () => {$three})", fn () => Arr::mapWithKeys([1], $t)],
    'query-collection' => ["Arr::query({$plain})", fn () => @Arr::query($c())],
    'query-collection-item' => [
        "Arr::query(['p' => {$plain}, 'q' => 2])",
        fn () => @Arr::query(['p' => $c(), 'q' => 2]),
    ],
    'query-collection-nested' => [
        "Arr::query(['p' => ['c' => {$plain}], 'q' => 2])",
        fn () => @Arr::query(['p' => ['c' => $c()], 'q' => 2]),
    ],
    'query-subclass' => ["Arr::query({$secretLast})", fn () => @Arr::query($l())],
    'query-subclass-item' => [
        "Arr::query(['p' => {$secretLast}, 'q' => 2])",
        fn () => @Arr::query(['p' => $l(), 'q' => 2]),
    ],
    'query-subclass-nested' => [
        "Arr::query(['p' => ['c' => {$secretLast}], 'q' => 2])",
        fn () => @Arr::query(['p' => ['c' => $l()], 'q' => 2]),
    ],
    'query-public-field-item' => [
        "Arr::query(['users' => new Gh201PagedCollection(['a' => 1]), 'q' => 2])",
        fn () => @Arr::query(['users' => new Gh201PagedCollection(['a' => 1]), 'q' => 2]),
    ],
    'query-no-public-field-item' => [
        "Arr::query(['users' => {$plain}, 'q' => 2])",
        fn () => @Arr::query(['users' => $c(), 'q' => 2]),
    ],
];

foreach ($answers as $label => [$call, $run]) {
    probe($label, $call, fn () => gh201Shown($run()));
}

// Methods that take a callback: how it is written, what it answers, and the call it is handed to.
$callbacks = [
    'first-callback' => [
        "Arr::first({$secretLast}, fn (\$v) => \$v === 'x')",
        fn ($v) => $v === 'x',
        fn ($f) => Arr::first($l(), $f),
    ],
    'first-callback-first-two' => [
        "Arr::first({$three}, fn (\$v) => \$v === 3)",
        fn ($v) => $v === 3,
        fn ($f) => Arr::first($t(), $f),
    ],
    'last-callback' => [
        "Arr::last({$secretLast}, fn (\$v) => \$v === 'x')",
        fn ($v) => $v === 'x',
        fn ($f) => Arr::last($l(), $f),
    ],
    'last-callback-first-two' => [
        "Arr::last({$three}, fn (\$v) => \$v === 3)",
        fn ($v) => $v === 3,
        fn ($f) => Arr::last($t(), $f),
    ],
    'every' => [
        "Arr::every({$secretLast}, fn (\$v) => \$v === 1)",
        fn ($v) => $v === 1,
        fn ($f) => Arr::every($l(), $f),
    ],
    'every-first-two' => [
        "Arr::every({$three}, fn (\$v) => \$v < 3)",
        fn ($v) => $v < 3,
        fn ($f) => Arr::every($t(), $f),
    ],
    'some' => [
        "Arr::some({$secretLast}, fn (\$v) => \$v === 'x')",
        fn ($v) => $v === 'x',
        fn ($f) => Arr::some($l(), $f),
    ],
    'some-first-two' => [
        "Arr::some({$three}, fn (\$v) => \$v === 3)",
        fn ($v) => $v === 3,
        fn ($f) => Arr::some($t(), $f),
    ],
    // An item under a name is spread by that name, and PHP takes no unnamed argument, the key here, after one.
    'mapSpread-item' => [
        "Arr::mapSpread([{$secretLast}], fn (...\$args) => count(\$args))",
        fn (...$args) => count($args),
        fn ($f) => Arr::mapSpread([$l()], $f),
    ],
    'mapSpread-item-first-two' => [
        "Arr::mapSpread([{$three}], fn (...\$args) => count(\$args))",
        fn (...$args) => count($args),
        fn ($f) => Arr::mapSpread([$t()], $f),
    ],
];

foreach ($callbacks as $label => [$call, $answer, $run]) {
    probe($label, "{$call}, its result and the arguments of each call", fn () => gh201WithCalls($answer, $run));
}

// mapSpread() takes a real array only.
probe('mapSpread', "Arr::mapSpread({$secretLast}, fn (...\$args) => count(\$args))", fn () => withoutCallSite(
    fn () => Arr::mapSpread($l(), fn (...$args) => count($args)),
));

// Without a key, get() hands back the collection itself.
probe('get-null-key', "\$c = {$three}; Arr::get(\$c, null, 'default') === \$c", function () use ($t) {
    $items = $t();

    return Arr::get($items, null, 'default') === $items;
});

// The typed getters read through get(): each finds its item, falls back to its default, and refuses another type.
$typedItems = "['secret' => 'x', 'n' => 1, 'f' => 1.5, 't' => true, 'l' => [1, 2]]";
$typed = fn () => new Gh201PublicUser(['secret' => 'x', 'n' => 1, 'f' => 1.5, 't' => true, 'l' => [1, 2]]);

foreach ([
    'string' => ['secret', 'n', 'none'],
    'integer' => ['n', 'f', 7],
    'float' => ['f', 'secret', 2.5],
    'boolean' => ['t', 'n', false],
    'array' => ['l', 'n', ['none']],
] as $method => [$held, $other, $default]) {
    $call = fn (string $rest) => "Arr::{$method}(new Gh201PublicUser({$typedItems}), {$rest})";
    $written = str_replace('"', "'", json_encode($default));

    probe("{$method}-found", $call("'{$held}'"), fn () => Arr::$method($typed(), $held));
    probe("{$method}-missing", $call("'missing', {$written}"), fn () => Arr::$method($typed(), 'missing', $default));
    probe("{$method}-missing-no-default", $call("'missing'"), fn () => Arr::$method($typed(), 'missing'));
    probe("{$method}-wrong-type", $call("'{$other}', {$written}"), fn () => Arr::$method($typed(), $other, $default));
}

// from() gives what all() does, whatever it is, and asks a collection among it for nothing.
probe('from-all-itself', "\$c = new Gh201Itself(['a' => 1]); Arr::from(\$c) === \$c", function () {
    $itself = new Gh201Itself(['a' => 1]);

    return Arr::from($itself) === $itself;
});

// push() reads the array that a collection on the path holds, and then set() puts an array in the collection's place.
$holders = [
    'list' => [
        'tags',
        "new Collection(['tags' => ['a'], 'n' => 1])",
        fn () => new Collection(['tags' => ['a'], 'n' => 1]),
    ],
    'keyed-array' => [
        'tags',
        "new Collection(['tags' => [5 => 'a', 'k' => 'z']])",
        fn () => new Collection(['tags' => [5 => 'a', 'k' => 'z']]),
    ],
    'missing-index' => [
        'tags',
        "new Collection(['tags' => [0 => 'a', 2 => 'c']])",
        fn () => new Collection(['tags' => [0 => 'a', 2 => 'c']]),
    ],
    'missing-key' => ['tags', "new Collection(['n' => 1])", fn () => new Collection(['n' => 1])],
    'integer' => ['tags', "new Collection(['tags' => 5])", fn () => new Collection(['tags' => 5])],
    'null' => ['tags', "new Collection(['tags' => null])", fn () => new Collection(['tags' => null])],
    'collection' => [
        'tags',
        "new Collection(['tags' => new Collection(['a'])])",
        fn () => new Collection(['tags' => new Collection(['a'])]),
    ],
    'two-deep' => [
        'user.tags',
        "new Collection(['user' => new Collection(['tags' => ['a'], 'n' => 1]), 'n' => 2])",
        fn () => new Collection(['user' => new Collection(['tags' => ['a'], 'n' => 1]), 'n' => 2]),
    ],
    'two-deep-missing-key' => [
        'user.tags',
        "new Collection(['user' => new Collection(['n' => 1]), 'n' => 2])",
        fn () => new Collection(['user' => new Collection(['n' => 1]), 'n' => 2]),
    ],
    'array-below' => [
        'user.tags',
        "new Collection(['user' => ['tags' => ['a'], 'n' => 1], 'n' => 2])",
        fn () => new Collection(['user' => ['tags' => ['a'], 'n' => 1], 'n' => 2]),
    ],
    'hidden-key' => [
        'secret',
        "new Gh201PublicUser(['id' => 1, 'secret' => ['a']])",
        fn () => new Gh201PublicUser(['id' => 1, 'secret' => ['a']]),
    ],
    'array-access' => [
        'tags',
        "new ArrayObject(['tags' => ['a'], 'n' => 1])",
        fn () => new ArrayObject(['tags' => ['a'], 'n' => 1]),
    ],
];

foreach ($holders as $name => [$path, $written, $make]) {
    foreach (["push-held-{$name}" => 0, "push-held-{$name}-in-record" => 'held'] as $label => $key) {
        $items = $key === 0 ? '[$held]' : "['held' => \$held]";
        $call = "\$held = {$written}; \$items = {$items}; Arr::push(\$items, '{$key}.{$path}', 'b')";

        probe($label, "{$call}, then \$items, and whether \$held is as it was", function () use ($key, $path, $make) {
            $held = $make();
            $items = [$key => $held];
            Arr::push($items, "{$key}.{$path}", 'b');

            return ['items' => gh201Objects($items), 'unchanged' => $held == $make()];
        });
    }
}

// An object that is no ArrayAccess holds no array to Arr::get(), so nothing of it is kept.
probe('push-held-object-below', "\$items = [new Collection(['user' => new Gh201Holder(['a'])])]; "
    . "Arr::push(\$items, '0.user.held', 'b'), then \$items", function () {
        $items = [new Collection(['user' => new Gh201Holder(['a'])])];
        Arr::push($items, '0.user.held', 'b');

        return gh201Objects($items);
    });

emit();
