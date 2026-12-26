<?php

/**
 * Ground truth for how PHP's <=> ranks an array against every other type, a float against text, and text by its bytes.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

$values = [
    'array' => ["['a' => 1]", ['a' => 1]],
    'empty-array' => ['[]', []],
    'stdClass' => ['new stdClass()', new stdClass()],
    'DateTime' => ["new DateTime('@0')", new DateTime('@0')],
    'number' => ['5', 5],
    'text' => ["'z'", 'z'],
    'null' => ['null', null],
    'true' => ['true', true],
];
// Php/spaceship records these two both ways round.
$recorded = ['empty-array-and-DateTime', 'stdClass-and-DateTime'];
$labels = array_keys($values);

// The @ hides PHP's notice that an object could not be converted to int: it then counts as 1.
foreach ($labels as $place => $left) {
    foreach (array_slice($labels, $place + 1) as $right) {
        [[$leftCode, $a], [$rightCode, $b]] = [$values[$left], $values[$right]];

        if (! in_array("{$left}-and-{$right}", $recorded, true)) {
            probe(
                "rank-{$left}-and-{$right}",
                "[{$leftCode} <=> {$rightCode}, {$rightCode} <=> {$leftCode}]",
                fn () => [@($a <=> $b), @($b <=> $a)],
            );
        }
    }
}

probe(
    'rank-object-and-0-1-2',
    '[$object <=> $number, $number <=> $object] for the numbers 0, 1 and 2',
    fn () => array_map(
        fn (object $object) => array_map(
            fn (int $number) => [@($object <=> $number), @($number <=> $object)],
            [0, 1, 2],
        ),
        ['stdClass' => new stdClass(), 'DateTime' => new DateTime('@0')],
    ),
);

// PHP writes the float as text first: INF, -INF and 1.5E+25, where JavaScript writes Infinity, -Infinity and 1.5e+25.
$texts = ['INF', 'IZ', 'Infinity', '-INF', '-IZ', '-Infinity', 'NAN', 'NB', '1.5E+25', '1.5F', '5', 'z', ''];

foreach (['INF' => INF, '-INF' => -INF, 'NAN' => NAN, '1.5e25' => 1.5e25] as $code => $number) {
    probe(
        'rank-' . str_replace('-', 'minus-', $code) . '-and-text',
        "[\$text, {$code} <=> \$text, \$text <=> {$code}] for each \$text",
        fn () => array_map(fn (string $text) => [$text, $number <=> $text, $text <=> $number], $texts),
    );
}

foreach (['E000' => "\u{E000}", 'FFFD' => "\u{FFFD}"] as $codePoint => $text) {
    probe(
        "rank-1F600-and-{$codePoint}",
        "[\"\\u{1F600}\" <=> \"\\u{{$codePoint}}\", \"\\u{{$codePoint}}\" <=> \"\\u{1F600}\"]",
        fn () => ["\u{1F600}" <=> $text, $text <=> "\u{1F600}"],
    );
}

emit();
