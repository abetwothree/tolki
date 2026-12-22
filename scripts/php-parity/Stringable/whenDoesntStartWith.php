<?php

/**
 * Ground truth for Stringable::whenDoesntStartWith().
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Str;

probe('whenDoesntStartWith-runs', '(string) Str::of(\'subject\')->whenDoesntStartWith(\'x\', fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->whenDoesntStartWith('x', fn () => 'ran', fn () => 'default'));
probe('whenDoesntStartWith-skips', '(string) Str::of(\'subject\')->whenDoesntStartWith(\'sub\', fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->whenDoesntStartWith('sub', fn () => 'ran', fn () => 'default'));
probe('whenDoesntStartWith-list-runs', '(string) Str::of(\'subject\')->whenDoesntStartWith([\'x\', \'y\'], fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->whenDoesntStartWith(['x', 'y'], fn () => 'ran', fn () => 'default'));
probe('whenDoesntStartWith-list-skips', '(string) Str::of(\'subject\')->whenDoesntStartWith([\'x\', \'sub\'], fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->whenDoesntStartWith(['x', 'sub'], fn () => 'ran', fn () => 'default'));
probe('whenDoesntStartWith-empty-needle-runs', '(string) Str::of(\'subject\')->whenDoesntStartWith(\'\', fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->whenDoesntStartWith('', fn () => 'ran', fn () => 'default'));

emit();
