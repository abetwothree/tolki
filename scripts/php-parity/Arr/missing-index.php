<?php

/**
 * Ground truth for an array with the keys 0 and 2, which a JavaScript list with a hole stands for.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Arr;

$items = [0 => 1, 2 => 3];
$isNull = fn ($v) => is_null($v);

// What each method answers.
// A bare name that a comment elsewhere quotes as a word would fail the citation guard as a label, so it gets a suffix.
$answers = [
    'accessible' => ['Arr::accessible($items)', fn () => Arr::accessible($items)],
    'arrayable' => ['Arr::arrayable($items)', fn () => Arr::arrayable($items)],
    'from' => ['Arr::from($items)', fn () => Arr::from($items)],
    'wrap' => ['Arr::wrap($items)', fn () => Arr::wrap($items)],
    'divide' => ['Arr::divide($items)', fn () => Arr::divide($items)],
    'dot-missing-index' => ['Arr::dot($items)', fn () => Arr::dot($items)],
    'undot' => ['Arr::undot($items)', fn () => Arr::undot($items)],
    'flatten' => ['Arr::flatten($items)', fn () => Arr::flatten($items)],
    'collapse' => ['Arr::collapse($items)', fn () => Arr::collapse($items)],
    // Looking up a key.
    'exists' => ['Arr::exists($items, 1)', fn () => Arr::exists($items, 1)],
    'exists-held' => ['Arr::exists($items, 2)', fn () => Arr::exists($items, 2)],
    'has' => ['Arr::has($items, 1)', fn () => Arr::has($items, 1)],
    'has-held' => ['Arr::has($items, [0, 2])', fn () => Arr::has($items, [0, 2])],
    'hasAll' => ['Arr::hasAll($items, [0, 1])', fn () => Arr::hasAll($items, [0, 1])],
    'hasAny' => ['Arr::hasAny($items, [1])', fn () => Arr::hasAny($items, [1])],
    'hasAny-held' => ['Arr::hasAny($items, [1, 2])', fn () => Arr::hasAny($items, [1, 2])],
    'get' => ["Arr::get(\$items, 1, 'default')", fn () => Arr::get($items, 1, 'default')],
    'get-no-default' => ['Arr::get($items, 1)', fn () => Arr::get($items, 1)],
    'get-held' => ['Arr::get($items, 2)', fn () => Arr::get($items, 2)],
    'array-missing-index' => ["Arr::array(\$items, 1, ['default'])", fn () => Arr::array($items, 1, ['default'])],
    'array-no-default' => ['Arr::array($items, 1)', fn () => Arr::array($items, 1)],
    'boolean' => ['Arr::boolean($items, 1, true)', fn () => Arr::boolean($items, 1, true)],
    'boolean-no-default' => ['Arr::boolean($items, 1)', fn () => Arr::boolean($items, 1)],
    'float-missing-index' => ['Arr::float($items, 1, 56.78)', fn () => Arr::float($items, 1, 56.78)],
    'float-no-default' => ['Arr::float($items, 1)', fn () => Arr::float($items, 1)],
    'integer' => ['Arr::integer($items, 1, 999)', fn () => Arr::integer($items, 1, 999)],
    'integer-no-default' => ['Arr::integer($items, 1)', fn () => Arr::integer($items, 1)],
    'string' => ["Arr::string(\$items, 1, 'default')", fn () => Arr::string($items, 1, 'default')],
    'string-no-default' => ['Arr::string($items, 1)', fn () => Arr::string($items, 1)],
    'only' => ['Arr::only($items, [0, 1])', fn () => Arr::only($items, [0, 1])],
    'except' => ['Arr::except($items, [0, 1])', fn () => Arr::except($items, [0, 1])],
    // Finding an item.
    'first' => ['Arr::first($items)', fn () => Arr::first($items)],
    'last-missing-index' => ['Arr::last($items)', fn () => Arr::last($items)],
    'sole' => ['Arr::sole($items)', fn () => Arr::sole($items)],
    'take' => ['Arr::take($items, 2)', fn () => Arr::take($items, 2)],
    'take-negative' => ['Arr::take($items, -1)', fn () => Arr::take($items, -1)],
    // Looking for null, which the hole is not.
    'exceptValues' => ['Arr::exceptValues($items, [null])', fn () => Arr::exceptValues($items, [null])],
    'onlyValues' => ['Arr::onlyValues($items, [null])', fn () => Arr::onlyValues($items, [null])],
    'onlyValues-held' => ['Arr::onlyValues($items, [3])', fn () => Arr::onlyValues($items, [3])],
    'whereNotNull' => ['Arr::whereNotNull($items)', fn () => Arr::whereNotNull($items)],
    // Text.
    'join' => ["Arr::join(\$items, ', ')", fn () => Arr::join($items, ', ')],
    'join-final-glue' => ["Arr::join(\$items, ', ', ' and ')", fn () => Arr::join($items, ', ', ' and ')],
    'query' => ['Arr::query($items)', fn () => Arr::query($items)],
    'prependKeysWith' => ["Arr::prependKeysWith(\$items, 'test.')", fn () => Arr::prependKeysWith($items, 'test.')],
    'toCssClasses' => ["Arr::toCssClasses([0 => 'a', 2 => 'b'])", fn () => Arr::toCssClasses([0 => 'a', 2 => 'b'])],
    'toCssStyles' => [
        "Arr::toCssStyles([0 => 'a: b', 2 => 'c: d'])",
        fn () => Arr::toCssStyles([0 => 'a: b', 2 => 'c: d']),
    ],
    // Adding and joining items.
    'add' => ['Arr::add($items, 1, 100)', fn () => Arr::add($items, 1, 100)],
    'prepend' => ["Arr::prepend(\$items, 'zero')", fn () => Arr::prepend($items, 'zero')],
    'prepend-key' => ["Arr::prepend(\$items, 0, 'zero')", fn () => Arr::prepend($items, 0, 'zero')],
    'prepend-missing-key' => ["Arr::prepend(\$items, 'one', 1)", fn () => Arr::prepend($items, 'one', 1)],
    'prepend-key-held' => ['Arr::prepend($items, 9, 0)', fn () => Arr::prepend($items, 9, 0)],
    'crossJoin' => ["Arr::crossJoin(\$items, ['a', 'b'])", fn () => Arr::crossJoin($items, ['a', 'b'])],
    'crossJoin-operand' => ["Arr::crossJoin(['a', 'b'], \$items)", fn () => Arr::crossJoin(['a', 'b'], $items)],
    // Sorting. An array with a missing index is no list, so sortRecursive() sorts it by key.
    'sort-missing-index' => ['Arr::sort($items)', fn () => Arr::sort($items)],
    'sortDesc' => ['Arr::sortDesc($items)', fn () => Arr::sortDesc($items)],
    'sortRecursive' => ['Arr::sortRecursive([0 => 3, 2 => 1])', fn () => Arr::sortRecursive([0 => 3, 2 => 1])],
    'sortRecursive-nested' => [
        "Arr::sortRecursive(['a' => [0 => 3, 2 => 1]])",
        fn () => Arr::sortRecursive(['a' => [0 => 3, 2 => 1]]),
    ],
    'sortRecursiveDesc' => ['Arr::sortRecursiveDesc($items)', fn () => Arr::sortRecursiveDesc($items)],
    // Items that hold a field or a list, under the same keys.
    'pluck' => [
        "Arr::pluck([0 => ['v' => 1], 2 => ['v' => 3]], 'v')",
        fn () => Arr::pluck([0 => ['v' => 1], 2 => ['v' => 3]], 'v'),
    ],
    'select' => [
        "Arr::select([0 => ['v' => 1], 2 => ['v' => 3]], ['v'])",
        fn () => Arr::select([0 => ['v' => 1], 2 => ['v' => 3]], ['v']),
    ],
    'collapse-lists' => ['Arr::collapse([0 => [1], 2 => [3]])', fn () => Arr::collapse([0 => [1], 2 => [3]])],
    'flatten-lists' => ['Arr::flatten([0 => [1], 2 => [3]])', fn () => Arr::flatten([0 => [1], 2 => [3]])],
    // The missing index one level down.
    'collapse-nested' => ["Arr::collapse(['a' => \$items])", fn () => Arr::collapse(['a' => $items])],
    'flatten-nested' => ["Arr::flatten(['a' => \$items])", fn () => Arr::flatten(['a' => $items])],
    'flatten-nested-depth-1' => ["Arr::flatten(['a' => \$items], 1)", fn () => Arr::flatten(['a' => $items], 1)],
    'dot-nested' => ["Arr::dot(['a' => \$items])", fn () => Arr::dot(['a' => $items])],
    'dot-nested-later-start' => ["Arr::dot(['a' => [1 => 'b']])", fn () => Arr::dot(['a' => [1 => 'b']])],
    'dot-list-item' => ['Arr::dot([$items, 5])', fn () => Arr::dot([$items, 5])],
    'get-nested' => [
        "Arr::get(['a' => \$items], 'a.1', 'default')",
        fn () => Arr::get(['a' => $items], 'a.1', 'default'),
    ],
    'has-nested' => ["Arr::has(['a' => \$items], 'a.1')", fn () => Arr::has(['a' => $items], 'a.1')],
];

foreach ($answers as $label => [$call, $run]) {
    probe($label, strtr($call, ['$items' => '[0 => 1, 2 => 3]']), fn () => gh201Shown($run()));
}

// Random methods, by what every draw has in common.
probe('random', 'whether each draw of Arr::random([0 => 1, 2 => 3]) is an item', fn () => everyDrawAgrees(
    fn () => in_array(Arr::random($items), $items, true),
));
probe('random-every-item', 'Arr::random([0 => 1, 2 => 3], 2)', fn () => gh201Shown(
    everyDrawAgrees(fn () => Arr::random($items, 2)),
));
probe('random-every-item-with-keys', 'Arr::random([0 => 1, 2 => 3], 2, true)', fn () => gh201Shown(
    everyDrawAgrees(fn () => Arr::random($items, 2, true)),
));
probe('shuffle', 'Arr::shuffle([0 => 1, 2 => 3]), its keys and its sorted values', function () use ($items) {
    $shuffled = Arr::shuffle($items);
    $keys = array_keys($shuffled);
    sort($shuffled);

    return ['keys' => $keys, 'values' => $shuffled];
});

// Methods that take a callback: how it is written, what it answers, and the call it is handed to.
$callbacks = [
    'every' => [
        'Arr::every($items, fn ($v) => ! is_null($v))',
        fn ($v) => ! is_null($v),
        fn ($f) => Arr::every($items, $f),
    ],
    'some' => ['Arr::some($items, fn ($v) => is_null($v))', $isNull, fn ($f) => Arr::some($items, $f)],
    'first-callback' => [
        "Arr::first(\$items, fn (\$v) => is_null(\$v), 'default')",
        $isNull,
        fn ($f) => Arr::first($items, $f, 'default'),
    ],
    'last-callback' => [
        "Arr::last(\$items, fn (\$v) => is_null(\$v), 'default')",
        $isNull,
        fn ($f) => Arr::last($items, $f, 'default'),
    ],
    'sole-callback' => [
        'Arr::sole($items, fn ($v) => $v === 3)',
        fn ($v) => $v === 3,
        fn ($f) => Arr::sole($items, $f),
    ],
    'where' => ['Arr::where($items, fn () => true)', fn () => true, fn ($f) => Arr::where($items, $f)],
    'where-null' => ['Arr::where($items, fn ($v) => is_null($v))', $isNull, fn ($f) => Arr::where($items, $f)],
    'reject' => ['Arr::reject($items, fn ($v) => is_null($v))', $isNull, fn ($f) => Arr::reject($items, $f)],
    'partition' => [
        'Arr::partition($items, fn ($v) => ! is_null($v))',
        fn ($v) => ! is_null($v),
        fn ($f) => Arr::partition($items, $f),
    ],
    'map-missing-index' => ['Arr::map($items, fn ($v) => $v)', fn ($v) => $v, fn ($f) => Arr::map($items, $f)],
    'mapWithKeys' => [
        'Arr::mapWithKeys($items, fn ($v, $k) => [$v => $k])',
        fn ($v, $k) => [$v => $k],
        fn ($f) => Arr::mapWithKeys($items, $f),
    ],
    'mapSpread' => [
        "Arr::mapSpread([0 => [1, 'a'], 2 => [3, 'b']], fn (...\$args) => count(\$args))",
        fn (...$args) => count($args),
        fn ($f) => Arr::mapSpread([0 => [1, 'a'], 2 => [3, 'b']], $f),
    ],
    'mapSpread-nested' => [
        "Arr::mapSpread(['a' => \$items], fn (...\$args) => count(\$args))",
        fn (...$args) => count($args),
        fn ($f) => Arr::mapSpread(['a' => $items], $f),
    ],
    'keyBy' => ['Arr::keyBy($items, fn ($v) => $v)', fn ($v) => $v, fn ($f) => Arr::keyBy($items, $f)],
    'pluck-callback' => ['Arr::pluck($items, fn ($v) => $v)', fn ($v) => $v, fn ($f) => Arr::pluck($items, $f)],
    'sort-callback' => ['Arr::sort($items, fn ($v) => -$v)', fn ($v) => -$v, fn ($f) => Arr::sort($items, $f)],
    'sortDesc-callback' => [
        'Arr::sortDesc($items, fn ($v) => $v)',
        fn ($v) => $v,
        fn ($f) => Arr::sortDesc($items, $f),
    ],
];

foreach ($callbacks as $label => [$call, $answer, $run]) {
    probe(
        $label,
        strtr($call, ['$items' => '[0 => 1, 2 => 3]']) . ', its result and the arguments of each call',
        fn () => gh201WithCalls($answer, $run),
    );
}

// What each method that writes answers, and what it leaves.
$mutators = [
    'set-missing-index' => ['Arr::set($items, 1, 500)', fn (&$items) => Arr::set($items, 1, 500)],
    'push' => ["Arr::push(\$items, null, 'Chris', 'Nuno')", fn (&$items) => Arr::push($items, null, 'Chris', 'Nuno')],
    'pull' => ["Arr::pull(\$items, 1, 'default')", fn (&$items) => Arr::pull($items, 1, 'default')],
    'pull-held' => ['Arr::pull($items, 0)', fn (&$items) => Arr::pull($items, 0)],
    'forget' => ['Arr::forget($items, 1)', fn (&$items) => Arr::forget($items, 1)],
    'forget-held' => ['Arr::forget($items, 0)', fn (&$items) => Arr::forget($items, 0)],
];

foreach ($mutators as $label => [$call, $mutate]) {
    probe(
        $label,
        "\$items = [0 => 1, 2 => 3]; {$call}, its result and what is left",
        fn () => gh201Mutated($items, $mutate),
    );
}

// A null item is there, where a missing index gives the default.
probe(
    'pull-null-item',
    "\$items = [null, 1]; Arr::pull(\$items, 0, 'default'), its result and what is left",
    fn () => gh201Mutated([null, 1], fn (&$items) => Arr::pull($items, 0, 'default')),
);

// Each key names what it named before the call, as unset() leaves the other keys of an array alone.
$letters = ["['x', 'b', 'c']", ['x', 'b', 'c']];
$gapFirst = ["[1 => 'b', 2 => 'c']", [1 => 'b', 2 => 'c']];
$twelve = ['range(0, 11)', range(0, 11)];
$rows = ["[['b' => 1], ['b' => 2, 'c' => 3]]", [['b' => 1], ['b' => 2, 'c' => 3]]];

$forgets = [
    'forget-nested-keys' => [$letters, ['a.1', 'a.2']],
    'forget-nested-keys-last-first' => [$letters, ['a.2', 'a.1']],
    'forget-nested-keys-missing-index' => [$gapFirst, ['a.1', 'a.2']],
    'forget-nested-keys-missing-index-last-first' => [$gapFirst, ['a.2', 'a.1']],
    'forget-nested-keys-below' => [$rows, ['a.0', 'a.1.b']],
    'forget-nested-keys-two-digits' => [$twelve, ['a.2', 'a.10']],
    'forget-nested-key-twice' => [$letters, ['a.1', 'a.1']],
];

foreach ($forgets as $label => [[$code, $nested], $keys]) {
    probe(
        $label,
        "\$items = ['a' => {$code}]; Arr::forget(\$items, ['".implode("', '", $keys)
            ."']), its result and what is left",
        fn () => gh201Mutated(['a' => $nested], fn (&$items) => Arr::forget($items, $keys)),
    );
}

emit();
