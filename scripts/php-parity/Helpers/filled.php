<?php

/**
 * Ground truth for SupportHelpers.php::filled.
 */

declare(strict_types=1);

use Illuminate\Support\Collection;
use Illuminate\Support\Str;

require __DIR__ . '/../bootstrap.php';

probe('filled-null', 'filled(null)', fn () => filled(null));
probe('filled-empty-string', 'filled(\'\')', fn () => filled(''));
probe('filled-spaces', 'filled(\'   \')', fn () => filled('   '));
probe('filled-newline-tab', 'filled("\\n\\t")', fn () => filled("\n\t"));
probe('filled-nul', 'filled("\\0")', fn () => filled("\0"));
probe('filled-vertical-tab-form-feed', 'filled("\\v\\f")', fn () => filled("\v\f"));
probe('filled-nbsp', 'filled("\\u{00A0}")', fn () => filled("\u{00A0}"));
probe('filled-em-space', 'filled("\\u{2003}")', fn () => filled("\u{2003}"));
probe('filled-zero-string', 'filled(\'0\')', fn () => filled('0'));
probe('filled-a', 'filled(\'a\')', fn () => filled('a'));
probe('filled-padded-a', 'filled(\' a \')', fn () => filled(' a '));
probe('filled-zero', 'filled(0)', fn () => filled(0));
probe('filled-minus-one', 'filled(-1)', fn () => filled(-1));
probe('filled-zero-float', 'filled(0.0)', fn () => filled(0.0));
probe('filled-minus-zero', 'filled(-0.0)', fn () => filled(-0.0));
probe('filled-nan', 'filled(NAN)', fn () => filled(NAN));
probe('filled-inf', 'filled(INF)', fn () => filled(INF));
probe('filled-true', 'filled(true)', fn () => filled(true));
probe('filled-false', 'filled(false)', fn () => filled(false));
probe('filled-empty-array', 'filled([])', fn () => filled([]));
probe('filled-list-of-zero', 'filled([0])', fn () => filled([0]));
probe('filled-list-of-null', 'filled([null])', fn () => filled([null]));
probe('filled-keyed-null', 'filled([\'a\' => null])', fn () => filled(['a' => null]));
probe('filled-std-class', 'filled(new stdClass)', fn () => filled(new stdClass));
probe('filled-plain-object', 'filled((object) [])', fn () => filled((object) []));
probe('filled-closure', 'filled(fn () => 1)', fn () => filled(fn () => 1));
probe('filled-datetime', 'filled(new DateTime(\'@0\'))', fn () => filled(new DateTime('@0')));
probe('filled-empty-collection', 'filled(new Collection([]))', fn () => filled(new Collection([])));
probe('filled-collection-of-zero', 'filled(new Collection([0]))', fn () => filled(new Collection([0])));
probe('filled-empty-array-object', 'filled(new ArrayObject([]))', fn () => filled(new ArrayObject([])));
probe('filled-blank-stringable', 'filled(Str::of(\'  \'))', fn () => filled(Str::of('  ')));
probe('filled-filled-stringable', 'filled(Str::of(\' x \'))', fn () => filled(Str::of(' x ')));
probe('filled-to-string-spaces', 'filled(new SupportTestToString(\'  \'))', fn () => filled(new SupportTestToString('  ')));
probe('filled-countable-zero', 'filled(new SupportTestCountable(0))', fn () => filled(new SupportTestCountable(0)));
probe('filled-enum-case', 'filled(SupportTestEnum::A)', fn () => filled(SupportTestEnum::A));

emit();
