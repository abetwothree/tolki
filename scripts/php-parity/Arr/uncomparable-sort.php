<?php

/**
 * Ground truth for how Arr sorts items that PHP's <=> puts in no single order, and text by its bytes.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Arr;

foreach (gh201ListsToSort() as $label => $items) {
    $rows = gh201RowsOf($items);

    probe(
        $label,
        "the keys Arr::sort() and Arr::sortDesc() leave of \$items, and of a row ['k' => \$item] for each item; "
            . 'what Arr::sortRecursive() and Arr::sortRecursiveDesc() give for $items',
        fn () => [
            'items' => $items,
            'sort($items)' => array_keys(Arr::sort($items)),
            "sort(\$rows, 'k')" => array_keys(Arr::sort($rows, 'k')),
            "sort(\$rows, ['k'])" => array_keys(Arr::sort($rows, ['k'])),
            "sort(\$rows, [['k', 'desc']])" => array_keys(Arr::sort($rows, [['k', 'desc']])),
            'sortDesc($items)' => array_keys(Arr::sortDesc($items)),
            "sortDesc(\$rows, 'k')" => array_keys(Arr::sortDesc($rows, 'k')),
            "sortDesc(\$rows, ['k'])" => array_keys(Arr::sortDesc($rows, ['k'])),
            'sortRecursive($items)' => Arr::sortRecursive($items),
            'sortRecursiveDesc($items)' => Arr::sortRecursiveDesc($items),
        ],
    );
}

$keyed = ['x' => ['a' => 1], 'y' => ['b' => 1], 'z' => ['c' => 1]];
$keyedRows = gh201RowsOf($keyed);
probe(
    'keyed-arrays',
    "\$items = ['x' => ['a' => 1], 'y' => ['b' => 1], 'z' => ['c' => 1]]; "
        . "the keys Arr::sort() and Arr::sortDesc() leave of \$items, and of a row ['k' => \$item] under each key",
    fn () => [
        'sort($items)' => array_keys(Arr::sort($keyed)),
        "sort(\$rows, 'k')" => array_keys(Arr::sort($keyedRows, 'k')),
        "sort(\$rows, ['k'])" => array_keys(Arr::sort($keyedRows, ['k'])),
        'sortDesc($items)' => array_keys(Arr::sortDesc($keyed)),
        "sortDesc(\$rows, 'k')" => array_keys(Arr::sortDesc($keyedRows, 'k')),
        "sortDesc(\$rows, ['k'])" => array_keys(Arr::sortDesc($keyedRows, ['k'])),
    ],
);

// sortRecursive() sorts a list by value and any other array by key: here 9 < 10 < '1a' < 9.
$nested = ['list' => [['b' => 1], 5, ['a' => 1]], 'keys' => [10 => 'x', 9 => 'y', '1a' => 'z']];
probe(
    'nested-list-and-keys',
    "Arr::sortRecursive(\$items) and Arr::sortRecursiveDesc(\$items), each array but a list as [key, value] pairs, for "
        . "['list' => [['b' => 1], 5, ['a' => 1]], 'keys' => [10 => 'x', 9 => 'y', '1a' => 'z']]",
    fn () => [
        'sortRecursive($items)' => pairs(Arr::sortRecursive($nested)),
        'sortRecursiveDesc($items)' => pairs(Arr::sortRecursiveDesc($nested)),
    ],
);

probe(
    'nested-list-with-null',
    "Arr::sortRecursive(['a' => [1, null, 3]]) and Arr::sortRecursiveDesc() of the same",
    fn () => [
        'sortRecursive($items)' => Arr::sortRecursive(['a' => [1, null, 3]]),
        'sortRecursiveDesc($items)' => Arr::sortRecursiveDesc(['a' => [1, null, 3]]),
    ],
);

emit();
