<?php

/**
 * Ground truth for SupportHelpers.php::retry, with Sleep faked so each wait is recorded in milliseconds.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

probe(
    'retry-succeeds-after-failures',
    'retry(3, $callback, 100) with two failures',
    fn () => retryProbe(fn ($callback) => retry(3, $callback, 100), 2),
);
probe(
    'retry-rethrows-last-error',
    'retry(3, $callback, 100) always failing',
    fn () => retryProbe(fn ($callback) => retry(3, $callback, 100), 99),
);
probe(
    'retry-backoff-list',
    'retry([10, 20], $callback) with two failures',
    fn () => retryProbe(fn ($callback) => retry([10, 20], $callback), 2),
);
probe(
    'retry-backoff-list-exhausted',
    'retry([50, 100, 200], $callback) always failing',
    fn () => retryProbe(fn ($callback) => retry([50, 100, 200], $callback), 99),
);
probe(
    'retry-sleep-closure',
    'retry(3, $callback, fn ($attempt, $e) => $attempt * 10) with two failures',
    fn () => retryProbe(fn ($callback) => retry(3, $callback, fn ($attempt, $e) => $attempt * 10), 2),
);
probe(
    'retry-sleep-closure-receives-error',
    'retry(2, $callback, $closure) records the attempt and error the sleep closure receives',
    function () {
        $seen = [];

        retryProbe(function ($callback) use (&$seen) {
            return retry(2, $callback, function ($attempt, $e) use (&$seen) {
                $seen[] = [$attempt, $e->getMessage()];

                return 1;
            });
        }, 1);

        return $seen;
    },
);
probe(
    'retry-sleep-closure-zero',
    'retry(2, $callback, fn () => 0) with one failure',
    fn () => retryProbe(fn ($callback) => retry(2, $callback, fn () => 0), 1),
);
probe(
    'retry-when-true',
    'retry(2, $callback, 100, fn ($e) => true) with one failure',
    fn () => retryProbe(fn ($callback) => retry(2, $callback, 100, fn ($e) => true), 1),
);
probe(
    'retry-when-false',
    'retry(3, $callback, 100, fn ($e) => false) with one failure',
    fn () => retryProbe(fn ($callback) => retry(3, $callback, 100, fn ($e) => false), 1),
);
probe(
    'retry-when-receives-error',
    'retry(2, $callback, 100, $when) records the error the when callback receives',
    function () {
        $seen = [];

        retryProbe(function ($callback) use (&$seen) {
            return retry(2, $callback, 100, function ($e) use (&$seen) {
                $seen[] = $e->getMessage();

                return true;
            });
        }, 1);

        return $seen;
    },
);
probe(
    'retry-fractional-times',
    'retry(2.5, $callback, 100) always failing',
    fn () => retryProbe(fn ($callback) => retry(2.5, $callback, 100), 99),
);
probe(
    'retry-zero-times',
    'retry(0, $callback, 100) always failing',
    fn () => retryProbe(fn ($callback) => retry(0, $callback, 100), 99),
);
probe(
    'retry-zero-times-succeeds',
    'retry(0, $callback, 100) with no failure',
    fn () => retryProbe(fn ($callback) => retry(0, $callback, 100), 0),
);
probe(
    'retry-zero-sleep',
    'retry(3, $callback, 0) with two failures',
    fn () => retryProbe(fn ($callback) => retry(3, $callback, 0), 2),
);
probe(
    'retry-throwable-base',
    'retry(2, $callback, 100) retries an Error, not only an Exception',
    fn () => retryProbe(fn ($callback) => retry(2, $callback, 100), 1, Error::class),
);

foreach (['infinite' => 'INF', 'nan' => 'NAN'] as $name => $constant) {
    $wait = constant($constant);

    probe(
        "retry-{$name}-sleep",
        "retry(2, \$callback, {$constant}), retry(2, \$callback, fn () => {$constant}) and retry([{$constant}], \$callback) with one failure",
        fn () => [
            'scalar' => retryProbe(fn ($callback) => retry(2, $callback, $wait), 1),
            'closure' => retryProbe(fn ($callback) => retry(2, $callback, fn () => $wait), 1),
            'backoff' => retryProbe(fn ($callback) => retry([$wait], $callback), 1),
        ],
    );
}
probe(
    'retry-negative-infinite-sleep',
    'retry(2, $callback, -INF), retry(2, $callback, fn () => -INF) and retry([-INF], $callback) with one failure',
    fn () => [
        'scalar' => retryProbe(fn ($callback) => retry(2, $callback, -INF), 1),
        'closure' => retryProbe(fn ($callback) => retry(2, $callback, fn () => -INF), 1),
        'backoff' => retryProbe(fn ($callback) => retry([-INF], $callback), 1),
    ],
);

emit();
