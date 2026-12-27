<?php

/**
 * Ground truth for a Carbon date where Arr takes a key, a class, a style or a piece of text.
 * $d is carbonDate() in the zone the label ends with, and $t is its text.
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

probe('prepend-stringable-key', 'Arr::prepend([\'a\' => 1], 2, Str::of(\'k\'))', fn () => Arr::prepend(['a' => 1], 2, Str::of('k')));
probe('prepend-array-key', 'Arr::prepend([\'a\' => 1], 2, [1])', fn () => Arr::prepend(['a' => 1], 2, [1]));
probe('prepend-object-key', 'Arr::prepend([\'a\' => 1], 2, new D4Point(1))', fn () => Arr::prepend(['a' => 1], 2, new D4Point(1)));
probe('prepend-closure-key', 'Arr::prepend([\'a\' => 1], 2, fn () => \'k\')', fn () => Arr::prepend(['a' => 1], 2, fn () => 'k'));

emit();
