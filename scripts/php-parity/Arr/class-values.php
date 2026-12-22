<?php

/**
 * Ground truth for a class name passed to Arr as a key, a count or a sort.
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

emit();
