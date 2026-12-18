<?php

/**
 * Ground truth for Translator::choice().
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

$t3 = ['en' => ['apples' => '{0} none|{1} one|[2,*] :count apples', ':count foos' => '{1} :count foos|[2,*] :count foos', 'files' => 'file|files'], 'ru' => ['files' => 'файл|файла|файлов']];

probe('choice-fills-count', "t(T3)->choice('apples', 3)", fn () => langTranslator($t3)->choice('apples', 3));
probe('choice-exact-one', "t(T3)->choice('apples', 1)", fn () => langTranslator($t3)->choice('apples', 1));
probe('choice-custom-count', "t(T3)->choice(':count foos', 1234, ['count' => '1,234'])", fn () => langTranslator($t3)->choice(':count foos', 1234, ['count' => '1,234']));
probe('choice-counts-list', "t(T3)->choice('apples', ['a', 'b', 'c'])", fn () => langTranslator($t3)->choice('apples', ['a', 'b', 'c']));
probe('choice-counts-assoc-array', "t(T3)->choice('apples', ['a' => 1, 'b' => 2])", fn () => langTranslator($t3)->choice('apples', ['a' => 1, 'b' => 2]));
probe('choice-counts-collection', "t(T3)->choice('apples', collect([1, 2, 3]))", fn () => langTranslator($t3)->choice('apples', collect([1, 2, 3])));
probe('choice-float', "t(T3)->choice('apples', 1.2)", fn () => langTranslator($t3)->choice('apples', 1.2));
probe('choice-null-count-is-filled', "t(T3)->choice('apples', 3, ['count' => null])", fn () => langTranslator($t3)->choice('apples', 3, ['count' => null]));
probe('choice-list-replace-gains-count', "t([])->choice(':0 :count', 2, ['z'])", fn () => langTranslator([])->choice(':0 :count', 2, ['z']));
probe('choice-uses-fallback-locale-rule', "langTranslator(T3, 'cs', 'en')->choice('files', 5)", fn () => langTranslator($t3, 'cs', 'en')->choice('files', 5));
probe('choice-uses-own-locale-rule', "langTranslator(T3, 'ru', 'en')->choice('files', 5)", fn () => langTranslator($t3, 'ru', 'en')->choice('files', 5));
probe('choice-locale-argument', "langTranslator(T3, 'en', 'en')->choice('files', 5, [], 'ru')", fn () => langTranslator($t3, 'en', 'en')->choice('files', 5, [], 'ru'));
probe('choice-locale-zero-arg', "langTranslator(T3, 'ru', 'en')->choice('files', 5, [], '0')", fn () => langTranslator($t3, 'ru', 'en')->choice('files', 5, [], '0'));
probe('choice-reads-a-fallback-json-line', "langTranslator(['es' => [], 'en' => [':n apples' => '{1} :n apple|[2,*] :n apples']], 'es', 'en')->choice(':n apples', 1, ['n' => 1])", fn () => langTranslator(['es' => [], 'en' => [':n apples' => '{1} :n apple|[2,*] :n apples']], 'es', 'en')->choice(':n apples', 1, ['n' => 1]));
probe('choice-without-fallback-uses-first-form', "t([])->choice('item|items', 5)", fn () => langTranslator([])->choice('item|items', 5));
probe('choice-with-fallback-uses-its-rule', "langTranslator([], 'en', 'en')->choice('item|items', 5)", fn () => langTranslator([], 'en', 'en')->choice('item|items', 5));

probe('choice-on-a-group-throws', "langTranslator(['en' => ['g' => ['a' => 'A']]])->choice('g', 2)", fn () => langTranslator(['en' => ['g' => ['a' => 'A']]])->choice('g', 2));
probe('choice-on-a-json-number-line', "langTranslator(['en' => ['n' => 5]])->choice('n', 2)", fn () => langTranslator(['en' => ['n' => 5]])->choice('n', 2));

// is_countable() is false for each of these, so choice() passes the value on as given.
probe('choice-nan', "t(T3)->choice('apples', NAN)", fn () => @langTranslator($t3)->choice('apples', NAN));
probe('choice-numeric-string', "t(T3)->choice('apples', '5')", fn () => langTranslator($t3)->choice('apples', '5'));
probe('choice-null-number', "t(T3)->choice('apples', null)", fn () => langTranslator($t3)->choice('apples', null));

// The plural table spells locales with an underscore, so pt-BR takes the default rule and pt_BR its own.
probe('choice-hyphen-locale-uses-default-rule', "t(['pt-BR' => ['g' => ['a' => 'one|many']]], 'pt-BR')->choice('g.a', 0)", fn () => langTranslator(['pt-BR' => ['g' => ['a' => 'one|many']]], 'pt-BR')->choice('g.a', 0));
probe('choice-underscore-locale-uses-its-rule', "t(['pt_BR' => ['g' => ['a' => 'one|many']]], 'pt_BR')->choice('g.a', 0)", fn () => langTranslator(['pt_BR' => ['g' => ['a' => 'one|many']]], 'pt_BR')->choice('g.a', 0));

// choice() takes the first of these locales that has the key, so fr_CA reaches fr's line and fr's plural rule.
$fr = fn ($t) => tap($t, fn ($t) => $t->determineLocalesUsing(fn (array $l) => array_merge($l, ['fr'])));

probe('choice-determined-locale-group-zero', "\$fr(langTranslator(['fr' => ['messages' => ['apples' => 'une|des']], 'en' => ['messages' => []]], 'fr_CA', 'en'))->choice('messages.apples', 0)", fn () => $fr(langTranslator(['fr' => ['messages' => ['apples' => 'une|des']], 'en' => ['messages' => []]], 'fr_CA', 'en'))->choice('messages.apples', 0));
probe('choice-determined-locale-group-two', "\$fr(langTranslator(['fr' => ['messages' => ['apples' => 'une|des']], 'en' => ['messages' => []]], 'fr_CA', 'en'))->choice('messages.apples', 2)", fn () => $fr(langTranslator(['fr' => ['messages' => ['apples' => 'une|des']], 'en' => ['messages' => []]], 'fr_CA', 'en'))->choice('messages.apples', 2));
probe('choice-determined-locale-json-zero', "\$fr(langTranslator(['fr' => ['apples' => 'une pomme|des pommes'], 'en' => []], 'fr_CA', 'en'))->choice('apples', 0)", fn () => $fr(langTranslator(['fr' => ['apples' => 'une pomme|des pommes'], 'en' => []], 'fr_CA', 'en'))->choice('apples', 0));
probe('choice-tries-only-the-determined-locales', "tap(langTranslator(['de' => ['messages' => ['apples' => 'ein|viele']]]), fn (\$t) => \$t->determineLocalesUsing(fn () => ['de']))->choice('messages.apples', 0)", fn () => tap(langTranslator(['de' => ['messages' => ['apples' => 'ein|viele']]]), fn ($t) => $t->determineLocalesUsing(fn () => ['de']))->choice('messages.apples', 0));
probe('choice-tries-the-requested-locale-first', "tap(langTranslator(['fr' => ['messages' => ['apples' => 'une|des']], 'de' => ['messages' => ['apples' => 'ein|viele']]], 'fr'), fn (\$t) => \$t->determineLocalesUsing(fn () => ['de']))->choice('messages.apples', 0)", fn () => tap(langTranslator(['fr' => ['messages' => ['apples' => 'une|des']], 'de' => ['messages' => ['apples' => 'ein|viele']]], 'fr'), fn ($t) => $t->determineLocalesUsing(fn () => ['de']))->choice('messages.apples', 0));
probe('choice-without-resolver-keeps-key', "langTranslator(['fr' => ['messages' => ['apples' => 'une|des']], 'en' => ['messages' => []]], 'fr_CA', 'en')->choice('messages.apples', 0)", fn () => langTranslator(['fr' => ['messages' => ['apples' => 'une|des']], 'en' => ['messages' => []]], 'fr_CA', 'en')->choice('messages.apples', 0));

emit();
