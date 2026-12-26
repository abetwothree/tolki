/** Reads PHP's recorded answers. This file matches neither Vitest include pattern, so it is never run as a test. */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * The rows of one transcript in `docs/php-parity`.
 *
 * @param file - The transcript, as `Php/zend-sort`
 * @returns Each recorded answer, under the label of its row
 */
export function transcript(file: string): Map<string, unknown> {
    const path = resolve(__dirname, `../../../docs/php-parity/${file}.json`);
    const { probes } = JSON.parse(readFileSync(path, "utf8")) as {
        probes: { label: string; value: unknown }[];
    };

    return new Map(probes.map(({ label, value }) => [label, value]));
}
