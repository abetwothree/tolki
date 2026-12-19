<?php

/**
 * Ground truth for SupportHelpers.php::class_basename.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

probe('class-basename-namespaced', "class_basename('Foo\\\\Bar\\\\Baz')", fn () => class_basename('Foo\Bar\Baz'));
probe('class-basename-bare', "class_basename('Baz')", fn () => class_basename('Baz'));
probe('class-basename-leading-backslash', "class_basename('\\\\Baz')", fn () => class_basename('\Baz'));
probe('class-basename-doubled-backslashes', "class_basename('\\\\\\\\Baz\\\\')", fn () => class_basename('\\\\Baz\\'));
probe('class-basename-trailing-backslash', "class_basename('\\\\Foo\\\\Bar\\\\Baz\\\\')", fn () => class_basename('\Foo\Bar\Baz\\'));
probe('class-basename-mixed-slashes', "class_basename('\\\\Foo/Bar\\\\Baz/')", fn () => class_basename('\Foo/Bar\Baz/'));
probe('class-basename-forward-slashes', "class_basename('/Foo/Bar/Baz/')", fn () => class_basename('/Foo/Bar/Baz/'));
probe('class-basename-repeated-slashes', "class_basename('/Foo///Bar/Baz//')", fn () => class_basename('/Foo///Bar/Baz//'));
probe('class-basename-std-class', 'class_basename(new stdClass())', fn () => class_basename(new stdClass()));
probe('class-basename-namespaced-object', 'class_basename(new SupportTestNamed())', fn () => class_basename(new SupportTestNamed()));
probe('class-basename-int', 'class_basename(1)', fn () => class_basename(1));
probe('class-basename-digit-string', "class_basename('1')", fn () => class_basename('1'));
probe('class-basename-empty', "class_basename('')", fn () => class_basename(''));
probe('class-basename-one-backslash', "class_basename('\\\\')", fn () => class_basename('\\'));
probe('class-basename-two-backslashes', "class_basename('\\\\\\\\')", fn () => class_basename('\\\\'));
probe('class-basename-one-slash', "class_basename('/')", fn () => class_basename('/'));
probe('class-basename-three-slashes', "class_basename('///')", fn () => class_basename('///'));
probe('class-basename-dot-dot', "class_basename('\\\\Foo\\\\Bar\\\\Baz\\\\..\\\\')", fn () => class_basename('\Foo\Bar\Baz\\..\\'));

emit();
