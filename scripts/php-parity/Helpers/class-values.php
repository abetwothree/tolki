<?php

/**
 * Ground truth for a class name passed to data_get() and data_has() as a key.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

probe('data_get-class-key', 'data_get(gh196Rows(), Gh196Panel::class)', fn () => data_get(gh196Rows(), Gh196Panel::class));
probe('data_get-class-key-default', 'data_get(gh196Rows(), Gh196Panel::class, \'default\')', fn () => data_get(gh196Rows(), Gh196Panel::class, 'default'));
probe('data_has-class-key', 'data_has(gh196Rows(), Gh196Panel::class)', fn () => data_has(gh196Rows(), Gh196Panel::class));
probe('data_get-class-key-closure-default', 'data_get(gh196Rows(), Gh196Panel::class, fn () => \'x\')', fn () => data_get(gh196Rows(), Gh196Panel::class, fn () => 'x'));
probe('data_get-class-key-matches-fqcn-key', 'data_get([Gh196Panel::class => 1], Gh196Panel::class)', fn () => data_get([Gh196Panel::class => 1], Gh196Panel::class));
probe('data_has-class-key-matches-fqcn-key', 'data_has([Gh196Panel::class => 1], Gh196Panel::class)', fn () => data_has([Gh196Panel::class => 1], Gh196Panel::class));

emit();
