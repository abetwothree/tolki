<?php

/**
 * Ground truth for the text of a Carbon date, what == and <=> make of it beside date texts,
 * and the zone names that setTimezone() takes.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Carbon;

date_default_timezone_set('UTC');

foreach (['utc' => 'UTC', 'new-york' => 'America/New_York'] as $zone => $timezone) {
    $of = "\$d = carbonDate('{$timezone}'); ";

    probe("string-{$zone}", "{$of}(string) \$d", fn () => (string) carbonDate($timezone));
    probe(
        "string-microseconds-{$zone}",
        "(string) Carbon::parse('2026-01-01T00:00:00.123456Z')->setTimezone('{$timezone}')",
        fn () => (string) Carbon::parse('2026-01-01T00:00:00.123456Z')->setTimezone($timezone),
    );

    $texts = [
        'datetime-text' => '2026-01-01 00:00:00',
        'new-york-datetime-text' => '2025-12-31 19:00:00',
        'date-text' => '2026-01-01',
        'iso-text' => '2026-01-01T00:00:00.000000Z',
        'offset-text' => '2026-01-01T00:00:00+00:00',
    ];

    foreach ($texts as $name => $text) {
        $date = carbonDate($timezone);

        probe("compare-{$name}-{$zone}", "{$of}\$t = '{$text}'", fn () => [
            '$d == $t' => $date == $text,
            '$t == $d' => $text == $date,
            '$d <=> $t' => $date <=> $text,
            '$t <=> $d' => $text <=> $date,
        ]);
    }
}

probe(
    'string-half-hour-zone',
    "\$d = carbonDate('Asia/Kolkata'); (string) \$d",
    fn () => (string) carbonDate('Asia/Kolkata'),
);

probe(
    'compare-dates-of-two-zones',
    "\$a = carbonDate('UTC'); \$b = carbonDate('America/New_York')",
    function () {
        [$a, $b] = [carbonDate('UTC'), carbonDate('America/New_York')];

        return ['$a == $b' => $a == $b, '$a <=> $b' => $a <=> $b, '$b <=> $a' => $b <=> $a];
    },
);

foreach (['minus-1' => -1, '0' => 0, '99' => 99, '12345' => 12345] as $name => $year) {
    probe(
        "string-year-{$name}",
        "(string) Carbon::parse('1970-01-01T00:00:00Z')->setYear({$year})",
        fn () => (string) Carbon::parse('1970-01-01T00:00:00Z')->setYear($year),
    );
}

// New York turns its clock back at 06:00 UTC on 2026-11-01, so 01:30 comes twice.
$repeated = fn (string $time): Carbon => Carbon::parse($time)->setTimezone('America/New_York');
[$first, $second] = [$repeated('2026-11-01T05:30:00Z'), $repeated('2026-11-01T06:30:00Z')];

foreach (['first' => ['05:30', $first], 'second' => ['06:30', $second]] as $name => [$time, $date]) {
    probe(
        "string-repeated-hour-{$name}",
        "(string) Carbon::parse('2026-11-01T{$time}:00Z')->setTimezone('America/New_York')",
        fn () => (string) $date,
    );
}

probe(
    'compare-repeated-hour',
    "\$a and \$b = 2026-11-01T05:30:00Z and 06:30:00Z in America/New_York; \$t = '2026-11-01 01:30:00'",
    fn () => [
        '$a == $b' => $first == $second,
        '$a <=> $b' => $first <=> $second,
        '$a == $t' => $first == '2026-11-01 01:30:00',
        '$b == $t' => $second == '2026-11-01 01:30:00',
    ],
);

$zones = [
    'lower-utc' => 'utc', 'utc' => 'UTC', 'offset' => '+02:00', 'lower-new-york' => 'america/new_york',
    'unknown' => 'Nope', 'empty' => '',
];

foreach ($zones as $name => $zone) {
    probe(
        "setTimezone-{$name}",
        "\$d = carbonDate()->setTimezone('{$zone}'); [\$d->timezoneName, (string) \$d]",
        function () use ($zone) {
            $date = carbonDate()->setTimezone($zone);

            return [$date->timezoneName, (string) $date];
        },
    );
}

// The port takes Carbon as its model, since a plain DateTime has no text.
probe(
    'compare-plain-DateTime-and-its-text',
    "\$d = new DateTime('2026-01-01 00:00:00'); \$d == '2026-01-01 00:00:00' and (string) \$d",
    function () {
        $date = new DateTime('2026-01-01 00:00:00');

        return [
            '$d == $t' => gh201Noted(fn () => attempt(fn () => $date == '2026-01-01 00:00:00')),
            '(string) $d' => attempt(fn () => (string) $date),
        ];
    },
);

emit();
