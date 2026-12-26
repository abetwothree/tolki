<?php

/**
 * Ground truth for whether each Collection method reads a subclass through its all() or its stored items, for what
 * pull() removes when its default changes the collection, and for the value mapWithKeys() keeps of a repeated key.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Collection;

// Gh201PublicUser hides `secret` from all(), so `all` below shows what it lets out, and `values` what it holds.
$user = "new Gh201PublicUser(['id' => 1, 'secret' => 'x'])";
$u = fn () => new Gh201PublicUser(['id' => 1, 'secret' => 'x']);

// The collection itself, read.
// A bare name that a comment elsewhere quotes as a word would fail the citation guard as a label, so it gets a suffix.
$receivers = [
    'toJson' => ['->toJson()', fn () => $u()->toJson()],
    'toPrettyJson' => ['->toPrettyJson()', fn () => $u()->toPrettyJson()],
    'jsonSerialize' => ['->jsonSerialize()', fn () => $u()->jsonSerialize()],
    '__toString' => ['->__toString()', fn () => $u()->__toString()],
    'toArray' => ['->toArray()', fn () => $u()->toArray()],
    'dot-subclass' => ['->dot()', fn () => $u()->dot()],
    'combine' => ["->combine(['v'])", fn () => $u()->combine(['v'])],
    'collect' => ['->collect()', fn () => $u()->collect()],
    'toBase' => ['->toBase()', fn () => $u()->toBase()],
    'count' => ['->count()', fn () => $u()->count()],
    'flip' => ['->flip()', fn () => $u()->flip()],
    'implode' => ["->implode(',')", fn () => $u()->implode(',')],
    'merge-receiver' => ["->merge(['b' => 2])", fn () => $u()->merge(['b' => 2])],
    'concat-receiver' => ['->concat([2])', fn () => $u()->concat([2])],
];

foreach ($receivers as $label => [$call, $run]) {
    probe($label, $user . $call, fn () => gh201Shown($run()));
}

probe('json_encode', "json_encode({$user})", fn () => json_encode($u()));
probe('undot', "new Gh201PublicUser(['a.b' => 1, 'secret' => 'x'])->undot()", fn () => gh201Shown(
    (new Gh201PublicUser(['a.b' => 1, 'secret' => 'x']))->undot(),
));
probe('first', "new Gh201PublicUser(['secret' => 'x', 'id' => 1])->first()", fn () => (new Gh201PublicUser(
    ['secret' => 'x', 'id' => 1],
))->first());
probe('last-subclass', "{$user}->last()", fn () => $u()->last());
probe('make', "Collection::make({$user})", fn () => gh201Shown(Collection::make($u())));
probe('unwrap', "Collection::unwrap({$user})", fn () => gh201Shown(Collection::unwrap($u())));

$callbacks = [
    'each' => ['->each(fn () => null)', fn () => null, fn ($f) => $u()->each($f)],
    'map-subclass' => ['->map(fn ($v) => $v)', fn ($v) => $v, fn ($f) => $u()->map($f)],
    'transform' => ['->transform(fn ($v) => $v)', fn ($v) => $v, fn ($f) => $u()->transform($f)],
];

foreach ($callbacks as $label => [$call, $answer, $run]) {
    probe($label, "{$user}{$call}, its result and the arguments of each call", fn () => gh201WithCalls($answer, $run));
}

// The collection handed to a method of another one.
$operands = [
    'merge' => ["new Collection(['a' => 0])->merge", fn ($user) => (new Collection(['a' => 0]))->merge($user)],
    'mergeRecursive' => [
        "new Collection(['a' => 0])->mergeRecursive",
        fn ($user) => (new Collection(['a' => 0]))->mergeRecursive($user),
    ],
    'union' => ["new Collection(['a' => 0])->union", fn ($user) => (new Collection(['a' => 0]))->union($user)],
    'replace-subclass' => [
        "new Collection(['a' => 0])->replace",
        fn ($user) => (new Collection(['a' => 0]))->replace($user),
    ],
    'replaceRecursive' => [
        "new Collection(['a' => 0])->replaceRecursive",
        fn ($user) => (new Collection(['a' => 0]))->replaceRecursive($user),
    ],
    'concat' => ['new Collection([0])->concat', fn ($user) => (new Collection([0]))->concat($user)],
    'zip' => ['new Collection([1, 2])->zip', fn ($user) => (new Collection([1, 2]))->zip($user)],
    'crossJoin' => ['new Collection([1])->crossJoin', fn ($user) => (new Collection([1]))->crossJoin($user)],
    'diff' => ["new Collection([1, 'x'])->diff", fn ($user) => (new Collection([1, 'x']))->diff($user)],
    'diffAssoc' => [
        "new Collection(['id' => 1, 'secret' => 'x'])->diffAssoc",
        fn ($user) => (new Collection(['id' => 1, 'secret' => 'x']))->diffAssoc($user),
    ],
    'diffKeys' => [
        "new Collection(['id' => 1, 'secret' => 'x'])->diffKeys",
        fn ($user) => (new Collection(['id' => 1, 'secret' => 'x']))->diffKeys($user),
    ],
    'intersect' => ["new Collection([1, 'x'])->intersect", fn ($user) => (new Collection([1, 'x']))->intersect($user)],
    'intersectAssoc' => [
        "new Collection(['id' => 1, 'secret' => 'x'])->intersectAssoc",
        fn ($user) => (new Collection(['id' => 1, 'secret' => 'x']))->intersectAssoc($user),
    ],
    'intersectByKeys' => [
        "new Collection(['id' => 1, 'secret' => 'x'])->intersectByKeys",
        fn ($user) => (new Collection(['id' => 1, 'secret' => 'x']))->intersectByKeys($user),
    ],
    'combine-operand' => ["new Collection(['k'])->combine", fn ($user) => (new Collection(['k']))->combine($user)],
];

foreach ($operands as $label => [$call, $run]) {
    probe($label, "{$call}({$user})", fn () => gh201Shown($run($u())));
}

probe('splice', "new Collection([1, 2])->splice(0, 1, {$user}), its result and what is left", fn () => gh201Mutated(
    new Collection([1, 2]),
    fn ($c) => $c->splice(0, 1, $u()),
));

// The collection as an item of another one.
$items = [
    'toJson-item' => ["new Collection([{$user}])->toJson()", fn () => (new Collection([$u()]))->toJson()],
    'toJson-nested' => [
        "new Collection([['user' => {$user}]])->toJson()",
        fn () => (new Collection([['user' => $u()]]))->toJson(),
    ],
    'toArray-item' => ["new Collection([{$user}])->toArray()", fn () => (new Collection([$u()]))->toArray()],
    'flatten-item' => ["new Collection([{$user}])->flatten()", fn () => (new Collection([$u()]))->flatten()],
    'collapse-item' => ["new Collection([{$user}])->collapse()", fn () => (new Collection([$u()]))->collapse()],
    'collapseWithKeys-item' => [
        "new Collection([{$user}])->collapseWithKeys()",
        fn () => (new Collection([$u()]))->collapseWithKeys(),
    ],
];

foreach ($items as $label => [$call, $run]) {
    probe($label, $call, fn () => gh201Shown($run()));
}

// Gh201FirstTwo shows two items of three, and the callback gets the item's key last.
foreach (['mapSpread', 'eachSpread'] as $method) {
    probe(
        $method,
        "new Collection([new Gh201FirstTwo([1, 2, 3])])->{$method}(fn (...\$args) => null), the arguments of each call",
        fn () => gh201WithCalls(
            fn () => null,
            fn ($f) => (new Collection([new Gh201FirstTwo([1, 2, 3])]))->$method($f),
        )['calls'],
    );
}

// duplicates() maps the stored items, but reads the distinct ones through all(), so a hidden 3 counts as a duplicate.
foreach (['duplicates', 'duplicatesStrict'] as $method) {
    probe($method, "gh209Held(new Gh201FirstTwo([1, 2, 2, 3])->{$method}())", fn () => gh209Held(
        (new Gh201FirstTwo([1, 2, 2, 3]))->$method(),
    ));
}

// mapWithKeys() loops over the pairs its callback returns, so it stores the hidden one too.
probe('mapWithKeys', "new Collection([1])->mapWithKeys(fn () => {$user})", fn () => gh201Shown(
    (new Collection([1]))->mapWithKeys(fn () => $u()),
));

// A collection and a plain array that give one key: the last value stays, at the place of the first.
probe(
    'mapWithKeys-mixed-rows',
    "new Collection([new Collection([1 => 'a', 'k' => 'z']), [1 => 'b'], new Collection([1 => 'c', 0 => 'd'])])"
        . '->mapWithKeys(fn ($v) => $v)',
    fn () => gh201Shown((new Collection([
        new Collection([1 => 'a', 'k' => 'z']),
        [1 => 'b'],
        new Collection([1 => 'c', 0 => 'd']),
    ]))->mapWithKeys(fn ($v) => $v)),
);

// These end on the all() of a new collection of the subclass, so its limit of two items cuts their answer.
$three = 'new Gh201FirstTwo([1, 2, 3])';
$rows = "new Gh201FirstTwo([['v' => 1], ['v' => 2], ['v' => 3]])";
$t = fn () => new Gh201FirstTwo([1, 2, 3]);
$ends = [
    'mode-first-two' => ["{$three}->mode()", fn () => $t()->mode()],
    'mode-subclass' => [
        "new Gh201PublicUser(['id' => 1, 'b' => 1, 'secret' => 'x'])->mode()",
        fn () => (new Gh201PublicUser(['id' => 1, 'b' => 1, 'secret' => 'x']))->mode(),
    ],
    'implode-callback' => ["{$three}->implode(fn (\$v) => \$v, ',')", fn () => $t()->implode(fn ($v) => $v, ',')],
    'implode-field' => ["{$rows}->implode('v', ',')", fn () => (new Gh201FirstTwo(
        [['v' => 1], ['v' => 2], ['v' => 3]],
    ))->implode('v', ',')],
    'join-first-two' => ["{$three}->join(',', ' and ')", fn () => $t()->join(',', ' and ')],
];

foreach ($ends as $label => [$call, $run]) {
    probe($label, $call, fn () => gh201Shown($run()));
}

// The keys to keep or to drop, in a collection that hides one of them.
$keys = "new Gh201PublicUser([0 => 'id', 'secret' => 'b'])";
$k = fn () => new Gh201PublicUser([0 => 'id', 'secret' => 'b']);
$row = ['id' => 1, 'b' => 2];
$picks = [
    'only-hidden-key' => [
        "new Collection(['id' => 1, 'b' => 2])->only({$keys})",
        fn () => (new Collection($row))->only($k()),
    ],
    'except-hidden-key' => [
        "new Collection(['id' => 1, 'b' => 2])->except({$keys})",
        fn () => (new Collection($row))->except($k()),
    ],
    'select-hidden-key' => [
        "new Collection([['id' => 1, 'b' => 2]])->select({$keys})",
        fn () => (new Collection([$row]))->select($k()),
    ],
];

foreach ($picks as $label => [$call, $run]) {
    probe($label, $call, fn () => gh201Shown($run()));
}

// Integer keys out of order, with `secret` hidden among them.
$unordered = "new Gh201PublicUser([2 => 'c', 'secret' => 'x', 0 => 'a', 1 => 'b'])";
$o = fn () => new Gh201PublicUser([2 => 'c', 'secret' => 'x', 0 => 'a', 1 => 'b']);

probe('out-of-order-toJson', "{$unordered}->toJson()", fn () => $o()->toJson());
probe('out-of-order-dot', "{$unordered}->dot()", fn () => gh201Shown($o()->dot()));
probe('out-of-order-merge', "new Collection(['a' => 0])->merge({$unordered})", fn () => gh201Shown(
    (new Collection(['a' => 0]))->merge($o()),
));

// The constructor reads a collection through getArrayableItems(), and keeps the order of what an override gives.
probe('constructor-override', "new Gh201Loud(new Collection([2 => 'c', 0 => 'a']))->toJson()", fn () => (
    new Gh201Loud(new Collection([2 => 'c', 0 => 'a']))
)->toJson());
probe('constructor-override-subclass', "new Gh201Loud({$unordered})->toJson()", fn () => (
    new Gh201Loud($o())
)->toJson());

// An all() that gives a collection where PHP's functions take an array only.
probe('toJson-all-itself', "new Gh201Itself(['a' => 1])->toJson()", fn () => withoutCallSite(
    fn () => (new Gh201Itself(['a' => 1]))->toJson(),
));

// pull() asks its default first and removes the key after, so what the default has put there goes too.
$pulls = [
    'pull-default-puts-key' => [
        "\$items->pull('user.a', fn () => \$user->put('a', 2)->count())",
        fn (Collection $items, Collection $user) => $items->pull('user.a', fn () => $user->put('a', 2)->count()),
    ],
    'pull-default-puts-key-deeper' => [
        "\$items->pull('page.0.a', fn () => \$user->put('a', 2)->count())",
        fn (Collection $items, Collection $user) => $items->pull('page.0.a', fn () => $user->put('a', 2)->count()),
    ],
    'pull-default-replaces-collection' => [
        "\$items->pull('user.a', fn () => \$items->put('user', new Collection(['a' => 3, 'c' => 4]))->count())",
        fn (Collection $items) => $items->pull(
            'user.a',
            fn () => $items->put('user', new Collection(['a' => 3, 'c' => 4]))->count(),
        ),
    ],
    'pull-default-puts-own-key' => [
        "\$items->pull('a', fn () => \$items->put('a', 2)->count())",
        fn (Collection $items) => $items->pull('a', fn () => $items->put('a', 2)->count()),
    ],
    'pull-default-puts-dotted-key' => [
        "\$items->pull('user.a', fn () => \$items->put('user.a', 2)->count())",
        fn (Collection $items) => $items->pull('user.a', fn () => $items->put('user.a', 2)->count()),
    ],
];

foreach ($pulls as $label => [$call, $pull]) {
    $before = "\$user = new Collection(['b' => 1]); \$items = new Collection(['user' => \$user, 'page' => [\$user]])";

    probe($label, "{$before}; {$call}, then \$user and \$items", function () use ($pull) {
        $user = new Collection(['b' => 1]);
        $items = new Collection(['user' => $user, 'page' => [$user]]);

        return ['returned' => $pull($items, $user), 'user' => $user->all(), 'items' => $items->all()];
    });
}

emit();
