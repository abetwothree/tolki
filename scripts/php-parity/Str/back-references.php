<?php

/**
 * Ground truth for the back-references Str::replaceMatches() expands in a replacement text: $n, ${n} and \n.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Str;

/** Record one row; $shown spells the call's arguments as PHP source. */
$replace = function (string $label, string $shown, string|array $pattern, string|array $replacement, string|array $subject, int $limit = -1) {
    probe($label, "Str::replaceMatches({$shown})", fn () => Str::replaceMatches($pattern, $replacement, $subject, $limit));
};

$replace('keeps-the-case', "'/(\\w)/', '\$1', 'abc'", '/(\w)/', '$1', 'abc');
$replace('keeps-the-case-of-an-exclamation', "'/(abc)/', '\$1!', 'abc'", '/(abc)/', '$1!', 'abc');
$replace('two-groups', "'/([a-z])([a-z])/', '\$1-\$2', 'ab cd'", '/([a-z])([a-z])/', '$1-$2', 'ab cd');
$replace('two-groups-with-a-limit', "'/(\\w)(\\w)/', '\$1-\$2', 'abcd', 1", '/(\w)(\w)/', '$1-$2', 'abcd', 1);
$replace('named-group', "'/(?<letter>\\w)/', '\$1', 'ab'", '/(?<letter>\w)/', '$1', 'ab');
$replace('named-group-with-a-limit', "'/(?<letter>\\w)/', '\$1', 'ab', 1", '/(?<letter>\w)/', '$1', 'ab', 1);
$replace('two-named-groups', "'/(?<first>[a-z])(?<second>[0-9])/', '\$1-\$2', 'a1'", '/(?<first>[a-z])(?<second>[0-9])/', '$1-$2', 'a1');
$replace('laravel-test-limit-one', "'/ba(.)/', 'ba\$1', 'foo baz baz', 1", '/ba(.)/', 'ba$1', 'foo baz baz', 1);
$replace('laravel-test-no-limit', "'/ba(.)/', 'ba\$1', 'foo baz baz'", '/ba(.)/', 'ba$1', 'foo baz baz');
$replace('limit-two', "'/ba(.)/', 'ba\$1', 'baz bar bam', 2", '/ba(.)/', 'ba$1', 'baz bar bam', 2);
$replace('limit-minus-one', "'/ba(.)/', 'ba\$1', 'baz bar bam', -1", '/ba(.)/', 'ba$1', 'baz bar bam', -1);

$replace('group-and-text-with-a-limit', "'/([a-z])/', '\$1!', 'abc', 2", '/([a-z])/', '$1!', 'abc', 2);
$replace('group-and-text', "'/([a-z])/', '\$1!', 'abc', -1", '/([a-z])/', '$1!', 'abc', -1);
$replace('group-that-does-not-exist', "'/([a-z])/', '\$1\$9', 'a', -1", '/([a-z])/', '$1$9', 'a', -1);
$replace('group-that-does-not-exist-with-a-limit', "'/([a-z])/', '\$1\$9', 'ab', 1", '/([a-z])/', '$1$9', 'ab', 1);

$replace('every-spelling', "'/(a)/', '\${1}x \\1 \$0 \$9 \$\$1 \$&', 'a'", '/(a)/', '${1}x \1 $0 $9 $$1 $&', 'a');
$replace('backslash-zero', "'/(a)/', '[\\0]', 'a'", '/(a)/', '[\0]', 'a');

// A reference takes two digits when it can, so $10 is group 10, never group 1 and a zero.
$replace('two-digits-with-one-group', "'/(a)/', '[\$10][\$11][\$01][\$012]', 'a'", '/(a)/', '[$10][$11][$01][$012]', 'a');
$replace('two-digits-with-eleven-groups', "'/(a)(b)(c)(d)(e)(f)(g)(h)(i)(j)(k)/', '\$10\$11 \\10 \$1', 'abcdefghijk'", '/(a)(b)(c)(d)(e)(f)(g)(h)(i)(j)(k)/', '$10$11 \10 $1', 'abcdefghijk');
$replace('braces', "'/(a)/', '[\${12}][\${123}][\${1][\${}][\${01}]', 'a'", '/(a)/', '[${12}][${123}][${1][${}][${01}]', 'a');

// A backslash escapes a backslash or a dollar sign.
$replace('escaped-backslash', "'/(a)/', '[\\\\\\\\1]', 'a'", '/(a)/', '[\\\\1]', 'a');
$replace('escaped-backslash-before-a-reference', "'/(a)/', '[\\\\\\\\\\\\1]', 'a'", '/(a)/', '[\\\\\\1]', 'a');
$replace('escaped-dollar', "'/(a)/', '[\\\\\$1][\\\\\${1}][\\\\\\\\\$1]', 'a'", '/(a)/', '[\\$1][\\${1}][\\\\$1]', 'a');
$replace('lone-signs', "'/(a)/', '\\\\x \$x \$', 'a'", '/(a)/', '\\x $x $', 'a');

$replace('group-that-took-no-part', "'/(a)|(b)/', '[\$1|\$2]', 'ab'", '/(a)|(b)/', '[$1|$2]', 'ab');
$replace('group-that-took-no-part-with-a-limit', "'/(a)|(b)/', '[\$1|\$2]', 'ab', 1", '/(a)|(b)/', '[$1|$2]', 'ab', 1);
$replace('reference-in-a-captured-text', "'/(.+)/', '<\$1>', '\$1 \\1'", '/(.+)/', '<$1>', '$1 \1');

emit();
