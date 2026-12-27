<?php

/**
 * Ground truth for a Carbon date given to Str and Stringable where they take text.
 * $d is carbonDate() in the zone the label ends with, and $t is its text. The rows of toDate() give ISO text in UTC.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Str;

date_default_timezone_set('UTC');

foreach (['utc' => 'UTC', 'new-york' => 'America/New_York'] as $zone => $timezone) {
    $date = carbonDate($timezone);
    $text = (string) $date;
    $rows = [
        'of' => [
            'Str::of($d)',
            fn () => Str::of($date),
        ],
        'contains' => [
            'Str::contains($t, [$d])',
            fn () => Str::contains($text, [$date]),
        ],
        'startsWith' => [
            'Str::startsWith($t, $d)',
            fn () => Str::startsWith($text, $date),
        ],
        'is' => [
            'Str::is($d, $t)',
            fn () => Str::is($date, $text),
        ],
        'replace' => [
            'Str::replace(\'x\', $d, \'a x\')',
            fn () => Str::replace('x', $date, 'a x'),
        ],
        'replaceArray' => [
            'Str::replaceArray(\'?\', [$d], \'a ?\')',
            fn () => Str::replaceArray('?', [$date], 'a ?'),
        ],
        'replaceMatches' => [
            'Str::replaceMatches(\'/x/\', $d, \'a x\')',
            fn () => Str::replaceMatches('/x/', $date, 'a x'),
        ],
        'replaceMatches-callback' => [
            'Str::replaceMatches(\'/x/\', fn () => $d, \'a x\')',
            fn () => Str::replaceMatches('/x/', fn () => $date, 'a x'),
        ],
        'swap' => [
            'Str::swap([\'x\' => $d], \'a x\')',
            fn () => Str::swap(['x' => $date], 'a x'),
        ],
        'replaceFirst' => [
            'Str::replaceFirst(\'x\', $d, \'a x\')',
            fn () => Str::replaceFirst('x', $date, 'a x'),
        ],
        'upper' => [
            'Str::upper($d)',
            fn () => Str::upper($date),
        ],
        'length' => [
            'Str::length($d)',
            fn () => Str::length($date),
        ],
        'slug' => [
            'Str::slug($d)',
            fn () => Str::slug($date),
        ],
        'finish' => [
            'Str::finish(\'a\', $d)',
            fn () => Str::finish('a', $date),
        ],
        'of-append' => [
            'Str::of(\'a \')->append($d)',
            fn () => Str::of('a ')->append($date),
        ],
        'of-exactly' => [
            'Str::of($t)->exactly($d)',
            fn () => Str::of($text)->exactly($date),
        ],
        'of-replace' => [
            'Str::of(\'x\')->replace(\'x\', $d)',
            fn () => Str::of('x')->replace('x', $date),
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

foreach (['utc' => 'UTC', 'new-york' => 'America/New_York'] as $zone => $timezone) {
    probe(
        "toDate-round-trip-{$zone}",
        "date_default_timezone_set('{$timezone}'); Str::of(carbonDate('{$timezone}'))->toDate()",
        fn () => carbonNoted(fn () => toDateIn($timezone, carbonDate($timezone))),
    );
}

// PHP takes the first of two times that share a text west of UTC, and the second one east of it.
foreach ([
    'toDate-day' => ['America/New_York', '2026-01-01'],
    'toDate-minutes' => ['America/New_York', '2026-01-01 10:30'],
    'toDate-minutes-t' => ['America/New_York', '2026-01-01T10:30'],
    'toDate-seconds' => ['America/New_York', '2026-07-01T10:30:15'],
    'toDate-fraction' => ['America/New_York', '2026-01-01 10:30:15.123456'],
    'toDate-midnight-24' => ['America/New_York', '2026-01-01 24:00:00'],
    'toDate-no-such-day' => ['America/New_York', '2026-02-31'],
    'toDate-no-such-day-time' => ['America/New_York', '2026-02-31 10:30:00'],
    'toDate-year-99' => ['America/New_York', '0099-01-01 00:00:00'],
    'toDate-own-zone-utc' => ['America/New_York', '2026-01-01T00:00:00Z'],
    'toDate-own-zone-offset' => ['America/New_York', '2026-01-01 00:00:00+02:00'],
    'toDate-half-hour-zone' => ['Asia/Kolkata', '2026-01-01 05:30:00'],
    'toDate-repeated-hour-new-york' => ['America/New_York', '2026-11-01 01:30:00'],
    'toDate-repeated-hour-berlin' => ['Europe/Berlin', '2026-10-25 02:30:00'],
    'toDate-repeated-hour-lord-howe' => ['Australia/Lord_Howe', '2026-04-05 01:45:00'],
    'toDate-skipped-hour-new-york' => ['America/New_York', '2026-03-08 02:30:00'],
    'toDate-skipped-hour-berlin' => ['Europe/Berlin', '2026-03-29 02:30:00'],
    'toDate-skipped-hour-lord-howe' => ['Australia/Lord_Howe', '2026-10-04 02:15:00'],
] as $label => [$timezone, $text]) {
    probe(
        $label,
        "date_default_timezone_set('{$timezone}'); Str::of('{$text}')->toDate()",
        fn () => carbonNoted(fn () => toDateIn($timezone, $text)),
    );
}

emit();
