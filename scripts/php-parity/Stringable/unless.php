<?php

/**
 * Ground truth for Stringable::unless().
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Str;

probe('unless-falsy-string-zero', '(string) Str::of(\'subject\')->unless(\'0\', fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->unless('0', fn () => 'ran', fn () => 'default'));
probe('unless-falsy-empty-string', '(string) Str::of(\'subject\')->unless(\'\', fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->unless('', fn () => 'ran', fn () => 'default'));
probe('unless-falsy-int-zero', '(string) Str::of(\'subject\')->unless(0, fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->unless(0, fn () => 'ran', fn () => 'default'));
probe('unless-falsy-float-zero', '(string) Str::of(\'subject\')->unless(0.0, fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->unless(0.0, fn () => 'ran', fn () => 'default'));
probe('unless-falsy-negative-float-zero', '(string) Str::of(\'subject\')->unless(-0.0, fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->unless(-0.0, fn () => 'ran', fn () => 'default'));
probe('unless-falsy-empty-array', '(string) Str::of(\'subject\')->unless([], fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->unless([], fn () => 'ran', fn () => 'default'));
probe('unless-falsy-null', '(string) Str::of(\'subject\')->unless(null, fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->unless(null, fn () => 'ran', fn () => 'default'));
probe('unless-falsy-false', '(string) Str::of(\'subject\')->unless(false, fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->unless(false, fn () => 'ran', fn () => 'default'));

probe('unless-truthy-string-double-zero', '(string) Str::of(\'subject\')->unless(\'00\', fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->unless('00', fn () => 'ran', fn () => 'default'));
probe('unless-truthy-string-zero-point-zero', '(string) Str::of(\'subject\')->unless(\'0.0\', fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->unless('0.0', fn () => 'ran', fn () => 'default'));
probe('unless-truthy-space', '(string) Str::of(\'subject\')->unless(\' \', fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->unless(' ', fn () => 'ran', fn () => 'default'));
probe('unless-truthy-nan', '(string) Str::of(\'subject\')->unless(NAN, fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->unless(NAN, fn () => 'ran', fn () => 'default'));
probe('unless-truthy-array-of-zero', '(string) Str::of(\'subject\')->unless([0], fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->unless([0], fn () => 'ran', fn () => 'default'));
probe('unless-truthy-object', '(string) Str::of(\'subject\')->unless(new stdClass, fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->unless(new stdClass, fn () => 'ran', fn () => 'default'));
probe('unless-truthy-empty-stringable', '(string) Str::of(\'subject\')->unless(Str::of(\'\'), fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->unless(Str::of(''), fn () => 'ran', fn () => 'default'));
probe('unless-truthy-empty-collection', '(string) Str::of(\'subject\')->unless(collect([]), fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->unless(collect([]), fn () => 'ran', fn () => 'default'));

probe('unless-closure-condition-receives-instance', '$s = Str::of(\'subject\'); (string) $s->unless(fn ($arg) => $arg === $s ? \'0\' : \'other instance\', fn ($self, $value) => $value)', function () {
    $s = Str::of('subject');
    return (string) $s->unless(fn ($arg) => $arg === $s ? '0' : 'other instance', fn ($self, $value) => $value);
});
probe('unless-class-name-condition-is-value', 'Str::of(\'subject\')->unless(Gh196Panel::class, fn () => [\'ran\'], fn ($s, $v) => [\'default\', $v])', fn () => Str::of('subject')->unless(Gh196Panel::class, fn () => ['ran'], fn ($s, $v) => ['default', $v]));
probe('unless-callback-returns-scalar', '[Str::of(\'subject\')->unless(false, fn () => false), Str::of(\'subject\')->unless(false, fn () => 42)]', fn () => [Str::of('subject')->unless(false, fn () => false), Str::of('subject')->unless(false, fn () => 42)]);
probe('unless-callback-returns-null', '$s = Str::of(\'subject\'); [$s->unless(false, fn () => null) === $s, (string) $s->unless(false, fn () => null)]', function () {
    $s = Str::of('subject');
    return [$s->unless(false, fn () => null) === $s, (string) $s->unless(false, fn () => null)];
});
probe('unless-default-receives-value', 'Str::of(\'subject\')->unless(1, fn () => \'ran\', fn ($s, $v) => var_export($v, true))', fn () => Str::of('subject')->unless(1, fn () => 'ran', fn ($s, $v) => var_export($v, true)));
probe('unless-closure-condition-default-value', 'Str::of(\'subject\')->unless(fn () => 1, fn () => \'ran\', fn ($s, $v) => var_export($v, true))', fn () => Str::of('subject')->unless(fn () => 1, fn () => 'ran', fn ($s, $v) => var_export($v, true)));
probe('unless-null-callback-throws', 'Str::of(\'subject\')->unless(false, null)', fn () => Str::of('subject')->unless(false, null));
probe('unless-null-callback-untaken', '$s = Str::of(\'subject\'); $s->unless(true, null) === $s', function () {
    $s = Str::of('subject');
    return $s->unless(true, null) === $s;
});
probe('unless-callback-receives-instance', '$s = Str::of(\'subject\'); $s->unless(0, fn ($self, $v) => [$self === $s, $v])', function () {
    $s = Str::of('subject');
    return $s->unless(0, fn ($self, $v) => [$self === $s, $v]);
});

emit();
