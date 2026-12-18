<?php

/**
 * Ground truth for Str::of()->isNotBlank().
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Str;

foreach ([
    'empty'               => '',
    'spaces'              => '   ',
    'trim default set'    => "\t\n\r\0\x0B",
    'form feed'           => "\f",
    'no-break space'      => "\u{00A0}",
    'zero-width space'    => "\u{200B}",
    'byte order mark'     => "\u{FEFF}",
    'next line'           => "\u{0085}",
    'zero'                => '0',
    'letter'              => 'A',
] as $label => $value) {
    probe("is-not-blank-" . str_replace(' ', '-', $label), 'Str::of($value)->isNotBlank()', fn () => Str::of($value)->isNotBlank());
}

probe('is-not-blank-null', 'Str::of(null)->isNotBlank()', fn () => Str::of(null)->isNotBlank());
probe('is-not-blank-stripped-tags-only-spaces', "Str::of('<p>   </p>')->stripTags()->isNotBlank()", fn () => Str::of('<p>   </p>')->stripTags()->isNotBlank());
probe('is-not-blank-stripped-tags-text', "Str::of('<p>Hello</p>')->stripTags()->isNotBlank()", fn () => Str::of('<p>Hello</p>')->stripTags()->isNotBlank());

emit();
