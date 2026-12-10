<?php

/**
 * Ground truth for Str::limit().
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Illuminate\Support\LazyCollection;
use Illuminate\Support\Str;

$spaces = str_repeat(' ', 100000);
probe('limit-long-interior-run', "Str::limit() past a run of 100000 spaces: plain === \$s.'x...', and with preserveWords === 'x'.\$s.'x...'", fn () => [
    'plain' => Str::limit("{$spaces}x{$spaces}x", 200001) === "{$spaces}x...",
    'preserve-words' => Str::limit("{$spaces}x{$spaces}x y", 200001, '...', true) === "x{$spaces}x...",
]);
probe('limit-preserve-words-no-whitespace', "Str::limit(str_repeat('x', 200000), 100000, '...', true) === str_repeat('x', 100000).'...'", fn () => Str::limit(str_repeat('x', 200000), 100000, '...', true) === str_repeat('x', 100000) . '...');
probe('limit-astral', "Str::limit('😀😀😀', 1, 2, 3, 4 and 6), Str::limit('a😀', 2), Str::limit('𝒳𝒳𝒳', 2) and Str::limit('héllo wörld', 7)", fn () => [Str::limit('😀😀😀', 1), Str::limit('😀😀😀', 2), Str::limit('😀😀😀', 3), Str::limit('😀😀😀', 4), Str::limit('😀😀😀', 6), Str::limit('a😀', 2), Str::limit('𝒳𝒳𝒳', 2), Str::limit('héllo wörld', 7)]);
probe('limit-laravel-cjk', "StrTest::testLimit's Str::limit('这是一段中文', 6) with and without an end and preserveWords, and Str::limit('日本語テキスト', 4)", fn () => [Str::limit('这是一段中文', 6), Str::limit('这是一段中文', 6, '...', true), Str::limit('这是一段中文', 6, ''), Str::limit('这是一段中文', 6, '', true), Str::limit('日本語テキスト', 4)]);
probe('limit-preserve-words-astral', "Str::limit(…, preserveWords: true) of ('😀 😀 😀', 5), ('😀😀 x', 2), ('日本 語', 4), ('日本語 x', 2) and ('😀😀😀', 4, '')", fn () => [Str::limit('😀 😀 😀', 5, '...', true), Str::limit('😀😀 x', 2, '...', true), Str::limit('日本 語', 4, '...', true), Str::limit('日本語 x', 2, '...', true), Str::limit('😀😀😀', 4, '', true)]);
// PHP 8.5 deprecates a negative mb_strimwidth() width; Laravel still passes one through, so record both.
probe('limit-zero-and-negative', "Str::limit('abc', 0), ('abc', -1), ('😀😀😀', -1) and ('abc d', -1, '...', true), with PHP's deprecations", fn () => withDeprecations(fn () => [Str::limit('abc', 0), Str::limit('abc', -1), Str::limit('😀😀😀', -1), Str::limit('abc d', -1, '...', true)]));
probe('limit-negative-past-width', "Str::limit() of ('abc', -3), ('abc', -4), ('😀😀', -4), ('😀😀', -5), ('abc d', -6, '...', true) and ('ab c d', -2, '...', true), each value or what it throws, with PHP's deprecations", fn () => withDeprecations(fn () => array_map(fn (array $c) => attempt(fn () => Str::limit(...$c)), [['abc', -3], ['abc', -4], ['😀😀', -4], ['😀😀', -5], ['abc d', -6, '...', true], ['ab c d', -2, '...', true]])));
probe('limit-wide-cut-edges', "Str::limit('a😀😀', 4), and Str::limit(str_repeat('😀', 200000), 100000) === str_repeat('😀', 50000).'...'", fn () => [Str::limit('a😀😀', 4), Str::limit(str_repeat('😀', 200000), 100000) === str_repeat('😀', 50000) . '...']);

probe('limit-fractional-width', "Str::limit() of ('abc', -0.5), ('abc', 2.5), ('abc', -3.5), ('ab c d', 2.5, '...', true) and ('😀😀😀', 3.5), with PHP's deprecations", fn () => withDeprecations(fn () => [Str::limit('abc', -0.5), Str::limit('abc', 2.5), Str::limit('abc', -3.5), Str::limit('ab c d', 2.5, '...', true), Str::limit('😀😀😀', 3.5)]));
probe('limit-non-finite-width', "What Str::limit('abc', NAN) throws, and Str::limit('abc', INF)", fn () => [attempt(fn () => Str::limit('abc', NAN)), Str::limit('abc', INF)]);

probe('limit-fractional-preserve-words', "Str::limit('ab cd ef', -2.5, '...', true), with PHP's deprecations", fn () => withDeprecations(fn () => Str::limit('ab cd ef', -2.5, '...', true)));

probe('limit-cut-keeps-nbsp', 'Str::limit("ab\u{00A0}cd", 3)', fn () => Str::limit("ab\u{00A0}cd", 3));
probe('limit-cut-keeps-bom', 'Str::limit("ab\u{FEFF}cd", 3)', fn () => Str::limit("ab\u{FEFF}cd", 3));
probe('limit-cut-trims-form-feed', 'Str::limit("ab\fcd", 3)', fn () => Str::limit("ab\fcd", 3));
probe('limit-preserve-words-keeps-leading-nbsp', 'Str::limit("\u{00A0}hello world foo", 8, \'...\', true)', fn () => Str::limit("\u{00A0}hello world foo", 8, '...', true));
probe('limit-preserve-words-leading-nbsp-no-space', 'Str::limit("\u{00A0}helloworld foo", 8, \'...\', true)', fn () => Str::limit("\u{00A0}helloworld foo", 8, '...', true));
probe('limit-preserve-words-leading-bom-no-space', 'Str::limit("\u{FEFF}helloworld foo", 8, \'...\', true)', fn () => Str::limit("\u{FEFF}helloworld foo", 8, '...', true));
// The pattern has no /u flag, so its \s matches ASCII whitespace only.
probe('limit-preserve-words-ascii-whitespace-breaks', '[Str::limit(\'hello world foo\', 8, \'...\', true), Str::limit("hello\tworld foo", 8, \'...\', true), Str::limit("hello\vworld foo", 8, \'...\', true), Str::limit("hello\fworld foo", 8, \'...\', true)]', fn () => [
    Str::limit('hello world foo', 8, '...', true),
    Str::limit("hello\tworld foo", 8, '...', true),
    Str::limit("hello\vworld foo", 8, '...', true),
    Str::limit("hello\fworld foo", 8, '...', true),
]);
probe('limit-preserve-words-unicode-space-no-break', '[Str::limit("hello\u{00A0}world foo", 8, \'...\', true), Str::limit("hello\u{3000}world foo", 8, \'...\', true), Str::limit("ab cd\u{00A0}efgh ij", 8, \'...\', true)]', fn () => [
    Str::limit("hello\u{00A0}world foo", 8, '...', true),
    Str::limit("hello\u{3000}world foo", 8, '...', true),
    Str::limit("ab cd\u{00A0}efgh ij", 8, '...', true),
]);
probe('limit-preserve-words-unicode-space-run', 'Str::limit(str_repeat("x\u{00A0}", 100000), 100000, \'...\', true) === str_repeat("x\u{00A0}", 50000).\'...\'', fn () => Str::limit(str_repeat("x\u{00A0}", 100000), 100000, '...', true) === str_repeat("x\u{00A0}", 50000) . '...');

emit();
