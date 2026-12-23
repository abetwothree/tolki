<?php

/**
 * Ground truth for how Collection's methods read an item's key.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Foundation\Bootstrap\HandleExceptions;
use Illuminate\Support\Collection;

foreach (gh203Kinds() as $slug => [$rows, $key, $needle]) {
    $kind = "gh203Kinds()['{$slug}']";

    probe("contains-{$slug}", "(new Collection(\$rows))->contains(\$key, \$needle) for {$kind}", fn () => (new Collection($rows))->contains($key, $needle));
    probe("containsStrict-{$slug}", "(new Collection(\$rows))->containsStrict(\$key, \$needle) for {$kind}", fn () => (new Collection($rows))->containsStrict($key, $needle));
    probe("chunkBy-{$slug}", "(new Collection(\$rows))->chunkBy(\$key)->map->count()->all() for {$kind}", fn () => (new Collection($rows))->chunkBy($key)->map->count()->all());
    probe("where-{$slug}", "gh203At(\$rows, (new Collection(\$rows))->where(\$key, \$needle)) for {$kind}", fn () => gh203At($rows, (new Collection($rows))->where($key, $needle)));
    probe("unique-{$slug}", "gh203At(\$rows, (new Collection(\$rows))->unique(\$key)) for {$kind}", fn () => gh203At($rows, (new Collection($rows))->unique($key)));
    probe("keyBy-{$slug}", "gh203At(\$rows, (new Collection(\$rows))->keyBy(\$key)) for {$kind}", fn () => gh203At($rows, (new Collection($rows))->keyBy($key)));
    probe("groupBy-{$slug}", "(new Collection(\$rows))->groupBy(\$key)->keys()->all() for {$kind}", fn () => (new Collection($rows))->groupBy($key)->keys()->all());
    probe("pluck-{$slug}", "(new Collection(\$rows))->pluck(\$key)->all() for {$kind}", fn () => (new Collection($rows))->pluck($key)->all());

    if (! is_array($key)) {
        probe("sortBy-{$slug}", "(new Collection(\$rows))->sortBy(\$key)->keys()->all() for {$kind}", fn () => (new Collection($rows))->sortBy($key)->keys()->all());
        probe("sortByDesc-{$slug}", "(new Collection(\$rows))->sortByDesc(\$key)->keys()->all() for {$kind}", fn () => (new Collection($rows))->sortByDesc($key)->keys()->all());
    }

    probe("sortBy-list-{$slug}", "(new Collection(\$rows))->sortBy([[\$key, 'asc']])->keys()->all() for {$kind}", fn () => (new Collection($rows))->sortBy([[$key, 'asc']])->keys()->all());
}

probe('duplicates-first', '[$rows, $key] = gh203Kinds()[\'first\']; (new Collection($rows))->duplicates($key)->all()', function () {
    [$rows, $key] = gh203Kinds()['first'];

    return (new Collection($rows))->duplicates($key)->all();
});
probe('countBy-first', '[$rows, $key] = gh203Kinds()[\'first\']; (new Collection($rows))->countBy($key)->all()', function () {
    [$rows, $key] = gh203Kinds()['first'];

    return (new Collection($rows))->countBy($key)->all();
});
probe('whereIn-first', '[$rows, $key] = gh203Kinds()[\'first\']; gh203At($rows, (new Collection($rows))->whereIn($key, [1]))', function () {
    [$rows, $key] = gh203Kinds()['first'];

    return gh203At($rows, (new Collection($rows))->whereIn($key, [1]));
});
probe('whereNotIn-first', '[$rows, $key] = gh203Kinds()[\'first\']; gh203At($rows, (new Collection($rows))->whereNotIn($key, [1]))', function () {
    [$rows, $key] = gh203Kinds()['first'];

    return gh203At($rows, (new Collection($rows))->whereNotIn($key, [1]));
});
probe('whereBetween-first', '[$rows, $key] = gh203Kinds()[\'first\']; gh203At($rows, (new Collection($rows))->whereBetween($key, [2, 3]))', function () {
    [$rows, $key] = gh203Kinds()['first'];

    return gh203At($rows, (new Collection($rows))->whereBetween($key, [2, 3]));
});
probe('whereNotBetween-first', '[$rows, $key] = gh203Kinds()[\'first\']; gh203At($rows, (new Collection($rows))->whereNotBetween($key, [2, 3]))', function () {
    [$rows, $key] = gh203Kinds()['first'];

    return gh203At($rows, (new Collection($rows))->whereNotBetween($key, [2, 3]));
});
probe('firstWhere-first', '[$rows, $key] = gh203Kinds()[\'first\']; (new Collection($rows))->firstWhere($key, 1)', function () {
    [$rows, $key] = gh203Kinds()['first'];

    return (new Collection($rows))->firstWhere($key, 1);
});
probe('sum-first', '[$rows, $key] = gh203Kinds()[\'first\']; (new Collection($rows))->sum($key)', function () {
    [$rows, $key] = gh203Kinds()['first'];

    return (new Collection($rows))->sum($key);
});
probe('max-first', '[$rows, $key] = gh203Kinds()[\'first\']; (new Collection($rows))->max($key)', function () {
    [$rows, $key] = gh203Kinds()['first'];

    return (new Collection($rows))->max($key);
});
probe('min-first', '[$rows, $key] = gh203Kinds()[\'first\']; (new Collection($rows))->min($key)', function () {
    [$rows, $key] = gh203Kinds()['first'];

    return (new Collection($rows))->min($key);
});
probe('median-first', '[$rows, $key] = gh203Kinds()[\'first\']; (new Collection($rows))->median($key)', function () {
    [$rows, $key] = gh203Kinds()['first'];

    return (new Collection($rows))->median($key);
});
probe('mode-first', '[$rows, $key] = gh203Kinds()[\'first\']; (new Collection($rows))->mode($key)', function () {
    [$rows, $key] = gh203Kinds()['first'];

    return (new Collection($rows))->mode($key);
});
probe('implode-first', '[$rows, $key] = gh203Kinds()[\'first\']; (new Collection($rows))->implode($key, \',\')', function () {
    [$rows, $key] = gh203Kinds()['first'];

    return (new Collection($rows))->implode($key, ',');
});
probe('partition-first', '[$rows, $key] = gh203Kinds()[\'first\']; array_map(fn ($part) => gh203At($rows, $part), (new Collection($rows))->partition($key, 1)->all())', function () {
    [$rows, $key] = gh203Kinds()['first'];

    return array_map(fn ($part) => gh203At($rows, $part), (new Collection($rows))->partition($key, 1)->all());
});
probe('every-first', '[$rows, $key] = gh203Kinds()[\'first\']; (new Collection($rows))->every($key)', function () {
    [$rows, $key] = gh203Kinds()['first'];

    return (new Collection($rows))->every($key);
});
probe('every-first-falsy', '$rows = [[\'a\' => [[\'b\' => 3], [\'b\' => 1]], \'id\' => 0], [\'a\' => [[\'b\' => 0], [\'b\' => 1]], \'id\' => 1]]; collect($rows)->every(\'a.{first}.b\')', function () {
    $rows = [['a' => [['b' => 3], ['b' => 1]], 'id' => 0], ['a' => [['b' => 0], ['b' => 1]], 'id' => 1]];

    return collect($rows)->every('a.{first}.b');
});

probe('unique-nested-wildcard', '$rows = [[\'t\' => [[\'tags\' => [\'a\', \'b\']]]], [\'t\' => [[\'tags\' => [\'a\']], [\'tags\' => [\'b\']]]], [\'t\' => [[\'tags\' => [\'c\']]]]]; gh203At($rows, collect($rows)->unique(\'t.*.tags.*\'))', function () {
    $rows = [['t' => [['tags' => ['a', 'b']]]], ['t' => [['tags' => ['a']], ['tags' => ['b']]]], ['t' => [['tags' => ['c']]]]];

    return gh203At($rows, collect($rows)->unique('t.*.tags.*'));
});
probe('groupBy-wildcard-tags', 'pairs(collect([[\'t\' => [\'a\', \'b\'], \'id\' => 0], [\'t\' => [\'b\'], \'id\' => 1], [\'t\' => [], \'id\' => 2]])->groupBy(\'t.*\')->map->pluck(\'id\')->all())', fn () => pairs(collect([['t' => ['a', 'b'], 'id' => 0], ['t' => ['b'], 'id' => 1], ['t' => [], 'id' => 2]])->groupBy('t.*')->map->pluck('id')->all()));
probe('value-first', '[$rows, $key] = gh203Kinds()[\'first\']; (new Collection($rows))->value($key)', function () {
    [$rows, $key] = gh203Kinds()['first'];

    return (new Collection($rows))->value($key);
});
probe('value-first-default', '[$rows, $key] = gh203Kinds()[\'first\']; (new Collection($rows))->value($key, \'none\')', function () {
    [$rows, $key] = gh203Kinds()['first'];

    return (new Collection($rows))->value($key, 'none');
});
probe('value-escaped-wildcard', 'collect([[\'id\' => 0], [\'*\' => 5]])->value(\'\\*\', \'none\')', fn () => collect([['id' => 0], ['*' => 5]])->value('\*', 'none'));
probe('value-real-wildcard-key', 'collect([[\'id\' => 0], [\'*\' => 5]])->value(\'*\', \'none\')', fn () => collect([['id' => 0], ['*' => 5]])->value('*', 'none'));

probe('unique-number-and-object', '$rows = [[\'v\' => 1], [\'v\' => (object) [\'n\' => 1]]]; gh203WithNotices(fn () => gh203At($rows, collect($rows)->unique(\'v\')))', function () {
    $rows = [['v' => 1], ['v' => (object) ['n' => 1]]];

    return gh203WithNotices(fn () => gh203At($rows, collect($rows)->unique('v')));
});
probe('chunkBy-number-and-object', '$rows = [[\'v\' => 1], [\'v\' => (object) [\'n\' => 1]]]; gh203WithNotices(fn () => collect($rows)->chunkBy(\'v\')->map->count()->all())', function () {
    $rows = [['v' => 1], ['v' => (object) ['n' => 1]]];

    return gh203WithNotices(fn () => collect($rows)->chunkBy('v')->map->count()->all());
});
probe('contains-number-in-objects', 'gh203WithNotices(fn () => collect([(object) [\'n\' => 1]])->contains(1))', fn () => gh203WithNotices(fn () => collect([(object) ['n' => 1]])->contains(1)));
probe('whereIn-number-object', '$rows = [[\'v\' => 1], [\'v\' => (object) [\'n\' => 1]]]; gh203WithNotices(fn () => gh203At($rows, collect($rows)->whereIn(\'v\', [1])))', function () {
    $rows = [['v' => 1], ['v' => (object) ['n' => 1]]];

    return gh203WithNotices(fn () => gh203At($rows, collect($rows)->whereIn('v', [1])));
});
probe('where-number-object', '$rows = [[\'v\' => 1], [\'v\' => (object) [\'n\' => 1]]]; gh203WithNotices(fn () => gh203At($rows, collect($rows)->where(\'v\', 1)))', function () {
    $rows = [['v' => 1], ['v' => (object) ['n' => 1]]];

    return gh203WithNotices(fn () => gh203At($rows, collect($rows)->where('v', 1)));
});
probe('where-overriding-valueRetriever', '(new Gh196UpperCasingCollection([[\'a\' => \'x\'], [\'a\' => \'X\']]))->where(\'a\', \'x\')->all()', fn () => (new Gh196UpperCasingCollection([['a' => 'x'], ['a' => 'X']]))->where('a', 'x')->all());
probe('handleError-notice', '(new HandleExceptions)->handleError(E_NOTICE, \'Object of class X could not be converted to int\')', fn () => (new HandleExceptions)->handleError(E_NOTICE, 'Object of class X could not be converted to int'));
probe('value-null-property', 'collect([new Gh203Item(null, 1)])->value(\'a\', \'def\')', fn () => collect([new Gh203Item(null, 1)])->value('a', 'def'));
probe('value-null-item', 'collect([[\'a\' => null]])->value(\'a\', \'def\')', fn () => collect([['a' => null]])->value('a', 'def'));
probe('value-missing-key', 'collect([[\'b\' => 1]])->value(\'a\', \'def\')', fn () => collect([['b' => 1]])->value('a', 'def'));
probe('value-first-reads-missing', 'collect([[\'p\' => (object) [\'x\' => null, \'{first}\' => \'spelled\']]])->value(\'p.{first}\', \'def\')', fn () => collect([['p' => (object) ['x' => null, '{first}' => 'spelled']]])->value('p.{first}', 'def'));
probe('pluck-first-keyed-rows', 'collect([[\'g\' => new Gh203KeyedRows([[\'id\' => 9, \'n\' => \'a\'], [\'id\' => 3, \'n\' => \'b\']])]])->pluck(\'g.{first}.n\')->all()', fn () => collect([['g' => new Gh203KeyedRows([['id' => 9, 'n' => 'a'], ['id' => 3, 'n' => 'b']])]])->pluck('g.{first}.n')->all());
probe('pluck-last-keyed-rows', 'collect([[\'g\' => new Gh203KeyedRows([[\'id\' => 9, \'n\' => \'a\'], [\'id\' => 3, \'n\' => \'b\']])]])->pluck(\'g.{last}.n\')->all()', fn () => collect([['g' => new Gh203KeyedRows([['id' => 9, 'n' => 'a'], ['id' => 3, 'n' => 'b']])]])->pluck('g.{last}.n')->all());
probe('pluck-wildcard-keyed-rows', 'collect([[\'g\' => new Gh203KeyedRows([[\'id\' => 9, \'n\' => \'a\'], [\'id\' => 3, \'n\' => \'b\']])]])->pluck(\'g.*.n\')->all()', fn () => collect([['g' => new Gh203KeyedRows([['id' => 9, 'n' => 'a'], ['id' => 3, 'n' => 'b']])]])->pluck('g.*.n')->all());
probe('pluck-first-models', 'collect([[\'g\' => new Gh203Models([9 => [\'n\' => \'a\'], 3 => [\'n\' => \'b\']])]])->pluck(\'g.{first}.n\')->all()', fn () => collect([['g' => new Gh203Models([9 => ['n' => 'a'], 3 => ['n' => 'b']])]])->pluck('g.{first}.n')->all());
probe('pluck-last-models', 'collect([[\'g\' => new Gh203Models([9 => [\'n\' => \'a\'], 3 => [\'n\' => \'b\']])]])->pluck(\'g.{last}.n\')->all()', fn () => collect([['g' => new Gh203Models([9 => ['n' => 'a'], 3 => ['n' => 'b']])]])->pluck('g.{last}.n')->all());
probe('pluck-wildcard-models', 'collect([[\'g\' => new Gh203Models([9 => [\'n\' => \'a\'], 3 => [\'n\' => \'b\']])]])->pluck(\'g.*.n\')->all()', fn () => collect([['g' => new Gh203Models([9 => ['n' => 'a'], 3 => ['n' => 'b']])]])->pluck('g.*.n')->all());
probe('pluck-first-published', 'collect([[\'g\' => new Gh203Published([\'x\' => [\'n\' => \'a\', \'live\' => false], \'y\' => [\'n\' => \'b\', \'live\' => true], \'z\' => [\'n\' => \'c\', \'live\' => true]])]])->pluck(\'g.{first}.n\')->all()', fn () => collect([['g' => new Gh203Published(['x' => ['n' => 'a', 'live' => false], 'y' => ['n' => 'b', 'live' => true], 'z' => ['n' => 'c', 'live' => true]])]])->pluck('g.{first}.n')->all());
probe('pluck-last-published', 'collect([[\'g\' => new Gh203Published([\'x\' => [\'n\' => \'a\', \'live\' => false], \'y\' => [\'n\' => \'b\', \'live\' => true], \'z\' => [\'n\' => \'c\', \'live\' => true]])]])->pluck(\'g.{last}.n\')->all()', fn () => collect([['g' => new Gh203Published(['x' => ['n' => 'a', 'live' => false], 'y' => ['n' => 'b', 'live' => true], 'z' => ['n' => 'c', 'live' => true]])]])->pluck('g.{last}.n')->all());
probe('pluck-wildcard-published', 'collect([[\'g\' => new Gh203Published([\'x\' => [\'n\' => \'a\', \'live\' => false], \'y\' => [\'n\' => \'b\', \'live\' => true], \'z\' => [\'n\' => \'c\', \'live\' => true]])]])->pluck(\'g.*.n\')->all()', fn () => collect([['g' => new Gh203Published(['x' => ['n' => 'a', 'live' => false], 'y' => ['n' => 'b', 'live' => true], 'z' => ['n' => 'c', 'live' => true]])]])->pluck('g.*.n')->all());
probe('pluck-first-published-unordered', 'collect([[\'g\' => new Gh203Published([9 => [\'n\' => \'a\', \'live\' => false], 7 => [\'n\' => \'b\', \'live\' => true], 3 => [\'n\' => \'c\', \'live\' => true]])]])->pluck(\'g.{first}.n\')->all()', fn () => collect([['g' => new Gh203Published([9 => ['n' => 'a', 'live' => false], 7 => ['n' => 'b', 'live' => true], 3 => ['n' => 'c', 'live' => true]])]])->pluck('g.{first}.n')->all());
probe('pluck-last-published-unordered', 'collect([[\'g\' => new Gh203Published([9 => [\'n\' => \'a\', \'live\' => false], 7 => [\'n\' => \'b\', \'live\' => true], 3 => [\'n\' => \'c\', \'live\' => true]])]])->pluck(\'g.{last}.n\')->all()', fn () => collect([['g' => new Gh203Published([9 => ['n' => 'a', 'live' => false], 7 => ['n' => 'b', 'live' => true], 3 => ['n' => 'c', 'live' => true]])]])->pluck('g.{last}.n')->all());
probe('pluck-wildcard-published-unordered', 'collect([[\'g\' => new Gh203Published([9 => [\'n\' => \'a\', \'live\' => false], 7 => [\'n\' => \'b\', \'live\' => true], 3 => [\'n\' => \'c\', \'live\' => true]])]])->pluck(\'g.*.n\')->all()', fn () => collect([['g' => new Gh203Published([9 => ['n' => 'a', 'live' => false], 7 => ['n' => 'b', 'live' => true], 3 => ['n' => 'c', 'live' => true]])]])->pluck('g.*.n')->all());
probe('pluck-first-upper-cased', 'collect([[\'g\' => new Gh203UpperCased([9 => [\'n\' => \'a\'], 7 => [\'n\' => \'b\'], 3 => [\'n\' => \'c\']])]])->pluck(\'g.{first}.n\')->all()', fn () => collect([['g' => new Gh203UpperCased([9 => ['n' => 'a'], 7 => ['n' => 'b'], 3 => ['n' => 'c']])]])->pluck('g.{first}.n')->all());
probe('pluck-last-upper-cased', 'collect([[\'g\' => new Gh203UpperCased([9 => [\'n\' => \'a\'], 7 => [\'n\' => \'b\'], 3 => [\'n\' => \'c\']])]])->pluck(\'g.{last}.n\')->all()', fn () => collect([['g' => new Gh203UpperCased([9 => ['n' => 'a'], 7 => ['n' => 'b'], 3 => ['n' => 'c']])]])->pluck('g.{last}.n')->all());
probe('pluck-wildcard-upper-cased', 'collect([[\'g\' => new Gh203UpperCased([9 => [\'n\' => \'a\'], 7 => [\'n\' => \'b\'], 3 => [\'n\' => \'c\']])]])->pluck(\'g.*.n\')->all()', fn () => collect([['g' => new Gh203UpperCased([9 => ['n' => 'a'], 7 => ['n' => 'b'], 3 => ['n' => 'c']])]])->pluck('g.*.n')->all());
probe('pluck-first-key-sorted', 'collect([[\'g\' => new Gh203KeySorted([\'z\' => [\'n\' => \'a\'], \'x\' => [\'n\' => \'b\'], \'y\' => [\'n\' => \'c\']])]])->pluck(\'g.{first}.n\')->all()', fn () => collect([['g' => new Gh203KeySorted(['z' => ['n' => 'a'], 'x' => ['n' => 'b'], 'y' => ['n' => 'c']])]])->pluck('g.{first}.n')->all());
probe('pluck-last-key-sorted', 'collect([[\'g\' => new Gh203KeySorted([\'z\' => [\'n\' => \'a\'], \'x\' => [\'n\' => \'b\'], \'y\' => [\'n\' => \'c\']])]])->pluck(\'g.{last}.n\')->all()', fn () => collect([['g' => new Gh203KeySorted(['z' => ['n' => 'a'], 'x' => ['n' => 'b'], 'y' => ['n' => 'c']])]])->pluck('g.{last}.n')->all());
probe('pluck-wildcard-key-sorted', 'collect([[\'g\' => new Gh203KeySorted([\'z\' => [\'n\' => \'a\'], \'x\' => [\'n\' => \'b\'], \'y\' => [\'n\' => \'c\']])]])->pluck(\'g.*.n\')->all()', fn () => collect([['g' => new Gh203KeySorted(['z' => ['n' => 'a'], 'x' => ['n' => 'b'], 'y' => ['n' => 'c']])]])->pluck('g.*.n')->all());

probe('pluck-first-upper-cased-mixed', 'collect([[\'g\' => new Gh203UpperCased([\'x\' => [\'n\' => \'a\'], 9 => [\'n\' => \'b\'], 3 => [\'n\' => \'c\']])]])->pluck(\'g.{first}.n\')->all()', fn () => collect([['g' => new Gh203UpperCased(['x' => ['n' => 'a'], 9 => ['n' => 'b'], 3 => ['n' => 'c']])]])->pluck('g.{first}.n')->all());
probe('pluck-last-upper-cased-mixed', 'collect([[\'g\' => new Gh203UpperCased([\'x\' => [\'n\' => \'a\'], 9 => [\'n\' => \'b\'], 3 => [\'n\' => \'c\']])]])->pluck(\'g.{last}.n\')->all()', fn () => collect([['g' => new Gh203UpperCased(['x' => ['n' => 'a'], 9 => ['n' => 'b'], 3 => ['n' => 'c']])]])->pluck('g.{last}.n')->all());
probe('pluck-wildcard-upper-cased-mixed', 'collect([[\'g\' => new Gh203UpperCased([\'x\' => [\'n\' => \'a\'], 9 => [\'n\' => \'b\'], 3 => [\'n\' => \'c\']])]])->pluck(\'g.*.n\')->all()', fn () => collect([['g' => new Gh203UpperCased(['x' => ['n' => 'a'], 9 => ['n' => 'b'], 3 => ['n' => 'c']])]])->pluck('g.*.n')->all());
probe('pluck-first-key-sorted-large', 'collect([[\'g\' => new Gh203KeySorted([30000000000 => [\'n\' => \'a\'], 10000000000 => [\'n\' => \'b\'], 20000000000 => [\'n\' => \'c\']])]])->pluck(\'g.{first}.n\')->all()', fn () => collect([['g' => new Gh203KeySorted([30000000000 => ['n' => 'a'], 10000000000 => ['n' => 'b'], 20000000000 => ['n' => 'c']])]])->pluck('g.{first}.n')->all());
probe('pluck-last-key-sorted-large', 'collect([[\'g\' => new Gh203KeySorted([30000000000 => [\'n\' => \'a\'], 10000000000 => [\'n\' => \'b\'], 20000000000 => [\'n\' => \'c\']])]])->pluck(\'g.{last}.n\')->all()', fn () => collect([['g' => new Gh203KeySorted([30000000000 => ['n' => 'a'], 10000000000 => ['n' => 'b'], 20000000000 => ['n' => 'c']])]])->pluck('g.{last}.n')->all());
probe('pluck-wildcard-key-sorted-large', 'collect([[\'g\' => new Gh203KeySorted([30000000000 => [\'n\' => \'a\'], 10000000000 => [\'n\' => \'b\'], 20000000000 => [\'n\' => \'c\']])]])->pluck(\'g.*.n\')->all()', fn () => collect([['g' => new Gh203KeySorted([30000000000 => ['n' => 'a'], 10000000000 => ['n' => 'b'], 20000000000 => ['n' => 'c']])]])->pluck('g.*.n')->all());
probe('pluck-first-key-sorted-integers', 'collect([[\'g\' => new Gh203KeySorted([9 => [\'n\' => \'a\'], 3 => [\'n\' => \'b\']])]])->pluck(\'g.{first}.n\')->all()', fn () => collect([['g' => new Gh203KeySorted([9 => ['n' => 'a'], 3 => ['n' => 'b']])]])->pluck('g.{first}.n')->all());
probe('pluck-last-key-sorted-integers', 'collect([[\'g\' => new Gh203KeySorted([9 => [\'n\' => \'a\'], 3 => [\'n\' => \'b\']])]])->pluck(\'g.{last}.n\')->all()', fn () => collect([['g' => new Gh203KeySorted([9 => ['n' => 'a'], 3 => ['n' => 'b']])]])->pluck('g.{last}.n')->all());
probe('pluck-wildcard-key-sorted-integers', 'collect([[\'g\' => new Gh203KeySorted([9 => [\'n\' => \'a\'], 3 => [\'n\' => \'b\']])]])->pluck(\'g.*.n\')->all()', fn () => collect([['g' => new Gh203KeySorted([9 => ['n' => 'a'], 3 => ['n' => 'b']])]])->pluck('g.*.n')->all());
probe('pluck-published-hidden-key', 'collect([[\'g\' => new Gh203Published([\'x\' => [\'n\' => \'a\', \'live\' => false], \'y\' => [\'n\' => \'b\', \'live\' => true]])]])->pluck(\'g.x.n\')->all()', fn () => collect([['g' => new Gh203Published(['x' => ['n' => 'a', 'live' => false], 'y' => ['n' => 'b', 'live' => true]])]])->pluck('g.x.n')->all());
probe('where-published-hidden-key', 'collect([[\'g\' => new Gh203Published([\'x\' => [\'n\' => \'a\', \'live\' => false], \'y\' => [\'n\' => \'b\', \'live\' => true]])]])->where(\'g.x.n\', \'a\')->count()', fn () => collect([['g' => new Gh203Published(['x' => ['n' => 'a', 'live' => false], 'y' => ['n' => 'b', 'live' => true]])]])->where('g.x.n', 'a')->count());
probe('value-published-hidden-key', 'collect([[\'g\' => new Gh203Published([\'x\' => [\'n\' => \'a\', \'live\' => false], \'y\' => [\'n\' => \'b\', \'live\' => true]])]])->value(\'g.x.n\', \'def\')', fn () => collect([['g' => new Gh203Published(['x' => ['n' => 'a', 'live' => false], 'y' => ['n' => 'b', 'live' => true]])]])->value('g.x.n', 'def'));
probe('value-leading-first', 'collect([[\'a\' => 1]])->value(\'{first}\', \'def\')', fn () => collect([['a' => 1]])->value('{first}', 'def'));
probe('value-leading-last', 'collect([[\'a\' => 1]])->value(\'{last}\', \'def\')', fn () => collect([['a' => 1]])->value('{last}', 'def'));
probe('value-leading-first-nested', 'collect([[\'a\' => 1]])->value(\'{first}.a\', \'def\')', fn () => collect([['a' => 1]])->value('{first}.a', 'def'));
probe('value-leading-first-empty', 'collect([])->value(\'{first}\', \'def\')', fn () => collect([])->value('{first}', 'def'));
probe('value-empty-array-path', 'collect([[\'a\' => 1]])->value([], \'def\')', fn () => collect([['a' => 1]])->value([], 'def'));
probe('pluck-first-key-sorted-index-limit', 'collect([[\'g\' => new Gh203KeySorted([10000000000 => [\'n\' => \'a\'], 4294967294 => [\'n\' => \'b\']])]])->pluck(\'g.{first}.n\')->all()', fn () => collect([['g' => new Gh203KeySorted([10000000000 => ['n' => 'a'], 4294967294 => ['n' => 'b']])]])->pluck('g.{first}.n')->all());
probe('pluck-last-key-sorted-index-limit', 'collect([[\'g\' => new Gh203KeySorted([10000000000 => [\'n\' => \'a\'], 4294967294 => [\'n\' => \'b\']])]])->pluck(\'g.{last}.n\')->all()', fn () => collect([['g' => new Gh203KeySorted([10000000000 => ['n' => 'a'], 4294967294 => ['n' => 'b']])]])->pluck('g.{last}.n')->all());
probe('pluck-wildcard-key-sorted-index-limit', 'collect([[\'g\' => new Gh203KeySorted([10000000000 => [\'n\' => \'a\'], 4294967294 => [\'n\' => \'b\']])]])->pluck(\'g.*.n\')->all()', fn () => collect([['g' => new Gh203KeySorted([10000000000 => ['n' => 'a'], 4294967294 => ['n' => 'b']])]])->pluck('g.*.n')->all());
probe('pluck-first-key-sorted-past-index-limit', 'collect([[\'g\' => new Gh203KeySorted([10000000000 => [\'n\' => \'a\'], 4294967295 => [\'n\' => \'b\']])]])->pluck(\'g.{first}.n\')->all()', fn () => collect([['g' => new Gh203KeySorted([10000000000 => ['n' => 'a'], 4294967295 => ['n' => 'b']])]])->pluck('g.{first}.n')->all());
probe('pluck-last-key-sorted-past-index-limit', 'collect([[\'g\' => new Gh203KeySorted([10000000000 => [\'n\' => \'a\'], 4294967295 => [\'n\' => \'b\']])]])->pluck(\'g.{last}.n\')->all()', fn () => collect([['g' => new Gh203KeySorted([10000000000 => ['n' => 'a'], 4294967295 => ['n' => 'b']])]])->pluck('g.{last}.n')->all());
probe('pluck-wildcard-key-sorted-past-index-limit', 'collect([[\'g\' => new Gh203KeySorted([10000000000 => [\'n\' => \'a\'], 4294967295 => [\'n\' => \'b\']])]])->pluck(\'g.*.n\')->all()', fn () => collect([['g' => new Gh203KeySorted([10000000000 => ['n' => 'a'], 4294967295 => ['n' => 'b']])]])->pluck('g.*.n')->all());
probe('pluck-first-key-sorted-decimal', 'collect([[\'g\' => new Gh203KeySorted([\'1.5\' => [\'n\' => \'a\'], \'0.5\' => [\'n\' => \'b\'], \'2.5\' => [\'n\' => \'c\']])]])->pluck(\'g.{first}.n\')->all()', fn () => collect([['g' => new Gh203KeySorted(['1.5' => ['n' => 'a'], '0.5' => ['n' => 'b'], '2.5' => ['n' => 'c']])]])->pluck('g.{first}.n')->all());
probe('pluck-last-key-sorted-decimal', 'collect([[\'g\' => new Gh203KeySorted([\'1.5\' => [\'n\' => \'a\'], \'0.5\' => [\'n\' => \'b\'], \'2.5\' => [\'n\' => \'c\']])]])->pluck(\'g.{last}.n\')->all()', fn () => collect([['g' => new Gh203KeySorted(['1.5' => ['n' => 'a'], '0.5' => ['n' => 'b'], '2.5' => ['n' => 'c']])]])->pluck('g.{last}.n')->all());
probe('pluck-wildcard-key-sorted-decimal', 'collect([[\'g\' => new Gh203KeySorted([\'1.5\' => [\'n\' => \'a\'], \'0.5\' => [\'n\' => \'b\'], \'2.5\' => [\'n\' => \'c\']])]])->pluck(\'g.*.n\')->all()', fn () => collect([['g' => new Gh203KeySorted(['1.5' => ['n' => 'a'], '0.5' => ['n' => 'b'], '2.5' => ['n' => 'c']])]])->pluck('g.*.n')->all());

emit();
