<?php

/**
 * Ground truth for the Arr methods that read a collection inside their argument.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Arr;
use Illuminate\Support\Collection;

$base = "new Collection([2 => 'c', 0 => 'a', 1 => 'b'])";
$c = fn () => new Collection(d8Base());

probe('flatten-list', "Arr::flatten([{$base}])", fn () => Arr::flatten([$c()]));
probe('flatten-direct', "Arr::flatten({$base})", fn () => Arr::flatten($c()));
probe('flatten-keyed', "Arr::flatten(['g' => {$base}])", fn () => Arr::flatten(['g' => $c()]));
probe('flatten-depth-1', "Arr::flatten([{$base}], 1)", fn () => Arr::flatten([$c()], 1));
probe('flatten-collection-in-collection', "Arr::flatten([new Collection([{$base}, 'z'])])", fn () => Arr::flatten(
    [new Collection([$c(), 'z'])],
));
probe('collapse-list', "Arr::collapse([{$base}])", fn () => Arr::collapse([$c()]));
probe(
    'collapse-direct',
    "Arr::collapse(new Collection([2 => ['c'], 0 => ['a'], 1 => ['b']]))",
    fn () => Arr::collapse(new Collection([2 => ['c'], 0 => ['a'], 1 => ['b']])),
);
probe('collapse-with-array', "Arr::collapse([{$base}, ['x' => 1]])", fn () => Arr::collapse([$c(), ['x' => 1]]));
probe('collapse-keyed', "Arr::collapse(['g' => {$base}])", fn () => Arr::collapse(['g' => $c()]));
probe('mapSpread-list', "Arr::mapSpread([{$base}], fn (...\$args) => \$args)", fn () => Arr::mapSpread(
    [$c()],
    fn (...$args) => $args,
));
probe('mapSpread-keyed', "Arr::mapSpread(['g' => {$base}], fn (...\$args) => \$args)", fn () => Arr::mapSpread(
    ['g' => $c()],
    fn (...$args) => $args,
));

foreach (['first', 'last'] as $method) {
    probe("{$method}-collection", "Arr::{$method}({$base})", fn () => Arr::$method($c()));
    probe(
        "{$method}-callback",
        "Arr::{$method}({$base}, fn (\$v) => \$v === 'a'), the keys the callback saw and the answer",
        function () use ($c, $method) {
            $keys = [];
            $answer = Arr::$method($c(), function ($v, $k) use (&$keys) {
                $keys[] = $k;

                return $v === 'a';
            });

            return ['keys' => $keys, 'answer' => $answer];
        },
    );
}

probe(
    'first-callback-later',
    "Arr::first({$base}, fn (\$v) => \$v === 'b'), the keys the callback saw and the answer",
    function () use ($c) {
        $keys = [];
        $answer = Arr::first($c(), function ($v, $k) use (&$keys) {
            $keys[] = $k;

            return $v === 'b';
        });

        return ['keys' => $keys, 'answer' => $answer];
    },
);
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

emit();
