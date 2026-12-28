<?php

/**
 * Ground truth for a Carbon date where Arr takes a key, a class, a style or a piece of text.
 * $d is carbonDate() in the zone the label ends with, else in UTC, and $t is its text.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Arr;
use Illuminate\Support\Str;

date_default_timezone_set('UTC');

foreach (['utc' => 'UTC', 'new-york' => 'America/New_York'] as $zone => $timezone) {
    $date = carbonDate($timezone);
    $text = (string) $date;
    $keyed = [$text => 1, 'x' => 2];
    $records = [['d' => $date, 'v' => 1]];
    $rows = [
        'get' => [
            'Arr::get([$t => 1, \'x\' => 2], $d)',
            fn () => Arr::get($keyed, $date),
        ],
        'has' => [
            'Arr::has([$t => 1, \'x\' => 2], $d)',
            fn () => Arr::has($keyed, $date),
        ],
        'has-list' => [
            'Arr::has([$t => 1, \'x\' => 2], [$d])',
            fn () => Arr::has($keyed, [$date]),
        ],
        'hasAll' => [
            '[Arr::hasAll([$t => 1, \'x\' => 2], $d), Arr::hasAll([$t => 1, \'x\' => 2], [$d])]',
            fn () => [Arr::hasAll($keyed, $date), Arr::hasAll($keyed, [$date])],
        ],
        'hasAny' => [
            '[Arr::hasAny([$t => 1, \'x\' => 2], $d), Arr::hasAny([$t => 1, \'x\' => 2], [$d])]',
            fn () => [Arr::hasAny($keyed, $date), Arr::hasAny($keyed, [$date])],
        ],
        'exists' => [
            'Arr::exists([$t => 1, \'x\' => 2], $d)',
            fn () => Arr::exists($keyed, $date),
        ],
        'set' => [
            '$a = [$t => 1, \'x\' => 2]; Arr::set($a, $d, 9); $a',
            function () use ($date, $keyed) {
                Arr::set($keyed, $date, 9);

                return $keyed;
            },
        ],
        'add' => [
            'Arr::add([], $d, 1)',
            fn () => Arr::add([], $date, 1),
        ],
        'pull' => [
            '$a = [$t => 1, \'x\' => 2]; [Arr::pull($a, $d), $a]',
            function () use ($date, $keyed) {
                $pulled = Arr::pull($keyed, $date);

                return [$pulled, $keyed];
            },
        ],
        'prepend-date-key' => [
            'Arr::prepend([\'a\' => 1], 2, $d)',
            fn () => Arr::prepend(['a' => 1], 2, $date),
        ],
        'forget' => [
            '$a = [$t => 1, \'x\' => 2]; Arr::forget($a, $d); $a',
            function () use ($date, $keyed) {
                Arr::forget($keyed, $date);

                return $keyed;
            },
        ],
        'forget-list' => [
            '$a = [$t => 1, \'x\' => 2]; Arr::forget($a, [$d]); $a',
            function () use ($date, $keyed) {
                Arr::forget($keyed, [$date]);

                return $keyed;
            },
        ],
        'only' => [
            'Arr::only([$t => 1, \'x\' => 2], [$d])',
            fn () => Arr::only($keyed, [$date]),
        ],
        'except' => [
            'Arr::except([$t => 1, \'x\' => 2], [$d])',
            fn () => Arr::except($keyed, [$date]),
        ],
        'keyBy' => [
            'Arr::keyBy([[\'d\' => $d, \'v\' => 1]], \'d\')',
            fn () => Arr::keyBy($records, 'd'),
        ],
        'keyBy-callback' => [
            'Arr::keyBy([[\'d\' => $d, \'v\' => 1]], fn ($r) => $r[\'d\'])',
            fn () => Arr::keyBy($records, fn (array $row) => $row['d']),
        ],
        'pluck-key' => [
            'Arr::pluck([[\'d\' => $d, \'v\' => 1]], \'v\', \'d\')',
            fn () => Arr::pluck($records, 'v', 'd'),
        ],
        'pluck-key-callback' => [
            'Arr::pluck([[\'d\' => $d, \'v\' => 1]], \'v\', fn ($r) => $r[\'d\'])',
            fn () => Arr::pluck($records, 'v', fn (array $row) => $row['d']),
        ],
        'select' => [
            'Arr::select([[$t => 1, \'x\' => 2]], [$d])',
            fn () => Arr::select([$keyed], [$date]),
        ],
        'prependKeysWith' => [
            'Arr::prependKeysWith([\'a\' => 1], $d)',
            fn () => Arr::prependKeysWith(['a' => 1], $date),
        ],
        'toCssClasses' => [
            'Arr::toCssClasses([$d])',
            fn () => Arr::toCssClasses([$date]),
        ],
        'toCssStyles' => [
            'Arr::toCssStyles([$d])',
            fn () => Arr::toCssStyles([$date]),
        ],
        'mapWithKeys' => [
            'Arr::mapWithKeys([1], fn () => [(string) $d => 1])',
            fn () => Arr::mapWithKeys([1], fn () => [(string) $date => 1]),
        ],
        'sort' => [
            'Arr::sort([\'2026-01-01 00:00:01\', $d])',
            fn () => Arr::sort(['2026-01-01 00:00:01', $date]),
        ],
        'wrap' => [
            'Arr::wrap($d)',
            fn () => Arr::wrap($date),
        ],
        'string' => [
            'Arr::string([\'a\' => $d], \'a\')',
            fn () => Arr::string(['a' => $date], 'a'),
        ],
        'query' => [
            'Arr::query([\'d\' => $d])',
            fn () => Arr::query(['d' => $date]),
        ],
        'query-beside' => [
            'Arr::query([\'since\' => $d, \'a\' => 1])',
            fn () => Arr::query(['since' => $date, 'a' => 1]),
        ],
        'dot' => [
            'Arr::dot([\'a\' => $d])',
            fn () => Arr::dot(['a' => $date]),
        ],
        'join' => [
            'Arr::join([$d, $d], \', \')',
            fn () => Arr::join([$date, $date], ', '),
        ],
        'join-final-glue' => [
            'Arr::join([$d, $d], \', \', \' and \')',
            fn () => Arr::join([$date, $date], ', ', ' and '),
        ],
        'join-final-glue-one-item' => [
            'Arr::join([$d], \', \', \' and \')',
            fn () => Arr::join([$date], ', ', ' and '),
        ],
        'join-text-first' => [
            'Arr::join([\'a\', $d], \', \')',
            fn () => Arr::join(['a', $date], ', '),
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

probe('has-stringable-key', '[Arr::has([\'a\'], Str::of(\'0\')), Arr::has([\'a\'], Str::of(\'1\')), Arr::has([\'b\' => 1], Str::of(\'b\')), Arr::has([\'b\' => 1], Str::of(\'c\'))]', fn () => [Arr::has(['a'], Str::of('0')), Arr::has(['a'], Str::of('1')), Arr::has(['b' => 1], Str::of('b')), Arr::has(['b' => 1], Str::of('c'))]);
probe('prepend-stringable-key', 'Arr::prepend([\'a\' => 1], 2, Str::of(\'k\'))', fn () => Arr::prepend(['a' => 1], 2, Str::of('k')));
probe('prepend-array-key', 'Arr::prepend([\'a\' => 1], 2, [1])', fn () => Arr::prepend(['a' => 1], 2, [1]));
probe('prepend-object-key', 'Arr::prepend([\'a\' => 1], 2, new D4Point(1))', fn () => Arr::prepend(['a' => 1], 2, new D4Point(1)));
probe('prepend-closure-key', 'Arr::prepend([\'a\' => 1], 2, fn () => \'k\')', fn () => Arr::prepend(['a' => 1], 2, fn () => 'k'));

// One zone is enough for these rows: another one changes only the text of the date.
$date = carbonDate();
$text = (string) $date;
$rows = [
    'join-glue' => [
        '[Arr::join([\'a\', \'b\'], $d), Arr::join([\'a\', \'b\', \'c\'], $d, \' and \'), Arr::join([\'a\', \'b\'], \', \', $d)]',
        fn () => [
            Arr::join(['a', 'b'], $date),
            Arr::join(['a', 'b', 'c'], $date, ' and '),
            Arr::join(['a', 'b'], ', ', $date),
        ],
    ],
    'dot-prepend-list' => [
        'Arr::dot([\'a\', [\'b\'], [\'c\' => 1]], $d)',
        fn () => Arr::dot(['a', ['b'], ['c' => 1]], $date),
    ],
    'dot-prepend-keyed' => [
        'Arr::dot([\'a\' => 1, \'b\' => [\'c\' => 2]], $d)',
        fn () => Arr::dot(['a' => 1, 'b' => ['c' => 2]], $date),
    ],
];

foreach ($rows as $label => [$expression, $run]) {
    probe($label, "\$d = carbonDate(); {$expression}", fn () => carbonNoted(fn () => carbonShown($run())));
}

foreach ([
    'join-unread-glue' => [
        '[Arr::join([], new Gh201Mute, \' and \'), Arr::join([\'a\'], new Gh201Mute, \' and \'), Arr::join([], \', \', new Gh201Mute), Arr::join([\'a\'], \', \', new Gh201Mute)]',
        fn () => [
            Arr::join([], new Gh201Mute, ' and '),
            Arr::join(['a'], new Gh201Mute, ' and '),
            Arr::join([], ', ', new Gh201Mute),
            Arr::join(['a'], ', ', new Gh201Mute),
        ],
    ],
    'prependKeysWith-other-types' => [
        '[Arr::prependKeysWith([\'a\' => 1], true), Arr::prependKeysWith([\'a\' => 1], null), Arr::prependKeysWith([\'a\' => 1], [])]',
        fn () => [
            Arr::prependKeysWith(['a' => 1], true),
            Arr::prependKeysWith(['a' => 1], null),
            Arr::prependKeysWith(['a' => 1], []),
        ],
    ],
    'prependKeysWith-list-other-types' => [
        '[Arr::prependKeysWith([1], true), Arr::prependKeysWith([1], null), Arr::prependKeysWith([1], [])]',
        fn () => [
            Arr::prependKeysWith([1], true),
            Arr::prependKeysWith([1], null),
            Arr::prependKeysWith([1], []),
        ],
    ],
    'prependKeysWith-closure' => [
        'Arr::prependKeysWith([1], fn () => \'a\')',
        fn () => Arr::prependKeysWith([1], fn () => 'a'),
    ],
    'prependKeysWith-reads-each-time' => [
        '[Arr::prependKeysWith([\'a\', \'b\'], new Gh201Reads), Arr::prependKeysWith([\'x\' => \'a\', \'y\' => \'b\'], new Gh201Reads)]',
        fn () => [
            Arr::prependKeysWith(['a', 'b'], new Gh201Reads),
            Arr::prependKeysWith(['x' => 'a', 'y' => 'b'], new Gh201Reads),
        ],
    ],
    'prependKeysWith-no-items' => [
        'Arr::prependKeysWith([], new Gh201Mute)',
        fn () => Arr::prependKeysWith([], new Gh201Mute),
    ],
    'get-no-array' => [
        'array_map(fn ($key) => Arr::get(5, $key, \'none\'), [carbonDate(), Str::of(\'k\'), new D4Point(1), [1], [], fn () => \'k\'])',
        fn () => array_map(
            fn (mixed $key) => Arr::get(5, $key, 'none'),
            [carbonDate(), Str::of('k'), new D4Point(1), [1], [], fn () => 'k'],
        ),
    ],
] as $label => [$expression, $run]) {
    probe($label, $expression, fn () => carbonNoted($run));
}

// These functions take string|int|null as the key. array_map() and reflection call them as app code without
// strict_types does, so PHP casts the key to its text, where a call from this file throws.
foreach ([
    'string' => ['\'x\'', 'x'],
    'integer' => ['5', 5],
    'float' => ['1.5', 1.5],
    'boolean' => ['true', true],
    'array' => ['[\'a\']', ['a']],
] as $name => [$shown, $value]) {
    probe(
        "{$name}-date-key",
        "\$d = carbonDate(); array_map([Arr::class, '{$name}'], [[\$t => {$shown}]], [\$d])",
        fn () => array_map([Arr::class, $name], [[$text => $value]], [$date]),
    );
    probe(
        "{$name}-missing-date-key",
        "\$d = carbonDate(); array_map([Arr::class, '{$name}'], [['x' => {$shown}]], [\$d])",
        fn () => array_map([Arr::class, $name], [['x' => $value]], [$date]),
    );
}

probe(
    'typed-stringable-key',
    'array_map([Arr::class, $name], [[\'a\' => [\'b\' => $value]]], [Str::of(\'a.b\')]) for each of the five functions and a value of its type',
    fn () => array_map(
        fn (string $name, mixed $value) => array_map([Arr::class, $name], [['a' => ['b' => $value]]], [Str::of('a.b')])[0],
        ['string', 'integer', 'float', 'boolean', 'array'],
        ['x', 5, 1.5, true, ['a']],
    ),
);

$push = fn (array $items) => (new ReflectionMethod(Arr::class, 'push'))->invokeArgs(null, [&$items, $date, 9]);

foreach ([
    'push-date-key' => ['[\'x\' => 1]', ['x' => 1]],
    'push-held-date-key' => ['[$t => [1], \'x\' => 1]', [$text => [1], 'x' => 1]],
    'push-text-under-date-key' => ['[$t => \'a\']', [$text => 'a']],
] as $label => [$shown, $items]) {
    probe(
        $label,
        "\$a = {$shown}; (new ReflectionMethod(Arr::class, 'push'))->invokeArgs(null, [&\$a, carbonDate(), 9])",
        fn () => $push($items),
    );
}

// A key that no array can hold: get() and pull() throw whether the array holds its text or not.
foreach ([
    'array' => ['[\'a\']', ['a']],
    'empty-array' => ['[]', []],
    'stringable' => ['Str::of(\'0\')', Str::of('0')],
    'object' => ['new D4Point(1)', new D4Point(1)],
    'closure' => ['fn () => \'0\'', fn () => '0'],
] as $name => [$shown, $key]) {
    probe(
        "get-{$name}-key",
        "Arr::get(['a'], {$shown}) and Arr::get(['b' => 1], {$shown}, 'none')",
        fn () => [
            attempt(fn () => Arr::get(['a'], $key)),
            attempt(fn () => Arr::get(['b' => 1], $key, 'none')),
        ],
    );
    probe(
        "pull-{$name}-key",
        "Arr::pull(\$a, {$shown}) and what it leaves, for \$a = ['a', 'b'] and for \$a = ['a' => 1, 'b' => 2]",
        fn () => array_map(function (array $items) use ($key) {
            $thrown = attempt(function () use (&$items, $key) {
                return Arr::pull($items, $key);
            });

            return [$thrown, $items];
        }, [['a', 'b'], ['a' => 1, 'b' => 2]]),
    );
}

emit();
