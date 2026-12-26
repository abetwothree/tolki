<?php

/**
 * Ground truth for how deep a collection may be in jsonSerialize(), where json_encode() stops at 512 levels.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

use Illuminate\Support\Collection;

foreach (['levels' => false, 'collections' => true] as $kind => $inCollections) {
    probe(
        "jsonSerialize-600-{$kind}",
        "strlen() of the JSON, without a limit, of jsonSerialize() for a collection that is 600 {$kind} deep",
        function () use ($inCollections) {
            $nested = [];

            for ($level = 2; $level < 600; $level++) {
                $nested = $inCollections ? new Collection([$nested]) : [$nested];
            }

            return strlen(json_encode((new Collection([$nested]))->jsonSerialize(), depth: 1000));
        },
    );
}

emit();
