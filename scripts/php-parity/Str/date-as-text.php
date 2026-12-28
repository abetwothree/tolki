<?php

/**
 * Ground truth for a Carbon date given to Str and Stringable where they take text.
 * $d is carbonDate() in the zone the label ends with, else in UTC, $t is its text, and $w is "at $t or $t on".
 * The rows of toDate() give ISO text in UTC.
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
    'toDate-year-minus-1' => ['America/New_York', '-0001-01-01 00:00:00'],
    'toDate-year-minus-1-day' => ['Asia/Kolkata', '-0001-01-01'],
    'toDate-year-minus-1-no-such-day' => ['UTC', '-0001-02-29 10:30'],
    'toDate-year-minus-12345' => ['America/New_York', '-12345-01-01 00:00:00'],
    'toDate-year-12345' => ['America/New_York', '12345-01-01 00:00:00'],
    'toDate-year-plus-12345' => ['America/New_York', '+12345-01-01 00:00:00'],
    'toDate-year-plus-012345' => ['America/New_York', '+012345-01-01 00:00:00'],
    'toDate-own-zone-utc' => ['America/New_York', '2026-01-01T00:00:00Z'],
    'toDate-own-zone-offset' => ['America/New_York', '2026-01-01 00:00:00+02:00'],
    'toDate-half-hour-zone' => ['Asia/Kolkata', '2026-01-01 05:30:00'],
    'toDate-repeated-hour-new-york' => ['America/New_York', '2026-11-01 01:30:00'],
    'toDate-repeated-hour-berlin' => ['Europe/Berlin', '2026-10-25 02:30:00'],
    'toDate-repeated-hour-lord-howe' => ['Australia/Lord_Howe', '2026-04-05 01:45:00'],
    'toDate-skipped-hour-new-york' => ['America/New_York', '2026-03-08 02:30:00'],
    'toDate-after-skipped-hour-new-york' => ['America/New_York', '2026-03-08 03:30:00'],
    'toDate-skipped-hour-berlin' => ['Europe/Berlin', '2026-03-29 02:30:00'],
    'toDate-skipped-hour-lord-howe' => ['Australia/Lord_Howe', '2026-10-04 02:15:00'],
] as $label => [$timezone, $text]) {
    probe(
        $label,
        "date_default_timezone_set('{$timezone}'); Str::of('{$text}')->toDate()",
        fn () => carbonNoted(fn () => toDateIn($timezone, $text)),
    );
}

// One zone is enough for these rows: another one changes only the text of the date.
$date = carbonDate();
$text = (string) $date;
$twice = "at {$text} or {$text} on";
$rows = [
    'contains-ignoreCase' => [
        'Str::contains($t, [$d], true)',
        fn () => Str::contains($text, [$date], true),
    ],
    'startsWith-haystack' => [
        '[Str::startsWith($d, \'2026-01-01\'), Str::startsWith($d, $d)]',
        fn () => [Str::startsWith($date, '2026-01-01'), Str::startsWith($date, $date)],
    ],
    'doesntStartWith' => [
        'Str::doesntStartWith($d, \'2026-01-01\')',
        fn () => Str::doesntStartWith($date, '2026-01-01'),
    ],
    'endsWith-list' => [
        '[Str::endsWith("at $t", [$d]), Str::endsWith(\'2027\', [$d])]',
        fn () => [Str::endsWith("at $text", [$date]), Str::endsWith('2027', [$date])],
    ],
    'endsWith-haystack' => [
        'Str::endsWith($d, \'01 00:00:00\')',
        fn () => Str::endsWith($date, '01 00:00:00'),
    ],
    'doesntEndWith-list' => [
        'Str::doesntEndWith("at $t", [$d])',
        fn () => Str::doesntEndWith("at $text", [$date]),
    ],
    'after' => [
        'Str::after($w, $d)',
        fn () => Str::after($twice, $date),
    ],
    'afterLast' => [
        'Str::afterLast($w, $d)',
        fn () => Str::afterLast($twice, $date),
    ],
    'before' => [
        'Str::before($w, $d)',
        fn () => Str::before($twice, $date),
    ],
    'beforeLast' => [
        'Str::beforeLast($w, $d)',
        fn () => Str::beforeLast($twice, $date),
    ],
    'between' => [
        '[Str::between($w, $d, \'on\'), Str::between($w, \'at\', $d)]',
        fn () => [Str::between($twice, $date, 'on'), Str::between($twice, 'at', $date)],
    ],
    'betweenFirst' => [
        '[Str::betweenFirst($w, $d, \'on\'), Str::betweenFirst($w, \'at\', $d)]',
        fn () => [Str::betweenFirst($twice, $date, 'on'), Str::betweenFirst($twice, 'at', $date)],
    ],
    'chopStart-list' => [
        'Str::chopStart("$t on", [$d])',
        fn () => Str::chopStart("$text on", [$date]),
    ],
    'chopEnd-list' => [
        'Str::chopEnd("at $t", [$d])',
        fn () => Str::chopEnd("at $text", [$date]),
    ],
    'excerpt-text' => [
        'Str::excerpt($d, \'01-01\', [\'radius\' => 2])',
        fn () => Str::excerpt($date, '01-01', ['radius' => 2]),
    ],
    'excerpt-phrase' => [
        'Str::excerpt($w, $d, [\'radius\' => 2])',
        fn () => Str::excerpt($twice, $date, ['radius' => 2]),
    ],
    'excerpt-omission' => [
        'Str::excerpt(\'a long text here\', \'text\', [\'radius\' => 2, \'omission\' => $d])',
        fn () => Str::excerpt('a long text here', 'text', ['radius' => 2, 'omission' => $date]),
    ],
    // array_map is an internal caller, so array|string takes a date, as it does in a file without strict_types.
    'deduplicate' => [
        'array_map(Str::deduplicate(...), ["{$t}00", "{$t}00--"], [$d, [$d, \'-\']])',
        fn () => array_map(Str::deduplicate(...), ["{$text}00", "{$text}00--"], [$date, [$date, '-']]),
    ],
    'wrap' => [
        '[Str::wrap($d, \'<\', \'>\'), Str::wrap(\'a\', $d), Str::wrap(\'a\', \'<\', $d)]',
        fn () => [Str::wrap($date, '<', '>'), Str::wrap('a', $date), Str::wrap('a', '<', $date)],
    ],
    'unwrap-value' => [
        'Str::unwrap($d, \'2026\', \'00\')',
        fn () => Str::unwrap($date, '2026', '00'),
    ],
    'unwrap-value-end-only' => [
        'Str::unwrap($d, \'x\', \'00\')',
        fn () => Str::unwrap($date, 'x', '00'),
    ],
    'unwrap-value-unchanged' => [
        'Str::unwrap($d, \'x\')',
        fn () => Str::unwrap($date, 'x'),
    ],
    'mask' => [
        'Str::mask(\'abcdef\', $d, 2)',
        fn () => Str::mask('abcdef', $date, 2),
    ],
    'padBoth' => [
        'Str::padBoth(\'a\', 5, $d)',
        fn () => Str::padBoth('a', 5, $date),
    ],
    'padLeft' => [
        'Str::padLeft(\'a\', 5, $d)',
        fn () => Str::padLeft('a', 5, $date),
    ],
    'padRight' => [
        'Str::padRight(\'a\', 5, $d)',
        fn () => Str::padRight('a', 5, $date),
    ],
    'position' => [
        '[Str::position($w, $d), Str::position($w, $d, 4), Str::position(\'2027\', $d)]',
        fn () => [Str::position($twice, $date), Str::position($twice, $date, 4), Str::position('2027', $date)],
    ],
    'isMatch-value' => [
        'Str::isMatch(\'/^2026-01/\', $d)',
        fn () => Str::isMatch('/^2026-01/', $date),
    ],
    'match-subject' => [
        'Str::match(\'/^\\d+/\', $d)',
        fn () => Str::match('/^\d+/', $date),
    ],
    'matchAll-subject' => [
        'Str::matchAll(\'/\\d+/\', $d)',
        fn () => Str::matchAll('/\d+/', $date),
    ],
    'limit' => [
        '[Str::limit(\'abc\', 1, $d), Str::limit(\'ab cd ef\', 4, $d, true), Str::limit(\'ab cd\', 2, $d, true)]',
        fn () => [
            Str::limit('abc', 1, $date),
            Str::limit('ab cd ef', 4, $date, true),
            Str::limit('ab cd', 2, $date, true),
        ],
    ],
    'words' => [
        'Str::words(\'ab cd\', 1, $d)',
        fn () => Str::words('ab cd', 1, $date),
    ],
    'wordWrap' => [
        'Str::wordWrap(\'ab cd\', 2, $d)',
        fn () => Str::wordWrap('ab cd', 2, $date),
    ],
    'studly-normalize' => [
        'Str::studly($d, true)',
        fn () => Str::studly($date, true),
    ],
    'headline' => [
        'Str::headline($d)',
        fn () => Str::headline($date),
    ],
    'ascii' => [
        'Str::ascii($d)',
        fn () => Str::ascii($date),
    ],
    'slug-dictionary' => [
        'Str::slug(\'a@b\', \'-\', \'en\', [\'@\' => $d])',
        fn () => Str::slug('a@b', '-', 'en', ['@' => $date]),
    ],
    'slug-separator' => [
        'Str::slug(\'a b\', $d)',
        fn () => Str::slug('a b', $date),
    ],
    'trim' => [
        'Str::trim("{$t}a$t", $d)',
        fn () => Str::trim("{$text}a$text", $date),
    ],
    'ltrim' => [
        'Str::ltrim("{$t}a$t", $d)',
        fn () => Str::ltrim("{$text}a$text", $date),
    ],
    'rtrim' => [
        'Str::rtrim("{$t}a$t", $d)',
        fn () => Str::rtrim("{$text}a$text", $date),
    ],
    'toBase64' => [
        'Str::toBase64($d)',
        fn () => Str::toBase64($date),
    ],
    'fromBase64' => [
        '[Str::fromBase64($d) === Str::fromBase64($t), Str::fromBase64($d, true)]',
        fn () => [Str::fromBase64($date) === Str::fromBase64($text), Str::fromBase64($date, true)],
    ],
    'plural' => [
        '[Str::plural($d), Str::plural($d, 1, prependCount: true)]',
        fn () => [Str::plural($date), Str::plural($date, 1, prependCount: true)],
    ],
    'counted' => [
        'Str::counted($d, 1)',
        fn () => Str::counted($date, 1),
    ],
    'substrCount' => [
        'Str::substrCount($w, $d)',
        fn () => Str::substrCount($twice, $date),
    ],
    'substrReplace' => [
        'Str::substrReplace(\'abc\', $d, 1, 1)',
        fn () => Str::substrReplace('abc', $date, 1, 1),
    ],
    'substrReplace-list' => [
        '[Str::substrReplace([\'abc\'], [$d], 1, 1), Str::substrReplace(\'abc\', [$d], 1, 1), Str::substrReplace([\'a\' => \'abc\'], $d, 1, 1)]',
        fn () => [
            Str::substrReplace(['abc'], [$date], 1, 1),
            Str::substrReplace('abc', [$date], 1, 1),
            Str::substrReplace(['a' => 'abc'], $date, 1, 1),
        ],
    ],
    'ucwords' => [
        'Str::ucwords(\'a-b\', $d)',
        fn () => Str::ucwords('a-b', $date),
    ],
    'wordCount' => [
        'Str::wordCount(\'aaa bbb\', $d)',
        fn () => Str::wordCount('aaa bbb', $date),
    ],
    'is-value' => [
        '[Str::is(\'2026-*\', $d), Str::is($t, $d), Str::is($d, $d)]',
        fn () => [Str::is('2026-*', $date), Str::is($text, $date), Str::is($date, $date)],
    ],
    'replaceArray-search' => [
        'Str::replaceArray($d, [\'x\'], $w)',
        fn () => Str::replaceArray($date, ['x'], $twice),
    ],
    'replaceFirst-search' => [
        'Str::replaceFirst($d, \'x\', $w)',
        fn () => Str::replaceFirst($date, 'x', $twice),
    ],
    'replaceStart-search' => [
        'Str::replaceStart($d, \'x\', "$t on")',
        fn () => Str::replaceStart($date, 'x', "$text on"),
    ],
    'replaceStart-subject' => [
        'Str::replaceStart(\'2026\', \'x\', $d)',
        fn () => Str::replaceStart('2026', 'x', $date),
    ],
    'replaceStart-subject-unchanged' => [
        'Str::replaceStart(\'x\', \'y\', $d)',
        fn () => Str::replaceStart('x', 'y', $date),
    ],
    'replaceLast' => [
        'Str::replaceLast(\'x\', $d, \'a x x\')',
        fn () => Str::replaceLast('x', $date, 'a x x'),
    ],
    'replaceLast-search' => [
        'Str::replaceLast($d, \'x\', $w)',
        fn () => Str::replaceLast($date, 'x', $twice),
    ],
    'replaceEnd-search' => [
        'Str::replaceEnd($d, \'x\', "at $t")',
        fn () => Str::replaceEnd($date, 'x', "at $text"),
    ],
    'replaceEnd-subject' => [
        'Str::replaceEnd(\'00\', \'x\', $d)',
        fn () => Str::replaceEnd('00', 'x', $date),
    ],
    'replaceEnd-subject-unchanged' => [
        'Str::replaceEnd(\'x\', \'y\', $d)',
        fn () => Str::replaceEnd('x', 'y', $date),
    ],
    'of-exactly-javascript-text' => [
        'Str::of(\'Thu Jan 01 2026 00:00:00 GMT+0000 (Coordinated Universal Time)\')->exactly($d)',
        fn () => Str::of('Thu Jan 01 2026 00:00:00 GMT+0000 (Coordinated Universal Time)')->exactly($date),
    ],
    'of-explode' => [
        '[Str::of($w)->explode($d), Str::of($w)->explode($d, 2)]',
        fn () => [Str::of($twice)->explode($date), Str::of($twice)->explode($date, 2)],
    ],
    'of-basename' => [
        'Str::of("a/b$t")->basename($d)',
        fn () => Str::of("a/b$text")->basename($date),
    ],
    'of-before-wrap' => [
        '[Str::of($w)->before($d), Str::of(\'a\')->wrap($d)]',
        fn () => [Str::of($twice)->before($date), Str::of('a')->wrap($date)],
    ],
    'of-mask-pad-position' => [
        '[Str::of(\'abcdef\')->mask($d, 2), Str::of(\'a\')->padLeft(5, $d), Str::of($w)->position($d)]',
        fn () => [
            Str::of('abcdef')->mask($date, 2),
            Str::of('a')->padLeft(5, $date),
            Str::of($twice)->position($date),
        ],
    ],
];

foreach ($rows as $label => [$expression, $run]) {
    probe($label, "\$d = carbonDate(); {$expression}", fn () => carbonNoted(fn () => carbonShown($run())));
}

// What the same functions make of other values: a text object, a number, a bool, null and a collection.
foreach ([
    'isMatch-stringable-pattern' => [
        '[Str::isMatch(Str::of(\'/BAR/i\'), \'foo bar\'), Str::isMatch([\'/x/\', Str::of(\'/BAR/i\')], \'foo bar\')]',
        fn () => [Str::isMatch(Str::of('/BAR/i'), 'foo bar'), Str::isMatch(['/x/', Str::of('/BAR/i')], 'foo bar')],
    ],
    'substrCount-number' => [
        'Str::substrCount(\'a1b1\', 1)',
        fn () => Str::substrCount('a1b1', 1),
    ],
    'substrCount-true' => [
        'Str::substrCount(\'a1b1 true\', true)',
        fn () => Str::substrCount('a1b1 true', true),
    ],
    'substrCount-stringable' => [
        'Str::substrCount(\'a1b1\', Str::of(\'1\'))',
        fn () => Str::substrCount('a1b1', Str::of('1')),
    ],
    'substrCount-null' => [
        'Str::substrCount(\'null or false\', null)',
        fn () => Str::substrCount('null or false', null),
    ],
    'substrCount-false' => [
        'Str::substrCount(\'null or false\', false)',
        fn () => Str::substrCount('null or false', false),
    ],
    'contains-collection' => [
        '[Str::contains(\'taylor\', collect([\'ylo\'])), Str::contains(\'taylor\', collect([\'x\']))]',
        fn () => [Str::contains('taylor', collect(['ylo'])), Str::contains('taylor', collect(['x']))],
    ],
    'is-collection' => [
        '[Str::is(collect([\'foo*\']), \'foobar\'), Str::is(collect([\'foo*\']), \'bar\')]',
        fn () => [Str::is(collect(['foo*']), 'foobar'), Str::is(collect(['foo*']), 'bar')],
    ],
    'replace-collections' => [
        'Str::replace(collect([\'?1\', \'?2\']), collect([\'a\', \'b\']), \'?1 ?2\')',
        fn () => Str::replace(collect(['?1', '?2']), collect(['a', 'b']), '?1 ?2'),
    ],
    'of-exactly-number' => [
        '[Str::of(\'5\')->exactly(5), Str::of(\'5\')->exactly(\'5\')]',
        fn () => [Str::of('5')->exactly(5), Str::of('5')->exactly('5')],
    ],
    'of-exactly-object' => [
        'Str::of(\'a\')->exactly(new SupportTestToString(\'a\'))',
        fn () => Str::of('a')->exactly(new SupportTestToString('a')),
    ],
] as $label => [$expression, $run]) {
    probe($label, $expression, fn () => carbonNoted($run));
}

emit();
