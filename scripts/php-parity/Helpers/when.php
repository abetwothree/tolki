<?php

/**
 * Ground truth for CollectionsHelpers.php::when.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

probe('when-true', "when(true, 'Hello')", fn () => when(true, 'Hello'));
probe('when-false', "when(false, 'Hello')", fn () => when(false, 'Hello'));
probe('when-strict-equal', "when(1 === 1, 'There')", fn () => when(1 === 1, 'There'));
probe('when-loose-equal', "when(1 == '1', 'There')", fn () => when(1 == '1', 'There'));
probe('when-strict-unequal', "when(1 === 2, 'There')", fn () => when(1 === 2, 'There'));
probe('when-string-one-null-callback', "when('1', fn () => null)", fn () => when('1', fn () => null));
probe('when-zero-null-callback', 'when(0, fn () => null)', fn () => when(0, fn () => null));
probe('when-array', "when([1, 2, 3, 4], 'True')", fn () => when([1, 2, 3, 4], 'True'));
probe('when-empty-array', "when([], 'True')", fn () => when([], 'True'));
probe('when-object', "when(new stdClass, fn () => 'True')", fn () => when(new stdClass, fn () => 'True'));
probe('when-false-default', "when(false, 'Hello', 'World')", fn () => when(false, 'Hello', 'World'));
probe('when-strict-unequal-default', "when(1 === 0, 'Hello', 'World')", fn () => when(1 === 0, 'Hello', 'World'));
probe('when-loose-unequal-default', "when(1 == '0', 'Hello', 'World')", fn () => when(1 == '0', 'Hello', 'World'));
probe('when-empty-string-callbacks', "when('', fn () => 'There', fn () => null)", fn () => when('', fn () => 'There', fn () => null));
probe('when-zero-callbacks', "when(0, fn () => 'There', fn () => null)", fn () => when(0, fn () => 'There', fn () => null));
probe('when-empty-array-default', "when([], 'True', 'False')", fn () => when([], 'True', 'False'));
probe('when-lazy-true', 'when(true, fn ($v) => $v, fn ($v) => ! $v)', fn () => when(true, fn ($v) => $v, fn ($v) => ! $v));
probe('when-lazy-false', 'when(false, fn ($v) => $v, fn ($v) => ! $v)', fn () => when(false, fn ($v) => $v, fn ($v) => ! $v));
probe('when-closure-condition-true', "when(fn () => true, 'Hello')", fn () => when(fn () => true, 'Hello'));
probe('when-closure-condition-false', "when(fn () => false, 'Hello', 'World')", fn () => when(fn () => false, 'Hello', 'World'));
probe('when-zero-string', "when('0', 'a', 'b')", fn () => when('0', 'a', 'b'));
probe('when-zero-float', "when(0.0, 'a', 'b')", fn () => when(0.0, 'a', 'b'));
probe(
    'when-closure-condition-passed',
    "when(fn () => 'x', fn (\$v) => \$v)",
    fn () => when(fn () => 'x', fn ($v) => $v),
);

emit();
