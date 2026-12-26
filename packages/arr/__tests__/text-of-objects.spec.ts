import { diff, diffAssoc, intersect, intersectAssoc } from "@tolki/arr";
import { describe, expect, it } from "vitest";

import { textRows } from "../../utils/__tests__/text-rows.js";

describe("diff, diffAssoc, intersect and intersectAssoc", () => {
    // docs/php-parity/Collection/loose-equality.json, the row of each label in `textRows`
    it.each(textRows)("compare the text of two objects: $label", (row) => {
        const items = [row.left];
        const other = [row.right];

        expect(
            [
                diff(items, other),
                diffAssoc(items, other),
                intersect(items, other),
                intersectAssoc(items, other),
            ].map((kept) => kept.length),
        ).toEqual(row.kept);
    });
});
