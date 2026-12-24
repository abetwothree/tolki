<?php

/**
 * Ground truth for the subjects of Str::replaceMatches(): the keys an array keeps, and what an object gives.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Foundation\Bootstrap\HandleExceptions;
use Illuminate\Support\Str;

$upper = fn ($match) => strtoupper($match[0]);

probe('keyed-subject', "Str::replaceMatches('/1/', '2', ['b' => '1'])", fn () => Str::replaceMatches('/1/', '2', ['b' => '1']));
probe('list-subject', "Str::replaceMatches('/a/', 'b', ['a', 'ca'])", fn () => Str::replaceMatches('/a/', 'b', ['a', 'ca']));
probe('keyed-subject-with-a-callback', "Str::replaceMatches('/a/', \$upper, ['x' => 'aa', 'y' => 'b'])", fn () => Str::replaceMatches('/a/', $upper, ['x' => 'aa', 'y' => 'b']));
probe('keyed-subject-with-a-limit', "Str::replaceMatches('/a/', 'b', ['x' => 'aa', 'y' => 'aaa'], 1)", fn () => Str::replaceMatches('/a/', 'b', ['x' => 'aa', 'y' => 'aaa'], 1));
probe('keyed-subject-with-other-types', "Str::replaceMatches('/1/', '2', ['a' => 1, 'b' => null, 'c' => 1.5])", fn () => Str::replaceMatches('/1/', '2', ['a' => 1, 'b' => null, 'c' => 1.5]));

// Str::replace() lists a Traversable first; replaceMatches() hands it to preg_replace() as it is.
probe('collection-subject', "Str::replaceMatches('/a/', 'b', collect(['x' => 'a']))", fn () => Str::replaceMatches('/a/', 'b', collect(['x' => 'a'])));
probe('iterator-subject', "Str::replaceMatches('/a/', 'b', new ArrayIterator(['x' => 'a']))", fn () => Str::replaceMatches('/a/', 'b', new ArrayIterator(['x' => 'a'])));

// PHP warns that it cannot compile the pattern, and a Laravel app turns that warning into an exception.
probe('string-subject-with-a-broken-pattern', "gh203WithNotices(fn () => Str::replaceMatches('/(/', 'X', 'a'))", fn () => gh203WithNotices(fn () => Str::replaceMatches('/(/', 'X', 'a')));
probe('list-subject-with-a-broken-pattern', "gh203WithNotices(fn () => Str::replaceMatches('/(/', 'X', ['a', 'b']))", fn () => gh203WithNotices(fn () => Str::replaceMatches('/(/', 'X', ['a', 'b'])));
probe('keyed-subject-with-a-broken-pattern', "gh203WithNotices(fn () => Str::replaceMatches('/(/', 'X', ['x' => 'a']))", fn () => gh203WithNotices(fn () => Str::replaceMatches('/(/', 'X', ['x' => 'a'])));
probe('handleError-warning', "(new HandleExceptions)->handleError(E_WARNING, 'preg_replace(): Compilation failed')", fn () => (new HandleExceptions)->handleError(E_WARNING, 'preg_replace(): Compilation failed'));

emit();
