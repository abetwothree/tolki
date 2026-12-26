<?php

/**
 * Ground truth for what each Collection method that compares with == makes of two dates, two keyed arrays, and a date
 * against another type.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

// PHP raises a notice when it reads a date as the number 1, and a warning when it reads an array as text.
error_reporting(E_ALL & ~E_NOTICE & ~E_WARNING);

[$dateCode, $date] = ["new DateTime('@0')", new DateTime('@0')];
[$arrayCode, $array] = ["['a' => 1, 'b' => 2]", ['a' => 1, 'b' => 2]];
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

emit();
