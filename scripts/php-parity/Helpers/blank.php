<?php

/**
 * Ground truth for SupportHelpers.php::blank.
 */

declare(strict_types=1);

use Illuminate\Support\Collection;
use Illuminate\Support\Str;

require __DIR__ . '/../bootstrap.php';

probe('blank-null', 'blank(null)', fn () => blank(null));
probe('blank-empty-string', 'blank(\'\')', fn () => blank(''));
probe('blank-spaces', 'blank(\'   \')', fn () => blank('   '));
probe('blank-newline-tab', 'blank("\\n\\t")', fn () => blank("\n\t"));
probe('blank-nul', 'blank("\\0")', fn () => blank("\0"));
probe('blank-vertical-tab-form-feed', 'blank("\\v\\f")', fn () => blank("\v\f"));
probe('blank-nbsp', 'blank("\\u{00A0}")', fn () => blank("\u{00A0}"));
probe('blank-em-space', 'blank("\\u{2003}")', fn () => blank("\u{2003}"));
probe('blank-zero-string', 'blank(\'0\')', fn () => blank('0'));
probe('blank-a', 'blank(\'a\')', fn () => blank('a'));
probe('blank-padded-a', 'blank(\' a \')', fn () => blank(' a '));
probe('blank-zero', 'blank(0)', fn () => blank(0));
probe('blank-minus-one', 'blank(-1)', fn () => blank(-1));
probe('blank-zero-float', 'blank(0.0)', fn () => blank(0.0));
probe('blank-minus-zero', 'blank(-0.0)', fn () => blank(-0.0));
probe('blank-nan', 'blank(NAN)', fn () => blank(NAN));
probe('blank-inf', 'blank(INF)', fn () => blank(INF));
probe('blank-true', 'blank(true)', fn () => blank(true));
probe('blank-false', 'blank(false)', fn () => blank(false));
probe('blank-empty-array', 'blank([])', fn () => blank([]));
probe('blank-list-of-zero', 'blank([0])', fn () => blank([0]));
probe('blank-list-of-null', 'blank([null])', fn () => blank([null]));
probe('blank-keyed-null', 'blank([\'a\' => null])', fn () => blank(['a' => null]));
probe('blank-std-class', 'blank(new stdClass)', fn () => blank(new stdClass));
probe('blank-plain-object', 'blank((object) [])', fn () => blank((object) []));
probe('blank-closure', 'blank(fn () => 1)', fn () => blank(fn () => 1));
probe('blank-datetime', 'blank(new DateTime(\'@0\'))', fn () => blank(new DateTime('@0')));
probe('blank-empty-collection', 'blank(new Collection([]))', fn () => blank(new Collection([])));
probe('blank-collection-of-zero', 'blank(new Collection([0]))', fn () => blank(new Collection([0])));
probe('blank-empty-array-object', 'blank(new ArrayObject([]))', fn () => blank(new ArrayObject([])));
probe('blank-blank-stringable', 'blank(Str::of(\'  \'))', fn () => blank(Str::of('  ')));
probe('blank-filled-stringable', 'blank(Str::of(\' x \'))', fn () => blank(Str::of(' x ')));
probe('blank-to-string-spaces', 'blank(new SupportTestToString(\'  \'))', fn () => blank(new SupportTestToString('  ')));
probe('blank-countable-zero', 'blank(new SupportTestCountable(0))', fn () => blank(new SupportTestCountable(0)));
probe('blank-enum-case', 'blank(SupportTestEnum::A)', fn () => blank(SupportTestEnum::A));

emit();
