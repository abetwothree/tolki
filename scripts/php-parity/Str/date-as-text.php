<?php

/**
 * Ground truth for a Carbon date given to Str and Stringable where they take text.
 * $d is carbonDate() in the zone the label ends with, and $t is its text.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Str;

date_default_timezone_set('UTC');

foreach (['utc' => 'UTC', 'new-york' => 'America/New_York'] as $zone => $timezone) {
    $date = carbonDate($timezone);
    $text = (string) $date;
    $rows = [
        'of' => [
            'Str::of($d)',
            fn () => Str::of($date),
        ],
        'contains' => [
            'Str::contains($t, [$d])',
            fn () => Str::contains($text, [$date]),
        ],
        'startsWith' => [
            'Str::startsWith($t, $d)',
            fn () => Str::startsWith($text, $date),
        ],
        'is' => [
            'Str::is($d, $t)',
            fn () => Str::is($date, $text),
        ],
        'replace' => [
            'Str::replace(\'x\', $d, \'a x\')',
            fn () => Str::replace('x', $date, 'a x'),
        ],
        'replaceArray' => [
            'Str::replaceArray(\'?\', [$d], \'a ?\')',
            fn () => Str::replaceArray('?', [$date], 'a ?'),
        ],
        'replaceMatches' => [
            'Str::replaceMatches(\'/x/\', $d, \'a x\')',
            fn () => Str::replaceMatches('/x/', $date, 'a x'),
        ],
        'replaceMatches-callback' => [
            'Str::replaceMatches(\'/x/\', fn () => $d, \'a x\')',
            fn () => Str::replaceMatches('/x/', fn () => $date, 'a x'),
        ],
        'swap' => [
            'Str::swap([\'x\' => $d], \'a x\')',
            fn () => Str::swap(['x' => $date], 'a x'),
        ],
        'replaceFirst' => [
            'Str::replaceFirst(\'x\', $d, \'a x\')',
            fn () => Str::replaceFirst('x', $date, 'a x'),
        ],
        'upper' => [
            'Str::upper($d)',
            fn () => Str::upper($date),
        ],
        'length' => [
            'Str::length($d)',
            fn () => Str::length($date),
        ],
        'slug' => [
            'Str::slug($d)',
            fn () => Str::slug($date),
        ],
        'finish' => [
            'Str::finish(\'a\', $d)',
            fn () => Str::finish('a', $date),
        ],
        'of-append' => [
            'Str::of(\'a \')->append($d)',
            fn () => Str::of('a ')->append($date),
        ],
        'of-exactly' => [
            'Str::of($t)->exactly($d)',
            fn () => Str::of($text)->exactly($date),
        ],
        'of-replace' => [
            'Str::of(\'x\')->replace(\'x\', $d)',
            fn () => Str::of('x')->replace('x', $date),
        ],
    ];

    foreach ($rows as $label => [$expression, $run]) {
        probe(
            "{$label}-{$zone}",
            "\$d = carbonDate('{$timezone}'); {$expression}",
            fn () => carbonNoted(fn () => carbonShown($run())),
        );
    }
}

emit();
