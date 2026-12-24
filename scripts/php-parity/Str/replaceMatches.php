<?php

/**
 * Ground truth for Str::replaceMatches(): the texts and references of a replacement, what a callback gets and gives,
 * how a value that is no string is cast, and what each kind of subject gives.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Foundation\Bootstrap\HandleExceptions;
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

probe('replaceMatches-class-name', "Str::replaceMatches('/a/', 'DateTime', 'banana')", fn () => Str::replaceMatches('/a/', 'DateTime', 'banana'));
probe('replaceMatches-class-name-in-a-list', "Str::replaceMatches(['/a/', '/b/'], ['DateTime', 'x'], 'banana')", fn () => Str::replaceMatches(['/a/', '/b/'], ['DateTime', 'x'], 'banana'));
probe('replaceMatches-invokable-object', "Str::replaceMatches('/a/', new SupportTestInvokable, 'banana')", fn () => Str::replaceMatches('/a/', new SupportTestInvokable, 'banana'));
probe('replaceMatches-closure', "Str::replaceMatches('/a/', fn (\$match) => strtoupper(\$match[0]), 'banana')", fn () => Str::replaceMatches('/a/', fn ($match) => strtoupper($match[0]), 'banana'));

// PCRE keeps the text a group matched in an earlier round of the repeat; JavaScript clears it.
probe('repeated-group-keeps-its-text', "Str::replaceMatches('/(?:(a)|b)+/', '[\$1]', 'ab')", fn () => Str::replaceMatches('/(?:(a)|b)+/', '[$1]', 'ab'));
probe('one-pattern-with-a-list', "Str::replaceMatches('/a/', ['X'], 'abc')", fn () => Str::replaceMatches('/a/', ['X'], 'abc'));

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
probe('null-pattern', "gh203WithNotices(fn () => Str::replaceMatches(null, 'X', 'ab'))", fn () => gh203WithNotices(fn () => Str::replaceMatches(null, 'X', 'ab')));

// PHP casts a replacement and a callback's answer to a string, and Laravel passes both on as they are.
$x = new DateTime('@0');

probe('stringable-replacement', "Str::replaceMatches('/(a)/', Str::of('<\$1>'), 'a')", fn () => Str::replaceMatches('/(a)/', Str::of('<$1>'), 'a'));
probe('number-replacement', "Str::replaceMatches('/(a)/', 5, 'a')", fn () => Str::replaceMatches('/(a)/', 5, 'a'));
probe('float-replacement', "Str::replaceMatches('/(a)/', 1.50, 'a')", fn () => Str::replaceMatches('/(a)/', 1.50, 'a'));
probe('true-replacement', "Str::replaceMatches('/(a)/', true, 'a')", fn () => Str::replaceMatches('/(a)/', true, 'a'));
probe('null-replacement', "gh203WithNotices(fn () => Str::replaceMatches('/(a)/', null, '[a]'))", fn () => gh203WithNotices(fn () => Str::replaceMatches('/(a)/', null, '[a]')));
probe('object-replacement', "Str::replaceMatches('/(a)/', new DateTime('@0'), 'a')", fn () => Str::replaceMatches('/(a)/', $x, 'a'));
probe('replacement-list-with-other-types', "Str::replaceMatches(['/a/', '/b/', '/c/', '/d/', '/e/'], [Str::of('<\$0>'), 5, null, true, 1.50], '[a][b][c][d][e]')", fn () => Str::replaceMatches(['/a/', '/b/', '/c/', '/d/', '/e/'], [Str::of('<$0>'), 5, null, true, 1.50], '[a][b][c][d][e]'));
probe('replacement-list-with-an-array', "gh203WithNotices(fn () => Str::replaceMatches(['/a/'], [['x']], 'a'))", fn () => gh203WithNotices(fn () => Str::replaceMatches(['/a/'], [['x']], 'a')));
probe('replacement-list-with-an-object', "Str::replaceMatches(['/a/'], [new DateTime('@0')], 'a')", fn () => Str::replaceMatches(['/a/'], [$x], 'a'));
probe('replacement-list-with-an-object-and-no-match', "Str::replaceMatches(['/a/'], [new DateTime('@0')], 'b')", fn () => Str::replaceMatches(['/a/'], [$x], 'b'));
probe('replacement-list-with-a-closure', "Str::replaceMatches(['/a/'], [fn () => 'x'], 'a')", fn () => Str::replaceMatches(['/a/'], [fn () => 'x'], 'a'));

probe('callback-gives-a-stringable', "Str::replaceMatches('/(a)/', fn () => Str::of('<\$1>'), 'a')", fn () => Str::replaceMatches('/(a)/', fn () => Str::of('<$1>'), 'a'));
probe('callback-gives-a-number', "Str::replaceMatches('/(a)/', fn () => 5, 'a')", fn () => Str::replaceMatches('/(a)/', fn () => 5, 'a'));
probe('callback-gives-null', "Str::replaceMatches('/(a)/', fn () => null, '[a]')", fn () => Str::replaceMatches('/(a)/', fn () => null, '[a]'));
probe('callback-gives-true', "Str::replaceMatches('/(a)/', fn () => true, 'a')", fn () => Str::replaceMatches('/(a)/', fn () => true, 'a'));
probe('callback-gives-false', "Str::replaceMatches('/(a)/', fn () => false, '[a]')", fn () => Str::replaceMatches('/(a)/', fn () => false, '[a]'));
probe('callback-gives-an-array', "gh203WithNotices(fn () => Str::replaceMatches('/(a)/', fn () => ['x'], 'a'))", fn () => gh203WithNotices(fn () => Str::replaceMatches('/(a)/', fn () => ['x'], 'a')));
probe('callback-gives-an-object', "Str::replaceMatches('/(a)/', fn () => new DateTime('@0'), 'a')", fn () => Str::replaceMatches('/(a)/', fn () => $x, 'a'));
probe('callback-gives-a-closure', "Str::replaceMatches('/(a)/', fn () => fn () => 'x', 'a')", fn () => Str::replaceMatches('/(a)/', fn () => fn () => 'x', 'a'));

probe('limit-for-each-pattern', "Str::replaceMatches(['/a/', '/b/'], 'X', 'aabb', 1)", fn () => Str::replaceMatches(['/a/', '/b/'], 'X', 'aabb', 1));
probe('reference-in-a-callback-answer', "Str::replaceMatches('/(a)/', fn () => '\$1 \\\\1 \${1}', 'a')", fn () => Str::replaceMatches('/(a)/', fn () => '$1 \1 ${1}', 'a'));
probe('braces-after-a-backslash', "Str::replaceMatches('/(a)/', '[\\\\{1}]', 'a')", fn () => Str::replaceMatches('/(a)/', '[\{1}]', 'a'));

// preg_replace() reads the patterns and the replacements of a list in order and ignores their keys.
$replace('keyed-replacements', "['/a/', '/b/'], ['x' => 'X', 'y' => 'Y'], 'ab'", ['/a/', '/b/'], ['x' => 'X', 'y' => 'Y'], 'ab');
$replace('keyed-replacements-out-of-order', "['/a/', '/b/'], [1 => 'X', 0 => 'Y'], 'ab'", ['/a/', '/b/'], [1 => 'X', 0 => 'Y'], 'ab');
$replace('keyed-replacements-with-one-text', "['/a/', '/b/'], ['x' => 'X'], 'ab'", ['/a/', '/b/'], ['x' => 'X'], 'ab');
$replace('one-pattern-with-keyed-replacements', "'/a/', ['x' => 'X'], 'ab'", '/a/', ['x' => 'X'], 'ab');
$replace('keyed-patterns', "['p' => '/a/', 'q' => '/b/'], ['X', 'Y'], 'ab'", ['p' => '/a/', 'q' => '/b/'], ['X', 'Y'], 'ab');
$replace('keyed-patterns-out-of-order', "[1 => '/a/', 0 => '/b/'], ['X', 'Y'], 'ab'", [1 => '/a/', 0 => '/b/'], ['X', 'Y'], 'ab');
$replace('keyed-patterns-and-replacements', "['p' => '/a/', 'q' => '/b/'], ['q' => 'X', 'p' => 'Y'], 'ab'", ['p' => '/a/', 'q' => '/b/'], ['q' => 'X', 'p' => 'Y'], 'ab');
$replace('keyed-patterns-with-one-string', "['p' => '/a/', 'q' => '/b/'], 'X', 'ab'", ['p' => '/a/', 'q' => '/b/'], 'X', 'ab');
probe('keyed-patterns-with-a-callback', "Str::replaceMatches(['p' => '/a/', 'q' => '/b/'], \$upper, 'ab')", fn () => Str::replaceMatches(['p' => '/a/', 'q' => '/b/'], $upper, 'ab'));

// preg_replace() casts each item of the subject to a string.
$items = [true, false, null, 1.50, 1 / 3, ['1'], Str::of('1a'), new StringableProbe('1b')];
$shownItems = "[true, false, null, 1.50, 1 / 3, ['1'], Str::of('1a'), new StringableProbe('1b')]";

probe('subject-items-of-other-types', "gh203WithNotices(fn () => Str::replaceMatches('/1/', '2', {$shownItems}))", fn () => gh203WithNotices(fn () => Str::replaceMatches('/1/', '2', $items)));
probe('subject-items-of-other-types-with-a-callback', "gh203WithNotices(fn () => Str::replaceMatches('/1/', fn () => '2', {$shownItems}))", fn () => gh203WithNotices(fn () => Str::replaceMatches('/1/', fn () => '2', $items)));
probe('subject-item-that-is-an-object', "Str::replaceMatches('/1/', '2', [new DateTime('@0')])", fn () => Str::replaceMatches('/1/', '2', [$x]));
probe('subject-item-that-is-a-closure', "Str::replaceMatches('/1/', '2', [fn () => '1'])", fn () => Str::replaceMatches('/1/', '2', [fn () => '1']));
probe('scalar-subjects', "Str::replaceMatches('/1/', '2', \$subject) for true, false and 1.50", fn () => array_map(fn ($subject) => Str::replaceMatches('/1/', '2', $subject), [true, false, 1.50]));

probe('stringable-patterns', "Str::replaceMatches(Str::of('/(a)/'), '<\$1>', 'ab') and Str::replaceMatches([Str::of('/a/'), '/b/'], ['X', 'Y'], 'ab')", fn () => [Str::replaceMatches(Str::of('/(a)/'), '<$1>', 'ab'), Str::replaceMatches([Str::of('/a/'), '/b/'], ['X', 'Y'], 'ab')]);
probe('pattern-list-with-an-object', "Str::replaceMatches([new DateTime('@0')], 'X', 'ab')", fn () => Str::replaceMatches([$x], 'X', 'ab'));

// A pattern is PCRE's, with its own delimiters, flags and quantifiers.
$replace('lazy-empty-matches', "'/a*?/', 'x', 'aaa'", '/a*?/', 'x', 'aaa');
$replace('end-before-a-final-line-break', "'/a\$/', 'x', \"a\\n\"", '/a$/', 'x', "a\n");
$replace('extended-flag', "'/a b/x', 'X', 'ab a b'", '/a b/x', 'X', 'ab a b');
$replace('other-delimiter', "'#a#', 'x', 'a#a#'", '#a#', 'x', 'a#a#');
$replace('possessive-quantifier', "'/a++/', 'x', 'aa'", '/a++/', 'x', 'aa');

emit();
