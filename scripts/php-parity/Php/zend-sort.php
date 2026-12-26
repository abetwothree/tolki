<?php

/**
 * Ground truth for the order PHP's own sort gives, and for the pairs it compares on the way.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

// Each comparator gets places in $input, not its values, so that a pair names its two items when their values tie.
// The seeds are chosen so that a port of the sort runs every branch of its insertion sort over the sizes 2 to 18.
foreach (range(2, 18) as $size) {
    $seed = 45 + $size;
    $last = $size - 1;
    $input = gh201Drawn($seed, $size, 8);

    probe(
        "uasort-{$size}",
        "\$next = mulberry32({$seed}); \$input = {$size} times floor(\$next() * 8); \$order = range(0, {$last}); "
            . 'uasort($order, fn ($a, $b) => $input[$a] <=> $input[$b])',
        fn () => ['input' => $input, ...gh201Uasorted($size, fn (int $a, int $b) => $input[$a] <=> $input[$b])],
    );
}

foreach ([100, 1023, 1024, 1025] as $size) {
    $last = $size - 1;
    $input = gh201Drawn($size, $size, 100);
    $sorted = gh201Uasorted($size, fn (int $a, int $b) => $input[$a] <=> $input[$b]);

    probe(
        "uasort-{$size}",
        "\$next = mulberry32({$size}); \$input = {$size} times floor(\$next() * 100); \$order = range(0, {$last}); "
            . 'uasort($order, fn ($a, $b) => $input[$a] <=> $input[$b]); '
            . "the md5 of \$input and \$order as '1,0' and of the pairs as '0,1;1,2'",
        fn () => [
            'seed' => $size,
            'input-md5' => md5(implode(',', $input)),
            'order-md5' => md5($sorted['order']),
            'pairs-md5' => md5($sorted['pairs']),
        ],
    );
}

// After a false PHP asks again with the two places swapped, and reads a true then as -1.
$input = gh201Drawn(63, 18, 8);
probe(
    'uasort-false-answers',
    '$input of uasort-18; $order = range(0, 17); uasort($order, fn ($a, $b) => $input[$a] > $input[$b])',
    fn () => withDeprecations(
        fn () => ['input' => $input, ...gh201Uasorted(18, fn (int $a, int $b) => $input[$a] > $input[$b])],
    ),
);
probe(
    'uasort-always-one',
    '$order = range(0, $size - 1); uasort($order, fn () => 1) for each $size',
    fn () => array_map(fn (int $size) => ['size' => $size, ...gh201Uasorted($size, fn () => 1)], [2, 3, 5, 16, 18]),
);

$ties = "['a' => 1, 'b' => 0, 'c' => '1', 'd' => 2, 'e' => 1.0, 'f' => '0', 'g' => '01', 'h' => '2.0']";
$keysAfter = function (callable $sort, array $values): array {
    $sort($values);

    return array_keys($values);
};

foreach (['asort' => asort(...), 'arsort' => arsort(...)] as $name => $sort) {
    probe("{$name}-ties", "the keys after {$name}({$ties})", fn () => $keysAfter(
        $sort,
        ['a' => 1, 'b' => 0, 'c' => '1', 'd' => 2, 'e' => 1.0, 'f' => '0', 'g' => '01', 'h' => '2.0'],
    ));
    probe(
        "{$name}-ties-20",
        "\$next = mulberry32(1); \$input = 20 times floor(\$next() * 4); the keys after {$name}(\$input)",
        fn () => ['input' => gh201Drawn(1, 20, 4), 'keys' => $keysAfter($sort, gh201Drawn(1, 20, 4))],
    );
}

$kept = fn (array $values): array => array_keys(array_unique($values, SORT_REGULAR));
probe(
    'array_unique-mixed',
    "the keys of array_unique([1, '1', 1.0, true, 'a', 'A', null, ''], SORT_REGULAR)",
    fn () => $kept([1, '1', 1.0, true, 'a', 'A', null, '']),
);
probe(
    'array_unique-numeric-text',
    "the keys of array_unique(['10', '1e1', 10], SORT_REGULAR)",
    fn () => $kept(['10', '1e1', 10]),
);

// PHP sorts the values and compares neighbours, so two equal arrays both stay when the sort leaves them apart.
$arrays = [[1], [2], ['c' => 1], ['d' => 1]];

foreach (['array_unique-arrays' => 8, 'array_unique-arrays-20' => 20] as $label => $size) {
    $input = array_map(fn (int $place) => $arrays[$place], gh201Drawn($size, $size, 4));

    probe(
        $label,
        "\$next = mulberry32({$size}); "
            . "\$input = {$size} times [[1], [2], ['c' => 1], ['d' => 1]][floor(\$next() * 4)]; "
            . 'the keys of array_unique($input, SORT_REGULAR)',
        fn () => ['input' => $input, 'keys' => $kept($input)],
    );
}

emit();
