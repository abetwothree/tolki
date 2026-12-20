<?php

/**
 * Ground truth for SupportHelpers.php::throw_if.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

probe('throw-if-exception-object', 'throw_if(true, new LogicException)', fn () => throw_if(true, new LogicException));
probe('throw-if-default', 'throw_if(true)', fn () => throw_if(true));
probe('throw-if-message', "throw_if(true, 'test')", fn () => throw_if(true, 'test'));
probe(
    'throw-if-class-message',
    "throw_if(true, LogicException::class, 'test')",
    fn () => throw_if(true, LogicException::class, 'test'),
);
probe(
    'throw-if-closure',
    "throw_if(true, fn (): Exception => new Exception('test'))",
    fn () => throw_if(true, fn (): Exception => new Exception('test')),
);
probe(
    'throw-if-closure-params',
    "throw_if(true, fn (string \$message): Exception => new Exception(\$message), 'test')",
    fn () => throw_if(true, fn (string $message): Exception => new Exception($message), 'test'),
);
probe(
    'throw-if-closure-class-string',
    "throw_if(true, fn () => Exception::class, 'test')",
    fn () => throw_if(true, fn () => Exception::class, 'test'),
);
probe(
    'throw-if-closure-message-string',
    "throw_if(true, fn () => 'text')",
    fn () => throw_if(true, fn () => 'text'),
);
probe(
    'throw-if-runtime-class-message',
    "throw_if(true, RuntimeException::class, 'Test Message')",
    fn () => throw_if(true, RuntimeException::class, 'Test Message'),
);
probe('throw-if-false', "throw_if(false, 'x')", fn () => throw_if(false, 'x'));
probe('throw-if-zero-string', "throw_if('0', 'x')", fn () => throw_if('0', 'x'));
probe('throw-if-empty-string', "throw_if('', 'x')", fn () => throw_if('', 'x'));
probe('throw-if-zero-float', "throw_if(0.0, 'x')", fn () => throw_if(0.0, 'x'));
probe('throw-if-empty-array', "throw_if([], 'x')", fn () => throw_if([], 'x'));
probe('throw-if-null', "throw_if(null, 'x')", fn () => throw_if(null, 'x'));
probe('throw-if-false-string', "throw_if('false', 'x')", fn () => throw_if('false', 'x'));
probe('throw-if-array-zero', "throw_if([0], 'x')", fn () => throw_if([0], 'x'));
probe('throw-if-object', "throw_if(new stdClass, 'x')", fn () => throw_if(new stdClass, 'x'));

emit();
