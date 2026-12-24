<?php

/**
 * Ground truth for Str::remove() with items of the subject or the search that are not strings.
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

// Each search text is cast too. An empty one, as null and false give, is skipped.
$searches = [true, false, null, 1.50, ['1']];
$text = '1.5 1 true false null Array';

foreach (['' => true, '-ignoring-case' => false] as $suffix => $caseSensitive) {
    $case = $caseSensitive ? '' : ', false';

    probe("remove-search-items{$suffix}", "gh203WithNotices(fn () => Str::remove([\$search], '{$text}'{$case})) for true, false, null, 1.50 and ['1']", fn () => array_map(fn ($search) => gh203WithNotices(fn () => Str::remove([$search], $text, $caseSensitive)), $searches));
    probe("remove-search-item-that-is-a-closure{$suffix}", "Str::remove([fn () => '1'], '{$text}'{$case})", fn () => Str::remove([fn () => '1'], $text, $caseSensitive));
}

emit();
