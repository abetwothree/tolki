import { usesJsonSerialize } from "@tolki/path";
import { describe, expectTypeOf, it } from "vitest";

describe("usesJsonSerialize", () => {
    it("keeps an object that has the method after a false answer", () => {
        class Guest {
            jsonSerialize() {
                return 1;
            }
        }

        const read = (guest: Guest) => {
            if (usesJsonSerialize(guest)) {
                return 0;
            }

            // A nearer toJSON() of a subclass gives false too, so the guest may still be here.
            expectTypeOf(guest).toEqualTypeOf<Guest>();

            return guest;
        };

        expectTypeOf(read).returns.toEqualTypeOf<Guest | 0>();
    });
});
