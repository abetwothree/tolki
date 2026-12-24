<?php

/**
 * Ground truth for === on rows with a key named "constructor", which every JavaScript object also inherits.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

$row = ['constructor' => 'a', 'n' => 1];
$swapped = ['n' => 1, 'constructor' => 'a'];

probe('uniqueStrict', "collect([\$row, \$row])->uniqueStrict()->all()", fn () => collect([$row, $row])->uniqueStrict()->all());
probe('uniqueStrict-another-key-order', "collect([\$row, \$swapped])->uniqueStrict()->all()", fn () => collect([$row, $swapped])->uniqueStrict()->all());
probe('containsStrict', "collect([\$row])->containsStrict(\$row)", fn () => collect([$row])->containsStrict($row));
probe('containsStrict-another-key-order', "collect([\$row])->containsStrict(\$swapped)", fn () => collect([$row])->containsStrict($swapped));
probe('whereStrict', "collect([['by' => \$row]])->whereStrict('by', \$row)->all()", fn () => collect([['by' => $row]])->whereStrict('by', $row)->all());
probe('whereInStrict', "collect([['by' => \$row]])->whereInStrict('by', [\$row])->all()", fn () => collect([['by' => $row]])->whereInStrict('by', [$row])->all());
probe('search-strict', "collect(['x' => 1, 'y' => \$row])->search(\$row, true)", fn () => collect(['x' => 1, 'y' => $row])->search($row, true));

emit();
