<?php

/**
 * Ground truth for what Translator counts in choice(), and for a class name against a closure as a replacement.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

$choice = ['en' => ['one|many' => 'one|many']];

probe('choice-counts-one-key', "langTranslator(['en' => ['one|many' => 'one|many']])->choice('one|many', ['a' => 1])", fn () => langTranslator($choice)->choice('one|many', ['a' => 1]));
probe('choice-counts-two-keys', "langTranslator(['en' => ['one|many' => 'one|many']])->choice('one|many', ['a' => 1, 'b' => 2])", fn () => langTranslator($choice)->choice('one|many', ['a' => 1, 'b' => 2]));
probe('choice-counts-an-empty-array', "langTranslator(['en' => ['one|many' => 'one|many']])->choice('one|many', [])", fn () => langTranslator($choice)->choice('one|many', []));
probe('choice-counts-a-countable', "langTranslator(['en' => ['one|many' => 'one|many']])->choice('one|many', new SupportTestCountable(2))", fn () => langTranslator($choice)->choice('one|many', new SupportTestCountable(2)));

// A closure rewrites its tag and fills no placeholder; a class name is text, so it does the opposite.
probe('get-class-name-replacement', "langTranslator([])->get('<b>hi</b> :b :B', ['b' => 'DateTime'])", fn () => langTranslator([])->get('<b>hi</b> :b :B', ['b' => 'DateTime']));
probe('get-closure-replacement', "langTranslator([])->get('<b>hi</b> :b :B', ['b' => fn (\$text) => strtoupper(\$text)])", fn () => langTranslator([])->get('<b>hi</b> :b :B', ['b' => fn ($text) => strtoupper($text)]));
probe('get-closure-gives-a-class-name', "langTranslator([])->get('<b>hi</b>', ['b' => fn () => 'DateTime'])", fn () => langTranslator([])->get('<b>hi</b>', ['b' => fn () => 'DateTime']));

emit();
