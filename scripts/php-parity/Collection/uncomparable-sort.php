<?php

/**
 * Ground truth for how a Collection sorts items that PHP's <=> puts in no single order, and text by its bytes, and for
 * what sortBy() gives when its callback changes the collection.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Collection;

// PHP warns when median() adds a text such as 1a to a number.
error_reporting(E_ALL & ~E_WARNING);

foreach (gh201ListsToSort() as $label => $items) {
    $list = new Collection($items);
    $rows = new Collection(gh201RowsOf($items));

    probe(
        $label,
        'the keys collect($items) has after each sort, unique() and duplicates(), and its min(), max() and median(); '
            . "sortBy() and sortByDesc() sort a row ['k' => \$item] for each item",
        fn () => [
            'items' => $items,
            'sort()' => $list->sort()->keys()->all(),
            'sortDesc()' => $list->sortDesc()->keys()->all(),
            "sortBy('k')" => $rows->sortBy('k')->keys()->all(),
            "sortByDesc('k')" => $rows->sortByDesc('k')->keys()->all(),
            "sortBy(['k'])" => $rows->sortBy(['k'])->keys()->all(),
            "sortBy([['k', 'desc']])" => $rows->sortBy([['k', 'desc']])->keys()->all(),
            "sortByDesc(['k'])" => $rows->sortByDesc(['k'])->keys()->all(),
            'unique()' => $list->unique()->keys()->all(),
            'duplicates()' => $list->duplicates()->keys()->all(),
            'min()' => $list->min(),
            'max()' => $list->max(),
            'median()' => attempt(fn () => $list->median()),
        ],
    );
}

// 9 < 10 as numbers, but 10 < '1a' < 9 as text, so the first order of the keys decides.
$keys = [
    'sortKeys-cycle' => [[9, 10, '1a'], [9, '1a', 10], [10, 9, '1a'], [10, '1a', 9], ['1a', 9, 10], ['1a', 10, 9]],
    'sortKeys-emoji-and-FFFD' => [["\u{1F600}", "\u{FFFD}"]],
];

foreach ($keys as $label => $orders) {
    probe(
        $label,
        'the keys of collect(array_flip($keys))->sortKeys() and ->sortKeysDesc() for each $keys',
        fn () => array_map(fn (array $order) => [
            'keys' => $order,
            'sortKeys()' => (new Collection(array_flip($order)))->sortKeys()->keys()->all(),
            'sortKeysDesc()' => (new Collection(array_flip($order)))->sortKeysDesc()->keys()->all(),
        ], $orders),
    );
}

$writes = [
    '' => [
        "['b' => 2, 'a' => 1]",
        ['b' => 2, 'a' => 1],
        "\$c->put('a', 9);",
        fn (Collection $c) => $c->put('a', 9),
    ],
    '-forget' => [
        "['b' => 2, 'a' => 1]",
        ['b' => 2, 'a' => 1],
        "\$c->forget('b');",
        fn (Collection $c) => $c->forget('b'),
    ],
    '-put-index' => ['[3, 1]', [3, 1], "\$c->put(0, 'new');", fn (Collection $c) => $c->put(0, 'new')],
    '-push' => ['[3, 1]', [3, 1], '$c->push(7);', fn (Collection $c) => $c->push(7)],
    '-shift' => [
        '[3, 1, 2]',
        [3, 1, 2],
        'if ($c->count() === 3) { $c->shift(); }',
        fn (Collection $c) => $c->count() === 3 && $c->shift(),
    ],
];

foreach ($writes as $suffix => [$code, $items, $change, $write]) {
    probe(
        "sortBy-callback-writes{$suffix}",
        "\$c = collect({$code}); \$c->sortBy(function (\$value) use (\$c) { {$change} return \$value; })",
        function () use ($items, $write): array {
            $c = new Collection($items);

            return gh203WithNotices(fn () => gh201Shown($c->sortBy(function (mixed $value) use ($c, $write): mixed {
                $write($c);

                return $value;
            })));
        },
    );
}

emit();
