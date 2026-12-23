<?php

/**
 * Ground truth for how Arr's sort, sortDesc, keyBy, pluck and key writers read a key.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Arr;
use Illuminate\Support\Str;

foreach (gh203Kinds() as $slug => [$rows, $key, $needle]) {
    $kind = "gh203Kinds()['{$slug}']";

    if (! is_array($key)) {
        probe("sort-{$slug}", "array_keys(Arr::sort(\$rows, \$key)) for {$kind}", fn () => array_keys(Arr::sort($rows, $key)));
        probe("sortDesc-{$slug}", "array_keys(Arr::sortDesc(\$rows, \$key)) for {$kind}", fn () => array_keys(Arr::sortDesc($rows, $key)));
    }

    probe("sort-list-{$slug}", "array_keys(Arr::sort(\$rows, [[\$key, 'asc']])) for {$kind}", fn () => array_keys(Arr::sort($rows, [[$key, 'asc']])));
    probe("sort-list-desc-{$slug}", "array_keys(Arr::sort(\$rows, [[\$key, 'desc']])) for {$kind}", fn () => array_keys(Arr::sort($rows, [[$key, 'desc']])));
    probe("keyBy-{$slug}", "gh203At(\$rows, Arr::keyBy(\$rows, \$key)) for {$kind}", fn () => gh203At($rows, Arr::keyBy($rows, $key)));
    probe("pluck-{$slug}", "Arr::pluck(\$rows, \$key) for {$kind}", fn () => Arr::pluck($rows, $key));
}

probe('pluck-nested-wildcard', 'Arr::pluck([[\'items\' => [[\'tags\' => [\'a\', \'b\']], [\'tags\' => [\'c\']]]], [\'items\' => [[\'tags\' => [\'d\']]]]], \'items.*.tags.*\')', fn () => Arr::pluck([['items' => [['tags' => ['a', 'b']], ['tags' => ['c']]]], ['items' => [['tags' => ['d']]]]], 'items.*.tags.*'));
probe('pluck-first-as-key', 'Arr::pluck([[\'items\' => [[\'tags\' => [[\'id\' => 1], [\'id\' => 2]]]], \'k\' => [\'x\', \'y\']], [\'items\' => [[\'tags\' => [[\'id\' => 3]]]], \'k\' => [\'z\']]], \'items.*.tags.*.id\', \'k.{first}\')', fn () => Arr::pluck([['items' => [['tags' => [['id' => 1], ['id' => 2]]]], 'k' => ['x', 'y']], ['items' => [['tags' => [['id' => 3]]]], 'k' => ['z']]], 'items.*.tags.*.id', 'k.{first}'));
probe('pluck-wildcard-as-key', 'Arr::pluck([[\'a\' => 1, \'k\' => [\'x\']]], \'a\', \'k.*\')', fn () => Arr::pluck([['a' => 1, 'k' => ['x']]], 'a', 'k.*'));
probe('pluck-mixed-rows', 'Arr::pluck([[\'a\' => [\'b\' => 1]], null, 5, \'x\'], \'a.b\')', fn () => Arr::pluck([['a' => ['b' => 1]], null, 5, 'x'], 'a.b'));
probe('pluck-first-on-null', 'Arr::pluck([null], \'{first}\')', fn () => Arr::pluck([null], '{first}'));
probe('pluck-first-on-string', 'Arr::pluck([\'abc\'], \'{first}\')', fn () => Arr::pluck(['abc'], '{first}'));
probe('pluck-null-segment', 'Arr::pluck([[\'a\' => [\'b\' => 1]]], [\'a\', null, \'b\'])', fn () => Arr::pluck([['a' => ['b' => 1]]], ['a', null, 'b']));
probe('pluck-empty-inner-list', 'Arr::pluck([[\'items\' => []]], \'items.*.tags.*\')', fn () => Arr::pluck([['items' => []]], 'items.*.tags.*'));

probe('sort-scalars-empty-key', 'array_keys(Arr::sort([\'a\' => 3, \'b\' => 1, \'c\' => 2], \'\'))', fn () => array_keys(Arr::sort(['a' => 3, 'b' => 1, 'c' => 2], '')));
probe('sortDesc-scalars-empty-key', 'array_keys(Arr::sortDesc([\'a\' => 3, \'b\' => 1, \'c\' => 2], \'\'))', fn () => array_keys(Arr::sortDesc(['a' => 3, 'b' => 1, 'c' => 2], '')));
probe('sort-string-zero', 'array_keys(Arr::sort([\'a\' => 3, \'b\' => 1, \'c\' => 2], \'0\'))', fn () => array_keys(Arr::sort(['a' => 3, 'b' => 1, 'c' => 2], '0')));
probe('sort-space-key', 'array_keys(Arr::sort([\'a\' => 3, \'b\' => 1, \'c\' => 2], \' \'))', fn () => array_keys(Arr::sort(['a' => 3, 'b' => 1, 'c' => 2], ' ')));
probe('sort-false', 'array_keys(Arr::sort([\'a\' => 3, \'b\' => 1, \'c\' => 2], false))', fn () => array_keys(Arr::sort(['a' => 3, 'b' => 1, 'c' => 2], false)));
probe('sort-empty-list', 'array_keys(Arr::sort([\'a\' => 3, \'b\' => 1, \'c\' => 2], []))', fn () => array_keys(Arr::sort(['a' => 3, 'b' => 1, 'c' => 2], [])));
probe('sort-mixed-rows', 'array_keys(Arr::sort([[\'a\' => 2], null, 5, \'x\', [\'a\' => 1]], \'a\'))', fn () => array_keys(Arr::sort([['a' => 2], null, 5, 'x', ['a' => 1]], 'a')));
probe('sort-list-bare-wildcard', 'array_keys(Arr::sort([[\'a\' => [[\'b\' => 2]]], [\'a\' => [[\'b\' => 1]]]], [\'a.*.b\']))', fn () => array_keys(Arr::sort([['a' => [['b' => 2]]], ['a' => [['b' => 1]]]], ['a.*.b'])));
probe('sort-list-null-direction', 'array_keys(Arr::sort([[\'k\' => 2], [\'k\' => 10], [\'k\' => 1]], [[\'k\', null]]))', fn () => array_keys(Arr::sort([['k' => 2], ['k' => 10], ['k' => 1]], [['k', null]])));
probe('sort-list-null-answer', 'array_keys(Arr::sort([[\'k\' => 2], [\'k\' => 10], [\'k\' => 1]], [fn () => null, [\'k\', \'asc\']]))', fn () => array_keys(Arr::sort([['k' => 2], ['k' => 10], ['k' => 1]], [fn () => null, ['k', 'asc']])));
probe('sort-generator-wildcard', 'array_keys(Arr::sort([[\'a\' => (fn () => yield from [2, 1])()], [\'a\' => traversable()]], \'a.*\'))', fn () => array_keys(Arr::sort([['a' => (fn () => yield from [2, 1])()], ['a' => traversable()]], 'a.*')));

probe('keyBy-enum', '$rows = [[\'k\' => C32E_Str::B], [\'k\' => C32E_Str::A]]; gh203At($rows, Arr::keyBy($rows, \'k\'))', function () {
    $rows = [['k' => C32E_Str::B], ['k' => C32E_Str::A]];

    return gh203At($rows, Arr::keyBy($rows, 'k'));
});
probe('keyBy-bool-and-float', '$rows = [[\'k\' => true, \'id\' => 0], [\'k\' => false, \'id\' => 1], [\'k\' => 1.5, \'id\' => 2]]; withDeprecations(fn () => gh203At($rows, Arr::keyBy($rows, \'k\')))', function () {
    $rows = [['k' => true, 'id' => 0], ['k' => false, 'id' => 1], ['k' => 1.5, 'id' => 2]];

    return withDeprecations(fn () => gh203At($rows, Arr::keyBy($rows, 'k')));
});
probe('keyBy-stringable', '$rows = [[\'k\' => new StringableProbe(\'s\')]]; gh203At($rows, Arr::keyBy($rows, \'k\'))', function () {
    $rows = [['k' => new StringableProbe('s')]];

    return gh203At($rows, Arr::keyBy($rows, 'k'));
});
probe('keyBy-array-value', 'Arr::keyBy([[\'k\' => [\'x\']]], \'k\')', fn () => Arr::keyBy([['k' => ['x']]], 'k'));
probe('keyBy-object-value', 'Arr::keyBy([[\'k\' => new Gh203Item(1, 0)]], \'k\')', fn () => Arr::keyBy([['k' => new Gh203Item(1, 0)]], 'k'));
probe('keyBy-callback-array', 'Arr::keyBy([[\'k\' => \'x\']], fn () => [\'x\'])', fn () => Arr::keyBy([['k' => 'x']], fn () => ['x']));
probe('keyBy-mixed-rows', '$rows = [[\'k\' => \'held\'], null, 5, \'x\']; gh203At($rows, Arr::keyBy($rows, \'k\'))', function () {
    $rows = [['k' => 'held'], null, 5, 'x'];

    return gh203At($rows, Arr::keyBy($rows, 'k'));
});

probe('exists-array-key', 'Arr::exists([\'a\' => 1], [\'a\'])', fn () => Arr::exists(['a' => 1], ['a']));
probe('exists-object-key', 'Arr::exists([\'a\' => 1], new stdClass)', fn () => Arr::exists(['a' => 1], new stdClass));
probe('exists-closure-key', 'Arr::exists([\'a\' => 1], fn () => \'a\')', fn () => Arr::exists(['a' => 1], fn () => 'a'));
probe('add-array-key', 'Arr::add([\'a\' => 1], [\'a\'], 2)', fn () => Arr::add(['a' => 1], ['a'], 2));
probe('set-array-key', '$array = [\'a\' => 1]; Arr::set($array, [\'a\'], 2)', function () {
    $array = ['a' => 1];

    return Arr::set($array, ['a'], 2);
});
probe('push-array-key', '$array = [\'a\' => 1]; withoutCallSite(fn () => Arr::push($array, [\'a\'], 2))', function () {
    $array = ['a' => 1];

    return withoutCallSite(fn () => Arr::push($array, ['a'], 2));
});
probe('add-stringable-key', 'Arr::add([\'a\' => [\'c\' => 1]], Str::of(\'a.b\'), 2)', fn () => Arr::add(['a' => ['c' => 1]], Str::of('a.b'), 2));
probe('set-stringable-key', '$array = [\'a\' => [\'c\' => 1]]; Arr::set($array, Str::of(\'a.b\'), 2); $array', function () {
    $array = ['a' => ['c' => 1]];
    Arr::set($array, Str::of('a.b'), 2);

    return $array;
});
// eval()'d code has no strict_types, as an app file does not; call_user_func_array() keeps this file's.
probe('push-stringable-key', '$array = [\'a\' => [\'c\' => 1]]; eval(\'\\Illuminate\\Support\\Arr::push($array, \\Illuminate\\Support\\Str::of("a.b"), 2);\'); $array', function () {
    $array = ['a' => ['c' => 1]];
    eval('\Illuminate\Support\Arr::push($array, \Illuminate\Support\Str::of("a.b"), 2);');

    return $array;
});
probe('push-stringable-key-strict', '$array = [\'a\' => [\'c\' => 1]]; withoutCallSite(fn () => Arr::push($array, Str::of(\'a.b\'), 2))', function () {
    $array = ['a' => ['c' => 1]];

    return withoutCallSite(fn () => Arr::push($array, Str::of('a.b'), 2));
});
probe('add-object-key', 'Arr::add([\'a\' => [\'c\' => 1]], new D4Point(1), 2)', fn () => Arr::add(['a' => ['c' => 1]], new D4Point(1), 2));
probe('set-object-key', '$array = [\'a\' => [\'c\' => 1]]; Arr::set($array, new D4Point(1), 2)', function () {
    $array = ['a' => ['c' => 1]];

    return Arr::set($array, new D4Point(1), 2);
});
probe('push-object-key', '$array = [\'a\' => [\'c\' => 1]]; withoutCallSite(fn () => Arr::push($array, new D4Point(1), 2))', function () {
    $array = ['a' => ['c' => 1]];

    return withoutCallSite(fn () => Arr::push($array, new D4Point(1), 2));
});
probe('set-closure-key', '$array = [\'a\' => 1]; Arr::set($array, fn () => \'a\', 2)', function () {
    $array = ['a' => 1];

    return Arr::set($array, fn () => 'a', 2);
});
probe('push-closure-key', '$array = [\'a\' => 1]; withoutCallSite(fn () => Arr::push($array, fn () => \'a\', 2))', function () {
    $array = ['a' => 1];

    return withoutCallSite(fn () => Arr::push($array, fn () => 'a', 2));
});
probe('sortDesc-disjoint-arrays', 'array_keys(Arr::sortDesc([[\'k\' => [\'a\' => 1]], [\'k\' => [\'b\' => 1]]], \'k\'))', fn () => array_keys(Arr::sortDesc([['k' => ['a' => 1]], ['k' => ['b' => 1]]], 'k')));

emit();
