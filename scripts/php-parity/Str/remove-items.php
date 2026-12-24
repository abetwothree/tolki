<?php

/**
 * Ground truth for Str::remove() with subject items that are not strings.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Str;

// str_replace() and the case-insensitive path cast each item of the subject to a string, a match or not.
$items = [true, false, null, 1.50, 1 / 3, ['1'], Str::of('1a'), new StringableProbe('1b')];
$shownItems = "[true, false, null, 1.50, 1 / 3, ['1'], Str::of('1a'), new StringableProbe('1b')]";

probe('remove-items', "gh203WithNotices(fn () => Str::remove('1', {$shownItems}))", fn () => gh203WithNotices(fn () => Str::remove('1', $items)));
probe('remove-items-ignoring-case', "gh203WithNotices(fn () => Str::remove('1', {$shownItems}, false))", fn () => gh203WithNotices(fn () => Str::remove('1', $items, false)));
probe('remove-keyed-items', "Str::remove('1', ['x' => true, 'y' => 1 / 3])", fn () => Str::remove('1', ['x' => true, 'y' => 1 / 3]));
probe('remove-item-that-is-an-object', "Str::remove('1', [new DateTime('@0')])", fn () => Str::remove('1', [new DateTime('@0')]));
probe('remove-item-that-is-a-closure', "Str::remove('1', [fn () => '1'])", fn () => Str::remove('1', [fn () => '1']));
probe('remove-scalar-subjects', "Str::remove('1', \$subject) for true, false and 1.50", fn () => array_map(fn ($subject) => Str::remove('1', $subject), [true, false, 1.50]));

emit();
