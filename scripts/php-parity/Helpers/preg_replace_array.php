<?php

/**
 * Ground truth for SupportHelpers.php::preg_replace_array.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

probe(
    'preg-replace-array-named-placeholders',
    "preg_replace_array('/:[a-z_]+/', ['8:30', '9:00'], 'The event will take place between :start and :end')",
    fn () => preg_replace_array('/:[a-z_]+/', ['8:30', '9:00'], 'The event will take place between :start and :end'),
);
probe('preg-replace-array-one', "preg_replace_array('/%s/', ['Taylor'], 'Hi, %s')", fn () => preg_replace_array('/%s/', ['Taylor'], 'Hi, %s'));
probe('preg-replace-array-two', "preg_replace_array('/%s/', ['Taylor', 'Otwell'], 'Hi, %s %s')", fn () => preg_replace_array('/%s/', ['Taylor', 'Otwell'], 'Hi, %s %s'));
probe('preg-replace-array-no-replacements', "preg_replace_array('/%s/', [], 'Hi, %s %s')", fn () => preg_replace_array('/%s/', [], 'Hi, %s %s'));
probe('preg-replace-array-more-replacements', "preg_replace_array('/%s/', ['a', 'b', 'c'], 'Hi')", fn () => preg_replace_array('/%s/', ['a', 'b', 'c'], 'Hi'));
probe('preg-replace-array-empty-pattern', "preg_replace_array('//', [], '')", fn () => preg_replace_array('//', [], ''));
probe('preg-replace-array-empty-subject', "preg_replace_array('/%s/', ['a'], '')", fn () => preg_replace_array('/%s/', ['a'], ''));
probe('preg-replace-array-sparse-keys', "preg_replace_array('/%s/', [2 => 'A', 10 => 'B'], '%s %s')", fn () => preg_replace_array('/%s/', [2 => 'A', 10 => 'B'], '%s %s'));
probe('preg-replace-array-string-keys', "preg_replace_array('/%s/', ['first' => 'A', 'second' => 'B'], '%s %s')", fn () => preg_replace_array('/%s/', ['first' => 'A', 'second' => 'B'], '%s %s'));
probe('preg-replace-array-falsy-values', "preg_replace_array('/%s/', ['0', 0, false, null], '%s|%s|%s|%s')", fn () => preg_replace_array('/%s/', ['0', 0, false, null], '%s|%s|%s|%s'));
probe('preg-replace-array-scalar-casts', "preg_replace_array('/%s/', [1, true, null, 1.5], '%s|%s|%s|%s')", fn () => preg_replace_array('/%s/', [1, true, null, 1.5], '%s|%s|%s|%s'));
probe(
    'preg-replace-array-dollar-sequences',
    "preg_replace_array('/%s/', ['\$0', '\\\\1', '\$1'], '%s %s %s')",
    fn () => preg_replace_array('/%s/', ['$0', '\\1', '$1'], '%s %s %s'),
);
probe('preg-replace-array-pointer-not-at-start', "preg_replace_array('/%s/', \$pointerArray, 'Hi, %s %s')", function () {
    $pointerArray = ['Taylor', 'Otwell'];

    next($pointerArray);

    return preg_replace_array('/%s/', $pointerArray, 'Hi, %s %s');
});

emit();
