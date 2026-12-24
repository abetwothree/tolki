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
        function () use ($levels) {
            $list = [];

            for ($level = 2; $level < $levels; $level++) {
                $list = [$list];
            }

            $json = (new Collection([$list]))->toJson();

            return is_string($json) ? strlen($json) : $json;
        },
    );
}

emit();
