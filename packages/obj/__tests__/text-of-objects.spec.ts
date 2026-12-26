import { diff, diffAssoc, intersect, intersectAssoc } from "@tolki/obj";
import { describe, expect, it } from "vitest";

import { textRows } from "../../utils/__tests__/text-rows.js";

describe("diff, diffAssoc, intersect and intersectAssoc", () => {
    // docs/php-parity/Collection/loose-equality.json, the row of each label in `textRows`
    it.each(textRows)("compare the text of two objects: $label", (row) => {
        const data = { a: row.left };
        const other = { a: row.right };

        expect(
            [
                diff(data, other),
                diffAssoc(data, other),
                intersect(data, other),
                intersectAssoc(data, other),
            ].map((kept) => Object.keys(kept).length),
        ).toEqual(row.kept);
    });
});
