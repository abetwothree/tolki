<?php

/**
 * Ground truth for SupportHelpers.php::transform.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

probe(
    'transform-filled',
    'transform(5, fn ($v) => $v * 2)',
    fn () => transform(5, fn ($v) => $v * 2),
);
probe(
    'transform-null',
    'transform(null, fn ($v) => $v * 2)',
    fn () => transform(null, fn ($v) => $v * 2),
);
probe(
    'transform-empty-string-default',
    "transform('', fn (\$v) => 'ran', 'baz')",
    fn () => transform('', fn ($v) => 'ran', 'baz'),
);
probe(
    'transform-blank-string-callable-default',
    "transform('  ', fn (\$v) => 'ran', fn (\$v) => \"[\$v]\")",
    fn () => transform('  ', fn ($v) => 'ran', fn ($v) => "[$v]"),
);
probe(
    'transform-zero',
    "transform(0, fn (\$v) => 'ran')",
    fn () => transform(0, fn ($v) => 'ran'),
);
probe(
    'transform-false',
    "transform(false, fn (\$v) => 'ran')",
    fn () => transform(false, fn ($v) => 'ran'),
);
probe(
    'transform-empty-array-default',
    "transform([], fn (\$v) => 'ran', 'd')",
    fn () => transform([], fn ($v) => 'ran', 'd'),
);

emit();
