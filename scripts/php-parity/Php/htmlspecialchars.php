<?php

/**
 * Ground truth for PHP's htmlspecialchars(), which Laravel's e() calls.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

const FLAGS = ENT_QUOTES | ENT_SUBSTITUTE;

probe(
    'htmlspecialchars-specials',
    "htmlspecialchars('<a href=\"x\">\\'&\\'</a>', ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8', true)",
    fn () => htmlspecialchars('<a href="x">\'&\'</a>', FLAGS, 'UTF-8', true),
);
probe(
    'htmlspecialchars-double-encodes-entities',
    "htmlspecialchars('&amp;', ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8', true)",
    fn () => htmlspecialchars('&amp;', FLAGS, 'UTF-8', true),
);
probe(
    'htmlspecialchars-invalid-utf8',
    "htmlspecialchars(\"\\xC2\\x41\", ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8', true)",
    fn () => htmlspecialchars("\xC2\x41", FLAGS, 'UTF-8', true),
);
probe(
    'htmlspecialchars-keeps-entities',
    "array_map(fn (\$v) => htmlspecialchars(\$v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8', false), \$inputs)",
    fn () => array_map(
        fn (string $v) => htmlspecialchars($v, FLAGS, 'UTF-8', false),
        [
            '&amp;', '&foo;', '&apos;', '&#039;', '&#x27;', '&#X27;', '&#0;', '&#65;',
            '&#xD800;', '&#1114112;', '&amp', '& ', '&nbsp;', '&NBSP;', '&Auml;',
        ],
    ),
);
probe(
    'htmlspecialchars-recognised-entity-names',
    'sorted names of get_html_translation_table(HTML_ENTITIES, ENT_QUOTES | ENT_HTML401)',
    function () {
        $names = array_map(
            fn (string $entity) => substr($entity, 1, -1),
            array_values(get_html_translation_table(HTML_ENTITIES, ENT_QUOTES | ENT_HTML401, 'UTF-8')),
        );
        sort($names);

        return $names;
    },
);

emit();
