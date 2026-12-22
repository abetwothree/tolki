<?php

/**
 * Ground truth for a class name passed to Collection as a value, a key, text or a callback.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

probe('contains-class-value', 'collect(gh196Values())->contains(Gh196Panel::class)', fn () => collect(gh196Values())->contains(Gh196Panel::class));
probe('containsStrict-class-value', 'collect(gh196Values())->containsStrict(Gh196Panel::class)', fn () => collect(gh196Values())->containsStrict(Gh196Panel::class));
probe('doesntContain-class-value', 'collect(gh196Values())->doesntContain(Gh196Panel::class)', fn () => collect(gh196Values())->doesntContain(Gh196Panel::class));
probe('search-class-value', 'collect(gh196Values())->search(Gh196Panel::class)', fn () => collect(gh196Values())->search(Gh196Panel::class));
probe('before-class-value', 'collect(gh196Values())->before(Gh196Panel::class)', fn () => collect(gh196Values())->before(Gh196Panel::class));
probe('after-class-value', 'collect(gh196Values())->after(Gh196Panel::class)', fn () => collect(gh196Values())->after(Gh196Panel::class));
probe('reject-class-value', 'collect(gh196Values())->reject(Gh196Panel::class)->all()', fn () => collect(gh196Values())->reject(Gh196Panel::class)->all());
probe('skipUntil-class-value', 'collect(gh196Values())->skipUntil(Gh196Panel::class)->all()', fn () => collect(gh196Values())->skipUntil(Gh196Panel::class)->all());
probe('skipWhile-class-value', 'collect([Gh196Panel::class, 1, Gh196Panel::class])->skipWhile(Gh196Panel::class)->all()', fn () => collect([Gh196Panel::class, 1, Gh196Panel::class])->skipWhile(Gh196Panel::class)->all());
probe('takeUntil-class-value', 'collect(gh196Values())->takeUntil(Gh196Panel::class)->all()', fn () => collect(gh196Values())->takeUntil(Gh196Panel::class)->all());
probe('takeWhile-class-value', 'collect([Gh196Panel::class, 1, Gh196Panel::class])->takeWhile(Gh196Panel::class)->all()', fn () => collect([Gh196Panel::class, 1, Gh196Panel::class])->takeWhile(Gh196Panel::class)->all());
probe('some-class-value', 'collect(gh196Values())->some(Gh196Panel::class)', fn () => collect(gh196Values())->some(Gh196Panel::class));
probe('doesntContainStrict-class-value', 'collect(gh196Values())->doesntContainStrict(Gh196Panel::class)', fn () => collect(gh196Values())->doesntContainStrict(Gh196Panel::class));

probe('contains-class-key-operator', 'collect(gh196Rows())->contains(Gh196Panel::class, 1)', fn () => collect(gh196Rows())->contains(Gh196Panel::class, 1));
probe('where-class-key', 'collect(gh196Rows())->where(Gh196Panel::class, 1)->all()', fn () => collect(gh196Rows())->where(Gh196Panel::class, 1)->all());
probe('whereStrict-class-key', 'collect(gh196Rows())->whereStrict(Gh196Panel::class, 1)->all()', fn () => collect(gh196Rows())->whereStrict(Gh196Panel::class, 1)->all());
probe('whereNull-class-key', 'collect(gh196Rows())->whereNull(Gh196Panel::class)->all()', fn () => collect(gh196Rows())->whereNull(Gh196Panel::class)->all());
probe('whereNotNull-class-key', 'collect(gh196Rows())->whereNotNull(Gh196Panel::class)->all()', fn () => collect(gh196Rows())->whereNotNull(Gh196Panel::class)->all());
probe('whereBetween-class-key', 'collect(gh196Rows())->whereBetween(Gh196Panel::class, [0, 3])->all()', fn () => collect(gh196Rows())->whereBetween(Gh196Panel::class, [0, 3])->all());
probe('firstWhere-class-key', 'collect(gh196Rows())->firstWhere(Gh196Panel::class, 1)', fn () => collect(gh196Rows())->firstWhere(Gh196Panel::class, 1));
probe('every-class-key-value', 'collect(gh196Rows())->every(Gh196Panel::class, 1)', fn () => collect(gh196Rows())->every(Gh196Panel::class, 1));
probe('partition-class-key-value', 'collect(gh196Rows())->partition(Gh196Panel::class, 1)->toArray()', fn () => collect(gh196Rows())->partition(Gh196Panel::class, 1)->toArray());
probe('firstOrFail-class-key-value', 'collect(gh196Rows())->firstOrFail(Gh196Panel::class, 1)', fn () => collect(gh196Rows())->firstOrFail(Gh196Panel::class, 1));
probe('sole-class-key-value', 'collect(gh196Rows())->sole(Gh196Panel::class, null)', fn () => collect(gh196Rows())->sole(Gh196Panel::class, null));
probe('groupBy-class-key', 'collect(gh196Rows())->groupBy(Gh196Panel::class)->toArray()', fn () => collect(gh196Rows())->groupBy(Gh196Panel::class)->toArray());
probe('keyBy-class-key', 'collect(gh196Rows())->keyBy(Gh196Panel::class)->all()', fn () => collect(gh196Rows())->keyBy(Gh196Panel::class)->all());
probe('unique-class-key', 'collect(gh196Rows())->unique(Gh196Panel::class)->all()', fn () => collect(gh196Rows())->unique(Gh196Panel::class)->all());
probe('duplicates-class-key', 'collect(gh196Rows())->duplicates(Gh196Panel::class)->all()', fn () => collect(gh196Rows())->duplicates(Gh196Panel::class)->all());
probe('sum-class-key', 'collect(gh196Rows())->sum(Gh196Panel::class)', fn () => collect(gh196Rows())->sum(Gh196Panel::class));
probe('avg-class-key', 'collect(gh196Rows())->avg(Gh196Panel::class)', fn () => collect(gh196Rows())->avg(Gh196Panel::class));
probe('min-class-key', 'collect(gh196Rows())->min(Gh196Panel::class)', fn () => collect(gh196Rows())->min(Gh196Panel::class));
probe('max-class-key', 'collect(gh196Rows())->max(Gh196Panel::class)', fn () => collect(gh196Rows())->max(Gh196Panel::class));
probe('countBy-class-key', 'collect(gh196Rows())->countBy(Gh196Panel::class)->all()', fn () => collect(gh196Rows())->countBy(Gh196Panel::class)->all());
probe('sortBy-class-key', 'collect(gh196Rows())->sortBy(Gh196Panel::class)->all()', fn () => collect(gh196Rows())->sortBy(Gh196Panel::class)->all());
probe('sortByDesc-class-key', 'collect([[\'a\' => 1], [\'a\' => 2]])->sortByDesc(Gh196Panel::class)->all()', fn () => collect([['a' => 1], ['a' => 2]])->sortByDesc(Gh196Panel::class)->all());
probe('sortBy-class-key-list', 'collect([[\'a\' => 1], [\'a\' => 2]])->sortBy([[Gh196Panel::class, \'desc\']])->all()', fn () => collect([['a' => 1], ['a' => 2]])->sortBy([[Gh196Panel::class, 'desc']])->all());
probe('chunkBy-class-key', 'collect(gh196Rows())->chunkBy(Gh196Panel::class)->toArray()', fn () => collect(gh196Rows())->chunkBy(Gh196Panel::class)->toArray());
probe('pluck-class-key', 'collect(gh196Rows())->pluck(Gh196Panel::class)->all()', fn () => collect(gh196Rows())->pluck(Gh196Panel::class)->all());
probe('pluck-class-key-by', 'collect(gh196Rows())->pluck(\'a\', Gh196Panel::class)->all()', fn () => collect(gh196Rows())->pluck('a', Gh196Panel::class)->all());
probe('pluck-class-value-keyed', 'collect(gh196Rows())->pluck(Gh196Panel::class, \'a\')->all()', fn () => collect(gh196Rows())->pluck(Gh196Panel::class, 'a')->all());
probe('value-class-key-default', 'collect(gh196Rows())->value(Gh196Panel::class, \'none\')', fn () => collect(gh196Rows())->value(Gh196Panel::class, 'none'));
probe('median-class-key', 'collect(gh196Rows())->median(Gh196Panel::class)', fn () => collect(gh196Rows())->median(Gh196Panel::class));
probe('mode-class-key', 'collect(gh196Rows())->mode(Gh196Panel::class)', fn () => collect(gh196Rows())->mode(Gh196Panel::class));
probe('implode-class-key', 'collect(gh196Rows())->implode(Gh196Panel::class)', fn () => collect(gh196Rows())->implode(Gh196Panel::class));
probe('every-class-key', 'collect(gh196Rows())->every(Gh196Panel::class)', fn () => collect(gh196Rows())->every(Gh196Panel::class));
probe('partition-class-key', 'collect(gh196Rows())->partition(Gh196Panel::class)->toArray()', fn () => collect(gh196Rows())->partition(Gh196Panel::class)->toArray());
probe('containsStrict-class-key-value', 'collect(gh196Rows())->containsStrict(Gh196Panel::class, 1)', fn () => collect(gh196Rows())->containsStrict(Gh196Panel::class, 1));
probe('whereIn-class-key', 'collect(gh196Rows())->whereIn(Gh196Panel::class, [1])->all()', fn () => collect(gh196Rows())->whereIn(Gh196Panel::class, [1])->all());
probe('whereInStrict-class-key', 'collect(gh196Rows())->whereInStrict(Gh196Panel::class, [1])->all()', fn () => collect(gh196Rows())->whereInStrict(Gh196Panel::class, [1])->all());
probe('whereNotIn-class-key', 'collect(gh196Rows())->whereNotIn(Gh196Panel::class, [1])->all()', fn () => collect(gh196Rows())->whereNotIn(Gh196Panel::class, [1])->all());
probe('whereNotInStrict-class-key', 'collect(gh196Rows())->whereNotInStrict(Gh196Panel::class, [1])->all()', fn () => collect(gh196Rows())->whereNotInStrict(Gh196Panel::class, [1])->all());
probe('whereNotBetween-class-key', 'collect(gh196Rows())->whereNotBetween(Gh196Panel::class, [0, 3])->all()', fn () => collect(gh196Rows())->whereNotBetween(Gh196Panel::class, [0, 3])->all());
probe('hasSole-class-key-value', 'collect(gh196Rows())->hasSole(Gh196Panel::class, null)', fn () => collect(gh196Rows())->hasSole(Gh196Panel::class, null));
probe('hasMany-class-key-value', 'collect(gh196Rows())->hasMany(Gh196Panel::class, null)', fn () => collect(gh196Rows())->hasMany(Gh196Panel::class, null));
probe('uniqueStrict-class-key', 'collect(gh196Rows())->uniqueStrict(Gh196Panel::class)->all()', fn () => collect(gh196Rows())->uniqueStrict(Gh196Panel::class)->all());
probe('duplicatesStrict-class-key', 'collect(gh196Rows())->duplicatesStrict(Gh196Panel::class)->all()', fn () => collect(gh196Rows())->duplicatesStrict(Gh196Panel::class)->all());
probe('average-class-key', 'collect(gh196Rows())->average(Gh196Panel::class)', fn () => collect(gh196Rows())->average(Gh196Panel::class));
probe('sortByDesc-class-key-list', 'collect([[\'a\' => 1], [\'a\' => 2]])->sortByDesc([Gh196Panel::class])->all()', fn () => collect([['a' => 1], ['a' => 2]])->sortByDesc([Gh196Panel::class])->all());
probe('value-closure-key', 'collect(gh196Rows())->value(fn () => 1, \'none\')', fn () => collect(gh196Rows())->value(fn () => 1, 'none'));
probe('whereIn-closure-key', 'collect(gh196Rows())->whereIn(fn () => 1, [1])', fn () => collect(gh196Rows())->whereIn(fn () => 1, [1]));

probe('random-class-count', 'collect(gh196Rows())->random(Gh196Panel::class)', fn () => collect(gh196Rows())->random(Gh196Panel::class));
probe('implode-class-glue', 'collect([\'a\', \'b\'])->implode(Gh196Panel::class)', fn () => collect(['a', 'b'])->implode(Gh196Panel::class));
probe('join-class-glue', 'collect([\'a\', \'b\'])->join(Gh196Panel::class)', fn () => collect(['a', 'b'])->join(Gh196Panel::class));
probe('countBy-class-items', 'collect([Gh196Panel::class, Gh196Panel::class])->countBy()->all()', fn () => collect([Gh196Panel::class, Gh196Panel::class])->countBy()->all());
probe('has-class-key', 'collect(gh196Rows())->has(Gh196Panel::class)', fn () => collect(gh196Rows())->has(Gh196Panel::class));
probe('toJson-class-item', 'collect(gh196Values())->toJson()', fn () => collect(gh196Values())->toJson());
probe('where-class-key-matches-fqcn-key', 'collect([...gh196Rows(), [\'Gh196Panel\' => 1]])->where(Gh196Panel::class, 1)->all()', fn () => collect([...gh196Rows(), ['Gh196Panel' => 1]])->where(Gh196Panel::class, 1)->all());

probe('filter-class-callable', 'collect(gh196Values())->filter(Gh196Panel::class)->all()', fn () => withoutCallSite(fn () => collect(gh196Values())->filter(Gh196Panel::class)->all()));
probe('first-class-callable', 'collect(gh196Values())->first(Gh196Panel::class)', fn () => withoutCallSite(fn () => collect(gh196Values())->first(Gh196Panel::class)));
probe('map-class-callable', 'collect(gh196Values())->map(Gh196Panel::class)->all()', fn () => withoutCallSite(fn () => collect(gh196Values())->map(Gh196Panel::class)->all()));
probe('implode-class-items', 'collect([Gh196Panel::class, Gh196Panel::class])->implode(\',\')', fn () => collect([Gh196Panel::class, Gh196Panel::class])->implode(','));
probe('mode-class-items', 'collect([Gh196Panel::class, Gh196Panel::class])->mode()', fn () => collect([Gh196Panel::class, Gh196Panel::class])->mode());
probe('groupBy-class-value', 'collect([[\'c\' => Gh196Panel::class, \'a\' => 1]])->groupBy(\'c\')->toArray()', fn () => collect([['c' => Gh196Panel::class, 'a' => 1]])->groupBy('c')->toArray());
probe('keyBy-class-value', 'collect([[\'c\' => Gh196Panel::class, \'a\' => 1]])->keyBy(\'c\')->all()', fn () => collect([['c' => Gh196Panel::class, 'a' => 1]])->keyBy('c')->all());
probe('pluck-class-value-as-key', 'collect([[\'c\' => Gh196Panel::class, \'a\' => 1]])->pluck(\'a\', \'c\')->all()', fn () => collect([['c' => Gh196Panel::class, 'a' => 1]])->pluck('a', 'c')->all());
probe('flip-class-items', 'collect([Gh196Panel::class, \'a\'])->flip()->all()', fn () => collect([Gh196Panel::class, 'a'])->flip()->all());
probe('prepend-class-key', 'collect([\'a\' => 2])->prepend(1, Gh196Panel::class)->all()', fn () => collect(['a' => 2])->prepend(1, Gh196Panel::class)->all());
probe('combine-class-items', 'collect([Gh196Panel::class])->combine([1])->all()', fn () => collect([Gh196Panel::class])->combine([1])->all());
probe('hasAny-class-key-held', 'collect([Gh196Panel::class => 1, \'a\' => 2])->hasAny(Gh196Panel::class)', fn () => collect([Gh196Panel::class => 1, 'a' => 2])->hasAny(Gh196Panel::class));
probe('get-class-key-held', 'collect([Gh196Panel::class => 1, \'a\' => 2])->get(Gh196Panel::class)', fn () => collect([Gh196Panel::class => 1, 'a' => 2])->get(Gh196Panel::class));
probe('pull-class-key-held', '$c = collect([Gh196Panel::class => 1, \'a\' => 2]); $pulled = $c->pull(Gh196Panel::class); [$pulled, $c->all()]', function () {
    $c = collect([Gh196Panel::class => 1, 'a' => 2]);
    $pulled = $c->pull(Gh196Panel::class);
    return [$pulled, $c->all()];
});
probe('getOrPut-class-key-held', 'collect([Gh196Panel::class => 1, \'a\' => 2])->getOrPut(Gh196Panel::class, 9)', fn () => collect([Gh196Panel::class => 1, 'a' => 2])->getOrPut(Gh196Panel::class, 9));
probe('except-class-key-held', 'collect([Gh196Panel::class => 1, \'a\' => 2])->except(Gh196Panel::class)->all()', fn () => collect([Gh196Panel::class => 1, 'a' => 2])->except(Gh196Panel::class)->all());
probe('forget-class-key-held', 'collect([Gh196Panel::class => 1, \'a\' => 2])->forget(Gh196Panel::class)->all()', fn () => collect([Gh196Panel::class => 1, 'a' => 2])->forget(Gh196Panel::class)->all());
probe('put-class-key-held', 'collect([Gh196Panel::class => 1, \'a\' => 2])->put(Gh196Panel::class, 9)->all()', fn () => collect([Gh196Panel::class => 1, 'a' => 2])->put(Gh196Panel::class, 9)->all());
probe('select-class-key-held', 'collect([[Gh196Panel::class => 1, \'a\' => 2]])->select(Gh196Panel::class)->all()', fn () => collect([[Gh196Panel::class => 1, 'a' => 2]])->select(Gh196Panel::class)->all());
probe('only-class-key-held', 'collect([Gh196Panel::class => 1, \'a\' => 2])->only(Gh196Panel::class)->all()', fn () => collect([Gh196Panel::class => 1, 'a' => 2])->only(Gh196Panel::class)->all());
probe('toJson-class-item-keyed', 'collect([\'a\' => 1, \'p\' => Gh196Panel::class])->toJson()', fn () => collect(['a' => 1, 'p' => Gh196Panel::class])->toJson());
probe('filter-class-callable-empty', 'collect([])->filter(Gh196Panel::class)', fn () => withoutCallSite(fn () => collect([])->filter(Gh196Panel::class)));
probe('pluck-refusing-useAsCallable', 'keyed pluck() with a closure, under an override of useAsCallable() that answers false, and on the parent', function () {
    $read = fn ($row) => $row['a'];
    $refusing = new Gh196AskedCollection(gh196Rows());
    $refusing->refuses = true;
    $keyed = fn ($rows) => [$rows->pluck($read, 'a')->all(), $rows->pluck('a', $read)->all()];

    return ['override' => $keyed($refusing), 'parent' => $keyed(collect(gh196Rows())), 'asked' => $refusing->asked];
});
probe('useAsCallable-asking-methods', 'the methods, of containsStrict, implode, random, where and sum, that call an override', function () {
    $read = fn ($row) => $row['a'];
    $arguments = ['containsStrict' => $read, 'implode' => $read, 'random' => fn () => 1, 'where' => $read, 'sum' => $read];
    $asking = [];

    foreach ($arguments as $method => $argument) {
        $rows = new Gh196AskedCollection(gh196Rows());
        $rows->{$method}($argument);

        if ($rows->asked > 0) {
            $asking[] = $method;
        }
    }

    return $asking;
});
probe('countBy-refusing-useAsCallable', '(new Gh196RefusingCollection(gh196Rows()))->countBy(fn ($row) => $row[\'a\'])->all()', fn () => (new Gh196RefusingCollection(gh196Rows()))->countBy(fn ($row) => $row['a'])->all());
probe('implode-refusing-useAsCallable', '(new Gh196RefusingCollection(gh196Rows()))->implode(fn ($row) => $row[\'a\'], \',\')', fn () => (new Gh196RefusingCollection(gh196Rows()))->implode(fn ($row) => $row['a'], ','));
probe('implode-refusing-useAsCallable-arguments', '(new Gh196RefusingCollection(gh196Rows()))->implode(fn ($row, $key = \'no key\') => $key, \',\')', fn () => (new Gh196RefusingCollection(gh196Rows()))->implode(fn ($row, $key = 'no key') => $key, ','));
probe('average-refusing-useAsCallable', '(new Gh196RefusingCollection([2, 4]))->average()', fn () => (new Gh196RefusingCollection([2, 4]))->average());
probe('median-refusing-useAsCallable', '(new Gh196RefusingCollection([2, 4]))->median()', fn () => (new Gh196RefusingCollection([2, 4]))->median());
probe('contains-refusing-useAsCallable', '(new Gh196RefusingCollection([\'a\', \'b\', \'c\']))->contains(fn ($value) => $value === \'b\')', fn () => (new Gh196RefusingCollection(['a', 'b', 'c']))->contains(fn ($value) => $value === 'b'));
probe('containsStrict-refusing-useAsCallable', '(new Gh196RefusingCollection([\'a\', \'b\', \'c\']))->containsStrict(fn ($value) => $value === \'b\')', fn () => (new Gh196RefusingCollection(['a', 'b', 'c']))->containsStrict(fn ($value) => $value === 'b'));
probe('doesntContain-refusing-useAsCallable', '(new Gh196RefusingCollection([\'a\', \'b\', \'c\']))->doesntContain(fn ($value) => $value === \'b\')', fn () => (new Gh196RefusingCollection(['a', 'b', 'c']))->doesntContain(fn ($value) => $value === 'b'));
probe('doesntContainStrict-refusing-useAsCallable', '(new Gh196RefusingCollection([\'a\', \'b\', \'c\']))->doesntContainStrict(fn ($value) => $value === \'b\')', fn () => (new Gh196RefusingCollection(['a', 'b', 'c']))->doesntContainStrict(fn ($value) => $value === 'b'));
probe('some-refusing-useAsCallable', '(new Gh196RefusingCollection([\'a\', \'b\', \'c\']))->some(fn ($value) => $value === \'b\')', fn () => (new Gh196RefusingCollection(['a', 'b', 'c']))->some(fn ($value) => $value === 'b'));
probe('search-refusing-useAsCallable', '(new Gh196RefusingCollection([\'a\', \'b\', \'c\']))->search(fn ($value) => $value === \'b\')', fn () => (new Gh196RefusingCollection(['a', 'b', 'c']))->search(fn ($value) => $value === 'b'));
probe('before-refusing-useAsCallable', '(new Gh196RefusingCollection([\'a\', \'b\', \'c\']))->before(fn ($value) => $value === \'b\')', fn () => (new Gh196RefusingCollection(['a', 'b', 'c']))->before(fn ($value) => $value === 'b'));
probe('after-refusing-useAsCallable', '(new Gh196RefusingCollection([\'a\', \'b\', \'c\']))->after(fn ($value) => $value === \'b\')', fn () => (new Gh196RefusingCollection(['a', 'b', 'c']))->after(fn ($value) => $value === 'b'));
probe('reject-refusing-useAsCallable', '(new Gh196RefusingCollection(gh196Rows()))->reject(fn () => true)->all()', fn () => (new Gh196RefusingCollection(gh196Rows()))->reject(fn () => true)->all());
probe('where-refusing-useAsCallable', '(new Gh196RefusingCollection(gh196Rows()))->where(fn ($row) => $row[\'a\'])->all()', fn () => (new Gh196RefusingCollection(gh196Rows()))->where(fn ($row) => $row['a'])->all());
probe('sum-refusing-useAsCallable', '(new Gh196RefusingCollection(gh196Rows()))->sum(fn ($row) => $row[\'a\'])', fn () => (new Gh196RefusingCollection(gh196Rows()))->sum(fn ($row) => $row['a']));
probe('chunkBy-refusing-useAsCallable', '(new Gh196RefusingCollection(gh196Rows()))->chunkBy(fn ($row) => $row[\'a\'])->toArray()', fn () => (new Gh196RefusingCollection(gh196Rows()))->chunkBy(fn ($row) => $row['a'])->toArray());
probe('useAsCallable-asking-more-methods', 'the methods, of contains, search, before, after, reject, chunkBy and countBy, that call an override', function () {
    $asking = [];

    foreach (['contains', 'search', 'before', 'after', 'reject', 'chunkBy', 'countBy'] as $method) {
        $rows = new Gh196AskedCollection(gh196Rows());
        $rows->{$method}(fn ($row) => $row['a']);

        if ($rows->asked > 0) {
            $asking[] = $method;
        }
    }

    return $asking;
});
probe('chunkBy-callback-receives-key', 'collect([5 => \'a\', 6 => \'b\', 7 => \'c\'])->chunkBy(fn ($value, $key) => $key === 6 ? \'x\' : \'y\')->toArray()', fn () => collect([5 => 'a', 6 => 'b', 7 => 'c'])->chunkBy(fn ($value, $key) => $key === 6 ? 'x' : 'y')->toArray());
probe('chunkBy-wildcard-path', 'collect([1, 1, 3])->map(fn ($b) => [\'a\' => [[\'b\' => $b], [\'b\' => 2]]])->chunkBy(\'a.*.b\')->map->count()->all()', fn () => collect([1, 1, 3])->map(fn ($b) => ['a' => [['b' => $b], ['b' => 2]]])->chunkBy('a.*.b')->map->count()->all());
probe('chunkBy-collection-items', 'collect([1, 1, 2])->map(fn ($a) => collect([\'a\' => $a]))->chunkBy(\'a\')->map->count()->all()', fn () => collect([1, 1, 2])->map(fn ($a) => collect(['a' => $a]))->chunkBy('a')->map->count()->all());
probe('chunkBy-empty-path', 'collect([1, 1, 2])->chunkBy([])->map->count()->all()', fn () => collect([1, 1, 2])->chunkBy([])->map->count()->all());
probe('contains-key-value-refusing-useAsCallable', '(new Gh196RefusingCollection(gh196Rows()))->contains(\'a\', 1)', fn () => (new Gh196RefusingCollection(gh196Rows()))->contains('a', 1));
probe('contains-key-operator-refusing-useAsCallable', '(new Gh196RefusingCollection(gh196Rows()))->contains(\'a\', \'=\', 1)', fn () => (new Gh196RefusingCollection(gh196Rows()))->contains('a', '=', 1));
probe('some-key-value-refusing-useAsCallable', '(new Gh196RefusingCollection(gh196Rows()))->some(\'a\', 1)', fn () => (new Gh196RefusingCollection(gh196Rows()))->some('a', 1));
probe('containsStrict-key-value-refusing-useAsCallable', '(new Gh196RefusingCollection(gh196Rows()))->containsStrict(\'a\', 1)', fn () => (new Gh196RefusingCollection(gh196Rows()))->containsStrict('a', 1));
probe('doesntContain-key-value-refusing-useAsCallable', '(new Gh196RefusingCollection(gh196Rows()))->doesntContain(\'a\', 1)', fn () => (new Gh196RefusingCollection(gh196Rows()))->doesntContain('a', 1));
probe('doesntContainStrict-key-value-refusing-useAsCallable', '(new Gh196RefusingCollection(gh196Rows()))->doesntContainStrict(\'a\', 1)', fn () => (new Gh196RefusingCollection(gh196Rows()))->doesntContainStrict('a', 1));
probe('contains-refusing-useAsCallable-true-item', '(new Gh196RefusingCollection([0, true, 2]))->contains(fn ($value) => $value === \'b\')', fn () => (new Gh196RefusingCollection([0, true, 2]))->contains(fn ($value) => $value === 'b'));
probe('containsStrict-refusing-useAsCallable-true-item', '(new Gh196RefusingCollection([0, true, 2]))->containsStrict(fn ($value) => $value === \'b\')', fn () => (new Gh196RefusingCollection([0, true, 2]))->containsStrict(fn ($value) => $value === 'b'));
probe('search-refusing-useAsCallable-true-item', '(new Gh196RefusingCollection([0, true, 2]))->search(fn ($value) => $value === \'b\')', fn () => (new Gh196RefusingCollection([0, true, 2]))->search(fn ($value) => $value === 'b'));
probe('search-strict-refusing-useAsCallable-true-item', '(new Gh196RefusingCollection([0, true, 2]))->search(fn ($value) => $value === \'b\', true)', fn () => (new Gh196RefusingCollection([0, true, 2]))->search(fn ($value) => $value === 'b', true));
probe('before-refusing-useAsCallable-true-item', '(new Gh196RefusingCollection([0, true, 2]))->before(fn ($value) => $value === \'b\')', fn () => (new Gh196RefusingCollection([0, true, 2]))->before(fn ($value) => $value === 'b'));
probe('before-strict-refusing-useAsCallable-true-item', '(new Gh196RefusingCollection([0, true, 2]))->before(fn ($value) => $value === \'b\', true)', fn () => (new Gh196RefusingCollection([0, true, 2]))->before(fn ($value) => $value === 'b', true));
probe('after-refusing-useAsCallable-true-item', '(new Gh196RefusingCollection([0, true, 2]))->after(fn ($value) => $value === \'b\')', fn () => (new Gh196RefusingCollection([0, true, 2]))->after(fn ($value) => $value === 'b'));
probe('after-strict-refusing-useAsCallable-true-item', '(new Gh196RefusingCollection([0, true, 2]))->after(fn ($value) => $value === \'b\', true)', fn () => (new Gh196RefusingCollection([0, true, 2]))->after(fn ($value) => $value === 'b', true));
probe('containsStrict-value-overriding-first', '(new Gh196PastFirstCollection([1, 2]))->containsStrict(1)', fn () => (new Gh196PastFirstCollection([1, 2]))->containsStrict(1));
probe('containsStrict-class-value-overriding-first', '(new Gh196PastFirstCollection([Gh196Panel::class, 2]))->containsStrict(Gh196Panel::class)', fn () => (new Gh196PastFirstCollection([Gh196Panel::class, 2]))->containsStrict(Gh196Panel::class));
probe('first-overriding-first', '(new Gh196PastFirstCollection([1, 2]))->first()', fn () => (new Gh196PastFirstCollection([1, 2]))->first());
probe('chunkBy-overriding-valueRetriever', '(new Gh196UpperCasingCollection([[\'a\' => \'x\'], [\'a\' => \'X\']]))->chunkBy(\'a\')->toArray()', fn () => (new Gh196UpperCasingCollection([['a' => 'x'], ['a' => 'X']]))->chunkBy('a')->toArray());
probe('countBy-overriding-valueRetriever', '(new Gh196UpperCasingCollection([[\'a\' => \'x\'], [\'a\' => \'X\']]))->countBy(\'a\')->all()', fn () => (new Gh196UpperCasingCollection([['a' => 'x'], ['a' => 'X']]))->countBy('a')->all());

emit();
