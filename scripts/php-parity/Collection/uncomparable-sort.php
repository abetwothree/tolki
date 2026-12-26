<?php

/**
 * Ground truth for how a Collection sorts items that PHP's <=> or a comparator puts in no single order, two objects of
 * different classes among them, and text by its bytes, for what a sort and unique() give when the callback changes the
 * collection or an item, for which of such items whereBetween() keeps, and for what unique() makes of repeated class
 * names and closures and of true among text.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Arr;
use Illuminate\Support\Collection;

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
            'median()' => gh201Noted(fn () => attempt(fn () => $list->median())),
        ],
    );
}

// PHP finds each of two objects of different classes greater than the other, also when their fields are equal.
probe(
    'objects-of-two-classes',
    'the keys of collect($items)->sort() by the code of $items',
    fn () => array_map(fn (array $items) => (new Collection($items))->sort()->keys()->all(), [
        "[new D4Point(1), (object) ['x' => 2]]" => [new D4Point(1), (object) ['x' => 2]],
        "[(object) ['x' => 2], new D4Point(1)]" => [(object) ['x' => 2], new D4Point(1)],
        "[new D4Point(1), (object) ['x' => 1]]" => [new D4Point(1), (object) ['x' => 1]],
        "[(object) ['x' => 1], new D4Point(1)]" => [(object) ['x' => 1], new D4Point(1)],
    ]),
);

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

            return gh201Noted(fn () => gh201Shown($c->sortBy(function (mixed $value) use ($c, $write): mixed {
                $write($c);

                return $value;
            })));
        },
    );
}

// The same circle of keys that are all text, and what Arr::sortRecursive() gives for them.
probe(
    'sortKeys-text-cycle',
    'the keys of $items = array_flip($keys) after collect($items)->sortKeys() and ->sortKeysDesc(), and after '
        . 'Arr::sortRecursive($items) and Arr::sortRecursiveDesc($items), for each $keys',
    fn () => array_map(function (array $order): array {
        $items = array_flip($order);

        return [
            'keys' => $order,
            'sortKeys()' => (new Collection($items))->sortKeys()->keys()->all(),
            'sortKeysDesc()' => (new Collection($items))->sortKeysDesc()->keys()->all(),
            'sortRecursive()' => array_keys(Arr::sortRecursive($items)),
            'sortRecursiveDesc()' => array_keys(Arr::sortRecursiveDesc($items)),
        ];
    }, [
        ['9.5', '10.5', '1a'], ['9.5', '1a', '10.5'], ['10.5', '9.5', '1a'],
        ['10.5', '1a', '9.5'], ['1a', '9.5', '10.5'], ['1a', '10.5', '9.5'],
    ]),
);

// Unlike sortBy(), these read no item again after the callback.
$compare = fn (Collection $c) => function (int $a, int $b) use ($c): int {
    $c->put(2, 9);

    return $a <=> $b;
};
$identify = fn (Collection $c) => function (int $value) use ($c): int {
    $c->put(2, 9);

    return $value;
};

probe(
    'sort-and-unique-callback-writes',
    '$c = collect([3, 1, 3]) for each call, whose callback runs $c->put(2, 9) and then answers $a <=> $b or $value',
    fn () => array_map(fn (Closure $call) => gh201Shown($call(new Collection([3, 1, 3]))), [
        'sort($compare)' => fn (Collection $c) => $c->sort($compare($c)),
        'sortBy([$compare])' => fn (Collection $c) => $c->sortBy([$compare($c)]),
        'unique($identify)' => fn (Collection $c) => $c->unique($identify($c)),
        'uniqueStrict($identify)' => fn (Collection $c) => $c->uniqueStrict($identify($c)),
    ]),
);

// 1 goes after 0, 2 after 1, and 0 after 2, so the order depends on the pairs that PHP compares.
$circle = fn (int $a, int $b): int => [0, 1, -1][($a - $b + 6) % 3];

probe(
    'sort-comparator-circle',
    '$circle = fn (int $a, int $b): int => [0, 1, -1][($a - $b + 6) % 3]; the values of collect($items)->sort($circle) '
        . 'and the keys of collect(array_flip($keys))->sortKeysUsing($circle)',
    function () use ($circle): array {
        [$items, $keys] = [[0, 1, 2, 0, 2, 1, 1], [2, 0, 1, 5, 4]];
        $flipped = new Collection(array_flip($keys));

        return [
            'items' => $items,
            'sort($circle)' => (new Collection($items))->sort($circle)->values()->all(),
            'keys' => $keys,
            'sortKeysUsing($circle)' => $flipped->sortKeysUsing($circle)->keys()->all(),
        ];
    },
);

// PHP evaluates `$a > $b` as `$b < $a`, so neither method has to keep an item that <=> finds greater from either side.
$ranges = [
    'arrays' => [
        "[['a' => 1], ['b' => 1], ['a' => 3], ['a' => 1, 'b' => 1], []]",
        [['a' => 1], ['b' => 1], ['a' => 3], ['a' => 1, 'b' => 1], []],
        [["[['a' => 1], ['a' => 2]]", [['a' => 1], ['a' => 2]]], ["[['a' => 1], ['b' => 1]]", [['a' => 1], ['b' => 1]]]],
    ],
    'mixed' => [
        "[5, 10, '9', '1a', 'z', [1], ['a' => 1]]",
        [5, 10, '9', '1a', 'z', [1], ['a' => 1]],
        [['[6, [1]]', [6, [1]]], ["['9', 'a']", ['9', 'a']]],
    ],
    'NAN' => ['[1, NAN, 5, [1]]', [1, NAN, 5, [1]], [['[0, 3]', [0, 3]], ['[NAN, NAN]', [NAN, NAN]]]],
];

foreach ($ranges as $suffix => [$code, $items, $bounds]) {
    $rows = new Collection(gh201RowsOf($items));

    probe(
        "whereBetween-{$suffix}",
        "the keys whereBetween('k', \$values) and whereNotBetween('k', \$values) leave of a row ['k' => \$item] for each "
            . "of {$code}, by the code of \$values",
        fn () => array_map(fn (array $bound) => [
            'values' => $bound[0],
            'whereBetween()' => $rows->whereBetween('k', $bound[1])->keys()->all(),
            'whereNotBetween()' => $rows->whereNotBetween('k', $bound[1])->keys()->all(),
        ], $bounds),
    );
}

// In a list of class names, array_unique() finds each repeat, as they are text. Its sort can leave closures apart.
$places = [3, 0, 2, 1, 3, 1, 2, 3];
$repeated = [
    'class-names' => [
        '[D4Point::class, Gh196Panel::class, StringableProbe::class, SupportTestToString::class]',
        [D4Point::class, Gh196Panel::class, StringableProbe::class, SupportTestToString::class],
    ],
    'closures' => [
        '[fn () => 0, fn () => 1, fn () => 2, fn () => 3]',
        [fn () => 0, fn () => 1, fn () => 2, fn () => 3],
    ],
];

foreach ($repeated as $suffix => [$code, $pool]) {
    $items = new Collection(array_map(fn (int $place) => $pool[$place], $places));

    probe(
        "unique-{$suffix}",
        "\$pool = {$code}; the keys of unique() and duplicates() of the collection of \$pool[\$place] for each of "
            . '$places',
        fn () => [
            'places' => $places,
            'unique()' => $items->unique()->keys()->all(),
            'duplicates()' => $items->duplicates()->keys()->all(),
        ],
    );
}

// in_array() looks for each answer before the next callback runs, and finds an object as it is at that moment.
$makers = [
    'points' => [fn (int $n) => new D4Point($n), fn (D4Point $point, int $n) => $point->x = $n],
    'dates' => [fn (int $n) => new DateTime("@{$n}"), fn (DateTime $date, int $n) => $date->setTimestamp($n)],
];
$keptOf = function (array $numbers, int $new, Closure $make, Closure $change): array {
    $items = array_map($make, $numbers);

    return (new Collection($items))->unique(function (object $item, int $key) use ($items, $new, $change): object {
        if ($key === count($items) - 1) {
            $change($items[0], $new);
        }

        return $item;
    })->keys()->all();
};

probe(
    'unique-callback-changes-kept-item',
    'the keys unique($callback) leaves of a new D4Point($n) and of a new DateTime("@{$n}") for each of $numbers, where '
        . 'the last $callback gives the first object the number $new, and each one answers its item',
    fn () => array_map(fn (array $case) => [
        'numbers' => $case[0],
        'new' => $case[1],
        ...array_map(fn (array $maker) => $keptOf($case[0], $case[1], ...$maker), $makers),
    ], [[[1, 1, 3], 2], [[1, 3, 1], 2], [[1, 2], 2]]),
);

$date = new DateTime();

probe(
    'unique-callback-gives-one-date',
    '$date = new DateTime(); the values of collect([1, 2, 1])->unique(fn (int $n) => $date->setTimestamp($n))',
    fn () => (new Collection([1, 2, 1]))->unique(fn (int $n) => $date->setTimestamp($n))->values()->all(),
);

// A date equals itself, whatever its time is when in_array() looks.
probe(
    'unique-callback-changes-kept-date',
    '$a = new DateTime("@0"); $b = new DateTime("@1000000"); the keys of collect([$a, $b, $a])->unique($callback), '
        . 'whose $callback answers $date->modify("+1 day"), and of collect([1, 2, 3, 4, 5, 6])->unique($callback), '
        . 'whose $callback answers $a->setTimestamp($n) for an odd $n and $b->setTimestamp($n) for an even one',
    function (): array {
        [$a, $b] = [new DateTime('@0'), new DateTime('@1000000')];

        return [
            'shared' => (new Collection([$a, $b, $a]))
                ->unique(fn (DateTime $date) => $date->modify('+1 day'))->keys()->all(),
            'in turn' => (new Collection([1, 2, 3, 4, 5, 6]))
                ->unique(fn (int $n) => ($n % 2 ? $a : $b)->setTimestamp($n))->keys()->all(),
        ];
    },
);

// array_unique() compares neighbours in its sort, where true ties with every text, and in_array() asks each kept item.
$texts = new Collection(['a', 'b', true, 'a']);

probe(
    'unique-true-among-text',
    "the keys of unique(), duplicates() and unique(fn (\$item) => \$item) of collect(['a', 'b', true, 'a'])",
    fn () => [
        'unique()' => $texts->unique()->keys()->all(),
        'duplicates()' => $texts->duplicates()->keys()->all(),
        'unique($callback)' => $texts->unique(fn (mixed $item) => $item)->keys()->all(),
    ],
);

// duplicates() reads the values first and then calls unique() without a key on them.
probe(
    'duplicates-true-among-text',
    "duplicates(fn (\$item) => \$item) of collect(['a', 'b', true, 'a']), and duplicates('k') of the rows "
        . "['k' => \$item] with the same values",
    fn () => [
        'duplicates($callback)' => $texts->duplicates(fn (mixed $item) => $item)->all(),
        "duplicates('k')" => $texts->map(fn (mixed $item) => ['k' => $item])->duplicates('k')->all(),
    ],
);

// Two Closures have no order, so the first field that differs decides whether two objects have one.
probe(
    'objects-with-own-closure',
    'the keys sort() and sortBy(\'n\') give collect($items), the n of its max() and min(), and the keys where(\'o\', '
        . '\'<\', $third) leaves of a row [\'o\' => $item] where $third is the object with 3, for five objects with n 3, 1, 2, 5, 4',
    fn () => array_map(function (string $class): array {
        $items = new Collection(array_map(fn (int $n) => new $class($n), [3, 1, 2, 5, 4]));
        $rows = $items->map(fn (object $item) => ['o' => $item]);

        return [
            'sort()' => $items->sort()->keys()->all(),
            'max()' => $items->max()->n,
            'min()' => $items->min()->n,
            "where('o', '<', \$third)" => $rows->where('o', '<', $items->first())->keys()->all(),
            "sortBy('n')" => $items->sortBy('n')->keys()->all(),
        ];
    }, ['closure before n' => Gh201ClosureFirst::class, 'closure after n' => Gh201ClosureLast::class]),
);

// A plain object of JavaScript stands for an array, and two Closures in one have no order there either.
probe(
    'arrays-with-own-closure',
    'the answers of "objects-with-own-closure" for five arrays with a Closure of its own under \'toggle\' and the '
        . 'number under \'n\'',
    fn () => array_map(function (Closure $make): array {
        $items = new Collection(array_map($make, [3, 1, 2, 5, 4]));
        $rows = $items->map(fn (array $item) => ['o' => $item]);

        return [
            'sort()' => $items->sort()->keys()->all(),
            'max()' => $items->max()['n'],
            'min()' => $items->min()['n'],
            "where('o', '<', \$third)" => $rows->where('o', '<', $items->first())->keys()->all(),
            "sortBy('n')" => $items->sortBy('n')->keys()->all(),
        ];
    }, [
        'closure before n' => fn (int $n) => ['toggle' => (new Gh201ClosureFirst($n))->toggle, 'n' => $n],
        'closure after n' => fn (int $n) => ['n' => $n, 'toggle' => (new Gh201ClosureFirst($n))->toggle],
    ]),
);

emit();
