<?php

/**
 * Ground truth for how a collection writes the arrays and objects inside its items to JSON.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Collection;

// Each user has a public token, which its jsonSerialize(), toArray() or toJson() leaves out.
$cases = [
    // The rows of #212, where a PHP array is what a Map stands for.
    'array-item' => ["new Collection([['a' => 1]])", fn () => new Collection([['a' => 1]])],
    'array-in-item' => ["new Collection([['k' => ['a' => 1]]])", fn () => new Collection([['k' => ['a' => 1]]])],
    'array-in-keyed-collection' => [
        "new Collection(['k' => ['a' => 1]])",
        fn () => new Collection(['k' => ['a' => 1]]),
    ],
    'list-item' => ["new Collection([[0 => 'a', 1 => 'b']])", fn () => new Collection([[0 => 'a', 1 => 'b']])],
    'array-itself' => ["new Collection(['a' => 1])", fn () => new Collection(['a' => 1])],
    'keys-from-one-item' => ["new Collection([[1 => 'a', 2 => 'b']])", fn () => new Collection([[1 => 'a', 2 => 'b']])],
    'out-of-order-in-item' => [
        "new Collection([['k' => [2 => 'c', 0 => 'a', 1 => 'b']]])",
        fn () => new Collection([['k' => [2 => 'c', 0 => 'a', 1 => 'b']]]),
    ],
    'empty-in-item' => ["new Collection([['k' => []]])", fn () => new Collection([['k' => []]])],
    'out-of-order-item' => ["new Collection([[2 => 'c', 0 => 'a']])", fn () => new Collection([[2 => 'c', 0 => 'a']])],
    // The array that a list with a missing index stands for.
    'missing-index-in-item' => ['new Collection([[0 => 1, 2 => 3]])', fn () => new Collection([[0 => 1, 2 => 3]])],
    // The rows of #215.
    'user-item' => ['new Collection([new Gh201User(1)])', fn () => new Collection([new Gh201User(1)])],
    'user-in-collection' => [
        'new Collection([new Collection([new Gh201User(1)])])',
        fn () => new Collection([new Collection([new Gh201User(1)])]),
    ],
    'user-in-item' => [
        "new Collection([['user' => new Gh201User(1)]])",
        fn () => new Collection([['user' => new Gh201User(1)]]),
    ],
    'user-in-item-of-collection' => [
        "new Collection([new Collection([['user' => new Gh201User(1)]])])",
        fn () => new Collection([new Collection([['user' => new Gh201User(1)]])]),
    ],
    'user-three-levels-down' => [
        "new Collection([['a' => ['b' => ['user' => new Gh201User(1)]]]])",
        fn () => new Collection([['a' => ['b' => ['user' => new Gh201User(1)]]]]),
    ],
    'user-in-serialized-item' => [
        "new Collection([new Gh209JsonSerializable(['user' => new Gh201User(1)])])",
        fn () => new Collection([new Gh209JsonSerializable(['user' => new Gh201User(1)])]),
    ],
    'collection-in-item' => [
        "new Collection([['c' => new Collection(['a' => 1])]])",
        fn () => new Collection([['c' => new Collection(['a' => 1])]]),
    ],
    'user-in-serialized-in-item' => [
        "new Collection([['o' => new Gh209JsonSerializable(['user' => new Gh201User(1)])]])",
        fn () => new Collection([['o' => new Gh209JsonSerializable(['user' => new Gh201User(1)])]]),
    ],
    'user-as-serialized-in-item' => [
        "new Collection([['o' => new Gh209JsonSerializable(new Gh201User(1))]])",
        fn () => new Collection([['o' => new Gh209JsonSerializable(new Gh201User(1))]]),
    ],
    'user-in-object' => [
        'new Collection([new Gh201Holder(new Gh201User(1))])',
        fn () => new Collection([new Gh201Holder(new Gh201User(1))]),
    ],
    'user-in-object-in-item' => [
        "new Collection([['o' => new Gh201Holder(new Gh201User(1))]])",
        fn () => new Collection([['o' => new Gh201Holder(new Gh201User(1))]]),
    ],
    'user-twice-in-item' => [
        "new Collection([['a' => \$user, 'b' => \$user]]), both the same new Gh201User(1)",
        function () {
            $user = new Gh201User(1);

            return new Collection([['a' => $user, 'b' => $user]]);
        },
    ],
    // A subclass whose all() leaves out the secret.
    'public-user-in-serialized' => [
        "new Collection([new Gh209JsonSerializable(['user' => new Gh201PublicUser(['id' => 1, 'secret' => 'x'])])])",
        fn () => new Collection([
            new Gh209JsonSerializable(['user' => new Gh201PublicUser(['id' => 1, 'secret' => 'x'])]),
        ]),
    ],
    'public-user-in-object' => [
        "new Collection([new Gh201Holder(new Gh201PublicUser(['id' => 1, 'secret' => 'x']))])",
        fn () => new Collection([new Gh201Holder(new Gh201PublicUser(['id' => 1, 'secret' => 'x']))]),
    ],
    // A subclass with a jsonSerialize() of its own, and an object whose jsonSerialize() gives the object.
    'page-itself' => [
        "new Gh201Page([['user' => new Gh201User(1)]])",
        fn () => new Gh201Page([['user' => new Gh201User(1)]]),
    ],
    'page-item' => [
        "new Collection([new Gh201Page([['user' => new Gh201User(1)]])])",
        fn () => new Collection([new Gh201Page([['user' => new Gh201User(1)]])]),
    ],
    'page-in-item' => [
        "new Collection([['p' => new Gh201Page([['user' => new Gh201User(1)]])]])",
        fn () => new Collection([['p' => new Gh201Page([['user' => new Gh201User(1)]])]]),
    ],
    'self-serializable-item' => [
        'new Collection([new Gh201SelfSerializable(new Gh201User(1))])',
        fn () => new Collection([new Gh201SelfSerializable(new Gh201User(1))]),
    ],
    'self-serializable-in-item' => [
        "new Collection([['o' => new Gh201SelfSerializable(new Gh201User(1))]])",
        fn () => new Collection([['o' => new Gh201SelfSerializable(new Gh201User(1))]]),
    ],
    // Collection::jsonSerialize() asks an item, and json_encode() then asks what the item gave.
    'counting-item' => [
        'new Collection([new Gh201CountingSerializable])',
        fn () => new Collection([new Gh201CountingSerializable]),
    ],
    'counting-in-item' => [
        "new Collection([['o' => new Gh201CountingSerializable]])",
        fn () => new Collection([['o' => new Gh201CountingSerializable]]),
    ],
    // Objects with other methods, as an item and one level down.
    'serializable-and-arrayable-item' => [
        'new Collection([new C32AArrayableAndJsonSerializable])',
        fn () => new Collection([new C32AArrayableAndJsonSerializable]),
    ],
    'serializable-and-arrayable-in-item' => [
        "new Collection([['o' => new C32AArrayableAndJsonSerializable]])",
        fn () => new Collection([['o' => new C32AArrayableAndJsonSerializable]]),
    ],
    'arrayable-item' => [
        'new Collection([new Gh201ArrayableUser(1)])',
        fn () => new Collection([new Gh201ArrayableUser(1)]),
    ],
    'arrayable-in-item' => [
        "new Collection([['user' => new Gh201ArrayableUser(1)]])",
        fn () => new Collection([['user' => new Gh201ArrayableUser(1)]]),
    ],
    'jsonable-item' => [
        'new Collection([new Gh201JsonableUser(1)])',
        fn () => new Collection([new Gh201JsonableUser(1)]),
    ],
    'jsonable-in-item' => [
        "new Collection([['user' => new Gh201JsonableUser(1)]])",
        fn () => new Collection([['user' => new Gh201JsonableUser(1)]]),
    ],
    'date-in-item' => [
        "new Collection([['at' => new DateTime('@0')]])",
        fn () => new Collection([['at' => new DateTime('@0')]]),
    ],
];

foreach (['toJson', 'toPrettyJson', '__toString', 'jsonSerialize'] as $method) {
    foreach ($cases as $slug => [$collection, $make]) {
        // jsonSerialize() leaves objects in its answer, so they are named and not written.
        probe("{$method}-{$slug}", "{$collection}->{$method}()", fn () => gh201Objects($make()->$method()));
    }
}

// json_encode() stops at 512 levels, where the collection is the first.
foreach ([512, 513] as $levels) {
    probe(
        "toJson-{$levels}-levels",
        "strlen() of toJson() for a collection {$levels} lists deep, or its answer when that is no string",
        fn () => gh201NestedLength($levels, false),
    );
}

// A collection is one level, as the list it serializes to, and its jsonSerialize() none.
foreach ([512, 513] as $levels) {
    probe(
        "toJson-{$levels}-collections",
        "strlen() of toJson() for {$levels} collections, each an item of the next, or its answer when that is no string",
        fn () => gh201NestedLength($levels, true),
    );
}

probe('toJson-circular-objects', 'toJson() of two objects that hold each other', function () {
    $first = new Gh201Holder(null);
    $first->held = new Gh201Holder($first);

    return (new Collection([$first]))->toJson();
});

probe('jsonSerialize-circular-objects', 'jsonSerialize() of two objects that hold each other', function () {
    $first = new Gh201Holder(null);
    $first->held = new Gh201Holder($first);

    return (new Collection([$first]))->jsonSerialize()[0] === $first;
});

emit();
