<?php

/**
 * Ground truth for a Carbon date given to Laravel's global helpers as a path or a value.
 * $d is carbonDate() in the zone the label ends with, else in UTC, and $t is its text.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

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

emit();
