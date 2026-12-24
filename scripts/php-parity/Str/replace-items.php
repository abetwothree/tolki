<?php

/**
 * Ground truth for Str::replace() with items of the subject, the search or the replacement that are not strings.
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

// Each search text is cast too. An empty one, as null and false give, is skipped.
$searches = [true, false, null, 1.50, ['1']];
$text = '1.5 1 true false null Array';

foreach (['' => true, '-ignoring-case' => false] as $suffix => $caseSensitive) {
    $case = $caseSensitive ? '' : ', false';

    probe("replace-search-items{$suffix}", "gh203WithNotices(fn () => Str::replace([\$search], ['x'], '{$text}'{$case})) for true, false, null, 1.50 and ['1']", fn () => array_map(fn ($search) => gh203WithNotices(fn () => Str::replace([$search], ['x'], $text, $caseSensitive)), $searches));
    probe("replace-replacement-items{$suffix}", "gh203WithNotices(fn () => Str::replace(['a'], [\$replacement], '[a]'{$case})) for true, false, null, 1.50 and ['1']", fn () => array_map(fn ($replacement) => gh203WithNotices(fn () => Str::replace(['a'], [$replacement], '[a]', $caseSensitive)), $searches));
    probe("replace-skipped-search-items-keep-their-replacement{$suffix}", "Str::replace([null, 'a', false, 'b'], ['W', 'X', 'Y', 'Z'], 'ab'{$case})", fn () => Str::replace([null, 'a', false, 'b'], ['W', 'X', 'Y', 'Z'], 'ab', $caseSensitive));
    probe("replace-search-item-that-is-a-closure{$suffix}", "Str::replace([fn () => '1'], ['x'], '{$text}'{$case})", fn () => Str::replace([fn () => '1'], ['x'], $text, $caseSensitive));
    probe("replace-replacement-item-that-is-a-closure{$suffix}", "Str::replace(['z'], [fn () => '1'], 'a'{$case})", fn () => Str::replace(['z'], [fn () => '1'], 'a', $caseSensitive));
    probe("replace-replacement-item-without-a-search-item{$suffix}", "Str::replace(['a'], ['x', fn () => '1'], 'a'{$case})", fn () => Str::replace(['a'], ['x', fn () => '1'], 'a', $caseSensitive));
}

emit();
