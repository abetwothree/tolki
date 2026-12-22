<?php

/**
 * Ground truth for Stringable::when().
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Str;

probe('when-falsy-string-zero', '(string) Str::of(\'subject\')->when(\'0\', fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->when('0', fn () => 'ran', fn () => 'default'));
probe('when-falsy-empty-string', '(string) Str::of(\'subject\')->when(\'\', fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->when('', fn () => 'ran', fn () => 'default'));
probe('when-falsy-int-zero', '(string) Str::of(\'subject\')->when(0, fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->when(0, fn () => 'ran', fn () => 'default'));
probe('when-falsy-float-zero', '(string) Str::of(\'subject\')->when(0.0, fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->when(0.0, fn () => 'ran', fn () => 'default'));
probe('when-falsy-negative-float-zero', '(string) Str::of(\'subject\')->when(-0.0, fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->when(-0.0, fn () => 'ran', fn () => 'default'));
probe('when-falsy-empty-array', '(string) Str::of(\'subject\')->when([], fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->when([], fn () => 'ran', fn () => 'default'));
probe('when-falsy-null', '(string) Str::of(\'subject\')->when(null, fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->when(null, fn () => 'ran', fn () => 'default'));
probe('when-falsy-false', '(string) Str::of(\'subject\')->when(false, fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->when(false, fn () => 'ran', fn () => 'default'));

probe('when-truthy-string-double-zero', '(string) Str::of(\'subject\')->when(\'00\', fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->when('00', fn () => 'ran', fn () => 'default'));
probe('when-truthy-string-zero-point-zero', '(string) Str::of(\'subject\')->when(\'0.0\', fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->when('0.0', fn () => 'ran', fn () => 'default'));
probe('when-truthy-space', '(string) Str::of(\'subject\')->when(\' \', fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->when(' ', fn () => 'ran', fn () => 'default'));
probe('when-truthy-nan', '(string) Str::of(\'subject\')->when(NAN, fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->when(NAN, fn () => 'ran', fn () => 'default'));
probe('when-truthy-array-of-zero', '(string) Str::of(\'subject\')->when([0], fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->when([0], fn () => 'ran', fn () => 'default'));
probe('when-truthy-object', '(string) Str::of(\'subject\')->when(new stdClass, fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->when(new stdClass, fn () => 'ran', fn () => 'default'));
probe('when-truthy-empty-stringable', '(string) Str::of(\'subject\')->when(Str::of(\'\'), fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->when(Str::of(''), fn () => 'ran', fn () => 'default'));
probe('when-truthy-empty-collection', '(string) Str::of(\'subject\')->when(collect([]), fn () => \'ran\', fn () => \'default\')', fn () => (string) Str::of('subject')->when(collect([]), fn () => 'ran', fn () => 'default'));

probe('when-closure-condition-receives-instance', '$s = Str::of(\'subject\'); (string) $s->when(fn ($arg) => $arg === $s ? \'same instance\' : \'\', fn ($self, $value) => $value)', function () {
    $s = Str::of('subject');
    return (string) $s->when(fn ($arg) => $arg === $s ? 'same instance' : '', fn ($self, $value) => $value);
});
probe('when-class-name-condition-is-value', 'Str::of(\'subject\')->when(Gh196Panel::class, fn ($s, $v) => [\'ran\', $v], fn () => [\'default\'])', fn () => Str::of('subject')->when(Gh196Panel::class, fn ($s, $v) => ['ran', $v], fn () => ['default']));
probe('when-callback-returns-scalar', '[Str::of(\'subject\')->when(true, fn () => false), Str::of(\'subject\')->when(true, fn () => 42)]', fn () => [Str::of('subject')->when(true, fn () => false), Str::of('subject')->when(true, fn () => 42)]);
probe('when-callback-returns-null', '$s = Str::of(\'subject\'); [$s->when(true, fn () => null) === $s, (string) $s->when(true, fn () => null)]', function () {
    $s = Str::of('subject');
    return [$s->when(true, fn () => null) === $s, (string) $s->when(true, fn () => null)];
});
probe('when-default-receives-value', 'Str::of(\'subject\')->when(0, fn () => \'ran\', fn ($s, $v) => var_export($v, true))', fn () => Str::of('subject')->when(0, fn () => 'ran', fn ($s, $v) => var_export($v, true)));
probe('when-closure-condition-default-value', 'Str::of(\'subject\')->when(fn () => 0, fn () => \'ran\', fn ($s, $v) => var_export($v, true))', fn () => Str::of('subject')->when(fn () => 0, fn () => 'ran', fn ($s, $v) => var_export($v, true)));
probe('when-null-callback-throws', 'Str::of(\'subject\')->when(true, null)', fn () => Str::of('subject')->when(true, null));
probe('when-null-callback-untaken', '$s = Str::of(\'subject\'); $s->when(false, null) === $s', function () {
    $s = Str::of('subject');
    return $s->when(false, null) === $s;
});
probe('whenEmpty-null-callback-throws', 'Str::of(\'\')->whenEmpty(null)', fn () => Str::of('')->whenEmpty(null));
probe('when-callback-receives-instance', '$s = Str::of(\'subject\'); $s->when(2, fn ($self, $v) => [$self === $s, $v])', function () {
    $s = Str::of('subject');
    return $s->when(2, fn ($self, $v) => [$self === $s, $v]);
});

emit();
