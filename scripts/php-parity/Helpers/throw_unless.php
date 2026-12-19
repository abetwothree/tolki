<?php

/**
 * Ground truth for SupportHelpers.php::throw_unless.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

probe(
    'throw-unless-exception-object',
    'throw_unless(false, new LogicException)',
    fn () => throw_unless(false, new LogicException),
);
probe('throw-unless-default', 'throw_unless(false)', fn () => throw_unless(false));
probe('throw-unless-message', "throw_unless(false, 'test')", fn () => throw_unless(false, 'test'));
probe(
    'throw-unless-class-message',
    "throw_unless(false, LogicException::class, 'test')",
    fn () => throw_unless(false, LogicException::class, 'test'),
);
probe(
    'throw-unless-returns-condition',
    "throw_unless('foo', new RuntimeException)",
    fn () => throw_unless('foo', new RuntimeException),
);
probe('throw-unless-zero-string', "throw_unless('0', 'x')", fn () => throw_unless('0', 'x'));
probe('throw-unless-empty-string', "throw_unless('', 'x')", fn () => throw_unless('', 'x'));
probe('throw-unless-zero-float', "throw_unless(0.0, 'x')", fn () => throw_unless(0.0, 'x'));
probe('throw-unless-empty-array', "throw_unless([], 'x')", fn () => throw_unless([], 'x'));
probe('throw-unless-null', "throw_unless(null, 'x')", fn () => throw_unless(null, 'x'));
probe('throw-unless-false-string', "throw_unless('false', 'x')", fn () => throw_unless('false', 'x'));
probe('throw-unless-array-zero', "throw_unless([0], 'x')", fn () => throw_unless([0], 'x'));
probe('throw-unless-object', "throw_unless(new stdClass, 'x')", fn () => throw_unless(new stdClass, 'x'));

emit();
