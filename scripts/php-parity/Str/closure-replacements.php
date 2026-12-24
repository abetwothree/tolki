<?php

/**
 * Ground truth for what Str::replaceMatches() does with a class name, an invokable object and a closure as the
 * replacement: only a Closure is called.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Str;

probe('replaceMatches-class-name', "Str::replaceMatches('/a/', 'DateTime', 'banana')", fn () => Str::replaceMatches('/a/', 'DateTime', 'banana'));
probe('replaceMatches-class-name-in-a-list', "Str::replaceMatches(['/a/', '/b/'], ['DateTime', 'x'], 'banana')", fn () => Str::replaceMatches(['/a/', '/b/'], ['DateTime', 'x'], 'banana'));
probe('replaceMatches-invokable-object', "Str::replaceMatches('/a/', new SupportTestInvokable, 'banana')", fn () => Str::replaceMatches('/a/', new SupportTestInvokable, 'banana'));
probe('replaceMatches-closure', "Str::replaceMatches('/a/', fn (\$match) => strtoupper(\$match[0]), 'banana')", fn () => Str::replaceMatches('/a/', fn ($match) => strtoupper($match[0]), 'banana'));

emit();
