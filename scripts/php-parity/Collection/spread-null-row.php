<?php

/**
 * Ground truth for a null row in Collection::eachSpread() and Collection::mapSpread().
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Collection;

// The null rows in eachSpread.php and mapSpread.php ran before laravel/framework#62955, which changed the answer.
probe('eachSpread-null-row', 'collect([null, [1]])->eachSpread(fn (...$a) => null)', fn () => (new Collection([null, [1]]))->eachSpread(fn (...$a) => null)->all());
probe('eachSpread-null-row-keyed', "collect(['x' => null])->eachSpread(fn (...\$a) => null)", fn () => (new Collection(['x' => null]))->eachSpread(fn (...$a) => null)->all());
probe('mapSpread-null-row', 'collect([null, [1]])->mapSpread(fn (...$a) => $a)', fn () => (new Collection([null, [1]]))->mapSpread(fn (...$a) => $a)->all());
probe('mapSpread-null-row-keyed', "collect(['x' => null])->mapSpread(fn (...\$a) => \$a)", fn () => (new Collection(['x' => null]))->mapSpread(fn (...$a) => $a)->all());

emit();
