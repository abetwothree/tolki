<?php

/**
 * Ground truth for SupportHelpers.php::optional.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

probe('optional-null', "optional(null, fn (\$v) => 'ran')", fn () => optional(null, fn ($v) => 'ran'));
probe('optional-ten', 'optional(10, fn ($n) => $n * 2)', fn () => optional(10, fn ($n) => $n * 2));
probe('optional-zero', 'optional(0, fn ($n) => $n + 1)', fn () => optional(0, fn ($n) => $n + 1));
probe('optional-false', "optional(false, fn (\$v) => 'ran')", fn () => optional(false, fn ($v) => 'ran'));

emit();
