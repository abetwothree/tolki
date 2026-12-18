<?php

/**
 * Ground truth for Str::of()->isBlank().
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
    probe("is-blank-" . str_replace(' ', '-', $label), 'Str::of($value)->isBlank()', fn () => Str::of($value)->isBlank());
}

probe('is-blank-null', 'Str::of(null)->isBlank()', fn () => Str::of(null)->isBlank());
probe('is-blank-stripped-tags-only-spaces', "Str::of('<p>   </p>')->stripTags()->isBlank()", fn () => Str::of('<p>   </p>')->stripTags()->isBlank());
probe('is-blank-stripped-tags-text', "Str::of('<p>Hello</p>')->stripTags()->isBlank()", fn () => Str::of('<p>Hello</p>')->stripTags()->isBlank());

emit();
