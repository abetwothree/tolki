<?php

/**
 * Ground truth for two calls of Str::replaceMatches() that JavaScript, or this port, answers differently.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Str;

// PCRE keeps the text a group matched in an earlier round of the repeat; JavaScript clears it.
probe('repeated-group-keeps-its-text', "Str::replaceMatches('/(?:(a)|b)+/', '[\$1]', 'ab')", fn () => Str::replaceMatches('/(?:(a)|b)+/', '[$1]', 'ab'));
probe('one-pattern-with-a-list', "Str::replaceMatches('/a/', ['X'], 'abc')", fn () => Str::replaceMatches('/a/', ['X'], 'abc'));

emit();
