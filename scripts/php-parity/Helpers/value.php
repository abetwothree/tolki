<?php

/**
 * Ground truth for CollectionsHelpers.php::value.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

probe('value-closure', "value(fn () => 'foo')", fn () => value(fn () => 'foo'));
probe('value-scalar', "value('foo')", fn () => value('foo'));
probe('value-null', 'value(null)', fn () => value(null));
probe('value-closure-args', "value(fn (\$a, \$b) => \$a.\$b, 'x', 'y')", fn () => value(fn ($a, $b) => $a . $b, 'x', 'y'));
probe('value-string-callable-not-called', "value('strlen')", fn () => value('strlen'));
probe(
    'value-invokable-object-not-called',
    'get_class(value(new SupportTestInvokable))',
    fn () => get_class(value(new SupportTestInvokable)),
);

emit();
