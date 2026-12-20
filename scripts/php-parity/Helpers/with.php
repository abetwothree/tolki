<?php

/**
 * Ground truth for SupportHelpers.php::with.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

probe('with-value-only', 'with(5)', fn () => with(5));
probe('with-callback', 'with(5, fn ($n) => $n * 2)', fn () => with(5, fn ($n) => $n * 2));
probe('with-null', 'with(null)', fn () => with(null));
probe('with-null-callback', 'with(5, null)', fn () => with(5, null));

emit();
