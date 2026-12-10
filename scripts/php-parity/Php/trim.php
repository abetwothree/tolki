<?php

/**
 * Ground truth for PHP's trim().
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

probe('trim-default-characters', "trim(\" \\t\\n\\r\\0\\x0B\\fa\\f\\x0B\\0\\r\\n\\t \")", fn () => trim(" \t\n\r\0\x0B\fa\f\x0B\0\r\n\t "));
probe('trim-keeps-unicode-spaces', "trim(\"\\u{00A0}\\u{FEFF}\\u{200B}a\\u{0085}\")", fn () => trim("\u{00A0}\u{FEFF}\u{200B}a\u{0085}"));
probe('trim-all-whitespace', "trim(\" \\t\\f\")", fn () => trim(" \t\f"));
probe('ltrim-default-characters', "ltrim(\" \\t\\fa\\f\\t \")", fn () => ltrim(" \t\fa\f\t "));
probe('rtrim-default-characters', "rtrim(\" \\t\\fa\\f\\t \")", fn () => rtrim(" \t\fa\f\t "));

emit();
