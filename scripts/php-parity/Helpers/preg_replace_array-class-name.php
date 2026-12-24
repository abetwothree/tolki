<?php

/**
 * Ground truth for a class name or a closure in the list of SupportHelpers.php::preg_replace_array.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

probe('preg-replace-array-class-name', "preg_replace_array('/%s/', [Gh196Panel::class], 'Hi, %s')", fn () => preg_replace_array('/%s/', [Gh196Panel::class], 'Hi, %s'));
probe('preg-replace-array-closure', "preg_replace_array('/%s/', [fn () => 'x'], '%s')", fn () => preg_replace_array('/%s/', [fn () => 'x'], '%s'));
probe('preg-replace-array-closure-not-taken', "preg_replace_array('/%s/', ['a', fn () => 'x'], '%s')", fn () => preg_replace_array('/%s/', ['a', fn () => 'x'], '%s'));

emit();
