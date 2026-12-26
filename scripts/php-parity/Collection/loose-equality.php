<?php

/**
 * Ground truth for what the Collection methods that compare with == make of two values, for each operator of where()
 * on arrays, NAN, a class name, a closure and an object, and for diff() and intersect() of objects by their text,
 * one of them without JSON and one whose text throws; of dates beside date texts; and of numbers beside their texts.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;

[$dateCode, $date] = ["new DateTime('@0')", new DateTime('@0')];
[$arrayCode, $array] = ["['a' => 1, 'b' => 2]", ['a' => 1, 'b' => 2]];
// An object whose __toString() gives 1e1.
[$textCode, $text] = ["new SupportTestToString('1e1')", new SupportTestToString('1e1')];
$unset = [5, 1];
unset($unset[0]);
$users = (new Collection([['id' => 5], ['id' => 2]]))->keyBy('id');
$usersCode = "collect([['id' => 5], ['id' => 2]])->keyBy('id')";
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
    'private-field-equal-values' => [$textCode, $text, $textCode, new SupportTestToString('1e1')],
    'private-field-other-values' => [
        $textCode, $text, "new SupportTestToString('1e2')", new SupportTestToString('1e2'),
    ],
    // The text of a collection is its JSON, which differs in both pairs.
    'collections-equal-items' => ['collect([1])', new Collection([1]), "collect(['1'])", new Collection(['1'])],
    'collections-other-order' => [
        "collect({$arrayCode})", new Collection($array),
        "collect(['b' => 2, 'a' => 1])", new Collection(['b' => 2, 'a' => 1]),
    ],
    'collections-other-order-of-integer-keys' => [$usersCode, $users, "{$usersCode}->sortKeys()", $users->sortKeys()],
    'object-and-its-fields' => ["(object) {$arrayCode}", (object) $array, $arrayCode, $array],
    'objects-of-two-classes' => ['new D4Point(1)', new D4Point(1), "(object) ['x' => 1]", (object) ['x' => 1]],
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

// A class name, as JavaScript hands over a class itself, beside null, a closure and an object.
$componentsCode = "['id' => 1, 'component' => Gh196Panel::class], ['id' => 2, 'component' => null], "
    . "['id' => 3, 'component' => fn () => 1], ['id' => 4, 'component' => new Gh196Panel()]";

probe(
    'where-component',
    "for the rows {$componentsCode}: the ids that where('component') and where('component', \$operator, \$value) keep "
        . 'for true, null, false, 5, \'z\' and Gh196Panel::class, every() and contains() of each row alone, '
        . "firstWhere('component', true) and partition('component', true)",
    function () {
        $rows = new Collection([
            ['id' => 1, 'component' => Gh196Panel::class],
            ['id' => 2, 'component' => null],
            ['id' => 3, 'component' => fn () => 1],
            ['id' => 4, 'component' => new Gh196Panel()],
        ]);
        $ids = fn (Collection $kept): array => $kept->pluck('id')->all();
        $alone = fn (string $method): array => $rows
            ->map(fn (array $row) => (new Collection([$row]))->{$method}('component', true))->all();
        $values = [
            'true' => true, 'null' => null, 'false' => false, '5' => 5, "'z'" => 'z', 'class' => Gh196Panel::class,
        ];
        $kept = ['where(component)' => $ids($rows->where('component'))];

        foreach (['=', '==', '!=', '<>', '===', '!==', '<', '<=', '>', '>='] as $operator) {
            foreach ($values as $name => $value) {
                $kept["{$operator} {$name}"] = gh201Noted(fn () => $ids($rows->where('component', $operator, $value)));
            }
        }

        return [
            ...$kept,
            'every()' => $alone('every'),
            'contains()' => $alone('contains'),
            'firstWhere()' => $rows->firstWhere('component', true)['id'] ?? null,
            'partition()' => $rows->partition('component', true)->map($ids)->all(),
        ];
    },
);

// A class name beside an object with a text, which PHP compares as two texts.
probe(
    'where-class-name-and-text-object',
    "the keys that where('k', \$operator, new SupportTestToString('z')) leaves of a row ['k' => Gh196Panel::class]",
    fn () => gh201WhereKeys(gh201RowsOf([Gh196Panel::class]), new SupportTestToString('z')),
);

// DateTime has no __toString(), so the dates are Carbon's, whose text ends with the second.
$epoch = Carbon::createFromTimestamp(0);
$texts = [
    'dates-same-second' => ['Carbon::createFromTimestamp(0)', Carbon::createFromTimestamp(0)],
    'dates-other-milliseconds' => ['Carbon::createFromTimestampMs(500)', Carbon::createFromTimestampMs(500)],
    'dates-later-second' => ['Carbon::createFromTimestamp(5)', Carbon::createFromTimestamp(5)],
    'date-and-its-text' => ['(string) $a', (string) $epoch],
];
// JSON cannot write a row that holds itself, which leaves its collection an empty text.
$row = ['id' => 1];
$row['self'] = &$row;
$ring = ["collect([\$row]) after \$row = ['id' => 1]; \$row['self'] = &\$row", new Collection([$row])];
$byText = [
    ...array_map(fn (array $b) => ['Carbon::createFromTimestamp(0)', $epoch, ...$b], $texts),
    'two-text-objects' => [$textCode, $text, $textCode, new SupportTestToString('1e1')],
    'text-objects-of-equal-numbers' => [
        $textCode, $text, "new SupportTestToString('10')", new SupportTestToString('10'),
    ],
    'collection-of-a-ring-and-5' => [...$ring, '5', 5],
    'collection-of-a-ring-and-empty-text' => [...$ring, "''", ''],
    'object-whose-text-throws' => ['new Gh201Mute()', new Gh201Mute(), '5', 5],
    // PHP writes these numbers with other text than JavaScript does.
    'INF-and-its-text' => ['INF', INF, "'INF'", 'INF'],
    '1.5e25-and-its-text' => ['1.5e25', 1.5e25, "'1.5E+25'", '1.5E+25'],
    'sum-and-0.3' => ['0.1 + 0.2', 0.1 + 0.2, "'0.3'", '0.3'],
    'NAN-and-its-text' => ['NAN', NAN, "'NAN'", 'NAN'],
];

foreach ($byText as $label => [$aCode, $a, $bCode, $b]) {
    $items = new Collection([$a]);

    probe(
        "diff-{$label}",
        "\$a = {$aCode}; \$b = {$bCode}; the keys of collect([\$a])->diff([\$b]), ->diffAssoc([\$b]), "
            . '->intersect([$b]) and ->intersectAssoc([$b])',
        fn () => array_map(attempt(...), [
            'diff([$b])' => fn () => $items->diff([$b])->keys()->all(),
            'diffAssoc([$b])' => fn () => $items->diffAssoc([$b])->keys()->all(),
            'intersect([$b])' => fn () => $items->intersect([$b])->keys()->all(),
            'intersectAssoc([$b])' => fn () => $items->intersectAssoc([$b])->keys()->all(),
        ]),
    );
}

// Dates as a Laravel API sends them, and Carbon dates, in UTC whatever the zone of the machine.
$utc = fn (string $time): Carbon => Carbon::parse($time, 'UTC');
$dateTexts = ['2026-01-02', '2025-01-01', '2027-05-05T00:00:00Z'];
$dateTextsCode = "'2026-01-02', '2025-01-01', '2027-05-05T00:00:00Z'";
$carbons = array_map($utc, [...$dateTexts, '2026-01-01']);
$carbonsCode = "Carbon::parse(\$time, 'UTC') of {$dateTextsCode}, '2026-01-01'";

probe(
    'where-date-text-rows-and-date',
    "the keys that where('k', \$operator, Carbon::parse('2026-01-01', 'UTC')) leaves of a row ['k' => \$item] for each "
        . "of {$dateTextsCode}",
    fn () => gh201WhereKeys(gh201RowsOf($dateTexts), $utc('2026-01-01')),
);

probe(
    'whereBetween-date-text-rows-and-dates',
    "the keys that whereBetween() and whereNotBetween('k', [\$from, \$to]) leave of a row ['k' => \$item] for each of "
        . "{$dateTextsCode}, with the Carbon dates 2025-06-01 and 2026-06-01 in UTC",
    function () use ($dateTexts, $utc) {
        $rows = new Collection(gh201RowsOf($dateTexts));
        $range = [$utc('2025-06-01'), $utc('2026-06-01')];

        return [
            'whereBetween' => $rows->whereBetween('k', $range)->keys()->all(),
            'whereNotBetween' => $rows->whereNotBetween('k', $range)->keys()->all(),
        ];
    },
);

foreach (['date' => '2026-01-01', 'laravel-date' => '2026-01-01 00:00:00'] as $label => $dateText) {
    probe(
        "where-date-rows-and-{$label}-text",
        "the keys that where('k', \$operator, '{$dateText}') leaves of a row ['k' => \$item] for each {$carbonsCode}",
        fn () => gh201WhereKeys(gh201RowsOf($carbons), $dateText),
    );
}

emit();
