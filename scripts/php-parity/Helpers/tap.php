<?php

/**
 * Ground truth for SupportHelpers.php::tap and HigherOrderTapProxy.php::__call.
 */

declare(strict_types=1);

use Illuminate\Support\Collection;

require __DIR__ . '/../bootstrap.php';

probe('tap-callback-mutates', 'tap($object, function ($o): void { $o->id = 2; })->id', function () {
    $object = (object) ['id' => 1];

    return tap($object, function ($object): void {
        $object->id = 2;
    })->id;
});
probe('tap-callback-returns-value-not-result', "tap(5, fn (\$v) => 'ignored')", fn () => tap(5, fn ($v) => 'ignored'));
probe('tap-proxy-forwards-and-returns-target', 'tap($collection)->all() === $collection', function () {
    $collection = new Collection();

    return tap($collection)->all() === $collection;
});
probe('tap-null-callback-proxy-sets-name', "tap(\$obj, null)->setName('x') === \$obj", function () {
    $obj = new SupportTestNamed();

    return tap($obj, null)->setName('x') === $obj;
});
probe('tap-null-callback-proxy-runs-method', "tap(\$obj, null)->setName('x'); \$obj->name", function () {
    $obj = new SupportTestNamed();
    tap($obj, null)->setName('x');

    return $obj->name;
});

emit();
