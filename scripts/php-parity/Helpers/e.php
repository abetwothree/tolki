<?php

/**
 * Ground truth for SupportHelpers.php::e and EncodedHtmlString.php::encode.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

probe('e-quotes-and-tags', "e('A \\'quote\\' is <b>bold</b>')", fn () => e('A \'quote\' is <b>bold</b>'));
probe('e-htmlable', "e(new SupportTestHtmlable('<b>'))", fn () => e(new SupportTestHtmlable('<b>')));
probe('e-htmlable-null', 'e(new SupportTestHtmlable(null))', fn () => e(new SupportTestHtmlable(null)));
probe('e-deferring', "e(new SupportTestDeferring('<i>'))", fn () => e(new SupportTestDeferring('<i>')));
probe('e-string-enum', 'e(SupportTestEnum::A)', fn () => e(SupportTestEnum::A));
probe('e-string-enum-markup', 'e(SupportTestMarkupEnum::Bold)', fn () => e(SupportTestMarkupEnum::Bold));
probe('e-int-enum', 'e(SupportTestIntEnum::Admin)', fn () => e(SupportTestIntEnum::Admin));
probe(
    'e-deferring-htmlable',
    "e(new SupportTestDeferring(new SupportTestHtmlable('<b>')))",
    fn () => e(new SupportTestDeferring(new SupportTestHtmlable('<b>'))),
);
probe(
    'e-deferring-enum',
    'e(new SupportTestDeferring(SupportTestMarkupEnum::Bold))',
    fn () => e(new SupportTestDeferring(SupportTestMarkupEnum::Bold)),
);
probe(
    'e-deferring-htmlable-null',
    'e(new SupportTestDeferring(new SupportTestDeferring(new SupportTestHtmlable(null))))',
    fn () => e(new SupportTestDeferring(new SupportTestDeferring(new SupportTestHtmlable(null)))),
);
probe(
    'e-deferring-nested',
    "e(new SupportTestDeferring(new SupportTestDeferring('<i>')))",
    fn () => e(new SupportTestDeferring(new SupportTestDeferring('<i>'))),
);
probe(
    'e-deferring-nested-htmlable',
    "e(new SupportTestDeferring(new SupportTestDeferring(new SupportTestHtmlable('<b>'))))",
    fn () => e(new SupportTestDeferring(new SupportTestDeferring(new SupportTestHtmlable('<b>')))),
);
probe(
    'e-deferring-nested-enum',
    'e(new SupportTestDeferring(new SupportTestDeferring(SupportTestMarkupEnum::Bold)))',
    fn () => e(new SupportTestDeferring(new SupportTestDeferring(SupportTestMarkupEnum::Bold))),
);
probe(
    'e-deferring-three-levels',
    "e(new SupportTestDeferring(new SupportTestDeferring(new SupportTestDeferring('<i>'))))",
    fn () => e(new SupportTestDeferring(new SupportTestDeferring(new SupportTestDeferring('<i>')))),
);
probe('e-invalid-utf8', "e(\"f\\xF8\\xF8 bar\")", fn () => e("f\xF8\xF8 bar"));
probe('e-double-encodes', "e('& &amp; \"')", fn () => e('& &amp; "'));
probe('e-keeps-entities', "e('& &amp; \"', false)", fn () => e('& &amp; "', false));
probe('e-keeps-entities-markup', "e(\"<script>&amp;alert('x')</script>\", false)", fn () => e("<script>&amp;alert('x')</script>", false));
probe('e-int', 'e(10)', fn () => e(10));
probe('e-int-no-double-encode', 'e(0, false)', fn () => e(0, false));
probe('e-float', 'e(1.5)', fn () => e(1.5));
probe('e-float-sum', 'e(0.1 + 0.2)', fn () => e(0.1 + 0.2));
probe('e-float-large', 'e(1.0E+25)', fn () => e(1.0E+25));
probe('e-null', 'e(null)', fn () => e(null));
probe('e-true', 'e(true)', fn () => e(true));
probe('e-false', 'e(false)', fn () => e(false));
probe('e-no-double-encode-entities', "array_map(fn (\$v) => e(\$v, false), \$inputs)", fn () => array_map(
    fn (string $v) => e($v, false),
    [
        '&amp;', '&foo;', '&apos;', '&#039;', '&#x27;', '&#X27;', '&#0;', '&#65;',
        '&#xD800;', '&#1114112;', '&amp', '& ', '&nbsp;', '&NBSP;', '&Auml;',
        '&#x;', '&#;', '&#xG;', '&#x41;', '&#X41;', '&#00065;', '&#xFFFFFFFFF;', '&#1114111;', '&#x10FFFF;',
        '&#x110000;', '&#9;', '&#31;', '&#128;', '&#159;', '&#65 ;', '&#+65;', '&AMP;',
        '&#x0x41;', '&#X0X41;', '&#x0x10FFFF;', '&#x0x;', '&#x00x41;', '&#x0x110000;',
    ],
));

emit();
