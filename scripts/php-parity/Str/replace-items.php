<?php

/**
 * Ground truth for Str::replace() with subject items that are not strings.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Str;

// str_replace() and the case-insensitive path cast each item of the subject to a string, a match or not.
$items = [true, false, null, 1.50, 1 / 3, ['1'], Str::of('1a'), new StringableProbe('1b')];
$shownItems = "[true, false, null, 1.50, 1 / 3, ['1'], Str::of('1a'), new StringableProbe('1b')]";

probe('replace-items', "gh203WithNotices(fn () => Str::replace('1', '2', {$shownItems}))", fn () => gh203WithNotices(fn () => Str::replace('1', '2', $items)));
probe('replace-items-ignoring-case', "gh203WithNotices(fn () => Str::replace('1', '2', {$shownItems}, false))", fn () => gh203WithNotices(fn () => Str::replace('1', '2', $items, false)));
probe('replace-keyed-items', "Str::replace('1', '2', ['x' => true, 'y' => 1 / 3])", fn () => Str::replace('1', '2', ['x' => true, 'y' => 1 / 3]));
probe('replace-item-that-is-an-object', "Str::replace('1', '2', [new DateTime('@0')])", fn () => Str::replace('1', '2', [new DateTime('@0')]));
probe('replace-item-that-is-a-closure', "Str::replace('1', '2', [fn () => '1'])", fn () => Str::replace('1', '2', [fn () => '1']));
probe('replace-scalar-subjects', "Str::replace('1', '2', \$subject) for true, false and 1.50", fn () => array_map(fn ($subject) => Str::replace('1', '2', $subject), [true, false, 1.50]));

emit();
