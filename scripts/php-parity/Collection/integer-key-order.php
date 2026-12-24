<?php

/**
 * Ground truth for the order of integer keys through the Collection methods.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Collection;
use Illuminate\Support\LazyCollection;

$base = "new Collection([2 => 'c', 0 => 'a', 1 => 'b'])";
$c = fn () => new Collection(d8Base());

// Each argument keeps every item, so only the order and the keys can change.
$table = [
    'flip' => ['->flip()', fn () => d8Views($c()->flip())],
    'keyBy' => ['->keyBy(fn ($v, $k) => $k)', fn () => d8Views($c()->keyBy(fn ($v, $k) => $k))],
    'merge' => ['->merge([])', fn () => d8Views($c()->merge([]))],
    'replace' => ['->replace([])', fn () => d8Views($c()->replace([]))],
    'skip' => ['->skip(0)', fn () => d8Views($c()->skip(0))],
    'slice' => ['->slice(0)', fn () => d8Views($c()->slice(0))],
    'sortBy' => ['->sortBy(fn () => 0)', fn () => d8Views($c()->sortBy(fn () => 0))],
    'take' => ['->take(3)', fn () => d8Views($c()->take(3))],
    'union' => ['->union([])', fn () => d8Views($c()->union([]))],
    'chunk' => ['->chunk(3), the views of each part', fn () => gh209Parts($c()->chunk(3))],
    'diff' => ['->diff([])', fn () => d8Views($c()->diff([]))],
    'diffKeys' => ['->diffKeys([])', fn () => d8Views($c()->diffKeys([]))],
    'except' => ['->except([])', fn () => d8Views($c()->except([]))],
    'filter' => ['->filter(fn () => true)', fn () => d8Views($c()->filter(fn () => true))],
    'groupBy' => ["->groupBy(fn () => 'g', true), the views of each part", fn () => gh209Parts(
        $c()->groupBy(fn () => 'g', true),
    )],
    'intersect' => ["->intersect(['a', 'b', 'c'])", fn () => d8Views($c()->intersect(['a', 'b', 'c']))],
    'intersectByKeys' => ['->intersectByKeys([0 => 1, 1 => 1, 2 => 1])', fn () => d8Views(
        $c()->intersectByKeys([0 => 1, 1 => 1, 2 => 1]),
    )],
    'map' => ['->map(fn ($v) => $v)', fn () => d8Views($c()->map(fn ($v) => $v))],
    'only' => ['->only([0, 1, 2])', fn () => d8Views($c()->only([0, 1, 2]))],
    'partition' => ['->partition(fn () => true), the views of each part', fn () => gh209Parts(
        $c()->partition(fn () => true),
    )],
    'reject' => ['->reject(fn () => false)', fn () => d8Views($c()->reject(fn () => false))],
    'reverse' => ['->reverse()', fn () => d8Views($c()->reverse())],
    'takeWhile' => ['->takeWhile(fn () => true)', fn () => d8Views($c()->takeWhile(fn () => true))],
    'unique' => ['->unique()', fn () => d8Views($c()->unique())],
    'whereNotNull' => ['->whereNotNull()', fn () => d8Views($c()->whereNotNull())],
];

foreach ($table as $method => [$call, $run]) {
    probe("table-{$method}", $base . $call, $run);
}

// pluck needs rows, so its ids repeat the order of the base keys.
probe(
    'table-pluck',
    "new Collection([['id' => 2, 'v' => 'c'], ['id' => 0, 'v' => 'a'], ['id' => 1, 'v' => 'b']])->pluck('v', 'id')",
    fn () => d8Views((new Collection([
        ['id' => 2, 'v' => 'c'], ['id' => 0, 'v' => 'a'], ['id' => 1, 'v' => 'b'],
    ]))->pluck('v', 'id')),
);

// Items that are empty in PHP.
$empty = "new Collection([2 => null, 0 => false, 1 => 0])";
$e = fn () => new Collection([2 => null, 0 => false, 1 => 0]);

probe('map-empty-values', "{$empty}->map(fn (\$v) => \$v)", fn () => d8Views($e()->map(fn ($v) => $v)));
probe('values-empty-values', "{$empty}->values()", fn () => d8Views($e()->values()));
probe('toJson-empty-values', "{$empty}->toJson()", fn () => $e()->toJson());

// Sorting keys that no sort by value puts in ascending order.
$sorted = "new Collection([5 => 3, 7 => 1, 3 => 2, 9 => 4])";
$s = fn () => new Collection([5 => 3, 7 => 1, 3 => 2, 9 => 4]);

probe('sort-integer-keys', "{$sorted}->sort()", fn () => d8Views($s()->sort()));
probe('sort-callback', "{$sorted}->sort(fn (\$a, \$b) => \$a <=> \$b)", fn () => d8Views(
    $s()->sort(fn ($a, $b) => $a <=> $b),
));
probe('sortDesc-integer-keys', "{$sorted}->sortDesc()", fn () => d8Views($s()->sortDesc()));
probe('sortBy-integer-keys', "{$sorted}->sortBy(fn (\$v) => \$v)", fn () => d8Views($s()->sortBy(fn ($v) => $v)));
probe(
    'sortBy-list',
    "new Collection([5 => ['n' => 3], 7 => ['n' => 1], 3 => ['n' => 2], 9 => ['n' => 4]])->sortBy([['n', 'desc']])",
    fn () => d8Views((new Collection([5 => ['n' => 3], 7 => ['n' => 1], 3 => ['n' => 2], 9 => ['n' => 4]]))
        ->sortBy([['n', 'desc']])),
);
probe('sortByDesc-integer-keys', "{$sorted}->sortByDesc(fn (\$v) => \$v)", fn () => d8Views(
    $s()->sortByDesc(fn ($v) => $v),
));
probe('sortKeys-integer-keys', "{$sorted}->sortKeys()", fn () => d8Views($s()->sortKeys()));
probe('sortKeysDesc-integer-keys', "{$sorted}->sortKeysDesc()", fn () => d8Views($s()->sortKeysDesc()));
probe(
    'sortKeysUsing-integer-keys',
    "{$sorted}->sortKeysUsing(fn (\$a, \$b) => (\$a % 7) <=> (\$b % 7))",
    fn () => d8Views($s()->sortKeysUsing(fn ($a, $b) => ($a % 7) <=> ($b % 7))),
);
probe('reverse-integer-keys', "{$sorted}->reverse()", fn () => d8Views($s()->reverse()));

// What a sort callback receives.
probe(
    'sort-callback-arguments',
    'new Collection([5 => 3, 7 => 1, 3 => 2])->sort(fn (...$args) => $args[0] <=> $args[1]), '
        . 'the arguments of each call',
    function () {
        $calls = [];
        (new Collection([5 => 3, 7 => 1, 3 => 2]))->sort(function (...$args) use (&$calls) {
            $calls[] = gh209Arguments($args);

            return $args[0] <=> $args[1];
        });

        return $calls;
    },
);
probe(
    'sortBy-callback-arguments',
    'new Collection([5 => 3, 7 => 1, 3 => 2])->sortBy(fn (...$args) => $args[0]), the arguments of each call',
    function () {
        $calls = [];
        (new Collection([5 => 3, 7 => 1, 3 => 2]))->sortBy(function (...$args) use (&$calls) {
            $calls[] = gh209Arguments($args);

            return $args[0];
        });

        return $calls;
    },
);
probe(
    'sortKeysUsing-callback-arguments',
    "new Collection([5 => 'a', '01' => 'b', 3 => 'c'])->sortKeysUsing(fn (...\$args) => 0), the arguments of each call",
    function () {
        $calls = [];
        (new Collection([5 => 'a', '01' => 'b', 3 => 'c']))->sortKeysUsing(function (...$args) use (&$calls) {
            $calls[] = gh209Arguments($args);

            return 0;
        });

        return $calls;
    },
);

// Sorting other keys.
$mixed = "new Collection([5 => 'c', 'x' => 'a', 2 => 'b'])";
$m = fn () => new Collection([5 => 'c', 'x' => 'a', 2 => 'b']);
$zero = "new Collection(['01' => 'a', 1 => 'b', 0 => 'c'])";
$z = fn () => new Collection(['01' => 'a', 1 => 'b', 0 => 'c']);

probe('sort-mixed-keys', "{$mixed}->sort()", fn () => d8Views($m()->sort()));
probe('sort-ties', 'new Collection([5 => 2, 3 => 1, 9 => 2, 1 => 1])->sort()', fn () => d8Views(
    (new Collection([5 => 2, 3 => 1, 9 => 2, 1 => 1]))->sort(),
));
probe('reverse-mixed-keys', "{$mixed}->reverse()", fn () => d8Views($m()->reverse()));
probe('sortKeys-mixed-keys', "{$mixed}->sortKeys()", fn () => d8Views($m()->sortKeys()));
probe('sortKeys-leading-zero', "{$zero}->sortKeys()", fn () => d8Views($z()->sortKeys()));
probe('sortKeysDesc-leading-zero', "{$zero}->sortKeysDesc()", fn () => d8Views($z()->sortKeysDesc()));
probe('sort-list', 'new Collection([3, 1, 2])->sort()', fn () => d8Views((new Collection([3, 1, 2]))->sort()));

$numeric = "new Collection([2 => 'a', -1 => 'b', '1.5' => 'c', -3 => 'd', 0 => 'e'])";
$n = fn () => new Collection([2 => 'a', -1 => 'b', '1.5' => 'c', -3 => 'd', 0 => 'e']);

probe('sortKeys-numeric-keys', "{$numeric}->sortKeys()", fn () => d8Views($n()->sortKeys()));
probe('sortKeysDesc-numeric-keys', "{$numeric}->sortKeysDesc()", fn () => d8Views($n()->sortKeysDesc()));

// Two strings compare as numbers when both are numeric, and as text otherwise.
$digits = "new Collection(['x' => 'a', '10.5' => 'b', '9a' => 'c', '9.5' => 'd', '1.0' => 'e', '01' => 'f'])";
$dg = fn () => new Collection(['x' => 'a', '10.5' => 'b', '9a' => 'c', '9.5' => 'd', '1.0' => 'e', '01' => 'f']);

probe('sortKeys-digit-strings', "{$digits}->sortKeys()", fn () => d8Views($dg()->sortKeys()));
probe('sortKeysDesc-digit-strings', "{$digits}->sortKeysDesc()", fn () => d8Views($dg()->sortKeysDesc()));
probe('sortKeys-list', 'new Collection([3, 1, 2])->sortKeys()', fn () => d8Views(
    (new Collection([3, 1, 2]))->sortKeys(),
));
probe('sortKeys-three-keys', "new Collection([3 => 'three', 1 => 'one', 2 => 'two'])->sortKeys()", fn () => d8Views(
    (new Collection([3 => 'three', 1 => 'one', 2 => 'two']))->sortKeys(),
));
probe(
    'sortKeysUsing-three-keys',
    "new Collection([5 => 'e', 2 => 'b', 9 => 'z'])->sortKeysUsing(fn (\$a, \$b) => \$b <=> \$a)",
    fn () => d8Views((new Collection([5 => 'e', 2 => 'b', 9 => 'z']))->sortKeysUsing(fn ($a, $b) => $b <=> $a)),
);

// Equal items, which only their keys tell apart.
$tied = 'new Collection([5 => 2, 3 => 1, 9 => 2, 1 => 1])';
$t = fn () => new Collection([5 => 2, 3 => 1, 9 => 2, 1 => 1]);
$tiedRows = "new Collection([5 => ['n' => 2], 3 => ['n' => 1], 9 => ['n' => 2], 1 => ['n' => 1]])";
$tr = fn () => new Collection([5 => ['n' => 2], 3 => ['n' => 1], 9 => ['n' => 2], 1 => ['n' => 1]]);

probe('sort-callback-ties', "{$tied}->sort(fn (\$a, \$b) => \$a <=> \$b)", fn () => d8Views(
    $t()->sort(fn ($a, $b) => $a <=> $b),
));
probe('sortDesc-ties', "{$tied}->sortDesc()", fn () => d8Views($t()->sortDesc()));
probe(
    'sortDesc-arrays-with-other-keys',
    "new Collection(['x' => ['a' => 1], 'y' => ['b' => 1]])->sortDesc()",
    fn () => d8Views((new Collection(['x' => ['a' => 1], 'y' => ['b' => 1]]))->sortDesc()),
);
probe('sortBy-ties', "{$tied}->sortBy(fn (\$v) => \$v)", fn () => d8Views($t()->sortBy(fn ($v) => $v)));
probe('sortByDesc-ties', "{$tied}->sortByDesc(fn (\$v) => \$v)", fn () => d8Views($t()->sortByDesc(fn ($v) => $v)));
probe('sortBy-list-ties', "{$tiedRows}->sortBy([['n', 'asc']])", fn () => d8Views($tr()->sortBy([['n', 'asc']])));
probe('sortByDesc-list-ties', "{$tiedRows}->sortByDesc(['n'])", fn () => d8Views($tr()->sortByDesc(['n'])));
probe('sortKeysUsing-ties', "{$tied}->sortKeysUsing(fn () => 0)", fn () => d8Views($t()->sortKeysUsing(fn () => 0)));

// One item, which has nothing to move past.
$single = [
    'sort' => ['->sort()', fn (Collection $one) => $one->sort()],
    'sortDesc' => ['->sortDesc()', fn (Collection $one) => $one->sortDesc()],
    'sortBy' => ['->sortBy(fn ($v) => $v)', fn (Collection $one) => $one->sortBy(fn ($v) => $v)],
    'sortByDesc' => ['->sortByDesc(fn ($v) => $v)', fn (Collection $one) => $one->sortByDesc(fn ($v) => $v)],
    'sortKeys' => ['->sortKeys()', fn (Collection $one) => $one->sortKeys()],
    'sortKeysDesc' => ['->sortKeysDesc()', fn (Collection $one) => $one->sortKeysDesc()],
    'sortKeysUsing' => ['->sortKeysUsing(fn () => 0)', fn (Collection $one) => $one->sortKeysUsing(fn () => 0)],
    'reverse' => ['->reverse()', fn (Collection $one) => $one->reverse()],
];

foreach ($single as $method => [$call, $run]) {
    probe("{$method}-one-item", "new Collection([5 => 'a']){$call}", fn () => d8Views(
        $run(new Collection([5 => 'a'])),
    ));
}

// Reading and writing after a sort.
probe('sort-then-get', "{$sorted}->sort()->get(7)", fn () => $s()->sort()->get(7));
probe('sort-then-first', "{$sorted}->sort()->first()", fn () => $s()->sort()->first());
probe('sort-then-toJson', "{$sorted}->sort()->toJson()", fn () => $s()->sort()->toJson());
probe(
    'sort-then-dump',
    "new Collection([3 => 'Bo', 7 => 'Al'])->sort()->dump(), the views of what it dumps",
    fn () => d8Views(gh209Dumped((new Collection([3 => 'Bo', 7 => 'Al']))->sort())),
);
probe('sort-then-values-toJson', "{$sorted}->sort()->values()->toJson()", fn () => $s()->sort()->values()->toJson());
probe('sort-then-put', "{$sorted}->sort()->put(1, 0)", fn () => d8Views($s()->sort()->put(1, 0)));
probe('sort-then-forget-put', "{$sorted}->sort()->forget(7)->put(7, 1)", fn () => d8Views(
    $s()->sort()->forget(7)->put(7, 1),
));
probe(
    'keyBy-sortBy-get',
    "new Collection([['id' => 3, 'name' => 'Bob'], ['id' => 7, 'name' => 'Alice']])"
        . "->keyBy('id')->sortBy('name')->get(7)",
    fn () => (new Collection([['id' => 3, 'name' => 'Bob'], ['id' => 7, 'name' => 'Alice']]))
        ->keyBy('id')->sortBy('name')->get(7),
);

// Operands whose keys are out of order.
$rows = "new Collection([['v' => 2], ['v' => 5], ['v' => 9]])";
$r = fn () => new Collection([['v' => 2], ['v' => 5], ['v' => 9]]);
$bounds = 'new Collection([1 => 4, 0 => 8])';

probe('whereBetween-bounds', "{$rows}->whereBetween('v', {$bounds})", fn () => d8Views(
    $r()->whereBetween('v', new Collection([1 => 4, 0 => 8])),
));
probe('whereNotBetween-bounds', "{$rows}->whereNotBetween('v', {$bounds})", fn () => d8Views(
    $r()->whereNotBetween('v', new Collection([1 => 4, 0 => 8])),
));
probe('combine-values', "new Collection(['x', 'y', 'z'])->combine({$base})", fn () => d8Views(
    (new Collection(['x', 'y', 'z']))->combine($c()),
));
probe(
    'combine-sorted',
    "(new Collection(['first', 'second']))->combine((new Collection([3 => 'b', 7 => 'a']))->sort())",
    fn () => (new Collection(['first', 'second']))->combine((new Collection([3 => 'b', 7 => 'a']))->sort()),
);
probe(
    'combine-sorted-keys',
    "(new Collection([3 => 'b', 7 => 'a']))->sort()->combine(['first', 'second'])",
    fn () => (new Collection([3 => 'b', 7 => 'a']))->sort()->combine(['first', 'second']),
);
probe('zip-operand', "new Collection([1, 2, 3])->zip({$base}), the views of each part", fn () => gh209Parts(
    (new Collection([1, 2, 3]))->zip($c()),
));
probe('crossJoin-operand', "new Collection(['x'])->crossJoin({$base})", fn () => d8Views(
    (new Collection(['x']))->crossJoin($c()),
));
probe('union-operand', "new Collection([9 => 'z'])->union({$base})", fn () => d8Views(
    (new Collection([9 => 'z']))->union($c()),
));
probe('merge-operand', "new Collection(['x' => 'z'])->merge({$base})", fn () => d8Views(
    (new Collection(['x' => 'z']))->merge($c()),
));
probe('replace-operand', "new Collection([9 => 'z'])->replace({$base})", fn () => d8Views(
    (new Collection([9 => 'z']))->replace($c()),
));

// Walks.
probe('each-order', "{$base}->each(), each [key, value] seen", function () use ($c) {
    $seen = [];
    $c()->each(function ($v, $k) use (&$seen) {
        $seen[] = [$k, $v];
    });

    return $seen;
});
probe('every-order', "{$base}->every(), each [key, value] seen", function () use ($c) {
    $seen = [];
    $c()->every(function ($v, $k) use (&$seen) {
        $seen[] = [$k, $v];

        return true;
    });

    return $seen;
});
probe('foreach-order', "foreach ({$base} as \$k => \$v), each [key, value] seen", function () use ($c) {
    $seen = [];
    foreach ($c() as $k => $v) {
        $seen[] = [$k, $v];
    }

    return $seen;
});
probe(
    'each-while-forgetting',
    "\$c = {$base}; \$c->each() that calls \$c->forget(1) on each item; the [key, value]s seen, then \$c",
    function () use ($c) {
        $items = $c();
        $seen = [];
        $items->each(function ($v, $k) use ($items, &$seen) {
            $seen[] = [$k, $v];
            $items->forget(1);
        });

        return ['seen' => $seen, 'after' => d8Views($items)];
    },
);
probe(
    'each-while-putting',
    "\$c = {$base}; \$c->each() that calls \$c->put(5, 'z') on each item; the [key, value]s seen, then \$c",
    function () use ($c) {
        $items = $c();
        $seen = [];
        $items->each(function ($v, $k) use ($items, &$seen) {
            $seen[] = [$k, $v];
            $items->put(5, 'z');
        });

        return ['seen' => $seen, 'after' => d8Views($items)];
    },
);
probe('multiply-order', "{$base}->multiply(2)", fn () => d8Views($c()->multiply(2)));

// Building a new collection.
probe('dot-list', "new Collection(['x', ['z' => 1], 'y'])->dot()", fn () => d8Views(
    (new Collection(['x', ['z' => 1], 'y']))->dot(),
));
probe('dot-keyed', "new Collection([2 => 'c', 0 => ['z' => 'a'], 1 => 'b'])->dot()", fn () => d8Views(
    (new Collection([2 => 'c', 0 => ['z' => 'a'], 1 => 'b']))->dot(),
));
probe('dot-depth', "new Collection([2 => ['x' => ['y' => 'c']], 0 => 'a'])->dot(1)", fn () => d8Views(
    (new Collection([2 => ['x' => ['y' => 'c']], 0 => 'a']))->dot(1),
));
probe(
    'dot-repeated-path',
    "new Collection(['1.a' => 'x', 5 => 'f', 1 => ['a' => 'y', 'b' => 'z']])->dot()",
    fn () => d8Views((new Collection(['1.a' => 'x', 5 => 'f', 1 => ['a' => 'y', 'b' => 'z']]))->dot()),
);
probe(
    'dot-key-is-a-path',
    "new Collection([5 => 'f', 'x.y' => ['z' => 1], 'x' => ['y' => 2]])->dot()",
    fn () => d8Views((new Collection([5 => 'f', 'x.y' => ['z' => 1], 'x' => ['y' => 2]]))->dot()),
);
probe(
    'dot-special-keys',
    "new Collection([5 => 'c', -1 => 'n', '01' => 'z', 4294967295 => 'b', 3 => ['x' => 'd'], 0 => 'a'])->dot()",
    fn () => d8Views((new Collection([
        5 => 'c', -1 => 'n', '01' => 'z', 4294967295 => 'b', 3 => ['x' => 'd'], 0 => 'a',
    ]))->dot()),
);
probe(
    'dot-special-key-last',
    "new Collection(['x', ['z' => 1], 'y', \$key => 'k'])->dot() for \$key of -1, '01' and 4294967295",
    fn () => array_map(
        fn ($key) => d8Views((new Collection(['x', ['z' => 1], 'y', $key => 'k']))->dot()),
        [-1, '01', 4294967295],
    ),
);
probe('undot-keys', "new Collection(['5.b' => 1, 3 => 2, '5.a' => 3, '1.x' => 4])->undot()", fn () => d8Views(
    (new Collection(['5.b' => 1, 3 => 2, '5.a' => 3, '1.x' => 4]))->undot(),
));
probe(
    'undot-special-keys',
    "new Collection(['5.b' => 1, '-1.x' => 2, '01.y' => 3, 4294967295 => 4, 3 => 5, '5.a' => 6])->undot()",
    fn () => d8Views((new Collection([
        '5.b' => 1, '-1.x' => 2, '01.y' => 3, 4294967295 => 4, 3 => 5, '5.a' => 6,
    ]))->undot()),
);
probe('pad-right', "{$base}->pad(5, 'z')", fn () => d8Views($c()->pad(5, 'z')));
probe('pad-left', "{$base}->pad(-5, 'z')", fn () => d8Views($c()->pad(-5, 'z')));
probe('collapse-mixed-keys', "new Collection([[5 => 'e', 'x' => 1, 3 => 'd']])->collapse()", fn () => d8Views(
    (new Collection([[5 => 'e', 'x' => 1, 3 => 'd']]))->collapse(),
));
probe(
    'collapse-special-keys',
    "new Collection([[2 => 'c', -1 => 'n', '01' => 'z', 4294967295 => 'b', 0 => 'a']])->collapse()",
    fn () => d8Views((new Collection([
        [2 => 'c', -1 => 'n', '01' => 'z', 4294967295 => 'b', 0 => 'a'],
    ]))->collapse()),
);
probe(
    'collapse-collections',
    "new Collection([{$base}, new Collection([9 => 'z', 8 => 'y'])])->collapse()",
    fn () => d8Views((new Collection([$c(), new Collection([9 => 'z', 8 => 'y'])]))->collapse()),
);
probe(
    'collapse-lazy-collection',
    "new Collection([['x' => 1, 3 => 'd'], new LazyCollection([7 => 'l', 'y' => 2])])->collapse()",
    fn () => d8Views((new Collection([['x' => 1, 3 => 'd'], new LazyCollection([7 => 'l', 'y' => 2])]))->collapse()),
);
probe(
    'flatMap-mixed-keys',
    "new Collection([1, 2])->flatMap(fn (\$v) => \$v === 1 ? [5 => 'e', 'x' => 1] : [3 => 'd', 'y' => 2])",
    fn () => d8Views((new Collection([1, 2]))
        ->flatMap(fn ($v) => $v === 1 ? [5 => 'e', 'x' => 1] : [3 => 'd', 'y' => 2])),
);
probe(
    'duplicates-keys',
    "new Collection([5 => 'a', 7 => 'b', 3 => 'a', 9 => 'b', 1 => 'a'])->duplicates()",
    fn () => d8Views((new Collection([5 => 'a', 7 => 'b', 3 => 'a', 9 => 'b', 1 => 'a']))->duplicates()),
);

$four = "new Collection([5 => 'a', 2 => 'a', 9 => 'b', 0 => 'b'])";
$f = fn () => new Collection([5 => 'a', 2 => 'a', 9 => 'b', 0 => 'b']);

probe('chunk-keeps-keys', "{$four}->chunk(2), the views of each part", fn () => gh209Parts($f()->chunk(2)));
probe('chunk-without-keys', "{$four}->chunk(2, false), the views of each part", fn () => gh209Parts(
    $f()->chunk(2, false),
));
probe('chunkBy-keys', "{$four}->chunkBy(fn (\$v) => \$v), the views of each part", fn () => gh209Parts(
    $f()->chunkBy(fn ($v) => $v),
));
probe('chunkBy-by-key', "{$four}->chunkBy(fn (\$v, \$k) => \$k === 2), the views of each part", fn () => gh209Parts(
    $f()->chunkBy(fn ($v, $k) => $k === 2),
));
probe(
    'chunkWhile-keys',
    "{$four}->chunkWhile(fn (\$v, \$k, \$chunk) => \$v === \$chunk->last()), the views of each part",
    fn () => gh209Parts($f()->chunkWhile(fn ($v, $k, $chunk) => $v === $chunk->last())),
);
probe(
    'chunkWhile-third-argument',
    "{$four}->chunkWhile(fn (\$v, \$k, \$chunk) => \$v === \$chunk->last()), the views of \$chunk on each call",
    function () use ($f) {
        $chunks = [];
        $f()->chunkWhile(function ($v, $k, $chunk) use (&$chunks) {
            $chunks[] = d8Views($chunk);

            return $v === $chunk->last();
        })->all();

        return $chunks;
    },
);
probe('splitIn-keys', "{$four}->splitIn(2), the views of each part", fn () => gh209Parts($f()->splitIn(2)));
probe('random-all-with-keys', "{$base}->random(3, true)", fn () => d8Views($c()->random(3, true)));
probe('flatten-collection', "new Collection([{$base}])->flatten()", fn () => d8Views(
    (new Collection([$c()]))->flatten(),
));
probe(
    'mapSpread-collection',
    "new Collection([{$base}])->mapSpread(fn (...\$args) => \$args)",
    fn () => d8Views((new Collection([$c()]))->mapSpread(fn (...$args) => $args)),
);
probe(
    'eachSpread-collection',
    "new Collection([{$base}])->eachSpread(), the arguments of each call",
    function () use ($c) {
        $calls = [];
        (new Collection([$c()]))->eachSpread(function (...$args) use (&$calls) {
            $calls[] = $args;
        });

        return $calls;
    },
);

// Keeping some of the items, and cutting rows down.
$repeated = "new Collection([2 => ['id' => 1, 'n' => 'c'], 0 => ['id' => 2, 'n' => 'a'], "
    . "1 => ['id' => 1, 'n' => 'b']])";
$i = fn () => new Collection([
    2 => ['id' => 1, 'n' => 'c'], 0 => ['id' => 2, 'n' => 'a'], 1 => ['id' => 1, 'n' => 'b'],
]);

probe('partition-halves', "{$base}->partition(fn (\$v) => \$v === 'b'), the views of each part", fn () => gh209Parts(
    $c()->partition(fn ($v) => $v === 'b'),
));
probe('unique-key', "{$repeated}->unique('id')", fn () => d8Views($i()->unique('id')));
probe('unique-callback', "{$repeated}->unique(fn (\$row) => \$row['id'])", fn () => d8Views(
    $i()->unique(fn ($row) => $row['id']),
));
probe('uniqueStrict-key', "{$repeated}->uniqueStrict('id')", fn () => d8Views($i()->uniqueStrict('id')));
probe('select-rows', "{$repeated}->select(['n'])", fn () => d8Views($i()->select(['n'])));
probe('only-null', "{$base}->only(null)", fn () => d8Views($c()->only(null)));
probe('except-null', "{$base}->except(null)", fn () => d8Views($c()->except(null)));
probe('select-null', "{$base}->select(null)", fn () => d8Views($c()->select(null)));

// A subclass whose all() hides the key 0.
$hiding = "new Gh209Hiding([2 => 'c', 0 => 'a', 1 => 'b'])";
$h = fn () => new Gh209Hiding(d8Base());

probe('map-subclass-hiding', "{$hiding}->map(fn (\$v) => \$v), iterated", fn () => gh209Held($h()->map(fn ($v) => $v)));
probe('filter-subclass-hiding', "{$hiding}->filter(fn () => true), iterated", fn () => gh209Held(
    $h()->filter(fn () => true),
));
probe('diff-subclass-hiding', "{$hiding}->diff([]), iterated", fn () => gh209Held($h()->diff([])));
probe('takeWhile-subclass-hiding', "{$hiding}->takeWhile(fn () => true), iterated", fn () => gh209Held(
    $h()->takeWhile(fn () => true),
));
probe('transform-subclass-hiding', "{$hiding}->transform(fn (\$v) => \$v), iterated", fn () => gh209Held(
    $h()->transform(fn ($v) => $v),
));
probe(
    'transform-subclass-hiding-put-back',
    "{$hiding}->transform(fn (\$v) => \$v)->put(0, 'z'), iterated",
    fn () => gh209Held($h()->transform(fn ($v) => $v)->put(0, 'z')),
);
probe(
    'transform-subclass-editing',
    "(new Gh209Editing([2 => 'c', 0 => 'a']))->transform(fn (\$v) => \$v)->put(1, 'q'), iterated",
    fn () => gh209Held((new Gh209Editing([2 => 'c', 0 => 'a']))->transform(fn ($v) => $v)->put(1, 'q')),
);

// A copy takes what all() gives, so the item it adds holds a place of its own there.
$editing = "new Gh209Editing([2 => 'c', 0 => 'a'])";
$e = fn () => new Gh209Editing([2 => 'c', 0 => 'a']);
$copies = [
    'constructor' => ["(new Collection({$editing}))", fn () => new Collection($e())],
    'toBase' => ["({$editing})->toBase()", fn () => $e()->toBase()],
    'collect' => ["({$editing})->collect()", fn () => $e()->collect()],
];

foreach ($copies as $way => [$call, $copy]) {
    probe("copy-subclass-editing-{$way}", "{$call}->put(1, 'q'), iterated, then ->pop()", function () use ($copy) {
        $copied = $copy()->put(1, 'q');

        return ['held' => gh209Held($copied), 'popped' => $copied->pop()];
    });
}

probe(
    'transform-subclass-map',
    "(new Gh209Trimming([5 => 'b', 9 => 'a']))->sort()->transform(fn (\$v) => \$v . ' ')",
    fn () => d8Views((new Gh209Trimming([5 => 'b', 9 => 'a']))->sort()->transform(fn ($v) => $v . ' ')),
);
probe('dump-subclass-hiding', "{$hiding}->dump(), the views of what it dumps", fn () => d8Views(gh209Dumped($h())));
probe(
    'dump-subclass-editing',
    "(new Gh209Editing([2 => 'c', 0 => 'a']))->dump(), the views of what it dumps",
    fn () => d8Views(gh209Dumped(new Gh209Editing([2 => 'c', 0 => 'a']))),
);
probe('flatten-subclass-hiding', "new Collection([{$hiding}])->flatten()", fn () => d8Views(
    (new Collection([$h()]))->flatten(),
));
probe(
    'mapSpread-subclass-hiding',
    "new Collection([{$hiding}])->mapSpread(fn (...\$args) => \$args)",
    fn () => d8Views((new Collection([$h()]))->mapSpread(fn (...$args) => $args)),
);
probe(
    'eachSpread-subclass-hiding',
    "new Collection([{$hiding}])->eachSpread(), the arguments of each call",
    function () use ($h) {
        $calls = [];
        (new Collection([$h()]))->eachSpread(function (...$args) use (&$calls) {
            $calls[] = $args;
        });

        return $calls;
    },
);

probe('collapse-subclass-hiding', "new Collection([{$hiding}])->collapse()", fn () => d8Views(
    (new Collection([$h()]))->collapse(),
));
probe('collapse-subclass-hiding-beside-array', "new Collection([['x' => 1], {$hiding}])->collapse()", fn () => d8Views(
    (new Collection([['x' => 1], $h()]))->collapse(),
));
probe('collapseWithKeys-subclass-hiding', "new Collection([{$hiding}])->collapseWithKeys()", fn () => d8Views(
    (new Collection([$h()]))->collapseWithKeys(),
));
probe(
    'zip-subclass-hiding',
    "new Collection(['x', 'y', 'z'])->zip({$hiding}), the views of each part",
    fn () => gh209Parts((new Collection(['x', 'y', 'z']))->zip($h())),
);
probe('crossJoin-subclass-hiding', "new Collection(['x'])->crossJoin({$hiding})", fn () => d8Views(
    (new Collection(['x']))->crossJoin($h()),
));
probe('combine-subclass-hiding', "new Collection(['x', 'y'])->combine({$hiding})", fn () => d8Views(
    (new Collection(['x', 'y']))->combine($h()),
));

foreach (['whereBetween', 'whereNotBetween'] as $method) {
    probe(
        "{$method}-subclass-hiding",
        "{$rows}->{$method}('v', new Gh209Hiding([1 => 4, 2 => 8, 0 => 3]))",
        fn () => d8Views($r()->{$method}('v', new Gh209Hiding([1 => 4, 2 => 8, 0 => 3]))),
    );
}

// Callbacks that edit the collection they walk. Each returns the value, which is truthy and differs from the others.
$ascending = "new Collection([5 => 'a', 7 => 'b', 9 => 'c'])";

foreach (['takeWhile', 'skipUntil', 'partition', 'unique', 'filter', 'map'] as $method) {
    $views = $method === 'partition' ? gh209Parts(...) : d8Views(...);
    $shown = $method === 'partition' ? 'the views of each part of the result' : 'the result';

    probe(
        "{$method}-while-forgetting",
        "\$c = {$base}; \$c->{$method}(function (\$v, \$k) use (\$c) { \$c->forget(\$k); return \$v; }); "
            . "{$shown}, then \$c",
        function () use ($c, $method, $views) {
            $items = $c();
            $result = $items->{$method}(function ($v, $k) use ($items) {
                $items->forget($k);

                return $v;
            });

            return ['result' => $views($result), 'after' => d8Views($items)];
        },
    );
    probe(
        "{$method}-while-putting-back",
        "\$c = {$ascending}; \$c->{$method}(function (\$v) use (\$c) { \$c->forget(5)->put(5, 'a'); return \$v; }); "
            . "{$shown}, then \$c",
        function () use ($method, $views) {
            $items = new Collection([5 => 'a', 7 => 'b', 9 => 'c']);
            $result = $items->{$method}(function ($v) use ($items) {
                $items->forget(5)->put(5, 'a');

                return $v;
            });

            return ['result' => $views($result), 'after' => d8Views($items)];
        },
    );
}

// These two keep every item when the callback answers false.
foreach (['skipWhile', 'takeUntil'] as $method) {
    probe(
        "{$method}-while-putting-back",
        "\$c = {$ascending}; \$c->{$method}(function () use (\$c) { \$c->forget(5)->put(5, 'a'); return false; }); "
            . 'the result, then $c',
        function () use ($method) {
            $items = new Collection([5 => 'a', 7 => 'b', 9 => 'c']);
            $result = $items->{$method}(function () use ($items) {
                $items->forget(5)->put(5, 'a');

                return false;
            });

            return ['result' => d8Views($result), 'after' => d8Views($items)];
        },
    );
}

// Sort callbacks that edit the collection they sort. Each answers 0, so the items keep the order the sort read.
$edits = [
    'putting-back' => [
        $ascending,
        [5 => 'a', 7 => 'b', 9 => 'c'],
        "forget(5)->put(5, 'a')",
        fn ($c) => $c->forget(5)->put(5, 'a'),
    ],
    'putting-a-key' => ['new Collection([3, 1, 2])', [3, 1, 2], "put('x', 9)", fn ($c) => $c->put('x', 9)],
];

foreach ($edits as $edit => [$from, $start, $call, $write]) {
    foreach (['sort', 'sortBy', 'sortBy-list', 'sortKeysUsing'] as $label) {
        $method = explode('-', $label)[0];
        $callback = "function () use (\$c) { \$c->{$call}; return 0; }";
        $argument = $label === 'sortBy-list' ? "[{$callback}]" : $callback;

        probe(
            "{$label}-while-{$edit}",
            "\$c = {$from}; \$c->{$method}({$argument}); the result, then \$c",
            function () use ($start, $write, $label, $method) {
                $items = new Collection($start);
                $callback = function () use ($items, $write) {
                    $write($items);

                    return 0;
                };
                $result = $items->{$method}($label === 'sortBy-list' ? [$callback] : $callback);

                return ['result' => d8Views($result), 'after' => d8Views($items)];
            },
        );
    }
}

probe(
    'diffUsing-while-putting-back',
    "\$c = {$ascending}; "
        . "\$c->diffUsing(['z'], function (\$a, \$b) use (\$c) { \$c->forget(5)->put(5, 'a'); return \$a <=> \$b; }); "
        . 'the result, then $c',
    function () {
        $items = new Collection([5 => 'a', 7 => 'b', 9 => 'c']);
        $result = $items->diffUsing(['z'], function ($a, $b) use ($items) {
            $items->forget(5)->put(5, 'a');

            return $a <=> $b;
        });

        return ['result' => d8Views($result), 'after' => d8Views($items)];
    },
);
// The other comparators, with operands that leave every item in the result.
$comparators = [
    'intersectUsing' => [['a', 'b', 'c'], "['a', 'b', 'c']"],
    'diffAssocUsing' => [[1 => 'a'], "[1 => 'a']"],
    'diffKeysUsing' => [[1 => 'a'], "[1 => 'a']"],
    'intersectAssocUsing' => [[5 => 'a', 7 => 'b', 9 => 'c'], "[5 => 'a', 7 => 'b', 9 => 'c']"],
];

foreach ($comparators as $method => [$operand, $shown]) {
    probe(
        "{$method}-while-putting-back",
        "\$c = {$ascending}; "
            . "\$c->{$method}({$shown}, function (\$a, \$b) use (\$c) "
            . "{ \$c->forget(5)->put(5, 'a'); return \$a <=> \$b; }); "
            . 'the result, then $c',
        function () use ($method, $operand) {
            $items = new Collection([5 => 'a', 7 => 'b', 9 => 'c']);
            $result = $items->{$method}($operand, function ($a, $b) use ($items) {
                $items->forget(5)->put(5, 'a');

                return $a <=> $b;
            });

            return ['result' => d8Views($result), 'after' => d8Views($items)];
        },
    );
}
probe(
    'mapSpread-while-putting-back',
    "\$c = new Collection([5 => ['a'], 7 => ['b'], 9 => ['c']]); "
        . "\$c->mapSpread(function (\$v) use (\$c) { \$c->forget(5)->put(5, ['a']); return \$v; }); "
        . 'the result, then $c',
    function () {
        $items = new Collection([5 => ['a'], 7 => ['b'], 9 => ['c']]);
        $result = $items->mapSpread(function ($v) use ($items) {
            $items->forget(5)->put(5, ['a']);

            return $v;
        });

        return ['result' => d8Views($result), 'after' => d8Views($items)];
    },
);

foreach (['chunkWhile', 'chunkBy'] as $method) {
    probe(
        "{$method}-while-putting-back",
        "\$c = {$ascending}; \$c->{$method}(function () use (\$c) { \$c->forget(5)->put(5, 'a'); return true; }); "
            . 'the views of each part of the result, then $c',
        function () use ($method) {
            $items = new Collection([5 => 'a', 7 => 'b', 9 => 'c']);
            $result = $items->{$method}(function () use ($items) {
                $items->forget(5)->put(5, 'a');

                return true;
            });

            return ['result' => gh209Parts($result), 'after' => d8Views($items)];
        },
    );
}

probe(
    'random-count-putting-back',
    "\$c = {$ascending}; \$c->random(function (\$c) { \$c->forget(5)->put(5, 'a'); return 3; }, true); "
        . 'the result, then $c',
    function () {
        $items = new Collection([5 => 'a', 7 => 'b', 9 => 'c']);
        $result = $items->random(function ($items) {
            $items->forget(5)->put(5, 'a');

            return 3;
        }, true);

        return ['result' => d8Views($result), 'after' => d8Views($items)];
    },
);

// A callback that writes to the first chunk it was given, while that chunk grows and after it is complete.
probe(
    'chunkWhile-writing-to-a-chunk',
    "\$kept = []; new Collection([5 => 'a', 2 => 'b', 9 => 'c', 0 => 'd'])"
        . '->chunkWhile(function ($v, $k, $chunk) use (&$kept) '
        . "{ \$kept[] = \$chunk; \$kept[0]->put(\"k{\$k}\", 'z'); return \$k === 2; }); "
        . 'the views of each part, then $kept[0]',
    function () {
        $kept = [];
        $parts = (new Collection([5 => 'a', 2 => 'b', 9 => 'c', 0 => 'd']))
            ->chunkWhile(function ($v, $k, $chunk) use (&$kept) {
                $kept[] = $chunk;
                $kept[0]->put("k{$k}", 'z');

                return $k === 2;
            });

        return ['result' => gh209Parts($parts), 'kept' => d8Views($kept[0])];
    },
);

probe(
    'chunkWhile-writing-to-an-ascending-chunk',
    "{$ascending}->chunkWhile(function (\$v, \$k, \$chunk) { \$chunk->put(\"k{\$k}\", 'z'); return \$k === 7; }); "
        . 'the views of each part',
    fn () => gh209Parts((new Collection([5 => 'a', 7 => 'b', 9 => 'c']))->chunkWhile(function ($v, $k, $chunk) {
        $chunk->put("k{$k}", 'z');

        return $k === 7;
    })),
);

probe(
    'chunkWhile-writing-to-the-last-chunk',
    "\$kept = []; {$four}->chunkWhile(function (\$v, \$k, \$chunk) use (&\$kept) "
        . "{ \$kept[] = \$chunk; return true; }); "
        . "\$kept[0]->put(7, 'z'); the views of each part, then \$kept[0]",
    function () use ($f) {
        $kept = [];
        $parts = $f()->chunkWhile(function ($v, $k, $chunk) use (&$kept) {
            $kept[] = $chunk;

            return true;
        });
        $kept[0]->put(7, 'z');

        return ['result' => gh209Parts($parts), 'kept' => d8Views($kept[0])];
    },
);

// An operand that edits the receiver while it is read.
$keyed = "new Collection(['x' => 'a', 'y' => 'b'])";

probe(
    'replace-while-pushing',
    "\$c = {$keyed}; \$c->replace((function () use (\$c) { \$c->push('p'); yield 'q'; yield 'r'; })()); "
        . 'the result, then $c',
    function () {
        $items = new Collection(['x' => 'a', 'y' => 'b']);
        $result = $items->replace((function () use ($items) {
            $items->push('p');
            yield 'q';
            yield 'r';
        })());

        return ['result' => d8Views($result), 'after' => d8Views($items)];
    },
);
probe(
    'replace-while-pushing-empty',
    "\$c = {$keyed}; \$c->replace((function () use (\$c) { \$c->push('p'); yield from []; })()); the result, then \$c",
    function () {
        $items = new Collection(['x' => 'a', 'y' => 'b']);
        $result = $items->replace((function () use ($items) {
            $items->push('p');
            yield from [];
        })());

        return ['result' => d8Views($result), 'after' => d8Views($items)];
    },
);
probe(
    'replace-while-putting-back-empty',
    "\$c = {$keyed}; \$c->replace((function () use (\$c) { \$c->forget('x')->put('x', 'a'); yield from []; })()); "
        . 'the result, then $c',
    function () {
        $items = new Collection(['x' => 'a', 'y' => 'b']);
        $result = $items->replace((function () use ($items) {
            $items->forget('x')->put('x', 'a');
            yield from [];
        })());

        return ['result' => d8Views($result), 'after' => d8Views($items)];
    },
);

foreach (['union', 'replaceRecursive'] as $method) {
    probe(
        "{$method}-while-pushing",
        "\$c = {$keyed}; \$c->{$method}((function () use (\$c) { \$c->push('p'); yield 'q'; yield 'r'; })()); "
            . 'the result, then $c',
        function () use ($method) {
            $items = new Collection(['x' => 'a', 'y' => 'b']);
            $result = $items->{$method}((function () use ($items) {
                $items->push('p');
                yield 'q';
                yield 'r';
            })());

            return ['result' => d8Views($result), 'after' => d8Views($items)];
        },
    );
}
probe(
    'zip-while-pushing',
    "\$c = {$keyed}; \$c->zip((function () use (\$c) { \$c->push('p'); yield 'q'; })()); "
        . 'the views of each part of the result, then $c',
    function () {
        $items = new Collection(['x' => 'a', 'y' => 'b']);
        $result = $items->zip((function () use ($items) {
            $items->push('p');
            yield 'q';
        })());

        return ['result' => gh209Parts($result), 'after' => d8Views($items)];
    },
);

// Edits, then a read.
probe('put-new', "{$base}->put(5, 'z')", fn () => d8Views($c()->put(5, 'z')));
probe('put-existing', "{$base}->put(0, 'A')", fn () => d8Views($c()->put(0, 'A')));
probe('put-integer-after-string', "new Collection(['x' => 'a'])->put(0, 'b')", fn () => d8Views(
    (new Collection(['x' => 'a']))->put(0, 'b'),
));
probe('push-after-string', "new Collection(['x' => 'a'])->push('b')", fn () => d8Views(
    (new Collection(['x' => 'a']))->push('b'),
));
probe('forget-then-put', "{$base}->forget(0)->put(0, 'a')", fn () => d8Views($c()->forget(0)->put(0, 'a')));
probe('pull-keys', "\$c = {$base}; \$c->pull(0); the pulled value, then \$c", function () use ($c) {
    $items = $c();
    $pulled = $items->pull(0);

    return ['pulled' => $pulled, 'after' => d8Views($items)];
});
probe('pop-keys', "\$c = {$base}; \$c->pop(); the popped value, then \$c", function () use ($c) {
    $items = $c();
    $popped = $items->pop();

    return ['popped' => $popped, 'after' => d8Views($items)];
});
probe('shift-keys', "\$c = {$base}; \$c->shift(); the shifted value, then \$c", function () use ($c) {
    $items = $c();
    $shifted = $items->shift();

    return ['shifted' => $shifted, 'after' => d8Views($items)];
});
probe('splice-keys', "\$c = {$base}; \$c->splice(1, 1); the removed items, then \$c", function () use ($c) {
    $items = $c();
    $removed = $items->splice(1, 1);

    return ['removed' => d8Views($removed), 'after' => d8Views($items)];
});
probe('prepend-keys', "{$base}->prepend('z')", fn () => d8Views($c()->prepend('z')));
probe('prepend-with-key', "{$base}->prepend('z', 5)", fn () => d8Views($c()->prepend('z', 5)));
probe('transform-keys', "{$base}->transform(fn (\$v) => strtoupper(\$v))", fn () => d8Views(
    $c()->transform(fn ($v) => strtoupper($v)),
));

// JSON.
probe('toJson-order', "{$base}->toJson()", fn () => $c()->toJson());
probe('toPrettyJson-order', "{$base}->toPrettyJson()", fn () => $c()->toPrettyJson());
probe('string-cast-order', "(string) {$base}", fn () => (string) $c());
probe('toJson-mixed-keys', "new Collection([5 => 'a', 'x' => 'b', 2 => 'c'])->toJson()", fn () => (
    new Collection([5 => 'a', 'x' => 'b', 2 => 'c'])
)->toJson());
probe('toJson-nested-collection', "new Collection([5 => {$base}, 1 => 'n'])->toJson()", fn () => (
    new Collection([5 => $c(), 1 => 'n'])
)->toJson());
probe('toJson-collection-in-array', "json_encode(['a' => {$base}])", fn () => json_encode(['a' => $c()]));
probe('toJson-empty', 'new Collection([])->toJson()', fn () => (new Collection([]))->toJson());
probe('toJson-one-item', "new Collection([3 => 'a'])->toJson()", fn () => (new Collection([3 => 'a']))->toJson());
probe('toJson-nested-serializable', "new Collection([['user' => new Gh209User]])->toJson()", fn () => (
    new Collection([['user' => new Gh209User]])
)->toJson());

$fromJson = [
    'fromJson-order' => '{"2":"c","0":"a","1":"b"}',
    'fromJson-repeated-key' => '{"2":"first","0":"a","2":"last"}',
    'fromJson-escaped-key' => '{"2":"c","\u0030":"a","q\"k":"b"}',
    'fromJson-string-values' => '{"2":"{\"9\":1}","0":"x:y","1":"\"7\":"}',
];

foreach ($fromJson as $label => $json) {
    probe($label, "Collection::fromJson('{$json}')", fn () => d8Views(Collection::fromJson($json)));
}

probe(
    'fromJson-nested-object',
    "\$c = Collection::fromJson('{\"5\":{\"2\":\"c\",\"0\":\"a\"},\"1\":\"b\"}'); \$c and array_keys(\$c->get(5))",
    function () {
        $items = Collection::fromJson('{"5":{"2":"c","0":"a"},"1":"b"}');

        return d8Views($items) + ['innerKeys' => array_keys($items->get(5))];
    },
);
probe('jsonable-items', 'new Collection([new Gh209Jsonable])->toJson()', fn () => (
    new Collection([new Gh209Jsonable])
)->toJson());
probe('jsonable-operand', 'new Collection(new Gh209Jsonable)', fn () => d8Views(new Collection(new Gh209Jsonable)));
probe('jsonable-arrayable-operand', 'new Collection(new C32AArrayableAndJsonable)', fn () => d8Views(
    new Collection(new C32AArrayableAndJsonable),
));
probe('jsonable-iterable-operand', "new Collection(new Gh209IterableJsonable(['iterated']))", fn () => d8Views(
    new Collection(new Gh209IterableJsonable(['iterated'])),
));
probe('jsonable-json-serializable-operand', 'new Collection(new Gh209SerializableJsonable)', fn () => d8Views(
    new Collection(new Gh209SerializableJsonable),
));
probe(
    'json-serializable-operand',
    "new Collection(new Gh209JsonSerializable([2 => 'c', 0 => 'a', 1 => 'b']))",
    fn () => d8Views(new Collection(new Gh209JsonSerializable(d8Base()))),
);
probe(
    'json-serializable-union',
    "new Collection([9 => 'z'])->union(new Gh209JsonSerializable([2 => 'c', 0 => 'a', 1 => 'b']))",
    fn () => d8Views((new Collection([9 => 'z']))->union(new Gh209JsonSerializable(d8Base()))),
);
probe(
    'arrayable-operand',
    "new Collection(new Gh209Arrayable({$base}))",
    fn () => d8Views(new Collection(new Gh209Arrayable($c()))),
);
probe(
    'arrayable-iterable-operand',
    "new Collection(new Gh209IterableArrayable({$base}))",
    fn () => d8Views(new Collection(new Gh209IterableArrayable($c()))),
);
probe(
    'arrayable-union',
    "new Collection([9 => 'z'])->union(new Gh209Arrayable({$base}))",
    fn () => d8Views((new Collection([9 => 'z']))->union(new Gh209Arrayable($c()))),
);
probe(
    'arrayable-combine',
    "new Collection(['x', 'y', 'w'])->combine(new Gh209Arrayable({$base}))",
    fn () => d8Views((new Collection(['x', 'y', 'w']))->combine(new Gh209Arrayable($c()))),
);
probe(
    'json-serializable-instance',
    "new Collection(new Gh209JsonSerializable(new Gh209JsonSerializable('x')))",
    fn () => d8Views(new Collection(new Gh209JsonSerializable(new Gh209JsonSerializable('x')))),
);
probe('toJson-then-fromJson', "Collection::fromJson({$base}->toJson())", fn () => d8Views(
    Collection::fromJson($c()->toJson()),
));

// A collection keeps its order wherever json_encode() meets it.
probe('toJson-collection-in-list', "json_encode([{$base}])", fn () => json_encode([$c()]));
probe('toJson-collection-in-item', "new Collection([['a' => {$base}]])->toJson()", fn () => (
    new Collection([['a' => $c()]])
)->toJson());

// Keys a JavaScript object treats differently from a PHP array, in JSON.
$odd = "[4294967295 => 'b', -1 => 'n', '01' => 'z', 2 => 'c', '-0' => 'm', '' => 'e', '__proto__' => 'p', 0 => 'a']";
probe('toJson-special-keys', "new Collection({$odd})->toJson()", fn () => (new Collection([
    4294967295 => 'b', -1 => 'n', '01' => 'z', 2 => 'c', '-0' => 'm', '' => 'e', '__proto__' => 'p', 0 => 'a',
]))->toJson());

// JSON text whose strings, spaces and nested values could be taken for keys.
$texts = [
    'fromJson-special-keys' => '{"4294967295":"b","-1":"n","01":"z","2":"c","-0":"m","":"e","__proto__":"p","0":"a"}',
    'fromJson-punctuation-keys' => '{"2":"c","{":"d","}":"e","x]":"f","y:z":"g","p,q":"h","0":"a"}',
    'fromJson-backslashes' => '{"2":"c\\\\","k\\\\":"\"","0":"\\\\\"\\\\"}',
    'fromJson-spaces' => "\n{ \"2\" : \"c\" ,\r\n\t\"0\"\t:\n\"a : b\" }\n",
    'fromJson-nested-keys' => '{"2":[{"7":"x"},"8"],"0":{"9":{"6":"y"}},"1":[]}',
    'fromJson-ascending-keys' => '{"0":"a","2":"c","x":"d"}',
];

foreach ($texts as $label => $json) {
    $quoted = var_export($json, true);
    probe($label, "Collection::fromJson({$quoted})", fn () => d8Views(Collection::fromJson($json)));
}

// Every method that reads its argument through getArrayableItems(), given a Jsonable that lists "c" before "a".
$letters = "new Collection([['v' => 'a'], ['v' => 'b'], ['v' => 'c']])";
$l = fn () => new Collection([['v' => 'a'], ['v' => 'b'], ['v' => 'c']]);
$jsonable = [
    'combine' => ["new Collection(['x', 'y'])->combine(new Gh209Jsonable)", fn () => d8Views(
        (new Collection(['x', 'y']))->combine(new Gh209Jsonable),
    )],
    'zip' => ['new Collection([1, 2])->zip(new Gh209Jsonable)->toArray()', fn () => (
        new Collection([1, 2])
    )->zip(new Gh209Jsonable)->toArray()],
    'crossJoin' => ["new Collection(['x'])->crossJoin(new Gh209Jsonable)->all()", fn () => (
        new Collection(['x'])
    )->crossJoin(new Gh209Jsonable)->all()],
    'whereBetween' => [
        "{$letters}->whereBetween('v', new Gh209Jsonable)->values()->all()",
        fn () => $l()->whereBetween('v', new Gh209Jsonable)->values()->all(),
    ],
    'whereNotBetween' => [
        "{$letters}->whereNotBetween('v', new Gh209Jsonable)->values()->all()",
        fn () => $l()->whereNotBetween('v', new Gh209Jsonable)->values()->all(),
    ],
    'union' => ["new Collection([9 => 'z'])->union(new Gh209Jsonable)", fn () => d8Views(
        (new Collection([9 => 'z']))->union(new Gh209Jsonable),
    )],
    'merge' => ["new Collection(['x' => 'z'])->merge(new Gh209Jsonable)", fn () => d8Views(
        (new Collection(['x' => 'z']))->merge(new Gh209Jsonable),
    )],
    'mergeRecursive' => ["new Collection(['x' => 'z'])->mergeRecursive(new Gh209Jsonable)", fn () => d8Views(
        (new Collection(['x' => 'z']))->mergeRecursive(new Gh209Jsonable),
    )],
    'replace' => ["new Collection([9 => 'z'])->replace(new Gh209Jsonable)", fn () => d8Views(
        (new Collection([9 => 'z']))->replace(new Gh209Jsonable),
    )],
    'replaceRecursive' => ["new Collection([9 => 'z'])->replaceRecursive(new Gh209Jsonable)", fn () => d8Views(
        (new Collection([9 => 'z']))->replaceRecursive(new Gh209Jsonable),
    )],
    'splice' => [
        "\$c = new Collection(['x', 'y']); \$c->splice(1, 0, new Gh209Jsonable); \$c",
        function () {
            $items = new Collection(['x', 'y']);
            $items->splice(1, 0, new Gh209Jsonable);

            return d8Views($items);
        },
    ],
];

foreach ($jsonable as $method => [$expression, $run]) {
    probe("jsonable-{$method}", $expression, $run);
}

// Keys a JavaScript object treats differently from a PHP array.
probe('keys-negative', "new Collection([2 => 'c', -1 => 'n', 0 => 'a'])", fn () => d8Views(
    new Collection([2 => 'c', -1 => 'n', 0 => 'a']),
));
probe(
    'keys-past-index-limit',
    "new Collection([\$key => 'big', 0 => 'a']) for \$key of 4294967294, 4294967295 and 4294967296",
    fn () => array_map(
        fn ($key) => d8Views(new Collection([$key => 'big', 0 => 'a'])),
        [4294967294, 4294967295, 4294967296],
    ),
);
probe('keys-leading-zero', "new Collection([2 => 'c', '01' => 'a', 0 => 'b'])", fn () => d8Views(
    new Collection([2 => 'c', '01' => 'a', 0 => 'b']),
));
probe('keys-minus-zero', "new Collection([1 => 'a', '-0' => 'b', 0 => 'c'])", fn () => d8Views(
    new Collection([1 => 'a', '-0' => 'b', 0 => 'c']),
));
probe('keys-integer-after-string', "new Collection(['x' => 'a', 5 => 'b', 0 => 'c'])", fn () => d8Views(
    new Collection(['x' => 'a', 5 => 'b', 0 => 'c']),
));

emit();
