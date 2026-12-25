<?php

/**
 * Ground truth for an array with the keys 0 and 2, which a JavaScript list with a hole stands for.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Collection;

$base = 'new Collection([0 => 1, 2 => 3])';
$c = fn () => new Collection([0 => 1, 2 => 3]);
$isNull = fn ($v) => is_null($v);

probe('__construct', $base, fn () => gh201Shown($c()));

// What each method answers.
// A bare name that a comment elsewhere quotes as a word would fail the citation guard as a label, so it gets a suffix.
$answers = [
    'all' => ['->all()', fn () => $c()->all()],
    'collect' => ['->collect()', fn () => $c()->collect()],
    'toBase' => ['->toBase()', fn () => $c()->toBase()],
    'toArray' => ['->toArray()', fn () => $c()->toArray()],
    'jsonSerialize' => ['->jsonSerialize()', fn () => $c()->jsonSerialize()],
    'toJson' => ['->toJson()', fn () => $c()->toJson()],
    'toPrettyJson' => ['->toPrettyJson()', fn () => $c()->toPrettyJson()],
    '__toString' => ['->__toString()', fn () => $c()->__toString()],
    'escapeWhenCastingToString' => [
        '->escapeWhenCastingToString()->__toString()',
        fn () => $c()->escapeWhenCastingToString()->__toString(),
    ],
    'count' => ['->count()', fn () => $c()->count()],
    'isEmpty' => ['->isEmpty()', fn () => $c()->isEmpty()],
    'isNotEmpty' => ['->isNotEmpty()', fn () => $c()->isNotEmpty()],
    'getIterator' => ['->getIterator()->getArrayCopy()', fn () => $c()->getIterator()->getArrayCopy()],
    'keys' => ['->keys()', fn () => $c()->keys()],
    'values' => ['->values()', fn () => $c()->values()],
    'flip' => ['->flip()', fn () => $c()->flip()],
    'reverse' => ['->reverse()', fn () => $c()->reverse()],
    'dot-missing-index' => ['->dot()', fn () => $c()->dot()],
    'undot' => ['->undot()', fn () => $c()->undot()],
    'flatten' => ['->flatten()', fn () => $c()->flatten()],
    'collapse' => ['->collapse()', fn () => $c()->collapse()],
    'collapseWithKeys' => ['->collapseWithKeys()', fn () => $c()->collapseWithKeys()],
    // Looking up a key.
    'get' => ['->get(2)', fn () => $c()->get(2)],
    'get-missing' => ['->get(1)', fn () => $c()->get(1)],
    'get-missing-default' => ["->get(1, 'default')", fn () => $c()->get(1, 'default')],
    'has' => ['->has(1)', fn () => $c()->has(1)],
    'has-list' => ['->has([0, 2])', fn () => $c()->has([0, 2])],
    'hasAny' => ['->hasAny(1)', fn () => $c()->hasAny(1)],
    'hasAny-list' => ['->hasAny([1, 2])', fn () => $c()->hasAny([1, 2])],
    'offsetExists' => ['->offsetExists(1)', fn () => $c()->offsetExists(1)],
    'offsetGet' => ['->offsetGet(2)', fn () => $c()->offsetGet(2)],
    'only' => ['->only([0, 1])', fn () => $c()->only([0, 1])],
    'except' => ['->except([0, 1])', fn () => $c()->except([0, 1])],
    // Looking for null, which the hole is not.
    'contains' => ['->contains(null)', fn () => $c()->contains(null)],
    'doesntContain' => ['->doesntContain(null)', fn () => $c()->doesntContain(null)],
    'some' => ['->some(null)', fn () => $c()->some(null)],
    'containsStrict' => ['->containsStrict(null)', fn () => $c()->containsStrict(null)],
    'doesntContainStrict' => ['->doesntContainStrict(null)', fn () => $c()->doesntContainStrict(null)],
    'search' => ['->search(null)', fn () => $c()->search(null)],
    'whereNotNull' => ['->whereNotNull()', fn () => $c()->whereNotNull()],
    'reject-null' => ['->reject(null)', fn () => $c()->reject(null)],
    // Finding an item.
    'search-held' => ['->search(3)', fn () => $c()->search(3)],
    'before' => ['->before(3)', fn () => $c()->before(3)],
    'after' => ['->after(1)', fn () => $c()->after(1)],
    'last-missing-index' => ['->last()', fn () => $c()->last()],
    'sole' => ['->sole()', fn () => $c()->sole()],
    // Numbers and text.
    'sum' => ['->sum()', fn () => $c()->sum()],
    'avg' => ['->avg()', fn () => $c()->avg()],
    'average' => ['->average()', fn () => $c()->average()],
    'median' => ['->median()', fn () => $c()->median()],
    'mode' => ['->mode()', fn () => $c()->mode()],
    'min' => ['->min()', fn () => $c()->min()],
    'max' => ['->max()', fn () => $c()->max()],
    'countBy' => ['->countBy()', fn () => $c()->countBy()],
    'implode' => ["->implode(',')", fn () => $c()->implode(',')],
    'join' => ["->join(', ')", fn () => $c()->join(', ')],
    'join-final-glue' => ["->join(', ', ' and ')", fn () => $c()->join(', ', ' and ')],
    // Parts of the items.
    'filter' => ['->filter()', fn () => $c()->filter()],
    'unique' => ['->unique()', fn () => $c()->unique()],
    'uniqueStrict' => ['->uniqueStrict()', fn () => $c()->uniqueStrict()],
    'slice' => ['->slice(1)', fn () => $c()->slice(1)],
    'slice-length' => ['->slice(1, 1)', fn () => $c()->slice(1, 1)],
    'skip' => ['->skip(1)', fn () => $c()->skip(1)],
    'take' => ['->take(2)', fn () => $c()->take(2)],
    'take-negative' => ['->take(-1)', fn () => $c()->take(-1)],
    'forPage' => ['->forPage(2, 1)', fn () => $c()->forPage(2, 1)],
    'nth' => ['->nth(1)', fn () => $c()->nth(1)],
    'nth-offset' => ['->nth(1, 1)', fn () => $c()->nth(1, 1)],
    'skipUntil' => ['->skipUntil(3)', fn () => $c()->skipUntil(3)],
    'skipWhile' => ['->skipWhile(1)', fn () => $c()->skipWhile(1)],
    'takeUntil' => ['->takeUntil(3)', fn () => $c()->takeUntil(3)],
    'chunk' => ['->chunk(1)', fn () => $c()->chunk(1)],
    'chunk-without-keys' => ['->chunk(1, false)', fn () => $c()->chunk(1, false)],
    'split' => ['->split(2)', fn () => $c()->split(2)],
    'splitIn' => ['->splitIn(2)', fn () => $c()->splitIn(2)],
    'sliding' => ['->sliding()', fn () => $c()->sliding()],
    'sliding-one' => ['->sliding(1)', fn () => $c()->sliding(1)],
    // Sorting.
    'sort-missing-index' => ['->sort()', fn () => $c()->sort()],
    'sortDesc' => ['->sortDesc()', fn () => $c()->sortDesc()],
    'sortKeys' => ['->sortKeys()', fn () => $c()->sortKeys()],
    'sortKeysDesc' => ['->sortKeysDesc()', fn () => $c()->sortKeysDesc()],
    // Adding items.
    'pad' => ['->pad(4, 0)', fn () => $c()->pad(4, 0)],
    'pad-left' => ['->pad(-4, 0)', fn () => $c()->pad(-4, 0)],
    'pad-long-enough' => ['->pad(2, 0)', fn () => $c()->pad(2, 0)],
    'multiply' => ['->multiply(2)', fn () => $c()->multiply(2)],
    'concat' => ["->concat(['a', 'b'])", fn () => $c()->concat(['a', 'b'])],
    'merge' => ["->merge(['a', 'b'])", fn () => $c()->merge(['a', 'b'])],
    'mergeRecursive' => ["->mergeRecursive(['a', 'b'])", fn () => $c()->mergeRecursive(['a', 'b'])],
    'union' => ["->union(['a', 'b'])", fn () => $c()->union(['a', 'b'])],
    'replace-missing-index' => ["->replace([1 => 'd', 2 => 'e'])", fn () => $c()->replace([1 => 'd', 2 => 'e'])],
    'replaceRecursive' => [
        "->replaceRecursive([1 => 'd', 2 => 'e'])",
        fn () => $c()->replaceRecursive([1 => 'd', 2 => 'e']),
    ],
    'zip' => ['->zip([4, 5, 6])', fn () => $c()->zip([4, 5, 6])],
    'crossJoin' => ["->crossJoin(['a', 'b'])", fn () => $c()->crossJoin(['a', 'b'])],
    'combine' => ['->combine([4, 5])', fn () => $c()->combine([4, 5])],
    'combine-one-too-many' => ['->combine([4, 5, 6])', fn () => $c()->combine([4, 5, 6])],
    // Comparing with other items, where null is again not the hole.
    'diff' => ['->diff([1, null])', fn () => $c()->diff([1, null])],
    'diffAssoc' => ['->diffAssoc([1, null])', fn () => $c()->diffAssoc([1, null])],
    'diffKeys' => ['->diffKeys([1, null])', fn () => $c()->diffKeys([1, null])],
    'intersect' => ['->intersect([1, null])', fn () => $c()->intersect([1, null])],
    'intersectAssoc' => ['->intersectAssoc([1, null, 3])', fn () => $c()->intersectAssoc([1, null, 3])],
    'intersectByKeys' => ['->intersectByKeys([7, 8, 9])', fn () => $c()->intersectByKeys([7, 8, 9])],
    // Passing the collection on.
    'ensure' => ["->ensure('int')", fn () => $c()->ensure('int')],
    'mapInto' => ['->mapInto(C32E_Args::class)', fn () => $c()->mapInto(C32E_Args::class)],
    'pipeInto' => ['->pipeInto(C32E_Args::class)', fn () => $c()->pipeInto(C32E_Args::class)],
    'pipeThrough' => [
        '->pipeThrough([fn ($c) => $c->keys(), fn ($c) => $c->sum()])',
        fn () => $c()->pipeThrough([fn ($c) => $c->keys(), fn ($c) => $c->sum()]),
    ],
];

foreach ($answers as $label => [$call, $run]) {
    probe($label, $base . $call, fn () => gh201Shown($run()));
}

// Methods whose answer over 1 and 3 hides the gap: these items make it differ without one, or with null in it.
$telling = [
    'first' => ['new Collection([1 => 1, 2 => 3])->first()', fn () => (new Collection([1 => 1, 2 => 3]))->first()],
    'firstOrFail' => [
        'new Collection([1 => 1, 2 => 3])->firstOrFail()',
        fn () => (new Collection([1 => 1, 2 => 3]))->firstOrFail(),
    ],
    'hasSole' => ['new Collection([2 => 3])->hasSole()', fn () => (new Collection([2 => 3]))->hasSole()],
    'hasMany' => ['new Collection([2 => 3])->hasMany()', fn () => (new Collection([2 => 3]))->hasMany()],
    'containsOneItem' => [
        'new Collection([2 => 3])->containsOneItem()',
        fn () => (new Collection([2 => 3]))->containsOneItem(),
    ],
    'containsManyItems' => [
        'new Collection([2 => 3])->containsManyItems()',
        fn () => (new Collection([2 => 3]))->containsManyItems(),
    ],
    'reject' => [
        'new Collection([0 => 0, 2 => false])->reject()',
        fn () => (new Collection([0 => 0, 2 => false]))->reject(),
    ],
    'duplicates' => [
        'new Collection([0 => 1, 2 => 1, 3 => null])->duplicates()',
        fn () => (new Collection([0 => 1, 2 => 1, 3 => null]))->duplicates(),
    ],
    'duplicatesStrict' => [
        'new Collection([0 => 1, 2 => 1, 3 => null])->duplicatesStrict()',
        fn () => (new Collection([0 => 1, 2 => 1, 3 => null]))->duplicatesStrict(),
    ],
    'takeWhile' => [
        'new Collection([0 => 1, 2 => 1, 3 => 3])->takeWhile(1)',
        fn () => (new Collection([0 => 1, 2 => 1, 3 => 3]))->takeWhile(1),
    ],
    'whereNull' => [
        'new Collection([0 => null, 2 => null])->whereNull()',
        fn () => (new Collection([0 => null, 2 => null]))->whereNull(),
    ],
    'whereNull-key' => [
        "new Collection([0 => ['v' => null], 2 => ['v' => null]])->whereNull('v')",
        fn () => (new Collection([0 => ['v' => null], 2 => ['v' => null]]))->whereNull('v'),
    ],
    'whereInstanceOf' => [
        'new Collection([0 => new Gh201User(1), 2 => new Gh201User(3)])->whereInstanceOf(Gh201User::class)',
        fn () => (new Collection([0 => new Gh201User(1), 2 => new Gh201User(3)]))->whereInstanceOf(Gh201User::class),
    ],
];

foreach ($telling as $label => [$call, $run]) {
    probe($label, $call, fn () => gh201Shown($run()));
}

probe('offsetGet-missing', "gh203WithNotices(fn () => {$base}->offsetGet(1))", fn () => gh203WithNotices(
    fn () => $c()->offsetGet(1),
));
probe('dump', "what {$base}->dump() dumps", fn () => gh201Shown(gh209Dumped($c())));

// Random methods, by what every draw has in common.
probe('random', "the distinct answers of 200 calls of {$base}->random(), sorted", function () use ($c) {
    $drawn = array_unique(array_map(fn () => $c()->random(), range(1, 200)));
    sort($drawn);

    return $drawn;
});
probe('random-every-item', "{$base}->random(2)", fn () => gh201Shown(everyDrawAgrees(fn () => $c()->random(2)->all())));
probe('random-every-item-with-keys', "{$base}->random(2, true)", fn () => gh201Shown(
    everyDrawAgrees(fn () => $c()->random(2, true)->all()),
));
probe('shuffle', "{$base}->shuffle(), its keys and its sorted values", function () use ($c) {
    $shuffled = $c()->shuffle();

    return ['keys' => $shuffled->keys()->all(), 'values' => $shuffled->sort()->values()->all()];
});

// Static methods.
// Two items to a chunk, which a cut by two indexes would not give.
$three = 'new Collection([0 => 1, 2 => 3, 4 => 5])';
$t = fn () => new Collection([0 => 1, 2 => 3, 4 => 5]);

probe('chunk-of-two', "{$three}->chunk(2)", fn () => gh201Shown($t()->chunk(2)));
probe('chunk-of-two-without-keys', "{$three}->chunk(2, false)", fn () => gh201Shown($t()->chunk(2, false)));

probe('make', 'Collection::make([0 => 1, 2 => 3])', fn () => gh201Shown(Collection::make([0 => 1, 2 => 3])));
probe('wrap', 'Collection::wrap([0 => 1, 2 => 3])', fn () => gh201Shown(Collection::wrap([0 => 1, 2 => 3])));
probe('unwrap', "Collection::unwrap({$base})", fn () => gh201Shown(Collection::unwrap($c())));
probe('fromJson', "Collection::fromJson('{\"0\":1,\"2\":3}')", fn () => gh201Shown(
    Collection::fromJson('{"0":1,"2":3}'),
));

// Methods that take a callback: how it is written, what it answers, and the call it is handed to.
$callbacks = [
    'each' => ['->each(fn () => null)', fn () => null, fn ($f) => $c()->each($f)],
    'map-missing-index' => ['->map(fn ($v) => $v)', fn ($v) => $v, fn ($f) => $c()->map($f)],
    'flatMap' => ['->flatMap(fn ($v, $k) => [$v, $k])', fn ($v, $k) => [$v, $k], fn ($f) => $c()->flatMap($f)],
    'mapWithKeys' => [
        '->mapWithKeys(fn ($v, $k) => [$v => $k])',
        fn ($v, $k) => [$v => $k],
        fn ($f) => $c()->mapWithKeys($f),
    ],
    'mapToDictionary' => [
        "->mapToDictionary(fn (\$v) => ['g' => \$v])",
        fn ($v) => ['g' => $v],
        fn ($f) => $c()->mapToDictionary($f),
    ],
    'mapToGroups' => [
        "->mapToGroups(fn (\$v) => ['g' => \$v])",
        fn ($v) => ['g' => $v],
        fn ($f) => $c()->mapToGroups($f),
    ],
    'groupBy' => ["->groupBy(fn () => 'g')", fn () => 'g', fn ($f) => $c()->groupBy($f)],
    'groupBy-preserve-keys' => ["->groupBy(fn () => 'g', true)", fn () => 'g', fn ($f) => $c()->groupBy($f, true)],
    'keyBy' => ['->keyBy(fn ($v) => $v)', fn ($v) => $v, fn ($f) => $c()->keyBy($f)],
    'countBy-callback' => ["->countBy(fn () => 'g')", fn () => 'g', fn ($f) => $c()->countBy($f)],
    // A callback that asks for null runs for each item and never finds the hole.
    'contains-callback' => ['->contains(fn ($v) => is_null($v))', $isNull, fn ($f) => $c()->contains($f)],
    'doesntContain-callback' => [
        '->doesntContain(fn ($v) => is_null($v))',
        $isNull,
        fn ($f) => $c()->doesntContain($f),
    ],
    'some-callback' => ['->some(fn ($v) => is_null($v))', $isNull, fn ($f) => $c()->some($f)],
    'containsStrict-callback' => [
        '->containsStrict(fn ($v) => is_null($v))',
        $isNull,
        fn ($f) => $c()->containsStrict($f),
    ],
    'doesntContainStrict-callback' => [
        '->doesntContainStrict(fn ($v) => is_null($v))',
        $isNull,
        fn ($f) => $c()->doesntContainStrict($f),
    ],
    'search-callback' => ['->search(fn ($v) => is_null($v))', $isNull, fn ($f) => $c()->search($f)],
    'before-callback' => ['->before(fn ($v) => $v === 3)', fn ($v) => $v === 3, fn ($f) => $c()->before($f)],
    'after-callback' => ['->after(fn ($v) => $v === 1)', fn ($v) => $v === 1, fn ($f) => $c()->after($f)],
    'first-callback' => ['->first(fn ($v) => is_null($v))', $isNull, fn ($f) => $c()->first($f)],
    'first-callback-default' => [
        "->first(fn (\$v) => is_null(\$v), 'default')",
        $isNull,
        fn ($f) => $c()->first($f, 'default'),
    ],
    'last-callback' => ["->last(fn (\$v) => is_null(\$v), 'default')", $isNull, fn ($f) => $c()->last($f, 'default')],
    'firstOrFail-callback' => [
        '->firstOrFail(fn ($v) => $v === 3)',
        fn ($v) => $v === 3,
        fn ($f) => $c()->firstOrFail($f),
    ],
    'sole-callback' => ['->sole(fn ($v) => $v === 3)', fn ($v) => $v === 3, fn ($f) => $c()->sole($f)],
    'hasSole-callback' => ['->hasSole(fn ($v) => is_null($v))', $isNull, fn ($f) => $c()->hasSole($f)],
    'hasMany-callback' => ['->hasMany(fn () => true)', fn () => true, fn ($f) => $c()->hasMany($f)],
    'containsOneItem-callback' => [
        '->containsOneItem(fn ($v) => is_null($v))',
        $isNull,
        fn ($f) => $c()->containsOneItem($f),
    ],
    'containsManyItems-callback' => [
        '->containsManyItems(fn () => true)',
        fn () => true,
        fn ($f) => $c()->containsManyItems($f),
    ],
    'every' => ['->every(fn ($v) => ! is_null($v))', fn ($v) => ! is_null($v), fn ($f) => $c()->every($f)],
    'filter-callback' => ['->filter(fn ($v) => is_null($v))', $isNull, fn ($f) => $c()->filter($f)],
    'filter-callback-true' => ['->filter(fn () => true)', fn () => true, fn ($f) => $c()->filter($f)],
    'reject-callback' => ['->reject(fn ($v) => is_null($v))', $isNull, fn ($f) => $c()->reject($f)],
    'partition' => ['->partition(fn ($v) => $v > 1)', fn ($v) => $v > 1, fn ($f) => $c()->partition($f)],
    'percentage' => ['->percentage(fn ($v) => $v === 1)', fn ($v) => $v === 1, fn ($f) => $c()->percentage($f)],
    'skipUntil-callback' => ['->skipUntil(fn ($v) => $v > 1)', fn ($v) => $v > 1, fn ($f) => $c()->skipUntil($f)],
    'skipWhile-callback' => ['->skipWhile(fn ($v) => $v === 1)', fn ($v) => $v === 1, fn ($f) => $c()->skipWhile($f)],
    'takeUntil-callback' => ['->takeUntil(fn ($v) => is_null($v))', $isNull, fn ($f) => $c()->takeUntil($f)],
    'takeWhile-callback' => ['->takeWhile(fn () => true)', fn () => true, fn ($f) => $c()->takeWhile($f)],
    'chunkWhile' => ['->chunkWhile(fn () => true)', fn () => true, fn ($f) => $c()->chunkWhile($f)],
    'chunkWhile-split' => ['->chunkWhile(fn () => false)', fn () => false, fn ($f) => $c()->chunkWhile($f)],
    'chunkBy' => ['->chunkBy(fn ($v) => $v)', fn ($v) => $v, fn ($f) => $c()->chunkBy($f)],
    'unique-callback' => ["->unique(fn () => 'same')", fn () => 'same', fn ($f) => $c()->unique($f)],
    'uniqueStrict-callback' => ['->uniqueStrict(fn ($v) => $v)', fn ($v) => $v, fn ($f) => $c()->uniqueStrict($f)],
    'duplicates-callback' => ["->duplicates(fn () => 'same')", fn () => 'same', fn ($f) => $c()->duplicates($f)],
    'duplicatesStrict-callback' => [
        "->duplicatesStrict(fn () => 'same')",
        fn () => 'same',
        fn ($f) => $c()->duplicatesStrict($f),
    ],
    'sortBy' => ['->sortBy(fn ($v) => -$v)', fn ($v) => -$v, fn ($f) => $c()->sortBy($f)],
    'sortByDesc' => ['->sortByDesc(fn ($v) => $v)', fn ($v) => $v, fn ($f) => $c()->sortByDesc($f)],
    'sum-callback' => ['->sum(fn ($v) => $v)', fn ($v) => $v, fn ($f) => $c()->sum($f)],
    'avg-callback' => ['->avg(fn ($v) => $v)', fn ($v) => $v, fn ($f) => $c()->avg($f)],
    'average-callback' => ['->average(fn ($v) => $v)', fn ($v) => $v, fn ($f) => $c()->average($f)],
    'min-callback' => ['->min(fn ($v) => $v)', fn ($v) => $v, fn ($f) => $c()->min($f)],
    'max-callback' => ['->max(fn ($v) => $v)', fn ($v) => $v, fn ($f) => $c()->max($f)],
    'implode-callback' => ["->implode(fn (\$v) => \$v, ',')", fn ($v) => $v, fn ($f) => $c()->implode($f, ',')],
    'reduce' => [
        '->reduce(fn ($carry, $v) => $carry + $v, 0)',
        fn ($carry, $v) => $carry + $v,
        fn ($f) => $c()->reduce($f, 0),
    ],
    'reduceWithKeys' => [
        '->reduceWithKeys(fn ($carry, $v, $k) => $carry + $k, 0)',
        fn ($carry, $v, $k) => $carry + $k,
        fn ($f) => $c()->reduceWithKeys($f, 0),
    ],
    'reduceSpread' => [
        '->reduceSpread(fn ($sum, $keys, $v, $k) => [$sum + $v, $keys + $k], 0, 0)',
        fn ($sum, $keys, $v, $k) => [$sum + $v, $keys + $k],
        fn ($f) => $c()->reduceSpread($f, 0, 0),
    ],
    // A callback that is handed the whole collection.
    'pipe' => ['->pipe(fn ($c) => $c->sum())', fn ($c) => $c->sum(), fn ($f) => $c()->pipe($f)],
    'tap' => ['->tap(fn ($c) => $c->sum())', fn ($c) => $c->sum(), fn ($f) => $c()->tap($f)],
    'when' => [
        "->when('adam', fn (\$c, \$name) => \$c->concat([\$name]))",
        fn ($c, $name) => $c->concat([$name]),
        fn ($f) => $c()->when('adam', $f),
    ],
    'unless' => [
        "->unless(false, fn (\$c) => \$c->concat(['adam']))",
        fn ($c) => $c->concat(['adam']),
        fn ($f) => $c()->unless(false, $f),
    ],
    'whenEmpty' => [
        "->whenEmpty(fn (\$c) => \$c->concat(['adam']))",
        fn ($c) => $c->concat(['adam']),
        fn ($f) => $c()->whenEmpty($f),
    ],
    'whenNotEmpty' => [
        "->whenNotEmpty(fn (\$c) => \$c->concat(['adam']))",
        fn ($c) => $c->concat(['adam']),
        fn ($f) => $c()->whenNotEmpty($f),
    ],
    'unlessEmpty' => [
        "->unlessEmpty(fn (\$c) => \$c->concat(['adam']))",
        fn ($c) => $c->concat(['adam']),
        fn ($f) => $c()->unlessEmpty($f),
    ],
    'unlessNotEmpty' => [
        "->unlessNotEmpty(fn (\$c) => \$c->concat(['adam']))",
        fn ($c) => $c->concat(['adam']),
        fn ($f) => $c()->unlessNotEmpty($f),
    ],
];

foreach ($callbacks as $label => [$call, $answer, $run]) {
    probe($label, "{$base}{$call}, its result and the arguments of each call", fn () => gh201WithCalls($answer, $run));
}

probe(
    'reduceInto',
    "{$base}->reduceInto([], function (&\$result, \$v, \$k) { \$result[] = [\$v, \$k]; })",
    fn () => $c()->reduceInto([], function (&$result, $v, $k) {
        $result[] = [$v, $k];
    }),
);

$comparators = [
    'sort-callback' => ['->sort($compare)', fn ($f) => $c()->sort($f)],
    'sortKeysUsing' => ['->sortKeysUsing($compare)', fn ($f) => $c()->sortKeysUsing($f)],
    'diffUsing' => ['->diffUsing([1, 5], $compare)', fn ($f) => $c()->diffUsing([1, 5], $f)],
    'diffAssocUsing' => ['->diffAssocUsing([1, 5], $compare)', fn ($f) => $c()->diffAssocUsing([1, 5], $f)],
    'diffKeysUsing' => ['->diffKeysUsing([1, 5], $compare)', fn ($f) => $c()->diffKeysUsing([1, 5], $f)],
    'intersectUsing' => ['->intersectUsing([1, 5], $compare)', fn ($f) => $c()->intersectUsing([1, 5], $f)],
    'intersectAssocUsing' => [
        '->intersectAssocUsing([1, 5], $compare)',
        fn ($f) => $c()->intersectAssocUsing([1, 5], $f),
    ],
];

foreach ($comparators as $label => [$call, $run]) {
    probe($label, "{$base}{$call} with <=>, its result and the distinct values compared", fn () => gh201WithCompared(
        $run,
    ));
}

// What each method that writes answers, and what it leaves.
$mutators = [
    'add' => ['->add(6)', fn ($c) => $c->add(6)],
    'push' => ['->push(4, 5)', fn ($c) => $c->push(4, 5)],
    'unshift' => ["->unshift('a', 'b')", fn ($c) => $c->unshift('a', 'b')],
    'prepend' => ["->prepend('zero')", fn ($c) => $c->prepend('zero')],
    'prepend-key' => ["->prepend(0, 'zero')", fn ($c) => $c->prepend(0, 'zero')],
    'prepend-missing-key' => ["->prepend('one', 1)", fn ($c) => $c->prepend('one', 1)],
    'put' => ["->put('name', 'dayle')", fn ($c) => $c->put('name', 'dayle')],
    'put-missing' => ["->put(1, 'dayle')", fn ($c) => $c->put(1, 'dayle')],
    'getOrPut' => ["->getOrPut(1, 'male')", fn ($c) => $c->getOrPut(1, 'male')],
    'offsetSet' => ["->offsetSet(1, 'bar')", fn ($c) => $c->offsetSet(1, 'bar')],
    'offsetSet-null' => ["->offsetSet(null, 'qux')", fn ($c) => $c->offsetSet(null, 'qux')],
    'offsetUnset' => ['->offsetUnset(1)', fn ($c) => $c->offsetUnset(1)],
    'offsetUnset-held' => ['->offsetUnset(0)', fn ($c) => $c->offsetUnset(0)],
    'forget' => ['->forget(0)', fn ($c) => $c->forget(0)],
    'forget-missing' => ['->forget(1)', fn ($c) => $c->forget(1)],
    'pull' => ['->pull(0)', fn ($c) => $c->pull(0)],
    'pull-missing' => ["->pull(1, 'default')", fn ($c) => $c->pull(1, 'default')],
    'pop' => ['->pop()', fn ($c) => $c->pop()],
    'pop-count' => ['->pop(2)', fn ($c) => $c->pop(2)],
    'shift' => ['->shift()', fn ($c) => $c->shift()],
    'shift-count' => ['->shift(2)', fn ($c) => $c->shift(2)],
    'splice' => ['->splice(1)', fn ($c) => $c->splice(1)],
    'splice-insert' => ["->splice(1, 0, 'bar')", fn ($c) => $c->splice(1, 0, 'bar')],
    'splice-length' => ['->splice(0, 1)', fn ($c) => $c->splice(0, 1)],
];

foreach ($mutators as $label => [$call, $mutate]) {
    probe($label, "{$base}{$call}, its result and what is left", fn () => gh201Mutated($c(), $mutate));
}

probe(
    'transform',
    "{$base}->transform(fn (\$v) => \$v * 2), its result and the arguments of each call",
    fn () => gh201WithCalls(fn ($v) => $v * 2, fn ($f) => $c()->transform($f)),
);

// Methods that read a field, over rows with the same keys.
$rows = "new Collection([0 => ['v' => 1], 2 => ['v' => 3]])";
$r = fn () => new Collection([0 => ['v' => 1], 2 => ['v' => 3]]);
$fields = [
    'pluck' => ["->pluck('v')", fn () => $r()->pluck('v')],
    'pluck-key' => ["->pluck('v', 'v')", fn () => $r()->pluck('v', 'v')],
    'select' => ["->select(['v'])", fn () => $r()->select(['v'])],
    'value' => ["->value('v')", fn () => $r()->value('v')],
    'firstWhere' => ["->firstWhere('v', '!=', 1)", fn () => $r()->firstWhere('v', '!=', 1)],
    'where' => ["->where('v', 3)", fn () => $r()->where('v', 3)],
    'whereStrict' => ["->whereStrict('v', 3)", fn () => $r()->whereStrict('v', 3)],
    'whereIn' => ["->whereIn('v', [1, 3])", fn () => $r()->whereIn('v', [1, 3])],
    'whereInStrict' => ["->whereInStrict('v', [1, 3])", fn () => $r()->whereInStrict('v', [1, 3])],
    'whereNotIn' => ["->whereNotIn('v', [1])", fn () => $r()->whereNotIn('v', [1])],
    'whereNotInStrict' => ["->whereNotInStrict('v', [1])", fn () => $r()->whereNotInStrict('v', [1])],
    'whereBetween' => ["->whereBetween('v', [2, 4])", fn () => $r()->whereBetween('v', [2, 4])],
    'whereNotBetween' => ["->whereNotBetween('v', [2, 4])", fn () => $r()->whereNotBetween('v', [2, 4])],
    'whereNotNull-key' => ["->whereNotNull('v')", fn () => $r()->whereNotNull('v')],
    'sortBy-list' => ["->sortBy([['v', 'desc']])", fn () => $r()->sortBy([['v', 'desc']])],
    'sortByDesc-list' => ["->sortByDesc(['v'])", fn () => $r()->sortByDesc(['v'])],
];

foreach ($fields as $label => [$call, $run]) {
    probe($label, $rows . $call, fn () => gh201Shown($run()));
}

// Methods that spread or join the items, over lists under the same keys.
$lists = "new Collection([0 => [1, 'a'], 2 => [3, 'b']])";
$l = fn () => new Collection([0 => [1, 'a'], 2 => [3, 'b']]);

foreach (['mapSpread', 'eachSpread'] as $method) {
    probe(
        $method,
        "{$lists}->{$method}(fn (...\$args) => count(\$args)), its result and the arguments of each call",
        fn () => gh201WithCalls(fn (...$args) => count($args), fn ($f) => $l()->$method($f)),
    );
}

probe('collapse-lists', "{$lists}->collapse()", fn () => gh201Shown($l()->collapse()));
probe('collapseWithKeys-lists', "{$lists}->collapseWithKeys()", fn () => gh201Shown($l()->collapseWithKeys()));
probe('flatten-lists', "{$lists}->flatten()", fn () => gh201Shown($l()->flatten()));

// The missing index one level down.
$nested = "new Collection(['a' => [0 => 1, 2 => 3]])";
$n = fn () => new Collection(['a' => [0 => 1, 2 => 3]]);
$inside = [
    'toArray-nested' => ['->toArray()', fn () => $n()->toArray()],
    'toJson-nested' => ['->toJson()', fn () => $n()->toJson()],
    'dot-nested' => ['->dot()', fn () => $n()->dot()],
    'flatten-nested' => ['->flatten()', fn () => $n()->flatten()],
    'flatten-nested-depth-1' => ['->flatten(1)', fn () => $n()->flatten(1)],
    'collapse-nested' => ['->collapse()', fn () => $n()->collapse()],
    'collapseWithKeys-nested' => ['->collapseWithKeys()', fn () => $n()->collapseWithKeys()],
];

foreach ($inside as $label => [$call, $run]) {
    probe($label, $nested . $call, fn () => gh201Shown($run()));
}

probe('dot-list-item', 'new Collection([[0 => 1, 2 => 3], 5])->dot()', fn () => gh201Shown(
    (new Collection([[0 => 1, 2 => 3], 5]))->dot(),
));
probe(
    'mapSpread-nested',
    "{$nested}->mapSpread(fn (...\$args) => count(\$args)), its result and the arguments of each call",
    fn () => gh201WithCalls(fn (...$args) => count($args), fn ($f) => $n()->mapSpread($f)),
);

// The missing index in what a method is handed.
$list = "new Collection(['x', 'y', 'z'])";
$s = fn () => new Collection(['x', 'y', 'z']);
$operands = [
    'concat' => ['->concat([0 => 1, 2 => 3])', fn () => $s()->concat([0 => 1, 2 => 3])],
    'merge' => ['->merge([0 => 1, 2 => 3])', fn () => $s()->merge([0 => 1, 2 => 3])],
    'mergeRecursive' => ['->mergeRecursive([0 => 1, 2 => 3])', fn () => $s()->mergeRecursive([0 => 1, 2 => 3])],
    'union' => ['->union([0 => 1, 4 => 3])', fn () => $s()->union([0 => 1, 4 => 3])],
    'replace' => ['->replace([0 => 1, 2 => 3])', fn () => $s()->replace([0 => 1, 2 => 3])],
    'replaceRecursive' => ['->replaceRecursive([0 => 1, 2 => 3])', fn () => $s()->replaceRecursive([0 => 1, 2 => 3])],
    'zip' => ['->zip([0 => 1, 2 => 3])', fn () => $s()->zip([0 => 1, 2 => 3])],
    'crossJoin' => ['->crossJoin([0 => 1, 2 => 3])', fn () => $s()->crossJoin([0 => 1, 2 => 3])],
    'combine' => ['->take(2)->combine([0 => 1, 2 => 3])', fn () => $s()->take(2)->combine([0 => 1, 2 => 3])],
    'diffKeys' => ['->diffKeys([0 => 1, 2 => 3])', fn () => $s()->diffKeys([0 => 1, 2 => 3])],
    'intersectByKeys' => ['->intersectByKeys([0 => 1, 2 => 3])', fn () => $s()->intersectByKeys([0 => 1, 2 => 3])],
];

foreach ($operands as $method => [$call, $run]) {
    probe("{$method}-operand", $list . $call, fn () => gh201Shown($run()));
}

probe('splice-operand', "{$list}->splice(1, 1, [0 => 1, 2 => 3]), its result and what is left", fn () => gh201Mutated(
    $s(),
    fn ($s) => $s->splice(1, 1, [0 => 1, 2 => 3]),
));

emit();
