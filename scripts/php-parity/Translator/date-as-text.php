<?php

/**
 * Ground truth for a Carbon date as a replacement of Translator::get() and ::choice().
 * $d is carbonDate() in the zone the label ends with.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Carbon;

date_default_timezone_set('UTC');

foreach (['utc' => 'UTC', 'new-york' => 'America/New_York'] as $zone => $timezone) {
    $date = carbonDate($timezone);
    $translator = langTranslator(['en' => ['m' => [
        'd' => 'at :d', 'D' => 'at :D', 'Dd' => 'at :Dd', 'count' => '{0} none|[1,*] :count :d',
    ]]]);
    $handled = langTranslator(['en' => ['m' => ['d' => 'at :d', 'D' => 'at :D']]]);
    $handled->stringable(fn (Carbon $carbon) => 'handled ' . $carbon->year);
    $rows = [
        'get-placeholder' => [
            '$t->get(\'m.d\', [\'d\' => $d]) over \'at :d\'',
            fn () => $translator->get('m.d', ['d' => $date]),
        ],
        'get-upper-case-placeholder' => [
            '$t->get(\'m.D\', [\'d\' => $d]) over \'at :D\'',
            fn () => $translator->get('m.D', ['d' => $date]),
        ],
        'get-upper-first-placeholder' => [
            '$t->get(\'m.Dd\', [\'dd\' => $d]) over \'at :Dd\'',
            fn () => $translator->get('m.Dd', ['dd' => $date]),
        ],
        'choice-placeholder' => [
            '$t->choice(\'m.count\', 2, [\'d\' => $d]) over \'{0} none|[1,*] :count :d\'',
            fn () => $translator->choice('m.count', 2, ['d' => $date]),
        ],
        'stringable-handler' => [
            '$t->stringable(fn (Carbon $c) => \'handled \' . $c->year); $t->get(\'m.d\', [\'d\' => $d])',
            fn () => $handled->get('m.d', ['d' => $date]),
        ],
        'stringable-handler-upper-case' => [
            '$t->stringable(fn (Carbon $c) => \'handled \' . $c->year); $t->get(\'m.D\', [\'d\' => $d])',
            fn () => $handled->get('m.D', ['d' => $date]),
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
