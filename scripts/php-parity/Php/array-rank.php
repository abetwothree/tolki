<?php

/**
 * Ground truth for how PHP's <=> ranks an array against every other type, an array without the index 0 against a list,
 * a float against text, and text by its bytes.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Carbon;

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

foreach ($labels as $place => $left) {
    foreach (array_slice($labels, $place + 1) as $right) {
        [[$leftCode, $a], [$rightCode, $b]] = [$values[$left], $values[$right]];

        if (! in_array("{$left}-and-{$right}", $recorded, true)) {
            probe(
                "rank-{$left}-and-{$right}",
                "[{$leftCode} <=> {$rightCode}, {$rightCode} <=> {$leftCode}]",
                fn () => [gh201Noted(fn () => $a <=> $b), gh201Noted(fn () => $b <=> $a)],
            );
        }
    }
}

// PHP reads an object as 1 when it compares it with a number.
probe(
    'rank-object-and-0-1-2',
    '[$object <=> $number, $number <=> $object] for the numbers 0, 1 and 2',
    fn () => array_map(
        fn (object $object) => array_map(
            fn (int $number) => [gh201Noted(fn () => $object <=> $number), gh201Noted(fn () => $number <=> $object)],
            [0, 1, 2],
        ),
        ['stdClass' => new stdClass(), 'DateTime' => new DateTime('@0')],
    ),
);

// A Carbon has a __toString(), as a Date of JavaScript has, where a DateTime has none.
$carbon = Carbon::createFromTimestamp(0, 'UTC');
$others = [
    'text' => ["'z'", 'z'],
    'smaller-text' => ["'0'", '0'],
    'own-text' => ['(string) $carbon', (string) $carbon],
    'list' => ['[1]', [1]],
    'array' => ["['a' => 1]", ['a' => 1]],
    'stdClass' => ["(object) ['a' => 1]", (object) ['a' => 1]],
    'later-Carbon' => ["Carbon::createFromTimestamp(5, 'UTC')", Carbon::createFromTimestamp(5, 'UTC')],
    '5' => ['5', 5],
    '1' => ['1', 1],
];

foreach ($others as $label => [$code, $other]) {
    probe(
        "rank-Carbon-and-{$label}",
        "\$carbon = Carbon::createFromTimestamp(0, 'UTC'); "
            . "[\$carbon <=> {$code}, {$code} <=> \$carbon, \$carbon == {$code}]",
        fn () => gh201Ranked($carbon, $other),
    );
}

// A Closure has no __toString().
$closure = fn () => 1;
$others = [
    'text' => ["'z'", 'z'],
    'array' => ["['a' => 1]", ['a' => 1]],
    'empty-array' => ['[]', []],
    '5' => ['5', 5],
    '1' => ['1', 1],
    'itself' => ['$closure', $closure],
];

foreach ($others as $label => [$code, $other]) {
    probe(
        "rank-Closure-and-{$label}",
        "\$closure = fn () => 1; [\$closure <=> {$code}, {$code} <=> \$closure, \$closure == {$code}]",
        fn () => gh201Ranked($closure, $other),
    );
}

$other = fn () => 1;

probe(
    'rank-two-Closures',
    '$closure = fn () => 1; $other = fn () => 1; [$closure <=> $other, $other <=> $closure, $closure == $other]',
    fn () => gh201Ranked($closure, $other),
);

probe('rank-list-and-NAN', '[[1] <=> NAN, NAN <=> [1]]', fn () => [[1] <=> NAN, NAN <=> [1]]);

$lists = ['null' => ['[null, 1]', [null, 1]], 'two-numbers' => ['[5, 6]', [5, 6]], 'one-number' => ['[1]', [1]]];

foreach ($lists as $label => [$code, $list]) {
    probe(
        "rank-missing-index-and-{$label}",
        "[[1 => 1] <=> {$code}, {$code} <=> [1 => 1], [1 => 1] == {$code}]",
        fn () => gh201Ranked([1 => 1], $list),
    );
}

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
