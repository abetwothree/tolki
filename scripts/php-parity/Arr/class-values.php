<?php

/**
 * Ground truth for a class name passed to Arr as a key, a count, a sort or text.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Arr;

probe('get-class-key', 'Arr::get(gh196Rows(), Gh196Panel::class)', fn () => Arr::get(gh196Rows(), Gh196Panel::class));
probe('get-class-key-default', 'Arr::get(gh196Rows(), Gh196Panel::class, \'default\')', fn () => Arr::get(gh196Rows(), Gh196Panel::class, 'default'));
probe('has-class-key', 'Arr::has(gh196Rows(), Gh196Panel::class)', fn () => Arr::has(gh196Rows(), Gh196Panel::class));
probe('pluck-class-key', 'Arr::pluck(gh196Rows(), Gh196Panel::class)', fn () => Arr::pluck(gh196Rows(), Gh196Panel::class));
probe('keyBy-class-key', 'Arr::keyBy(gh196Rows(), Gh196Panel::class)', fn () => Arr::keyBy(gh196Rows(), Gh196Panel::class));
probe('random-class-count', 'Arr::random(gh196Rows(), Gh196Panel::class)', fn () => Arr::random(gh196Rows(), Gh196Panel::class));
probe('sort-class-key', 'Arr::sort(gh196Rows(), Gh196Panel::class)', fn () => Arr::sort(gh196Rows(), Gh196Panel::class));
probe('sort-class-key-list', 'Arr::sort([[\'a\' => 1], [\'a\' => 2]], [[Gh196Panel::class, \'desc\']])', fn () => Arr::sort([['a' => 1], ['a' => 2]], [[Gh196Panel::class, 'desc']]));
probe('sortDesc-class-key', 'Arr::sortDesc([[\'a\' => 1], [\'a\' => 2]], Gh196Panel::class)', fn () => Arr::sortDesc([['a' => 1], ['a' => 2]], Gh196Panel::class));
probe('add-class-key-twice', 'Arr::add(Arr::add([], Gh196Panel::class, 1), Gh196Panel::class, 2)', fn () => Arr::add(Arr::add([], Gh196Panel::class, 1), Gh196Panel::class, 2));
probe('push-class-key-twice', '$a = []; Arr::push($a, Gh196Panel::class, \'a\'); Arr::push($a, Gh196Panel::class, \'b\'); $a', function () {
    $a = [];
    Arr::push($a, Gh196Panel::class, 'a');
    Arr::push($a, Gh196Panel::class, 'b');
    return $a;
});
probe('push-class-key-over-scalar', '$a = [Gh196Panel::class => 1]; Arr::push($a, Gh196Panel::class, \'a\')', function () {
    $a = [Gh196Panel::class => 1];
    return Arr::push($a, Gh196Panel::class, 'a');
});
probe('set-class-key', '$a = []; Arr::set($a, Gh196Panel::class, 1); $a', function () {
    $a = [];
    Arr::set($a, Gh196Panel::class, 1);
    return $a;
});
probe('except-class-key-held', 'Arr::except([Gh196Panel::class => 1, \'a\' => 2], Gh196Panel::class)', fn () => Arr::except([Gh196Panel::class => 1, 'a' => 2], Gh196Panel::class));
probe('forget-class-key-held', '$a = [Gh196Panel::class => 1, \'a\' => 2]; Arr::forget($a, Gh196Panel::class); $a', function () {
    $a = [Gh196Panel::class => 1, 'a' => 2];
    Arr::forget($a, Gh196Panel::class);
    return $a;
});
probe('select-class-key-held', 'Arr::select([[Gh196Panel::class => 1, \'a\' => 2]], Gh196Panel::class)', fn () => Arr::select([[Gh196Panel::class => 1, 'a' => 2]], Gh196Panel::class));
probe('only-class-key-held', 'Arr::only([Gh196Panel::class => 1, \'a\' => 2], Gh196Panel::class)', fn () => Arr::only([Gh196Panel::class => 1, 'a' => 2], Gh196Panel::class));
probe('join-class-items', 'Arr::join([Gh196Panel::class, Gh196Panel::class], \',\')', fn () => Arr::join([Gh196Panel::class, Gh196Panel::class], ','));
probe('join-class-glue', 'Arr::join([\'a\', \'b\'], Gh196Panel::class)', fn () => Arr::join(['a', 'b'], Gh196Panel::class));
probe('prepend-class-key', 'Arr::prepend([\'a\' => 2], 1, Gh196Panel::class)', fn () => Arr::prepend(['a' => 2], 1, Gh196Panel::class));
probe('prependKeysWith-class-prefix', 'Arr::prependKeysWith([\'a\' => 2], Gh196Panel::class)', fn () => Arr::prependKeysWith(['a' => 2], Gh196Panel::class));
probe('dot-class-prefix', 'Arr::dot([\'a\' => 2], Gh196Panel::class)', fn () => Arr::dot(['a' => 2], Gh196Panel::class));
probe('keyBy-class-value', 'Arr::keyBy([[\'c\' => Gh196Panel::class, \'a\' => 1]], \'c\')', fn () => Arr::keyBy([['c' => Gh196Panel::class, 'a' => 1]], 'c'));
probe('pluck-class-value-as-key', 'Arr::pluck([[\'c\' => Gh196Panel::class, \'a\' => 1]], \'a\', \'c\')', fn () => Arr::pluck([['c' => Gh196Panel::class, 'a' => 1]], 'a', 'c'));
probe('toCssClasses-class-item', 'Arr::toCssClasses([Gh196Panel::class])', fn () => Arr::toCssClasses([Gh196Panel::class]));
probe('toCssStyles-class-item', 'Arr::toCssStyles([Gh196Panel::class])', fn () => Arr::toCssStyles([Gh196Panel::class]));
probe('except-closure-key', 'Arr::except([\'a\' => 1], fn () => \'a\')', fn () => withoutCallSite(fn () => Arr::except(['a' => 1], fn () => 'a')));
probe('where-class-callable', 'Arr::where(gh196Rows(), Gh196Panel::class)', fn () => withoutCallSite(fn () => Arr::where(gh196Rows(), Gh196Panel::class)));
probe('reject-class-callable', 'Arr::reject(gh196Rows(), Gh196Panel::class)', fn () => withoutCallSite(fn () => Arr::reject(gh196Rows(), Gh196Panel::class)));
probe('pull-class-key-held', '$a = [Gh196Panel::class => 1, \'a\' => 2]; [Arr::pull($a, Gh196Panel::class, \'default\'), $a]', function () {
    $a = [Gh196Panel::class => 1, 'a' => 2];
    return [Arr::pull($a, Gh196Panel::class, 'default'), $a];
});
probe('add-closure-key', 'Arr::add([], fn () => 1, 2)', fn () => withoutCallSite(fn () => Arr::add([], fn () => 1, 2)));
probe('get-closure-key', 'Arr::get(gh196Rows(), fn () => 1)', fn () => withoutCallSite(fn () => Arr::get(gh196Rows(), fn () => 1)));
probe('where-class-callable-empty', 'Arr::where([], Gh196Panel::class)', fn () => withoutCallSite(fn () => Arr::where([], Gh196Panel::class)));

emit();
