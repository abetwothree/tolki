<?php

/**
 * Ground truth for a Carbon date in a Collection: as a key, a piece of text, and beside date texts.
 * $d is carbonDate() in the zone the label ends with, else in UTC, and $t is its text.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Collection;

date_default_timezone_set('UTC');

foreach (['utc' => 'UTC', 'new-york' => 'America/New_York'] as $zone => $timezone) {
    $date = carbonDate($timezone);
    $text = (string) $date;
    $keyed = [$text => 1, 'x' => 2];
    $records = [['d' => $date, 'v' => 1]];
    $otherZone = carbonDate($timezone === 'UTC' ? 'America/New_York' : 'UTC');
    $milliseconds = [
        ['id' => 1, 'at' => $date->copy()->addMilliseconds(100)],
        ['id' => 2, 'at' => $date->copy()->addMilliseconds(200)],
    ];
    $mixed = [['at' => '2026-01-01 00:00:01'], ['at' => $date], ['at' => '2025-12-31 23:59:59'], ['at' => $text]];
    $rows = [
        'only' => [
            'collect([$t => 1, \'x\' => 2])->only([$d])',
            fn () => collect($keyed)->only([$date]),
        ],
        'except' => [
            'collect([$t => 1, \'x\' => 2])->except([$d])',
            fn () => collect($keyed)->except([$date]),
        ],
        'put' => [
            'collect([])->put($d, 1)',
            fn () => collect([])->put($date, 1),
        ],
        'pull' => [
            'collect([$t => 1, \'x\' => 2])->pull($d)',
            fn () => collect($keyed)->pull($date),
        ],
        'prepend-date-key' => [
            'collect([\'a\' => 1])->prepend(2, $d)',
            fn () => collect(['a' => 1])->prepend(2, $date),
        ],
        'forget' => [
            'collect([$t => 1, \'x\' => 2])->forget($d)',
            fn () => collect($keyed)->forget($date),
        ],
        'forget-list' => [
            'collect([$t => 1, \'x\' => 2])->forget([$d])',
            fn () => collect($keyed)->forget([$date]),
        ],
        'forget-iso-text-key' => [
            'collect([$t => 1, \'2026-01-01T00:00:00.000000Z\' => 2, \'x\' => 3])->forget($d)',
            fn () => collect([$text => 1, '2026-01-01T00:00:00.000000Z' => 2, 'x' => 3])->forget($date),
        ],
        'collect-date' => [
            'collect($d)->all()',
            fn () => collect($date)->all(),
        ],
        'has' => [
            'collect([$t => 1, \'x\' => 2])->has($d)',
            fn () => collect($keyed)->has($date),
        ],
        'pluck-key' => [
            'collect([[\'d\' => $d, \'v\' => 1]])->pluck(\'v\', \'d\')',
            fn () => collect($records)->pluck('v', 'd'),
        ],
        'countBy-key' => [
            'collect([[\'d\' => $d, \'v\' => 1]])->countBy(\'d\')',
            fn () => collect($records)->countBy('d'),
        ],
        'countBy' => [
            'collect([$d])->countBy()',
            fn () => collect([$date])->countBy(),
        ],
        'mode' => [
            'collect([$d, $d])->mode()',
            fn () => collect([$date, $date])->mode(),
        ],
        'groupBy' => [
            'collect([[\'d\' => $d, \'v\' => 1]])->groupBy(\'d\')',
            fn () => collect($records)->groupBy('d'),
        ],
        'groupBy-callback' => [
            'collect([[\'d\' => $d, \'v\' => 1]])->groupBy(fn ($r) => $r[\'d\'])',
            fn () => collect($records)->groupBy(fn (array $row) => $row['d']),
        ],
        'groupBy-other-milliseconds' => [
            'collect([[\'id\' => 1, \'at\' => $d + 100 ms], [\'id\' => 2, \'at\' => $d + 200 ms]])->groupBy(\'at\')',
            fn () => collect($milliseconds)->groupBy('at'),
        ],
        'groupBy-preserveKeys' => [
            'collect([\'a\' => [\'d\' => $d], \'b\' => [\'d\' => $d]])->groupBy(\'d\', true)',
            fn () => collect(['a' => ['d' => $date], 'b' => ['d' => $date]])->groupBy('d', true),
        ],
        'keyBy' => [
            'collect([[\'d\' => $d, \'v\' => 1]])->keyBy(\'d\')',
            fn () => collect($records)->keyBy('d'),
        ],
        'keyBy-shared-text' => [
            'collect([[\'id\' => 1, \'at\' => $d + 100 ms], [\'id\' => 2, \'at\' => $d + 200 ms]])->keyBy(\'at\')',
            fn () => collect($milliseconds)->keyBy('at'),
        ],
        'mapToDictionary' => [
            'collect([1])->mapToDictionary(fn () => [\'a\' => $d])',
            fn () => collect([1])->mapToDictionary(fn () => ['a' => $date]),
        ],
        'flip' => [
            'collect([$d])->flip()',
            fn () => collect([$date])->flip(),
        ],
        'combine' => [
            'collect([$d])->combine([1])',
            fn () => collect([$date])->combine([1]),
        ],
        'toJson' => [
            'collect([\'d\' => $d])->toJson()',
            fn () => collect(['d' => $date])->toJson(),
        ],
        'implode-date-first' => [
            'collect([$d, $d])->implode(\',\')',
            fn () => collect([$date, $date])->implode(','),
        ],
        'implode-text-first' => [
            'collect([\'a\', $d])->implode(\',\')',
            fn () => collect(['a', $date])->implode(','),
        ],
        'implode-key' => [
            'collect([[\'d\' => $d, \'v\' => 1]])->implode(\'d\', \',\')',
            fn () => collect($records)->implode('d', ','),
        ],
        'implode-key-two-rows' => [
            'collect([[\'at\' => $d], [\'at\' => $d]])->implode(\'at\', \', \')',
            fn () => collect([['at' => $date], ['at' => $date]])->implode('at', ', '),
        ],
        'implode-callback' => [
            'collect([[\'d\' => $d, \'v\' => 1]])->implode(fn ($r) => $r[\'d\'], \',\')',
            fn () => collect($records)->implode(fn (array $row) => $row['d'], ','),
        ],
        'join-date-first' => [
            'collect([$d, $d])->join(\', \')',
            fn () => collect([$date, $date])->join(', '),
        ],
        'join-text-first' => [
            'collect([\'a\', $d])->join(\', \')',
            fn () => collect(['a', $date])->join(', '),
        ],
        'join-final-glue' => [
            'collect([\'a\', $d])->join(\', \', \' and \')',
            fn () => collect(['a', $date])->join(', ', ' and '),
        ],
        'join-final-glue-date-first' => [
            'collect([$d, $d])->join(\', \', \' and \')',
            fn () => collect([$date, $date])->join(', ', ' and '),
        ],
        'join-final-glue-one-item' => [
            'collect([$d])->join(\', \', \' and \')',
            fn () => collect([$date])->join(', ', ' and '),
        ],
        'sum' => [
            'collect([$d])->sum()',
            fn () => collect([$date])->sum(),
        ],
        'max' => [
            'collect([$d, \'2027\'])->max()',
            fn () => collect([$date, '2027'])->max(),
        ],
        'min' => [
            'collect([$d, \'2027\'])->min()',
            fn () => collect([$date, '2027'])->min(),
        ],
        'search' => [
            'collect([$t])->search($d)',
            fn () => collect([$text])->search($date),
        ],
        'contains' => [
            'collect([$d])->contains($t)',
            fn () => collect([$date])->contains($text),
        ],
        'contains-null' => [
            'collect([$d])->contains(null)',
            fn () => collect([$date])->contains(null),
        ],
        'intersect' => [
            'collect([$t])->intersect([$d])',
            fn () => collect([$text])->intersect([$date]),
        ],
        'diff' => [
            'collect([$t])->diff([$d])',
            fn () => collect([$text])->diff([$date]),
        ],
        'sortBy-date-and-its-text' => [
            'collect([[\'d\' => $t], [\'d\' => $d]])->sortBy(\'d\')',
            fn () => collect([['d' => $text], ['d' => $date]])->sortBy('d'),
        ],
        'sortBy-mixed' => [
            'collect([[\'at\' => \'2026-01-01 00:00:01\'], [\'at\' => $d], [\'at\' => \'2025-12-31 23:59:59\'], [\'at\' => $t]])->sortBy(\'at\')',
            fn () => collect($mixed)->sortBy('at'),
        ],
        'whereIn' => [
            'collect([[\'d\' => $t]])->whereIn(\'d\', [$d])',
            fn () => collect([['d' => $text]])->whereIn('d', [$date]),
        ],
        'whereInStrict' => [
            'collect([[\'d\' => $t]])->whereInStrict(\'d\', [$d])',
            fn () => collect([['d' => $text]])->whereInStrict('d', [$date]),
        ],
        'duplicates-text-then-date' => [
            'collect([$t, $d])->duplicates()',
            fn () => collect([$text, $date])->duplicates(),
        ],
        'duplicates-date-then-text' => [
            'collect([$d, $t])->duplicates()',
            fn () => collect([$date, $text])->duplicates(),
        ],
        'duplicates-other-zone' => [
            'collect([$d, $d in the other zone])->duplicates()',
            fn () => collect([$date, $otherZone])->duplicates(),
        ],
        'unique-text' => [
            'collect([$d, $t])->unique()',
            fn () => collect([$date, $text])->unique(),
        ],
        'unique-other-zone' => [
            'collect([$d, $d in the other zone])->unique()',
            fn () => collect([$date, $otherZone])->unique(),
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

// The texts that each comparison keeps, so a row reads without its keys.
$sets = [
    'datetime-texts' => [
        '2025-12-31 19:00:00', '2025-12-31 23:59:59', '2026-01-01 00:00:00', '2026-01-01 00:00:01',
    ],
    'date-texts' => ['2025-12-31', '2026-01-01', '2026-01-02'],
    'iso-texts' => [
        '2025-12-31T09:00:00.000000Z', '2025-12-31T23:59:59.000000Z', '2026-01-01T00:00:00.000000Z',
        '2026-01-01T09:00:00.000000Z', '2026-01-02T00:00:00.000000Z',
    ],
];
$operators = [
    'equal' => '=', 'not-equal' => '!=', 'less' => '<', 'greater' => '>',
    'less-or-equal' => '<=', 'greater-or-equal' => '>=', 'identical' => '===', 'not-identical' => '!==',
];

foreach (['utc' => 'UTC', 'new-york' => 'America/New_York'] as $zone => $timezone) {
    $date = carbonDate($timezone);
    $end = $date->copy()->addDay();

    foreach ($sets as $set => $texts) {
        $rows = collect(array_map(fn (string $at) => ['at' => $at], $texts));
        $list = implode("', '", $texts);
        $over = "\$d = carbonDate('{$timezone}'); \$rows of 'at' => '{$list}'";
        $kept = fn (Collection $found) => $found->pluck('at')->all();

        foreach ($operators as $name => $operator) {
            probe(
                "where-{$name}-{$set}-{$zone}",
                "{$over}; \$rows->where('at', '{$operator}', \$d)",
                fn () => $kept($rows->where('at', $operator, $date)),
            );
        }

        probe(
            "whereBetween-{$set}-{$zone}",
            "{$over}; \$rows->whereBetween('at', [\$d, \$d->copy()->addDay()])",
            fn () => $kept($rows->whereBetween('at', [$date, $end])),
        );
        probe(
            "whereNotBetween-{$set}-{$zone}",
            "{$over}; \$rows->whereNotBetween('at', [\$d, \$d->copy()->addDay()])",
            fn () => $kept($rows->whereNotBetween('at', [$date, $end])),
        );
        probe(
            "sort-{$set}-{$zone}",
            "\$d = carbonDate('{$timezone}'); collect([\$d, ...array_reverse(['{$list}'])])->sort()->values()",
            fn () => carbonShown(collect([$date, ...array_reverse($texts)])->sort()->values()),
        );
    }
}

// One zone is enough for these rows: another one changes only the text of the date.
$date = carbonDate();
$rows = [
    'get-date-key' => [
        'collect([(string) $d => 1, \'x\' => 2])->get($d)',
        fn () => collect([(string) $date => 1, 'x' => 2])->get($date),
    ],
    'implode-glue' => [
        '[collect([\'a\', \'b\'])->implode($d), collect([[\'v\' => \'a\'], [\'v\' => \'b\']])->implode(\'v\', $d), collect([\'a\', \'b\'])->implode(fn ($i) => $i, $d)]',
        fn () => [
            collect(['a', 'b'])->implode($date),
            collect([['v' => 'a'], ['v' => 'b']])->implode('v', $date),
            collect(['a', 'b'])->implode(fn ($i) => $i, $date),
        ],
    ],
    'join-glue' => [
        '[collect([\'a\', \'b\', \'c\'])->join($d), collect([\'a\', \'b\', \'c\'])->join(\', \', $d), collect([\'a\', \'b\', \'c\'])->join($d, $d)]',
        fn () => [
            collect(['a', 'b', 'c'])->join($date),
            collect(['a', 'b', 'c'])->join(', ', $date),
            collect(['a', 'b', 'c'])->join($date, $date),
        ],
    ],
];

foreach ($rows as $label => [$expression, $run]) {
    probe($label, "\$d = carbonDate(); {$expression}", fn () => carbonNoted(fn () => carbonShown($run())));
}

emit();
