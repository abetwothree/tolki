<?php

/**
 * Ground truth for a Carbon date given to Laravel's global helpers as a path or a value.
 * $d is carbonDate() in the zone the label ends with, else in UTC, and $t is its text.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Str;

date_default_timezone_set('UTC');

foreach (['utc' => 'UTC', 'new-york' => 'America/New_York'] as $zone => $timezone) {
    $date = carbonDate($timezone);
    $text = (string) $date;
    $keyed = [$text => 1, 'x' => 2];
    $rows = [
        'data_get' => [
            'data_get([$t => 1, \'x\' => 2], $d)',
            fn () => data_get($keyed, $date),
        ],
        'data_get-list' => [
            'data_get([$t => 1, \'x\' => 2], [$d])',
            fn () => data_get($keyed, [$date]),
        ],
        'data_has' => [
            'data_has([$t => 1, \'x\' => 2], $d)',
            fn () => data_has($keyed, $date),
        ],
        'data_set' => [
            '$a = []; data_set($a, $d, 1); $a',
            function () use ($date) {
                $target = [];
                data_set($target, $date, 1);

                return $target;
            },
        ],
        'data_fill-missing' => [
            '$a = []; data_fill($a, $d, 9); $a',
            function () use ($date) {
                $target = [];
                data_fill($target, $date, 9);

                return $target;
            },
        ],
        'data_fill-existing' => [
            '$a = [$t => 1, \'x\' => 2]; data_fill($a, $d, 9); $a',
            function () use ($date, $keyed) {
                data_fill($keyed, $date, 9);

                return $keyed;
            },
        ],
        'data_forget' => [
            '$a = [$t => 1, \'x\' => 2]; data_forget($a, $d); $a',
            function () use ($date, $keyed) {
                data_forget($keyed, $date);

                return $keyed;
            },
        ],
        'e' => [
            'e($d)',
            fn () => e($date),
        ],
        'blank' => [
            'blank($d)',
            fn () => blank($date),
        ],
        'filled' => [
            'filled($d)',
            fn () => filled($date),
        ],
        'str' => [
            'str($d)',
            fn () => str($date),
        ],
        'preg_replace_array-replacement' => [
            'preg_replace_array(\'/x/\', [$d], \'a x\')',
            fn () => preg_replace_array('/x/', [$date], 'a x'),
        ],
        'preg_replace_array-subject' => [
            'preg_replace_array(\'/2026|2025/\', [\'y\'], $d)',
            fn () => preg_replace_array('/2026|2025/', ['y'], $date),
        ],
    ];

    foreach ($rows as $label => [$expression, $run]) {
        probe(
            "{$label}-{$zone}",
            "\$d = carbonDate('{$timezone}'); {$expression}",
            fn () => carbonNoted(fn () => carbonShown($run())),
        );
    }
}

// One zone is enough for these rows: another one changes only the text of the date.
$date = carbonDate();
$rows = [
    'throw_if-message' => [
        'throw_if(true, RuntimeException::class, $d)',
        fn () => throw_if(true, RuntimeException::class, $date),
    ],
    'throw_unless-message' => [
        'throw_unless(false, RuntimeException::class, $d)',
        fn () => throw_unless(false, RuntimeException::class, $date),
    ],
];

foreach ($rows as $label => [$expression, $run]) {
    probe($label, "\$d = carbonDate(); {$expression}", fn () => carbonNoted(fn () => carbonShown($run())));
}

// data_get() reads a list as a path and any other key as a text, where Arr::get() throws for both.
$nested = ['a' => ['b' => 1]];

foreach ([
    'list' => ['[\'a\', \'b\'], [\'a\'], [\'z\'], []', [['a', 'b'], ['a'], ['z'], []]],
    'stringable' => ['Str::of(\'a.b\'), Str::of(\'a\'), Str::of(\'z\')', [Str::of('a.b'), Str::of('a'), Str::of('z')]],
    'object' => ['new D4Point(1)', [new D4Point(1)]],
] as $name => [$shown, $keys]) {
    probe(
        "data_get-{$name}-key",
        "data_get(['a' => ['b' => 1]], \$key, 'none') for each \$key of [{$shown}]",
        fn () => array_map(fn (mixed $key) => attempt(fn () => data_get($nested, $key, 'none')), $keys),
    );
}

probe(
    'data_get-list-data',
    'data_get([[\'x\']], $key, \'none\') for each $key of [[0, 0], [\'0\'], Str::of(\'0.0\'), [5]]',
    fn () => array_map(fn (mixed $key) => data_get([['x']], $key, 'none'), [[0, 0], ['0'], Str::of('0.0'), [5]]),
);
probe(
    'data_get-collection-data',
    'data_get(collect([\'a\' => [\'b\' => 1]]), $key, \'none\') for each $key of [[\'a\', \'b\'], Str::of(\'a.b\'), [\'z\']]',
    fn () => array_map(fn (mixed $key) => data_get(collect($nested), $key, 'none'), [['a', 'b'], Str::of('a.b'), ['z']]),
);

// Each item of a list is one plain name. Only a null, `*`, `{first}` and `{last}` mean more.
$lists = [
    'names' => [
        "['a.b' => 1, 'a' => ['b' => 2]], ['a', 'b']" => [['a.b' => 1, 'a' => ['b' => 2]], ['a', 'b']],
        "['a' => ['b' => 1]], ['a.b']" => [$nested, ['a.b']],
        "[1 => [5 => 'x']], [1.5]" => [[1 => [5 => 'x']], [1.5]],
        "['users' => ['ann@x.io' => 7]], ['users', 'ann@x.io']" => [['users' => ['ann@x.io' => 7]], ['users', 'ann@x.io']],
        "[1 => 'x'], [true]" => [[1 => 'x'], [true]],
        "['a' => null], ['a']" => [['a' => null], ['a']],
        '[null], [0]' => [[null], [0]],
    ],
    'marks' => [
        "[['n' => 1], ['n' => 2], []], ['*', 'n']" => [[['n' => 1], ['n' => 2], []], ['*', 'n']],
        "['a' => ['b' => 1]], ['a', null, 'b']" => [$nested, ['a', null, 'b']],
        "[[1], [2]], ['{last}', '{first}']" => [[[1], [2]], ['{last}', '{first}']],
    ],
    'refused' => [
        "['a' => ['b' => 1]], [['a']]" => [$nested, [['a']]],
        "['a' => ['b' => 1]], [Str::of('a'), 'b']" => [$nested, [Str::of('a'), 'b']],
        "['a' => ['b' => 1]], ['a', \$d]" => [$nested, ['a', $date]],
        "['a' => ['b' => 1]], [fn () => 'a']" => [$nested, [fn () => 'a']],
        "['a' => ['b' => 1]], ['*', \$d]" => [$nested, ['*', $date]],
        "[['x']], [[0]]" => [[['x']], [[0]]],
        "[['x']], [0, \$d]" => [[['x']], [0, $date]],
        "collect(['a' => ['b' => 1]]), [\$d]" => [collect($nested), [$date]],
    ],
    'unreached' => [
        "['a' => ['b' => 1]], ['x', \$d]" => [$nested, ['x', $date]],
        "['a' => ['b' => 1]], ['a', 'b', \$d]" => [$nested, ['a', 'b', $date]],
        "['a' => ['b' => 1]], ['a', null, \$d]" => [$nested, ['a', null, $date]],
        "['a' => new D4Point(1)], ['a', \$d]" => [['a' => new D4Point(1)], ['a', $date]],
        "['a' => \$d], ['a', \$d]" => [['a' => $date], ['a', $date]],
        "[], ['*', \$d]" => [[], ['*', $date]],
        "[1], ['*', \$d]" => [[1], ['*', $date]],
        'null, [$d]' => [null, [$date]],
        '5, [0]' => [5, [0]],
    ],
    'unreached-each' => [
        "[['a' => 1]], ['*', 'x', \$d]" => [[['a' => 1]], ['*', 'x', $date]],
        "[['a' => 1]], ['*', 'a', \$d]" => [[['a' => 1]], ['*', 'a', $date]],
    ],
    'generator' => [
        "(fn () => yield from [['n' => 1]])(), [0, 'n']" => [(fn () => yield from [['n' => 1]])(), [0, 'n']],
        "['g' => (fn () => yield from [1, 2])()], ['g', '*', null]" => [['g' => (fn () => yield from [1, 2])()], ['g', '*', null]],
    ],
];

foreach ($lists as $name => $calls) {
    probe(
        "data_get-list-{$name}",
        '$d = carbonDate(); data_get(<each key of the value>, \'none\')',
        fn () => array_map(fn (array $call) => attempt(fn () => data_get($call[0], $call[1], 'none')), $calls),
    );
}

$kinds = [
    "['a' => ['b' => 1]]" => $nested,
    "[['x']]" => [['x']],
    "collect(['a' => ['b' => 1]])" => collect($nested),
    'new D4Point(1)' => new D4Point(1),
    'null' => null,
    '5' => 5,
];

probe(
    'data_get-list-empty',
    '[data_get($data, [], \'none\') === $data, data_get($data, [null], \'none\') === $data] for each key of the value',
    fn () => array_map(
        fn (mixed $data) => array_map(fn (array $key) => data_get($data, $key, 'none') === $data, [[], [null]]),
        $kinds,
    ),
);
probe(
    'data_has-stringable-key',
    'data_has([\'a\' => [\'b\' => 1]], $key) for each $key of [Str::of(\'a.b\'), Str::of(\'a\'), Str::of(\'z\')]',
    fn () => array_map(fn (mixed $key) => data_has($nested, $key), [Str::of('a.b'), Str::of('a'), Str::of('z')]),
);
probe(
    'data_forget-stringable-key',
    '$a = [\'a\' => [\'b\' => 1], \'x\' => 2]; data_forget($a, $key); $a for each $key of [Str::of(\'a.b\'), Str::of(\'a\')]',
    fn () => array_map(function (mixed $key) use ($nested) {
        $target = $nested + ['x' => 2];
        data_forget($target, $key);

        return $target;
    }, [Str::of('a.b'), Str::of('a')]),
);
probe(
    'data_has-list-data',
    '$d = carbonDate(); data_has([1, 2], $d)',
    fn () => data_has([1, 2], $date),
);
probe(
    'data_has-list-key',
    '$d = carbonDate(); data_has([$t => 1], [$d])',
    fn () => data_has([(string) $date => 1], [$date]),
);
probe(
    'data_forget-list-data',
    '$d = carbonDate(); $a = [1, 2]; data_forget($a, $d); $a',
    function () use ($date) {
        $target = [1, 2];
        data_forget($target, $date);

        return $target;
    },
);
probe(
    'data_forget-list-key',
    '$d = carbonDate(); $a = [$t => 1]; data_forget($a, [$d]); $a',
    function () use ($date) {
        $target = [(string) $date => 1];
        data_forget($target, [$date]);

        return $target;
    },
);

emit();
