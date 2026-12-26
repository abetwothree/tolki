<?php

/**
 * Ground truth for what each Collection method that compares with == makes of two dates, two arrays, an object with
 * text, and a date against another type, and for each operator of where() on an array, on one without the index 0, and
 * on NAN.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

[$dateCode, $date] = ["new DateTime('@0')", new DateTime('@0')];
[$arrayCode, $array] = ["['a' => 1, 'b' => 2]", ['a' => 1, 'b' => 2]];
// An object whose __toString() gives 1e1.
[$textCode, $text] = ["new SupportTestToString('1e1')", new SupportTestToString('1e1')];
$unset = [5, 1];
unset($unset[0]);
$pairs = [
    'dates-same-instant' => [$dateCode, $date, "new DateTime('@0')", new DateTime('@0')],
    'dates-other-instant' => [$dateCode, $date, "new DateTime('@1')", new DateTime('@1')],
    'arrays-other-item' => [$arrayCode, $array, "['a' => 1, 'b' => 3]", ['a' => 1, 'b' => 3]],
    'arrays-other-key' => ["['a' => 1]", ['a' => 1], "['b' => 1]", ['b' => 1]],
    'arrays-other-order' => [$arrayCode, $array, "['b' => 2, 'a' => 1]", ['b' => 2, 'a' => 1]],
    'arrays-one-key-more' => ["['a' => 1]", ['a' => 1], "['a' => 1, 'b' => 2]", ['a' => 1, 'b' => 2]],
    'date-and-array' => [$dateCode, $date, "['a' => 1]", ['a' => 1]],
    'date-and-empty-array' => [$dateCode, $date, '[]', []],
    'date-and-5' => [$dateCode, $date, '5', 5],
    'date-and-1' => [$dateCode, $date, '1', 1],
    'date-and-its-text' => [$dateCode, $date, "'1970-01-01 00:00:00'", $date->format('Y-m-d H:i:s')],
    'arrays-list-and-other-order' => ['[1, 2]', [1, 2], '[1 => 2, 0 => 1]', [1 => 2, 0 => 1]],
    'arrays-missing-index-and-null' => ['[1 => 1]', [1 => 1], '[null, 1]', [null, 1]],
    'arrays-missing-index-and-unset' => ['[1 => 1]', [1 => 1], '[5, 1] after unset() of its index 0', $unset],
    'text-object-and-10' => [$textCode, $text, "'10'", '10'],
    'text-object-and-1e1' => [$textCode, $text, "'1e1'", '1e1'],
];

foreach ($pairs as $label => [$aCode, $a, $bCode, $b]) {
    probe(
        $label,
        "\$a = {$aCode}; \$b = {$bCode}; collect([\$a, \$b])->unique() and ->duplicates(), "
            . "collect([['v' => \$a], ['v' => \$b]])->unique('v'), collect([\$a])->contains(\$b), ->search(\$b) "
            . "and ->diff([\$b]), collect([['v' => \$a]])->where('v', \$b) and ->whereIn('v', [\$b])",
        fn () => gh201LooselyEqual($a, $b),
    );
}

$itemsCode = "['a' => 1], [1, 2], [], 5, 'x', null, fn () => 1";
$items = [['a' => 1], [1, 2], [], 5, 'x', null, fn () => 1];
// PHP finds each of the first two greater than the other, and NAN has no order with a number.
$othersCode = "['a' => 1], ['b' => 1], [], NAN, 5, new stdClass()";
$others = [['a' => 1], ['b' => 1], [], NAN, 5, new stdClass()];
$operands = [
    'array' => [$itemsCode, $items, "['a' => 1]", ['a' => 1]],
    '5' => [$itemsCode, $items, '5', 5],
    'uncomparable-array' => [$othersCode, $others, "['a' => 1]", ['a' => 1]],
    'uncomparable-array-swapped' => [$othersCode, $others, "['b' => 1]", ['b' => 1]],
    'NAN' => [$othersCode, $others, 'NAN', NAN],
];

foreach ($operands as $label => [$rowsCode, $rows, $code, $value]) {
    probe(
        "where-operators-{$label}",
        "the keys that where('k', \$operator, {$code}) leaves of a row ['k' => \$item] for each of {$rowsCode}",
        fn () => gh201WhereKeys(gh201RowsOf($rows), $value),
    );
}

// The strict operators too, as an array without the index 0 is no array with null under it.
foreach (['missing-index' => ['[1 => 1]', [1 => 1]], 'null' => ['[null, 1]', [null, 1]]] as $label => [$code, $value]) {
    probe(
        "where-operators-{$label}",
        "the keys that where('k', \$operator, {$code}) leaves of a row ['k' => \$item] for each of [1 => 1], [null, 1]",
        fn () => gh201WhereKeys(gh201RowsOf([[1 => 1], [null, 1]]), $value, strict: true),
    );
}

emit();
