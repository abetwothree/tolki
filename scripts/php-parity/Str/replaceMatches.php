<?php

/**
 * Ground truth for Str::replaceMatches(): which text a pattern gets from a list, and which groups a callback gets.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Str;

probe('list-with-one-text', "Str::replaceMatches(['/a/', '/b/', '/c/'], ['X'], 'abc')", fn () => Str::replaceMatches(['/a/', '/b/', '/c/'], ['X'], 'abc'));
probe('string-for-every-pattern', "Str::replaceMatches(['/a/', '/b/', '/c/'], 'X', 'abc')", fn () => Str::replaceMatches(['/a/', '/b/', '/c/'], 'X', 'abc'));
probe('list-with-two-texts', "Str::replaceMatches(['/a/', '/b/', '/c/'], ['X', 'Y'], 'abc')", fn () => Str::replaceMatches(['/a/', '/b/', '/c/'], ['X', 'Y'], 'abc'));
probe('empty-list', "Str::replaceMatches(['/a/', '/b/', '/c/'], [], 'abcd')", fn () => Str::replaceMatches(['/a/', '/b/', '/c/'], [], 'abcd'));

/** Record the array the callback gets for each match of $pattern in $subject. */
$groups = function (string $label, string $pattern, string $subject) {
    probe($label, "the arrays Str::replaceMatches('{$pattern}', \$callback, '{$subject}') hands its callback", function () use ($pattern, $subject) {
        $seen = [];

        Str::replaceMatches($pattern, function (array $match) use (&$seen) {
            $seen[] = $match;

            return '';
        }, $subject);

        return $seen;
    });
};

$groups('callback-group-missing-in-the-middle', '/(a)(b)?(c)/', 'ac');
$groups('callback-group-missing-at-the-end', '/(a)(b)?/', 'aba');
$groups('callback-groups-missing-in-the-middle-and-at-the-end', '/(a)(b)?(c)(d)?/', 'ac');
$groups('callback-every-group-missing', '/a(b)?(c)?/', 'a');
$groups('callback-empty-group-at-the-end', '/(a)(b*)/', 'a');
$groups('callback-named-group', '/(?<word>a)(b)?/', 'ab');
$groups('callback-named-group-missing-at-the-end', '/(a)(?<word>b)?/', 'a');

emit();
