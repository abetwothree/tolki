<?php

/**
 * Ground truth for Str::words().
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Str;

probe('words-keeps-bom', 'Str::words("one\u{FEFF} two three", 1)', fn () => Str::words("one\u{FEFF} two three", 1));
probe('words-trims-form-feed', 'Str::words("one\f two three", 1)', fn () => Str::words("one\f two three", 1));

emit();
