import vm from "node:vm";

import * as Utils from "@tolki/utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
    farList,
    listOf,
    trailing,
} from "../../arr/__tests__/missing-index-rows.js";
import { carbon as newYear, dateZones } from "./date-rows.js";
import { Hidden, textRows } from "./text-rows.js";
import { transcript } from "./transcript.js";
import { operatorRows } from "./where-operator-rows.js";

/** An object without a toString() of its own, as PHP's stdClass and DateTime have no __toString(). */
class Textless {}

const textless = new Textless();

/** A Date stands for a Carbon, which has a __toString(). */
const carbon = new Date(0);

const carbonRows = transcript("Php/carbon-text");
const dateRows = transcript("Collection/date-as-text");

// The probes write each date in UTC unless they name a zone.
beforeEach(() => Utils.setDateTimezone("UTC"));

// The tests of a worker share the setting.
afterEach(() => Utils.setDateTimezone(null));

/** A function stands for a Closure. */
const closure = () => 1;

/** An object with a __toString(), which a plain object never is, as it stands for an array. */
class Text {
    constructor(readonly text: string) {}

    toString(): string {
        return this.text;
    }
}

const numericText = new Text("1e1");

/** An object that shows nothing of what it holds. */
class Sealed {
    readonly #value: number;

    constructor(value: number) {
        this.#value = value;
    }

    holds(value: number): boolean {
        return this.#value === value;
    }
}

/** Shows its text only, and the mark that packages/collection/src/collection.ts puts on a collection. */
class Marked extends Hidden {
    get [Symbol.for("@tolki/collection")](): true {
        return true;
    }
}

const symbol = Symbol("a");
const invalidDate = new Date(NaN);

describe("Utils", () => {
    it("compareValues", () => {
        // Basic comparisons
        expect(Utils.compareValues(1, 2)).toBe(-1);
        expect(Utils.compareValues(2, 1)).toBe(1);
        expect(Utils.compareValues(1, 1)).toBe(0);

        // String comparisons
        expect(Utils.compareValues("a", "b")).toBe(-1);
        expect(Utils.compareValues("b", "a")).toBe(1);
        expect(Utils.compareValues("a", "a")).toBe(0);

        // Null comparisons
        expect(Utils.compareValues(null, null)).toBe(0);
        expect(Utils.compareValues(null, 1)).toBe(-1);
        expect(Utils.compareValues(1, null)).toBe(1);
        expect(Utils.compareValues(undefined, undefined)).toBe(0);
        expect(Utils.compareValues(undefined, 1)).toBe(-1);
        expect(Utils.compareValues(1, undefined)).toBe(1);
    });

    describe("compareValues follows PHP's array comparison rule", () => {
        // docs/php-parity/Php/spaceship.json, "spaceship on arrays of
        // different length, shorter on the left", "... longer on the left",
        // "spaceship where the longer array holds the smaller elements" and
        // "spaceship on an empty array and a one-element array"
        it("orders two arrays by entry count before it looks at an element", () => {
            expect(Utils.compareValues([1], [1, 2])).toBe(-1);
            expect(Utils.compareValues([1, 2], [1])).toBe(1);
            expect(Utils.compareValues([9, 9], [10])).toBe(1);
            expect(Utils.compareValues([], [1])).toBe(-1);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on two empty arrays". A plain
        // object and an array both model a PHP array here, so an empty one of
        // either shape holds no entries and the pair ties.
        it("ties two empty containers, whichever shape they carry", () => {
            expect(Utils.compareValues([], [])).toBe(0);
            expect(Utils.compareValues({}, {})).toBe(0);
            expect(Utils.compareValues({}, [])).toBe(0);
            expect(Utils.compareValues([], {})).toBe(0);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on equal-length arrays
        // differing in the last element", "... in the first element",
        // "spaceship on identical arrays" and "spaceship on arrays of numeric strings"
        it("compares two equal-length arrays element-wise", () => {
            expect(Utils.compareValues([1, 2], [1, 3])).toBe(-1);
            expect(Utils.compareValues([2, 1], [1, 9])).toBe(1);
            expect(Utils.compareValues([1, 2], [1, 2])).toBe(0);
            expect(Utils.compareValues(["9"], ["10"])).toBe(-1);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on keyed arrays sharing their
        // keys", "... holding the same pairs in another order", and the stdClass
        // rows "spaceship on stdClass objects sharing a property" / "... with equal properties"
        it("compares two keyed objects by key, in whatever order they carry", () => {
            expect(Utils.compareValues({ x: 1 }, { x: 2 })).toBe(-1);
            expect(Utils.compareValues({ x: 2 }, { x: 1 })).toBe(1);
            expect(Utils.compareValues({ x: 1 }, { x: 1 })).toBe(0);
            expect(Utils.compareValues({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(0);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on keyed arrays with disjoint
        // keys" and its reversed twin, "spaceship on a keyed array and a list of
        // the same length", "spaceship on stdClass objects with disjoint properties"
        it("answers 1 for a pair PHP calls uncomparable, from either side", () => {
            expect(Utils.compareValues({ a: 1 }, { b: 1 })).toBe(1);
            expect(Utils.compareValues({ b: 1 }, { a: 1 })).toBe(1);
            expect(Utils.compareValues({ a: 1 }, [1])).toBe(1);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship walks the left operand keys in
        // their own order" - the empty-string key decides nothing here because the
        // left operand reaches "z" first.
        it("walks the left operand's own key order, not a sorted one", () => {
            expect(Utils.compareValues({ z: 1, "": 9 }, { z: 2, "": 8 })).toBe(
                -1,
            );
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on nested arrays differing one
        // level down" and "... differing in an inner count"
        it("recurses, so an inner count outranks an inner element", () => {
            expect(Utils.compareValues([[1], [2]], [[1], [3]])).toBe(-1);
            expect(Utils.compareValues([[1]], [[1, 2]])).toBe(-1);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on nested arrays differing one
        // level down". The same row twice on the left is the point: a pair that
        // tied must still be compared against the next right-hand operand.
        it("compares a repeated operand again for each right-hand side", () => {
            const row = { m: 1 };

            expect(Utils.compareValues([row, row], [{ m: 1 }, { m: 2 }])).toBe(
                -1,
            );
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on two DateTime objects,
        // earlier on the left", "... later on the left", "... of the same
        // instant" - a DateTime's state is not a property table, so PHP does
        // not take the array rule for it.
        it("orders two dates chronologically, not by their empty key sets", () => {
            expect(
                Utils.compareValues(
                    new Date("2020-01-01"),
                    new Date("2021-01-01"),
                ),
            ).toBe(-1);
            expect(
                Utils.compareValues(
                    new Date("2021-01-01"),
                    new Date("2020-01-01"),
                ),
            ).toBe(1);
            expect(
                Utils.compareValues(
                    new Date("2020-01-01"),
                    new Date("2020-01-01"),
                ),
            ).toBe(0);
        });

        // docs/php-parity/Php/usort.json, "usort orders two DateTime objects
        // chronologically". Compared by identity, not by a serialised form.
        it("sorts a list of dates chronologically through the comparator", () => {
            const earlier = new Date("2020-01-01");
            const later = new Date("2021-01-01");

            const sorted = [later, earlier].sort(Utils.compareValues);

            expect(sorted[0]).toBe(earlier);
            expect(sorted[1]).toBe(later);
        });

        it("leaves a missing index of a list out, as PHP has no key for it", () => {
            // docs/php-parity/Php/array-rank.json, "rank-missing-index-and-null" and
            // "rank-missing-index-and-one-number"
            const list = listOf({ 1: 1 });

            // JS-only: the same array as a list, a plain object and a Map.
            for (const same of [list, { 1: 1 }, new Map([[1, 1]])]) {
                expect(Utils.compareValues(same, listOf({ 1: 1 }))).toBe(0);
                expect(Utils.compareValues(listOf({ 1: 1 }), same)).toBe(0);
                expect(Utils.compareValues(same, [undefined, 1])).toBe(-1);
                expect(Utils.compareValues([undefined, 1], same)).toBe(1);
                expect(Utils.compareValues(same, [1])).toBe(1);
                expect(Utils.compareValues([1], same)).toBe(1);
            }

            expect(Utils.compareValues([list], [[undefined, 1]])).toBe(-1);
            expect(Utils.compareValues(list, listOf({ 1: 2 }))).toBe(-1);
        });

        it("counts the items of a list, and not its length", () => {
            // docs/php-parity/Php/array-rank.json, "rank-missing-index-and-two-numbers"
            const longer = listOf({ 0: 9, 3: 9 });

            expect(Utils.compareValues(longer, [1, 2, 3])).toBe(-1);
            expect(Utils.compareValues([1, 2, 3], longer)).toBe(1);
            // JS-only: a gap after the last item is no item, and an undefined one is.
            expect(Utils.compareValues(trailing(), [1, 3])).toBe(0);
            expect(Utils.compareValues([1, 3], trailing())).toBe(0);
            expect(Utils.compareValues(new Array(3), {})).toBe(0);
            expect(Utils.compareValues([1, undefined], [1])).toBe(1);
        });

        it("compares a list with a far index without a look at each index", () => {
            // JS-only: farList() throws when a method looks at each of its missing indexes.
            const other = farList();

            other[0] = "b";

            expect(Utils.compareValues(farList(), farList())).toBe(0);
            expect(Utils.compareValues(farList(), other)).toBe(-1);
            expect(Utils.compareValues(other, farList())).toBe(1);
            expect(Utils.compareValues(farList(), { a: 1 })).toBe(1);
            expect(Utils.compareValues(["a", "x"], farList())).toBe(1);
        });

        it("takes no property of a list but its items", () => {
            // JS-only: a match of a RegExp is a list with its groups and its input beside the items.
            const [match, other] = ["ab", "cab"].map((text) =>
                /a(b)/.exec(text),
            );

            expect(Utils.compareValues(match, other)).toBe(0);
            expect(Utils.compareValues(match, { 0: "ab", 1: "b" })).toBe(0);
            expect(Utils.compareValues({ length: 1 }, [1])).toBe(1);
            expect(Utils.compareValues({ length: 1 }, new Set([1]))).toBe(1);
        });

        it("ties an object with itself before it looks inside, as PHP does", () => {
            // docs/php-parity/Php/array-rank.json, "rank-Closure-and-itself"; PHP has the same rule for one array
            const list = [NaN];

            expect(Utils.compareValues(list, list)).toBe(0);
            expect(Utils.compareValues([list], [list])).toBe(0);
            expect(Utils.compareValues(list, [NaN])).toBe(1);
            expect(Utils.compareValues([NaN], list)).toBe(1);
        });

        // JS-only: a Map and a Set stand for a PHP array, so they follow the rows of the arrays they stand for:
        // docs/php-parity/Php/spaceship.json, "spaceship on arrays of different length, longer on the left",
        // "spaceship on keyed arrays sharing their keys" and "spaceship on keyed arrays with disjoint keys"
        it("compares a Map by its entries and a Set as the list of its values", () => {
            const map = new Map([["a", 1]]);

            expect(Utils.compareValues(map, new Map())).toBe(1);
            expect(Utils.compareValues(map, new Map([["a", 2]]))).toBe(-1);
            expect(Utils.compareValues(map, new Map([["b", 1]]))).toBe(1);
            expect(Utils.compareValues(map, { a: 1 })).toBe(0);
            expect(Utils.compareValues({ a: 2 }, map)).toBe(1);
            expect(Utils.compareValues(new Set([1, 2]), new Set())).toBe(1);
            expect(Utils.compareValues(new Set([1, 2]), [1, 3])).toBe(-1);
            expect(Utils.compareValues([2, 1], new Set([2, 1]))).toBe(0);
        });

        it("reads a Map in its own order, under the keys PHP stores", () => {
            // JS-only: a plain object lists its integer keys in ascending order, and a Map does not.
            const reversed = new Map<unknown, unknown>([
                [1, "a"],
                ["0", "z"],
            ]);

            expect(Utils.compareValues(reversed, ["y", "b"])).toBe(-1);
            expect(Utils.compareValues(["y", "b"], reversed)).toBe(-1);
            expect(Utils.compareValues(reversed, ["z", "a"])).toBe(0);
            expect(Utils.compareValues(["z", "a"], reversed)).toBe(0);
        });

        it("matches a Map key that PHP cannot store with itself only", () => {
            // JS-only: PHP throws for an object as an array key, and has no symbols.
            for (const [key, other] of [
                [{}, {}],
                [Symbol("a"), Symbol("a")],
            ]) {
                const map = new Map([[key, 1]]);

                expect(Utils.compareValues(map, new Map([[key, 1]]))).toBe(0);
                expect(Utils.compareValues(map, new Map([[key, 2]]))).toBe(-1);
                expect(Utils.compareValues(map, new Map([[other, 1]]))).toBe(1);
            }
        });

        it("ties two objects without fields and without text", () => {
            // JS-only: nothing tells two promises apart, nor two objects whose fields are private.
            expect(Utils.compareValues(textless, new Textless())).toBe(0);
            expect(
                Utils.compareValues(Promise.resolve(1), Promise.resolve(2)),
            ).toBe(0);
            expect(Utils.compareValues(new Sealed(1), new Sealed(2))).toBe(0);
        });

        it("orders two objects whose fields tie by the text of each", () => {
            // docs/php-parity/Collection/loose-equality.json, "private-field-equal-values" and
            // "private-field-other-values": PHP compares a private property too, which JavaScript hides.
            expect(
                Utils.compareValues(new Hidden("1e1"), new Hidden("1e1")),
            ).toBe(0);
            expect(
                Utils.compareValues(new Hidden("1e1"), new Hidden("1e2")),
            ).toBe(-1);
            expect(
                Utils.compareValues(new Hidden("1e2"), new Hidden("1e1")),
            ).toBe(1);
            expect(
                Utils.compareValues(new Hidden("10"), new Hidden("1e1")),
            ).toBe(0);
            expect(Utils.compareValues(/a/, /b/)).toBe(-1);
            expect(Utils.compareValues(/b/, /a/)).toBe(1);
            expect(Utils.compareValues(/a/, /a/)).toBe(0);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on a DateTime and an empty array", "spaceship on an empty
        // array and a DateTime" and "spaceship on a keyed array and a DateTime"
        it("ranks an object above an array, whatever each of them holds", () => {
            const arrays = [
                [],
                [1],
                {},
                { a: 1 },
                new Map(),
                new Map([["a", 1]]),
                new Set([1]),
            ];

            for (const object of [carbon, textless, /a/]) {
                for (const array of arrays) {
                    expect(Utils.compareValues(object, array)).toBe(1);
                    expect(Utils.compareValues(array, object)).toBe(-1);
                }
            }
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on two self-referencing arrays"
        // and "... stdClass objects": PHP throws a catchable Error for both, where
        // this port ties the repeated pair so a sort over cyclic rows finishes.
        it("compares an object inside itself with each other object it meets", () => {
            // JS-only: PHP raises its Error "Nesting level too deep" here as well, though the other array ends.
            const ring: Record<string, unknown> = { n: 1 };
            ring["next"] = ring;

            const deep = { n: 1, next: { n: 1, next: 5 } };

            expect(Utils.compareValues(ring, deep)).toBe(1);
            expect(Utils.compareValues(deep, ring)).toBe(-1);
        });

        it("ties a cyclic pair instead of throwing", () => {
            const left: unknown[] = [1];
            left.push(left);
            const right: unknown[] = [1];
            right.push(right);

            expect(Utils.compareValues(left, right)).toBe(0);

            const leftObject: Record<string, unknown> = { x: 1 };
            leftObject["self"] = leftObject;
            const rightObject: Record<string, unknown> = { x: 1 };
            rightObject["self"] = rightObject;

            expect(Utils.compareValues(leftObject, rightObject)).toBe(0);
        });

        it("ties two instances that hold each other through a second one", () => {
            // JS-only: PHP raises its Error "Nesting level too deep".
            const [first, second] = [1, 2].map(() => {
                const parent = Object.assign(new Textless(), { child: {} });

                parent.child = Object.assign(new Textless(), { parent });

                return parent;
            });

            expect(Utils.compareValues(first, second)).toBe(0);
        });

        it("compares dates of another realm by their time", () => {
            // JS-only: PHP has no realms, so the dates come from Node's vm.
            const [earlier, later] = vm.runInNewContext(
                "[new Date(1), new Date(2)]",
            ) as [Date, Date];

            expect(Utils.compareValues(earlier, later)).toBe(-1);
            expect(Utils.compareValues(later, earlier)).toBe(1);
            expect(Utils.compareValues(new Date(2), earlier)).toBe(1);
            expect(Utils.compareValues(new Date(1), earlier)).toBe(0);
        });
    });

    describe("compareValues follows PHP 8's comparison rules", () => {
        // docs/php-parity/Php/spaceship.json, "spaceship on two numeric strings";
        // docs/php-parity/Php/spaceship.json, "spaceship on two numeric strings, wider on the left"
        it("compares two numeric strings numerically", () => {
            expect(Utils.compareValues("5", "10")).toBe(-1);
            expect(Utils.compareValues("9", "10")).toBe(-1);
            expect(Utils.compareValues("10", "9")).toBe(1);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on numeric strings spelled
        // differently", "spaceship on an int and its numeric string" and
        // "spaceship on a whitespace-padded integer string"
        it("ties numeric operands that spell the same number", () => {
            expect(Utils.compareValues("1", "01")).toBe(0);
            expect(Utils.compareValues(1, "1")).toBe(0);
            expect(Utils.compareValues(" 42 ", "42")).toBe(0);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on integer strings one apart past
        // 2^53" and its ascending twin, "spaceship on negative integer strings
        // past 2^53", "spaceship on integer strings past the int64 range"
        it("compares integer strings past 2^53 exactly", () => {
            expect(
                Utils.compareValues("9007199254740993", "9007199254740992"),
            ).toBe(1);
            expect(
                Utils.compareValues("9007199254740993", "9007199254740994"),
            ).toBe(-1);
            expect(
                Utils.compareValues("-9007199254740993", "-9007199254740992"),
            ).toBe(-1);
            expect(
                Utils.compareValues(
                    "99999999999999999999",
                    "99999999999999999998",
                ),
            ).toBe(1);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on a leading-zero integer string
        // that is larger" and "spaceship on a leading-zero integer string that
        // is smaller"
        it("compares integer strings by value, not by digit count", () => {
            expect(Utils.compareValues("0000123", "99")).toBe(1);
            expect(Utils.compareValues("00001", "99")).toBe(-1);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on exponent strings that overflow
        // to infinity" and "spaceship on identical exponent strings that
        // overflow" - PHP's own fallback for a pair that overflows to one value
        it("orders exponent strings that overflow to infinity as strings", () => {
            expect(Utils.compareValues("1e400", "1e401")).toBe(-1);
            expect(Utils.compareValues("1e400", "1e400")).toBe(0);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on decimal strings spelled
        // differently" and "spaceship on an integer string and a decimal string"
        it("compares decimal strings as numbers", () => {
            expect(Utils.compareValues("1.5", "1.50")).toBe(0);
            expect(Utils.compareValues("1.5", "2.5")).toBe(-1);
            expect(Utils.compareValues("2.5", "1.5")).toBe(1);
            expect(Utils.compareValues("42", "1.5")).toBe(1);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on a numeric and a non-numeric
        // string". A pin, not a RED test: JS's `<` on two strings is already
        // lexical, so this holds on the pre-fix source too.
        it("compares two strings lexically when either is non-numeric", () => {
            expect(Utils.compareValues("5", "abc")).toBe(-1);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on zero and empty string";
        // docs/php-parity/Php/spaceship.json, "spaceship on an int and a non-numeric string",
        // "... a non-numeric string and an int", "... a negative int and an empty string"
        it("compares a number against a non-numeric string as strings", () => {
            expect(Utils.compareValues(0, "")).toBe(1);
            expect(Utils.compareValues(0, "abc")).toBe(-1);
            expect(Utils.compareValues("abc", 0)).toBe(1);
            expect(Utils.compareValues(5, "abc")).toBe(-1);
            expect(Utils.compareValues(-1, "")).toBe(1);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on null and false";
        // docs/php-parity/Php/spaceship.json, "spaceship on null and zero" and
        // "spaceship on null and an empty string"
        it("treats null as equal to the other falsy scalars", () => {
            expect(Utils.compareValues(null, false)).toBe(0);
            expect(Utils.compareValues(null, 0)).toBe(0);
            expect(Utils.compareValues(null, "")).toBe(0);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on null and a non-numeric string"
        // and "spaceship on null and the string zero"
        it("compares null against a string as the empty string", () => {
            expect(Utils.compareValues(null, "abc")).toBe(-1);
            expect(Utils.compareValues("abc", null)).toBe(1);
            expect(Utils.compareValues(null, "0")).toBe(-1);
            expect(Utils.compareValues("0", null)).toBe(1);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on null and a positive int",
        // "spaceship on null and an empty array" and "spaceship on null and a
        // one-element array"
        it("compares null against a non-string as booleans", () => {
            expect(Utils.compareValues(null, 5)).toBe(-1);
            expect(Utils.compareValues(null, [])).toBe(0);
            expect(Utils.compareValues(null, [1])).toBe(-1);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on false and a negative int",
        // "spaceship on false and a non-numeric string" and "spaceship on false
        // and an empty array"
        it("compares false against anything else as booleans", () => {
            expect(Utils.compareValues(false, -1)).toBe(-1);
            expect(Utils.compareValues(false, "abc")).toBe(-1);
            expect(Utils.compareValues(false, [])).toBe(0);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on true and a positive int",
        // "spaceship on true and an empty string", "spaceship on true and the
        // string zero" and "spaceship on true and false"
        it("compares true against anything else as booleans", () => {
            expect(Utils.compareValues(true, 5)).toBe(0);
            expect(Utils.compareValues(true, "")).toBe(1);
            expect(Utils.compareValues(true, "0")).toBe(1);
            expect(Utils.compareValues(true, false)).toBe(1);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on null and an empty array" and "spaceship on false and an
        // empty array"; docs/php-parity/Php/spaceship.json, "e3 spaceship on an empty array and true"
        it("casts an empty plain object to false against null or a boolean, as PHP casts an empty array", () => {
            expect(Utils.compareValues({}, null)).toBe(0);
            expect(Utils.compareValues({}, false)).toBe(0);
            expect(Utils.compareValues({}, true)).toBe(-1);
        });

        // JS-only: a Map or a Set has no PHP type; it stands in for an array, which is falsy only when empty.
        it("casts a Map or a Set against null or a boolean as the array it stands for", () => {
            expect(Utils.compareValues(new Map(), null)).toBe(0);
            expect(Utils.compareValues(new Set(), true)).toBe(-1);
            expect(Utils.compareValues(new Map([[1, 2]]), true)).toBe(0);
            expect(Utils.compareValues(new Set([1]), null)).toBe(1);
        });

        // docs/php-parity/Php/array-rank.json, "rank-array-and-number", "rank-empty-array-and-number" and
        // "rank-list-and-NAN"; docs/php-parity/Php/spaceship.json, "spaceship on an empty array and zero"
        it("ranks an array above a number", () => {
            expect(Utils.compareValues([1], 5)).toBe(1);
            expect(Utils.compareValues(5, [1])).toBe(-1);
            expect(Utils.compareValues([], 0)).toBe(1);
            expect(Utils.compareValues([5], 5)).toBe(1);
            expect(Utils.compareValues([1], NaN)).toBe(1);
            expect(Utils.compareValues(NaN, [1])).toBe(-1);
        });

        // docs/php-parity/Php/array-rank.json, "rank-array-and-text" and "rank-empty-array-and-text";
        // docs/php-parity/Php/spaceship.json, "spaceship on a one-element array and its only element as a string" and
        // "spaceship on a one-element array and a numeric string"
        it("ranks an array above a text", () => {
            expect(Utils.compareValues([], "z")).toBe(1);
            expect(Utils.compareValues("z", [])).toBe(-1);
            expect(Utils.compareValues(["a"], "a")).toBe(1);
            expect(Utils.compareValues([1], "1")).toBe(1);
        });

        it("ranks a Map and a Set above a number and a text", () => {
            // JS-only: each stands for an array, as in docs/php-parity/Php/array-rank.json, "rank-array-and-text"
            for (const value of [
                new Map([["a", 1]]),
                new Set([1]),
                new Map(),
            ]) {
                expect(Utils.compareValues(value, 5)).toBe(1);
                expect(Utils.compareValues("z", value)).toBe(-1);
            }
        });

        // docs/php-parity/Php/array-rank.json, "rank-Carbon-and-text", "rank-Carbon-and-smaller-text" and
        // "rank-Carbon-and-own-text"
        it("compares an object with a toString() of its own as its text", () => {
            expect(Utils.compareValues(new Text("b"), "c")).toBe(-1);
            expect(Utils.compareValues("c", new Text("b"))).toBe(1);
            expect(Utils.compareValues(new Text("b"), "b")).toBe(0);
            // docs/php-parity/Php/spaceship.json, "spaceship on two numeric strings, wider on the left"
            expect(Utils.compareValues(new Text("10"), "9")).toBe(1);
        });

        it("compares a date with a number by its time, and puts it above its own time", () => {
            // JS-only: PHP counts a date as 1 and raises a notice, which Laravel throws, so it gives no answer.
            // docs/php-parity/Php/array-rank.json, "rank-DateTime-and-number", "rank-Carbon-and-5" and
            // "rank-Carbon-and-1"
            expect(Utils.compareValues(new Date(7), 5)).toBe(1);
            expect(Utils.compareValues(5, new Date(7))).toBe(-1);
            expect(Utils.compareValues(new Date(3), 5)).toBe(-1);
            expect(Utils.compareValues(5, new Date(3))).toBe(1);
            expect(Utils.compareValues(new Date(5), 5)).toBe(1);
            expect(Utils.compareValues(5, new Date(5))).toBe(-1);
            expect(Utils.compareValues(new Date(5), 5n)).toBe(1);
            expect(Utils.compareValues(5n, new Date(5))).toBe(-1);
        });

        it("ranks an object that is no number above every number", () => {
            // JS-only: PHP counts it as 1 and raises a notice, which Laravel throws, so it gives no answer.
            // docs/php-parity/Php/array-rank.json, "rank-object-and-0-1-2" and "rank-stdClass-and-number"
            for (const object of [textless, /a/, new Date(NaN)]) {
                for (const number of [0, 1, 2, 5, Infinity, NaN]) {
                    expect(Utils.compareValues(object, number)).toBe(1);
                    expect(Utils.compareValues(number, object)).toBe(-1);
                }
            }
        });

        it("ranks an object that refuses to be a number above every number", () => {
            // JS-only: a Temporal date throws as this one does. PHP asks no object for its number, but counts it as 1.
            class Refusing {
                valueOf(): never {
                    throw new TypeError("no number");
                }
            }

            for (const number of [0, 5, Infinity, NaN, 5n]) {
                expect(Utils.compareValues(new Refusing(), number)).toBe(1);
                expect(Utils.compareValues(number, new Refusing())).toBe(-1);
            }
        });

        it("compares a bigint by its value", () => {
            // JS-only: PHP has no bigint.
            expect(Utils.compareValues(2n, 1)).toBe(1);
            expect(Utils.compareValues(1, 2n)).toBe(-1);
            expect(Utils.compareValues(2n, 2)).toBe(0);
            expect(Utils.compareValues([], 2n)).toBe(1);
            expect(Utils.compareValues(2n, "2.0")).toBe(0);
            expect(Utils.compareValues("10", 9n)).toBe(1);
            expect(Utils.compareValues(9n, "a")).toBe(-1);
        });

        it("tells a number from text that rounds to it", () => {
            // docs/php-parity/Php/loose-equal.json, "large integer and the string one below it" and "large integer and
            // the string one above it": PHP compares two integers exactly, whatever their types
            expect(Utils.compareValues(2 ** 53, "9007199254740993")).toBe(-1);
            expect(Utils.compareValues("9007199254740993", 2 ** 53)).toBe(1);
            expect(Utils.compareValues(2 ** 53, "9007199254740992")).toBe(0);
            expect(Utils.compareValues(2 ** 53, 2n ** 53n + 1n)).toBe(-1);
            expect(Utils.compareValues(2 ** 63, "9223372036854775809")).toBe(0);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on NAN and an int", "spaceship on an int and NAN",
        // "spaceship on NAN and NAN" and "spaceship on NAN and INF"
        it("answers 1 from either side when NaN meets a number", () => {
            expect(Utils.compareValues(NaN, 1)).toBe(1);
            expect(Utils.compareValues(1, NaN)).toBe(1);
            expect(Utils.compareValues(NaN, NaN)).toBe(1);
            expect(Utils.compareValues(NaN, Infinity)).toBe(1);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on NAN and a numeric string",
        // "spaceship on a numeric string and NAN", "spaceship on NAN and a non-numeric string",
        // "spaceship on a non-numeric string and NAN" and "spaceship on an empty string and NAN"
        it("answers 1 from either side when NaN meets a string", () => {
            expect(Utils.compareValues(NaN, "5")).toBe(1);
            expect(Utils.compareValues("5", NaN)).toBe(1);
            expect(Utils.compareValues(NaN, "abc")).toBe(1);
            expect(Utils.compareValues("abc", NaN)).toBe(1);
            expect(Utils.compareValues("", NaN)).toBe(1);
        });

        // docs/php-parity/Php/spaceship.json, "spaceship on NAN and null" and "spaceship on NAN and true"
        it("still compares NaN with null or a boolean as booleans", () => {
            expect(Utils.compareValues(NaN, null)).toBe(1);
            expect(Utils.compareValues(NaN, true)).toBe(0);
        });
    });

    describe("compareValues follows PHP's order of types", () => {
        const ranks = transcript("Php/array-rank");

        const pairs: Record<string, [left: unknown, right: unknown]> = {
            "rank-array-and-empty-array": [{ a: 1 }, []],
            "rank-array-and-stdClass": [{ a: 1 }, textless],
            "rank-array-and-DateTime": [{ a: 1 }, carbon],
            "rank-array-and-number": [{ a: 1 }, 5],
            "rank-array-and-text": [{ a: 1 }, "z"],
            "rank-array-and-null": [{ a: 1 }, null],
            "rank-array-and-true": [{ a: 1 }, true],
            "rank-empty-array-and-stdClass": [[], textless],
            "rank-empty-array-and-number": [[], 5],
            "rank-empty-array-and-text": [[], "z"],
            "rank-empty-array-and-null": [[], null],
            "rank-empty-array-and-true": [[], true],
            "rank-stdClass-and-text": [textless, "z"],
            "rank-stdClass-and-null": [textless, null],
            "rank-stdClass-and-true": [textless, true],
            // A Date has a text, as a Carbon has and a DateTime has not.
            "rank-DateTime-and-text": [textless, "z"],
            "rank-DateTime-and-null": [carbon, null],
            "rank-DateTime-and-true": [carbon, true],
            "rank-number-and-text": [5, "z"],
            "rank-number-and-null": [5, null],
            "rank-number-and-true": [5, true],
            "rank-text-and-null": ["z", null],
            "rank-text-and-true": ["z", true],
            "rank-null-and-true": [null, true],
            "rank-Carbon-and-text": [carbon, "z"],
            "rank-Carbon-and-smaller-text": [carbon, "0"],
            "rank-Carbon-and-own-text": [carbon, "1970-01-01 00:00:00"],
            "rank-Carbon-and-list": [carbon, [1]],
            "rank-Carbon-and-array": [carbon, { a: 1 }],
            "rank-Carbon-and-stdClass": [
                carbon,
                Object.assign(new Textless(), { a: 1 }),
            ],
            "rank-Carbon-and-later-Carbon": [carbon, new Date(5000)],
            "rank-Closure-and-text": [closure, "z"],
            "rank-Closure-and-array": [closure, { a: 1 }],
            "rank-Closure-and-empty-array": [closure, []],
            "rank-Closure-and-itself": [closure, closure],
            "rank-two-Closures": [closure, () => 1],
            "rank-list-and-NAN": [[1], NaN],
            "rank-missing-index-and-null": [listOf({ 1: 1 }), [null, 1]],
            "rank-missing-index-and-two-numbers": [listOf({ 1: 1 }), [5, 6]],
            "rank-missing-index-and-one-number": [listOf({ 1: 1 }), [1]],
            "rank-1F600-and-E000": ["\u{1F600}", "\uE000"],
            "rank-1F600-and-FFFD": ["\u{1F600}", "\uFFFD"],
        };

        const floats: Record<string, number> = {
            "rank-INF-and-text": Infinity,
            "rank-minus-INF-and-text": -Infinity,
            "rank-NAN-and-text": NaN,
            "rank-1.5e25-and-text": 1.5e25,
        };

        // PHP raises a notice in each of these, which Laravel throws, so there is no answer to follow.
        const raised = [
            "rank-stdClass-and-number",
            "rank-DateTime-and-number",
            "rank-object-and-0-1-2",
            "rank-Carbon-and-5",
            "rank-Carbon-and-1",
            "rank-Closure-and-5",
            "rank-Closure-and-1",
        ];

        it("knows each recorded row", () => {
            expect(
                [
                    ...Object.keys(pairs),
                    ...Object.keys(floats),
                    ...raised,
                ].toSorted(),
            ).toEqual([...ranks.keys()].toSorted());

            for (const [label, answer] of ranks) {
                expect(JSON.stringify(answer).includes("E_NOTICE")).toBe(
                    raised.includes(label),
                );
            }
        });

        // docs/php-parity/Php/array-rank.json, the row of each label in `pairs`
        it.each(Object.entries(pairs))("%s", (label, [left, right]) => {
            // Only the row of a Carbon, a Closure or an array without the index 0 holds the answer of == too.
            const [forward, backward, equal] = ranks.get(label) as [
                number,
                number,
                boolean?,
            ];

            expect(Utils.compareValues(left, right)).toBe(forward);
            expect(Utils.compareValues(right, left)).toBe(backward);

            if (equal !== undefined) {
                expect(Utils.looseEqual(left, right)).toBe(equal);
                expect(Utils.looseEqual(right, left)).toBe(equal);
            }
        });

        it("ranks a function above every number", () => {
            // JS-only: PHP counts it as 1 and raises a notice, which Laravel throws, so it gives no answer.
            // docs/php-parity/Php/array-rank.json, "rank-Closure-and-5" and "rank-Closure-and-1"
            for (const number of [0, 1, 5]) {
                expect(Utils.compareValues(closure, number)).toBe(1);
                expect(Utils.compareValues(number, closure)).toBe(-1);
            }

            expect(Utils.compareValues(closure, "0")).toBe(1);
        });

        it("answers 1 from either side for a function or a date and an object of another kind", () => {
            // docs/php-parity/Php/array-rank.json, "rank-two-Closures" and "rank-Carbon-and-stdClass": PHP finds two
            // objects of other classes uncomparable. JS-only for a RegExp and an invalid date.
            const pairs: [unknown, unknown][] = [
                [closure, () => 2],
                [closure, textless],
                [closure, carbon],
                [closure, /a/],
                [carbon, textless],
                [carbon, /a/],
                [carbon, invalidDate],
                [invalidDate, new Date(NaN)],
            ];

            for (const [left, right] of pairs) {
                expect(Utils.compareValues(left, right)).toBe(1);
                expect(Utils.compareValues(right, left)).toBe(1);
                expect(Utils.looseEqual(left, right)).toBe(false);
            }

            expect(Utils.compareValues(invalidDate, invalidDate)).toBe(0);
        });

        it("counts a symbol as an object without text", () => {
            // JS-only: PHP has no symbols.
            for (const lower of ["z", "", 5, Infinity, NaN, 5n, [1], {}]) {
                expect(Utils.compareValues(symbol, lower)).toBe(1);
                expect(Utils.compareValues(lower, symbol)).toBe(-1);
            }

            for (const other of [Symbol("a"), textless, carbon, closure]) {
                expect(Utils.compareValues(symbol, other)).toBe(1);
                expect(Utils.compareValues(other, symbol)).toBe(1);
            }

            expect(Utils.compareValues(symbol, symbol)).toBe(0);
            expect(Utils.compareValues(symbol, null)).toBe(1);
            expect(Utils.compareValues(symbol, true)).toBe(0);
        });

        it("ends for a function and an object that hold each other", () => {
            // JS-only: a Closure of PHP has no fields.
            const ring = Object.assign(() => 1, { next: {} });
            const other = Object.assign(new Textless(), { next: ring });

            ring.next = other;

            expect(Utils.compareValues(ring, other)).toBe(1);
            expect(Utils.compareValues(other, ring)).toBe(1);
        });

        // docs/php-parity/Php/array-rank.json, "rank-INF-and-text", "rank-minus-INF-and-text", "rank-NAN-and-text" and
        // "rank-1.5e25-and-text"
        it.each(Object.entries(floats))("%s", (label, float) => {
            const rows = ranks.get(label) as [string, number, number][];

            expect(rows).toHaveLength(13);
            expect(
                rows.map(([text]) => [
                    text,
                    Utils.compareValues(float, text),
                    Utils.compareValues(text, float),
                ]),
            ).toEqual(rows);
        });

        // docs/php-parity/Php/array-rank.json, "rank-1F600-and-E000" and "rank-1F600-and-FFFD"; the second list is
        // JS-only: PHP's text holds no half of a surrogate pair, and one place in the order keeps a sort from losing it
        it.each([
            [
                "text by its bytes",
                [
                    "",
                    "a",
                    "\u00E9",
                    "\uD7FF",
                    "\uE000",
                    "\uFFFD",
                    "\uFFFDa",
                    "\u{10000}",
                    "\u{1F600}",
                    "\u{1F600}\uFFFD",
                    "\u{1F600}\u{1F600}",
                    "\u{1F601}",
                    "\u{1F7FE}",
                    "\u{1F7FF}",
                ],
            ],
            [
                "half a surrogate pair above every character before it",
                ["\uFFFD", "\uD83D", "\uD83Da", "\u{1F600}", "\uDE00"],
            ],
        ])("orders %s", (_name, ascending) => {
            for (const [place, left] of ascending.entries()) {
                for (const [other, right] of ascending.entries()) {
                    expect(Utils.compareValues(left, right)).toBe(
                        Math.sign(place - other),
                    );
                }
            }
        });
    });

    it("strictEqual handles class instances vs plain objects and key mismatches", () => {
        class Foo {
            x: number;
            constructor(x: number) {
                this.x = x;
            }
        }
        expect(Utils.strictEqual(new Foo(1), { x: 1 })).toBe(false);
        expect(Utils.strictEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false);
        expect(Utils.strictEqual([1, 2], [1])).toBe(false);
    });

    describe("looseEqual", () => {
        it("should return true for JavaScript loosely equal values", () => {
            expect(Utils.looseEqual(1, 1)).toBe(true);
            expect(Utils.looseEqual("hello", "hello")).toBe(true);
            expect(Utils.looseEqual(null, undefined)).toBe(true);
            expect(Utils.looseEqual(1, "1")).toBe(true);
        });

        it("should handle boolean true comparisons (PHP rules)", () => {
            // true == any truthy value
            expect(Utils.looseEqual(true, 1)).toBe(true);
            expect(Utils.looseEqual(true, "hello")).toBe(true);
            expect(Utils.looseEqual(true, [1, 2, 3])).toBe(true);
            expect(Utils.looseEqual(1, true)).toBe(true);
            // true != falsy values
            expect(Utils.looseEqual(true, null)).toBe(false);
            expect(Utils.looseEqual(true, false)).toBe(false);
            expect(Utils.looseEqual(true, 0)).toBe(false);
            expect(Utils.looseEqual(true, "")).toBe(false);
            expect(Utils.looseEqual(true, [])).toBe(false);
        });

        it("should handle boolean false comparisons (PHP rules)", () => {
            // false == any falsy value
            expect(Utils.looseEqual(false, null)).toBe(true);
            expect(Utils.looseEqual(false, 0)).toBe(true);
            expect(Utils.looseEqual(false, "")).toBe(true);
            expect(Utils.looseEqual(false, [])).toBe(true);
            expect(Utils.looseEqual(null, false)).toBe(true);
            // Test the otherValue === false branch (when boolean is second argument)
            expect(Utils.looseEqual(0, false)).toBe(true);
            expect(Utils.looseEqual("", false)).toBe(true);
            // Test empty array with false as second argument
            expect(Utils.looseEqual([], false)).toBe(true);
            // false != truthy values
            expect(Utils.looseEqual(false, 1)).toBe(false);
            expect(Utils.looseEqual(false, "hello")).toBe(false);
        });

        it("compares null against a string as an empty string (PHP 8)", () => {
            // docs/php-parity/Php/loose-equal.json
            expect(Utils.looseEqual(null, "")).toBe(true);
            expect(Utils.looseEqual(null, "0")).toBe(false);
            expect(Utils.looseEqual(null, "a")).toBe(false);
            expect(Utils.looseEqual("", undefined)).toBe(true);
        });

        it("compares null against non-strings as booleans (PHP 8)", () => {
            expect(Utils.looseEqual(null, 0)).toBe(true);
            expect(Utils.looseEqual(null, 5)).toBe(false);
            expect(Utils.looseEqual([], null)).toBe(true);
            expect(Utils.looseEqual([1], null)).toBe(false);
            expect(Utils.looseEqual(null, undefined)).toBe(true);
        });

        it("does not treat 0, '' and [] as equal to each other (PHP 8)", () => {
            expect(Utils.looseEqual(0, "")).toBe(false);
            expect(Utils.looseEqual([], 0)).toBe(false);
            expect(Utils.looseEqual([], "")).toBe(false);
            expect(Utils.looseEqual([1], 1)).toBe(false);
            expect(Utils.looseEqual("", "0")).toBe(false);
        });

        it("compares two numeric strings, or a number and a numeric string, numerically", () => {
            expect(Utils.looseEqual("1e1", "10")).toBe(true);
            expect(Utils.looseEqual("1", "01")).toBe(true);
            expect(Utils.looseEqual(100, "1e2")).toBe(true);
            expect(Utils.looseEqual(1, " 1")).toBe(true);
            expect(Utils.looseEqual(1, "1 ")).toBe(true);
            expect(Utils.looseEqual(0, "0")).toBe(true);
            expect(Utils.looseEqual(-0, "-0")).toBe(true);
            expect(Utils.looseEqual(1n, "1")).toBe(true);
            expect(Utils.looseEqual(1n, 1)).toBe(true);
            // Rule 1, two strings: zendi_smart_strcmp, whose overflow fallback to a string
            // compare is the only reason PHP says these two are different.
            expect(Utils.looseEqual("1e999", "1e1000")).toBe(false);
            expect(
                Utils.looseEqual("9007199254740993", "9007199254740992"),
            ).toBe(false);
            // Rule 2, anything PHP holds as an int: exact BigInt compare. Number() collapses every
            // one of these pairs onto the single double 9007199254740992.
            expect(Utils.looseEqual(9007199254740992, "9007199254740993")).toBe(
                false,
            );
            expect(
                Utils.looseEqual("9007199254740992", 9007199254740993n),
            ).toBe(false);
            expect(Utils.looseEqual(9007199254740992, 9007199254740993n)).toBe(
                false,
            );
            expect(
                Utils.looseEqual(9007199254740993n, "9007199254740992"),
            ).toBe(false);
            // Rule 3, the float path: an infinity is not integral, so it never reaches BigInt().
            expect(Utils.looseEqual(Number.POSITIVE_INFINITY, "1e400")).toBe(
                true,
            );
            expect(Utils.looseEqual(Number.NEGATIVE_INFINITY, "-1e999")).toBe(
                true,
            );
            expect(Utils.looseEqual(0.1 + 0.2, 0.3)).toBe(false);
            expect(Utils.looseEqual(Number.NaN, Number.NaN)).toBe(false);
            expect(
                Utils.looseEqual(
                    Number.POSITIVE_INFINITY,
                    Number.POSITIVE_INFINITY,
                ),
            ).toBe(true);
        });

        it("compares a number against a non-numeric string as PHP would print the number", () => {
            expect(Utils.looseEqual(0, "a")).toBe(false);
            expect(Utils.looseEqual("abc", 0)).toBe(false);
            expect(Utils.looseEqual(1, "1abc")).toBe(false);
            expect(Utils.looseEqual(Number.POSITIVE_INFINITY, "INF")).toBe(
                true,
            );
            expect(Utils.looseEqual(Number.NEGATIVE_INFINITY, "-INF")).toBe(
                true,
            );
            // NaN is uncomparable in PHP before any cast, so it never reaches the string arm.
            expect(Utils.looseEqual(Number.NaN, "NAN")).toBe(false);
            expect(Utils.looseEqual("NAN", Number.NaN)).toBe(false);
            expect(Utils.looseEqual("abc", "ABC")).toBe(false);
        });

        // docs/php-parity/Php/loose-equal.json, "float past the int range and its integer string",
        // "larger float past the int range and its integer string", its negative twin,
        // and "one and an integer string past the int range"
        it("ties a float and its integer string past PHP's int range", () => {
            expect(Utils.looseEqual(1e23, "100000000000000000000000")).toBe(
                true,
            );
            expect(
                Utils.looseEqual(1e30, "1000000000000000000000000000000"),
            ).toBe(true);
            expect(Utils.looseEqual(-1e23, "-100000000000000000000000")).toBe(
                true,
            );
            // The string is the left operand here, so it is the one leaving the int range.
            expect(Utils.looseEqual("100000000000000000000000", 1e23)).toBe(
                true,
            );
            expect(Utils.looseEqual(1, "100000000000000000000000")).toBe(false);
        });

        // docs/php-parity/Php/loose-equal.json, "overflowing integer strings, one signed" and
        // "... one zero-padded", "underflowing integer strings, one zero-padded",
        // "... on opposite sides", "... of different magnitude", and the in-range
        // controls "one and signed one", "PHP_INT_MAX strings, one signed",
        // "PHP_INT_MIN strings, one zero-padded"
        it("separates two spellings of one integer once it overflows PHP's int", () => {
            expect(
                Utils.looseEqual("9223372036854775808", "+9223372036854775808"),
            ).toBe(false);
            expect(
                Utils.looseEqual("9223372036854775808", "09223372036854775808"),
            ).toBe(false);
            expect(
                Utils.looseEqual(
                    "-9223372036854775809",
                    "-09223372036854775809",
                ),
            ).toBe(false);
            // Overflowing on opposite sides, or to different doubles, never reaches the
            // byte compare: PHP orders those as the doubles they became.
            expect(
                Utils.looseEqual("9223372036854775808", "-9223372036854775808"),
            ).toBe(false);
            expect(
                Utils.looseEqual("9223372036854775808", "99999999999999999999"),
            ).toBe(false);
            // In range PHP holds both as ints, so the spelling stops mattering.
            expect(Utils.looseEqual("1", "+1")).toBe(true);
            expect(
                Utils.looseEqual("9223372036854775807", "+9223372036854775807"),
            ).toBe(true);
            expect(
                Utils.looseEqual(
                    "-9223372036854775808",
                    "-09223372036854775808",
                ),
            ).toBe(true);
        });

        it("compares an object with a custom toString against a string, both ways", () => {
            // PHP's __toString: $obj == "hello" is true. Cited by name, not line, so an
            // insertion above cannot invalidate it: collection.spec.ts, describe("where")
            // > describe("Laravel Tests") > it("test where") leans on this.
            class HtmlString {
                value: string;
                constructor(value: string) {
                    this.value = value;
                }
                toString() {
                    return this.value;
                }
            }

            expect(Utils.looseEqual(new HtmlString("hello"), "hello")).toBe(
                true,
            );
            expect(Utils.looseEqual("hello", new HtmlString("hello"))).toBe(
                true,
            );
            expect(Utils.looseEqual(new HtmlString("hello"), "world")).toBe(
                false,
            );
            expect(Utils.looseEqual({ a: 1 }, "hello")).toBe(false);
            // Probed as "plain object and a string": a plain object carries no __toString.
            expect(Utils.looseEqual({}, "[object Object]")).toBe(false);
            expect(Utils.looseEqual({ a: 1 }, "[object Object]")).toBe(false);

            // A class instance with no toString of its own inherits Object.prototype's, so it
            // reaches the arm as a non-plain object and still declines to cast.
            class Bare {}

            expect(Utils.looseEqual(new Bare(), "[object Object]")).toBe(false);
        });

        it("reads an object of another realm as text only when it defines toString()", () => {
            // JS-only: PHP has no realms; an iframe or Node's vm has an Object.prototype of its own.
            const [plain, bare, label, date] = vm.runInNewContext(`[
                {},
                new (class Bare {})(),
                new (class { toString() { return "hello"; } })(),
                new Date(0),
            ]`) as unknown[];

            expect(Utils.looseEqual(plain, "[object Object]")).toBe(false);
            expect(Utils.looseEqual(bare, "[object Object]")).toBe(false);
            expect(Utils.looseEqual(label, "hello")).toBe(true);
            // A Date counts as text here, this realm's or another's.
            expect(Utils.looseEqual(date, "1970-01-01 00:00:00")).toBe(true);
            expect(Utils.looseEqual(date, String(date))).toBe(false);
        });

        it("reads an instance as text when its toString() itself inherits nothing", () => {
            // JS-only: PHP has no prototypes, so a method there cannot lose its own.
            class Label {}

            Object.defineProperty(Label.prototype, "toString", {
                value: Object.setPrototypeOf(() => "a", null) as unknown,
            });

            expect(Utils.looseEqual(new Label(), "a")).toBe(true);
            expect(Utils.looseEqual(new Label(), "b")).toBe(false);
        });

        it("never casts a plain object to a string, however it spells toString", () => {
            // Probed as "array with a toString key and that string" and "object with a toString
            // property but no __toString", both false: a plain object models a PHP array here, and
            // an array never takes the __toString cast even when a "toString" key holds a closure.
            expect(Utils.looseEqual({ toString: () => "hello" }, "hello")).toBe(
                false,
            );
            expect(Utils.looseEqual("hello", { toString: () => "hello" })).toBe(
                false,
            );
            expect(Utils.looseEqual({ toString: () => "hello" }, "world")).toBe(
                false,
            );

            // Object.create(null) is plain too — its prototype is null, not Object.prototype.
            const nullPrototype = Object.create(null) as Record<
                string,
                unknown
            >;
            nullPrototype.toString = () => "hello";

            expect(Utils.looseEqual(nullPrototype, "hello")).toBe(false);
        });

        it("keeps boolean comparisons against bigint and empty objects", () => {
            expect(Utils.looseEqual(true, 1n)).toBe(true);
            expect(Utils.looseEqual(false, 0n)).toBe(true);
            // A JS object models a PHP associative array, not a stdClass, so these follow the
            // probed "empty array and false" (true) and "empty array and true" (false).
            expect(Utils.looseEqual(false, {})).toBe(true);
            expect(Utils.looseEqual(true, {})).toBe(false);
            expect(Utils.looseEqual(true, { a: 1 })).toBe(true);
        });

        // docs/php-parity/Php/loose-equal.json, "plain object and true"/"...and false"/"...and null"
        // and their "stateless object" twins: an object is ALWAYS truthy in PHP, so only
        // what stands in for an array (a plain object, a Map, a Set) may be empty-and-falsy.
        it("treats a Date, a RegExp or a class instance as truthy, however empty its own keys are", () => {
            class Sized {
                get size(): number {
                    return 0;
                }
            }

            const stateless: unknown[] = [new Date(0), /re/, new Sized()];

            for (const value of stateless) {
                expect(Utils.looseEqual(value, true)).toBe(true);
                expect(Utils.looseEqual(value, false)).toBe(false);
                expect(Utils.looseEqual(value, null)).toBe(false);
            }

            // Unchanged: a plain object still models a PHP array, so {} == false as [] does.
            expect(Utils.looseEqual({}, true)).toBe(false);
            expect(Utils.looseEqual({}, false)).toBe(true);
            expect(Utils.looseEqual({}, null)).toBe(true);
            expect(Utils.looseEqual({ a: 1 }, true)).toBe(true);
            expect(Utils.looseEqual({ a: 1 }, false)).toBe(false);
            expect(Utils.looseEqual({ a: 1 }, null)).toBe(false);
            // A null prototype is plain too: there is nowhere else for state to hide.
            expect(Utils.looseEqual(Object.create(null), false)).toBe(true);
        });

        it("reads a Map or a Set as the array it stands for against a boolean or null", () => {
            // JS-only: a Map or a Set has no PHP type; it stands in for an array, which is falsy only when empty.
            expect(Utils.looseEqual(new Map(), false)).toBe(true);
            expect(Utils.looseEqual(new Set(), null)).toBe(true);
            expect(Utils.looseEqual(new Map(), true)).toBe(false);
            expect(Utils.looseEqual(new Map([[1, 2]]), true)).toBe(true);
            expect(Utils.looseEqual(new Set([1]), false)).toBe(false);
        });

        // docs/php-parity/Php/loose-equal.json, "assoc arrays in a different order",
        // "true and the string zero", "false and the string zero"
        it("ignores key order in an associative array and reads '0' as falsy", () => {
            expect(Utils.looseEqual({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true);
            expect(Utils.looseEqual(true, "0")).toBe(false);
            expect(Utils.looseEqual(false, "0")).toBe(true);
        });

        // docs/php-parity/Collection/loose-equality.json, "arrays-missing-index-and-null" and
        // "arrays-missing-index-and-unset"
        it("leaves a missing index of a list out instead of reading it as undefined", () => {
            const list = listOf({ 1: 1 });

            expect(Utils.looseEqual(list, [9, 1])).toBe(false);
            expect(Utils.looseEqual(new Array(2), [1, 2])).toBe(false);
            expect(Utils.looseEqual(list, [undefined, 1])).toBe(false);
            expect(Utils.looseEqual([undefined, 1], list)).toBe(false);
            expect(Utils.looseEqual(list, listOf({ 1: "1" }))).toBe(true);
            expect(Utils.looseEqual(list, listOf({ 1: 2 }))).toBe(false);
            expect(Utils.looseEqual([list], [[undefined, 1]])).toBe(false);
            expect(
                Utils.looseEqual(
                    listOf({ 0: 1, 2: 1 }),
                    listOf({ 1: 1, 2: 1 }),
                ),
            ).toBe(false);
        });

        it("compares each item of two lists with a missing index once", () => {
            // JS-only: a second look would double the time with each level of lists in lists.
            let casts = 0;
            const text = new (class {
                toString(): string {
                    casts++;

                    return "a";
                }
            })();

            expect(
                Utils.looseEqual(
                    listOf<unknown>({ 0: text, 2: 1 }),
                    listOf<unknown>({ 0: "a", 2: 1 }),
                ),
            ).toBe(true);
            expect(casts).toBe(1);
        });

        it("reads a list that misses each of its indexes as an empty array", () => {
            // docs/php-parity/Php/array-rank.json, "rank-empty-array-and-true" and "rank-empty-array-and-null"
            const empty = new Array(3);

            expect(Utils.looseEqual(empty, true)).toBe(false);
            expect(Utils.looseEqual(null, empty)).toBe(true);
            expect(Utils.compareValues(empty, true)).toBe(-1);
            expect(Utils.compareValues(null, empty)).toBe(0);
        });

        it("never equates an array or object with a non-null scalar", () => {
            expect(Utils.looseEqual([1, 2], "1,2")).toBe(false);
            expect(Utils.looseEqual({ a: 1 }, "a")).toBe(false);
            expect(Utils.looseEqual({ a: 1 }, [1])).toBe(false);
            expect(Utils.looseEqual([1, "2"], ["1", 2])).toBe(true);
            expect(Utils.looseEqual([1, 2], [2, 1])).toBe(false);
        });

        it("should perform deep comparison for arrays", () => {
            expect(Utils.looseEqual([1, 2, 3], [1, 2, 3])).toBe(true);
            expect(Utils.looseEqual(["a", "b"], ["a", "b"])).toBe(true);
            expect(Utils.looseEqual([[1], [2]], [[1], [2]])).toBe(true);
            // Different lengths
            expect(Utils.looseEqual([1, 2], [1, 2, 3])).toBe(false);
            // Different values
            expect(Utils.looseEqual([1, 2], [1, 3])).toBe(false);
        });

        it("should perform deep comparison for plain objects", () => {
            expect(Utils.looseEqual({ a: 1, b: 2 }, { a: 1, b: 2 })).toBe(true);
            expect(Utils.looseEqual({ x: { y: 1 } }, { x: { y: 1 } })).toBe(
                true,
            );
            // Different key count
            expect(Utils.looseEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false);
            // Missing key
            expect(Utils.looseEqual({ a: 1, b: 2 }, { a: 1, c: 2 })).toBe(
                false,
            );
            // Different values
            expect(Utils.looseEqual({ a: 1 }, { a: 2 })).toBe(false);
        });

        it("should return false for non-equal non-falsy values", () => {
            expect(Utils.looseEqual("hello", "world")).toBe(false);
            expect(Utils.looseEqual(1, 2)).toBe(false);
            expect(Utils.looseEqual({ a: 1 }, [1])).toBe(false);
        });

        const recorded = transcript("Collection/loose-equality");

        const operands: Record<string, [left: object, right: unknown]> = {
            "arrays-list-and-other-order": [[1, 2], { 1: 2, 0: 1 }],
            "arrays-missing-index-and-null": [listOf({ 1: 1 }), [null, 1]],
            "arrays-missing-index-and-unset": [
                listOf({ 1: 1 }),
                listOf({ 1: 1 }),
            ],
            "text-object-and-10": [numericText, "10"],
            "text-object-and-1e1": [numericText, "1e1"],
            "private-field-equal-values": [
                new Hidden("1e1"),
                new Hidden("1e1"),
            ],
            "private-field-other-values": [
                new Hidden("1e1"),
                new Hidden("1e2"),
            ],
            "collections-equal-items": [
                Object.assign(new Hidden("[1]"), { items: [1] }),
                Object.assign(new Hidden('["1"]'), { items: ["1"] }),
            ],
            "collections-other-order": [
                Object.assign(new Hidden('{"a":1,"b":2}'), {
                    items: { a: 1, b: 2 },
                }),
                Object.assign(new Hidden('{"b":2,"a":1}'), {
                    items: { b: 2, a: 1 },
                }),
            ],
            "collections-other-order-of-integer-keys": [
                Object.assign(new Marked('{"5":"a","2":"b"}'), {
                    items: { 2: "b", 5: "a" },
                }),
                Object.assign(new Marked('{"2":"b","5":"a"}'), {
                    items: { 2: "b", 5: "a" },
                }),
            ],
            "object-and-its-fields": [
                Object.assign(new Textless(), { a: 1, b: 2 }),
                { a: 1, b: 2 },
            ],
            "dates-same-instant": [new Date(0), new Date(0)],
            "dates-other-instant": [new Date(0), new Date(1000)],
            "arrays-other-item": [
                { a: 1, b: 2 },
                { a: 1, b: 3 },
            ],
            "arrays-other-key": [{ a: 1 }, { b: 1 }],
            "arrays-other-order": [
                { a: 1, b: 2 },
                { b: 2, a: 1 },
            ],
            "arrays-one-key-more": [{ a: 1 }, { a: 1, b: 2 }],
            "date-and-array": [new Date(0), { a: 1 }],
            "date-and-empty-array": [new Date(0), []],
        };

        // PHP raises a notice in both, which Laravel throws, so there is no answer to follow.
        const raised = ["date-and-5", "date-and-1"];

        // operatorMatch() repeats the first below, and phpValueMatch() answers the others in guards.spec.ts.
        const elsewhere = new Set([
            ...operatorRows.map(([label]) => label),
            ...textRows.map(({ label }) => label),
            "diff-collection-of-a-ring-and-5",
            "diff-collection-of-a-ring-and-empty-text",
            "diff-object-whose-text-throws",
            "diff-INF-and-its-text",
            "diff-1.5e25-and-its-text",
            "diff-sum-and-0.3",
            "diff-NAN-and-its-text",
            // A DateTime of PHP has no text, where the Carbon that a Date stands for has one: "diff-date-and-its-text".
            "date-and-its-text",
            "where-date-text-rows-and-date",
            "whereBetween-date-text-rows-and-dates",
            "where-date-rows-and-date-text",
            "where-date-rows-and-laravel-date-text",
            "where-component",
            "where-class-name-and-text-object",
        ]);

        it("knows each recorded row", () => {
            expect(
                [
                    ...Object.keys(operands),
                    ...raised,
                    "objects-of-two-classes",
                    ...elsewhere,
                ].toSorted(),
            ).toEqual([...recorded.keys()].toSorted());
        });

        // docs/php-parity/Collection/loose-equality.json, the row of each label in `operands`
        it.each(Object.entries(operands))(
            "compares %s as PHP does",
            (label, [left, right]) => {
                const { "contains($b)": equal } = recorded.get(label) as {
                    "contains($b)": boolean;
                };

                expect(Utils.looseEqual(left, right)).toBe(equal);
                expect(Utils.looseEqual(right, left)).toBe(equal);

                if (label.startsWith("arrays-")) {
                    // JS-only: a Map stands for the same array as a plain object with its pairs.
                    const map = new Map(Object.entries(left));
                    const other = new Map(Object.entries(right as object));

                    expect(Utils.looseEqual(map, other)).toBe(equal);
                    expect(Utils.looseEqual(map, right)).toBe(equal);
                    expect(Utils.looseEqual(left, other)).toBe(equal);
                }
            },
        );

        it("never equates a date with a number", () => {
            // Recorded difference: PHP counts a date as 1 and raises a notice, which Laravel throws.
            // docs/php-parity/Collection/loose-equality.json, "date-and-5" and "date-and-1"
            expect(Utils.looseEqual(new Date(0), 5)).toBe(false);
            expect(Utils.looseEqual(new Date(0), 1)).toBe(false);
            expect(Utils.looseEqual(1, new Date(1))).toBe(false);
            expect(Utils.looseEqual(new Date(0), 0)).toBe(false);
        });

        it("equates a date with no other object, even one without fields", () => {
            // docs/php-parity/Php/array-rank.json, "rank-Carbon-and-stdClass"
            expect(Utils.looseEqual(new Date(0), textless)).toBe(false);
            expect(Utils.looseEqual(textless, new Date(0))).toBe(false);
            expect(Utils.looseEqual(new Date(0), {})).toBe(false);
            expect(Utils.looseEqual(new Map(), new Date(0))).toBe(false);
        });

        it("compares dates of another realm by their time", () => {
            // JS-only: PHP has no realms, so the dates come from Node's vm.
            const [first, second] = vm.runInNewContext(
                "[new Date(0), new Date(1)]",
            ) as [Date, Date];

            expect(Utils.looseEqual(first, new Date(0))).toBe(true);
            expect(Utils.looseEqual(new Date(0), second)).toBe(false);
            expect(Utils.looseEqual(first, second)).toBe(false);
        });

        it("compares the items of a Map loosely, under the keys PHP stores", () => {
            // JS-only: a Map stands for a PHP array, where 1 and "1" are one key.
            const map = new Map<unknown, unknown>([
                [1, "1"],
                ["a", [new Map([["x", null]])]],
            ]);

            expect(Utils.looseEqual(map, { a: [{ x: false }], 1: 1 })).toBe(
                true,
            );
            expect(Utils.looseEqual(map, { a: [{ x: true }], 1: 1 })).toBe(
                false,
            );
            expect(Utils.looseEqual(new Map([[0, "a"]]), ["a"])).toBe(true);
            expect(Utils.looseEqual(["a"], new Map([[0, "a"]]))).toBe(true);
        });

        it.each<[unknown, string]>([
            [null, ""],
            [true, "1"],
            [false, "0"],
            [1.5, "1"],
        ])("reads the Map key %s as the key PHP stores", (key, stored) => {
            // JS-only: a Map stands for a PHP array, which casts its keys.
            const map = new Map([[key, "a"]]);

            expect(Utils.compareValues(map, { [stored]: "a" })).toBe(0);
            expect(Utils.looseEqual({ [stored]: "a" }, map)).toBe(true);
        });

        it("holds the last value of two Map keys PHP stores as one, in the first one's place", () => {
            // docs/php-parity/Arr/first.json, "first-true-key-collision"
            const map = new Map<unknown, unknown>([
                [1, "a"],
                [0, "z"],
                ["1", "b"],
            ]);

            expect(Utils.looseEqual(map, { 0: "z", 1: "b" })).toBe(true);
            expect(Utils.looseEqual(map, { 0: "z", 1: "a" })).toBe(false);
            expect(Utils.compareValues(map, ["y", "c"])).toBe(-1);
        });

        it("finds the key of a Map that is an object or a symbol in no plain object", () => {
            // JS-only: PHP has no array with such a key.
            const bare = new Map([[Object.create(null), 1]]);

            expect(Utils.looseEqual(bare, { a: 1 })).toBe(false);
            expect(Utils.compareValues(bare, { a: 1 })).toBe(1);
            expect(Utils.compareValues({ a: 1 }, bare)).toBe(1);

            // The table below only compares the two functions with each other, so these need an answer of their own.
            const pairs: [unknown, object][] = [
                [{}, { "[object Object]": 1 }],
                [symbol, { [symbol]: 1, a: 1 }],
            ];

            for (const [key, record] of pairs) {
                const map = new Map([[key, 1]]);

                expect(Utils.looseEqual(map, record)).toBe(false);
                expect(Utils.compareValues(map, record)).toBe(1);
            }
        });

        it("compares a Set by its values in order", () => {
            // JS-only: a Set stands for the list of its values, so it follows docs/php-parity/Php/loose-equal.json,
            // "lists with equal loose values" and "lists in a different order"
            const set = new Set([1, 2]);

            expect(Utils.looseEqual(set, new Set(["1", 2]))).toBe(true);
            expect(Utils.looseEqual(set, new Set([2, 1]))).toBe(false);
            expect(Utils.looseEqual(set, new Set([1]))).toBe(false);
            expect(Utils.looseEqual([1, 2], set)).toBe(true);
            expect(Utils.looseEqual(new Set(), {})).toBe(true);
        });

        it("equates a list with the keyed array of its items, in any order of the keys", () => {
            // docs/php-parity/Collection/loose-equality.json, "arrays-list-and-other-order"
            const reversed = new Map([
                [1, 2],
                [0, 1],
            ]);

            expect(Utils.looseEqual([1, 2], reversed)).toBe(true);
            expect(Utils.looseEqual(reversed, [1, 2])).toBe(true);
            expect(Utils.looseEqual([[1, 2]], [{ 0: "1", 1: 2 }])).toBe(true);
            expect(Utils.looseEqual([1, 2], { 0: 2, 1: 1 })).toBe(false);
            expect(Utils.looseEqual([1, 2], { 0: 1, 2: 2 })).toBe(false);
            expect(Utils.looseEqual([1, 2], { 0: 1 })).toBe(false);
            // JS-only: PHP has one empty array, which is a list and a keyed array.
            expect(Utils.looseEqual([], {})).toBe(true);
            expect(Utils.looseEqual({}, [])).toBe(true);
            expect(Utils.looseEqual([], { a: 1 })).toBe(false);
            expect(Utils.looseEqual([], textless)).toBe(false);
        });

        it("tells a missing key from one that holds null", () => {
            // docs/php-parity/Collection/loose-equality.json, "arrays-other-key"
            expect(Utils.looseEqual({ a: null }, { b: null })).toBe(false);
            expect(Utils.looseEqual(new Map([["a", null]]), { b: null })).toBe(
                false,
            );

            // JS-only: every object inherits these two, and true equals the function that is found there.
            for (const key of ["toString", "constructor"]) {
                const record = { [key]: true };
                const map = new Map([[key, true]]);

                expect(Utils.looseEqual(record, { a: true })).toBe(false);
                expect(Utils.looseEqual(map, { a: true })).toBe(false);
                expect(Utils.compareValues(record, { a: true })).toBe(1);
            }
        });

        it.each<[string, string, string]>([
            ["before unit 64", "a".repeat(10) + "b", "a".repeat(10) + "c"],
            ["after unit 64", "a".repeat(70) + "b", "a".repeat(70) + "c"],
            [
                "at a pair that unit 64 cuts",
                "a".repeat(63) + "\uFF21",
                "a".repeat(63) + "\u{1F600}",
            ],
            [
                "at two pairs that share a half",
                "a".repeat(63) + "\u{1F600}",
                "a".repeat(63) + "\u{1F601}",
            ],
            [
                "after unit 64, at an emoji",
                "a".repeat(70) + "\uFF21",
                "a".repeat(70) + "\u{1F600}",
            ],
            ["after unit 128", "a".repeat(132) + "b", "a".repeat(132) + "c"],
            [
                "at a pair that unit 128 cuts",
                "a".repeat(127) + "\uFF21",
                "a".repeat(127) + "\u{1F600}",
            ],
            [
                "at two pairs that share a half at unit 128",
                "a".repeat(127) + "\u{1F600}",
                "a".repeat(127) + "\u{1F601}",
            ],
            ["after unit 640", "a".repeat(644) + "b", "a".repeat(644) + "c"],
            [
                "at a pair that unit 640 cuts",
                "a".repeat(639) + "\uFF21",
                "a".repeat(639) + "\u{1F600}",
            ],
            [
                "at two pairs that share a half at unit 640",
                "a".repeat(639) + "\u{1F600}",
                "a".repeat(639) + "\u{1F601}",
            ],
        ])("orders two long texts that differ %s", (_kind, lower, higher) => {
            // docs/php-parity/Php/array-rank.json, "rank-1F600-and-FFFD"
            const [first, second] = [
                lower + "x".repeat(1100),
                higher + "x".repeat(1100),
            ];

            expect(Utils.compareValues(first, second)).toBe(-1);
            expect(Utils.compareValues(second, first)).toBe(1);
        });

        it("puts a long text before one that goes on where it ends", () => {
            // docs/php-parity/Php/array-rank.json, "rank-1F600-and-FFFD"
            const first = "\u{1F600}".repeat(400);
            const second = `${first}b`;

            expect(Utils.compareValues(first, second)).toBe(-1);
            expect(Utils.compareValues(second, first)).toBe(1);
        });

        it.each<[string, string, string]>([
            [
                "a short and a long text",
                `${"a".repeat(20)}\uFF21`,
                `${"a".repeat(20)}\u{1F600}${"a".repeat(1000)}`,
            ],
            [
                "a long and a short text",
                `${"a".repeat(20)}\uFF21${"a".repeat(1000)}`,
                `${"a".repeat(20)}\u{1F600}`,
            ],
            [
                "a short text that starts a long one",
                `${"a".repeat(20)}\u{1F600}`,
                `${"a".repeat(20)}\u{1F600}${"a".repeat(1000)}`,
            ],
            [
                "a text of 128 units that starts a long one",
                "\u{1F600}".repeat(64),
                "\u{1F600}".repeat(640),
            ],
        ])("orders %s", (_kind, lower, higher) => {
            // docs/php-parity/Php/array-rank.json, "rank-1F600-and-FFFD"
            expect(Utils.compareValues(lower, higher)).toBe(-1);
            expect(Utils.compareValues(higher, lower)).toBe(1);
        });

        it("searches no long text past the short one that it is compared with", () => {
            const short = `${"a".repeat(20)}b${"a".repeat(79)}\u{1F600}`;
            const long = `${"a".repeat(20)}c${"a".repeat(1_000_000)}\u{1F600}`;
            const started = performance.now();

            for (let round = 0; round < 5000; round++) {
                Utils.compareValues(short, long);
            }

            // JS-only: a bound on the work, as a search through all of the long text takes several seconds.
            expect(performance.now() - started).toBeLessThan(1500);
        });

        it.each<[string, string, string]>([
            [
                "that differ past their last whole part",
                `${"a".repeat(500_000)}b${"a".repeat(100_000)}\u{1F600}`,
                `${"a".repeat(500_000)}c${"a".repeat(100_000)}\u{1F600}`,
            ],
            [
                "of which one goes on where the other ends",
                `${"a".repeat(500_000)}\u{1F600}`,
                `${"a".repeat(500_000)}\u{1F600}${"a".repeat(100_000)}`,
            ],
        ])("walks no start that is shared by two texts %s", (_kind, a, b) => {
            const started = performance.now();

            for (let round = 0; round < 1000; round++) {
                Utils.compareValues(a, b);
            }

            // JS-only: a bound on the work, as a walk in JavaScript from the first unit takes several seconds.
            expect(performance.now() - started).toBeLessThan(1500);
        });

        it.each([20, 100, 300])(
            "reads little more than the %i units that two texts share",
            (shared) => {
                const [first, second] = ["b", "c"].map((unit) => {
                    return `${"a".repeat(shared)}${unit}${"a".repeat(1_000_000)}\u{1F600}`;
                });
                const started = performance.now();

                for (let round = 0; round < 5000; round++) {
                    Utils.compareValues(first, second);
                }

                // JS-only: a bound on the work, as a search through all of both takes several seconds.
                expect(performance.now() - started).toBeLessThan(1500);
            },
        );

        it.each<[string, string, string]>([
            ["before unit 8", "abc1defghijk", "abc2defghijk"],
            ["at unit 8", "abcdefg1hijk", "abcdefg2hijk"],
            ["after unit 8", "abcdefgh1ijk", "abcdefgh2ijk"],
            ["where one ends within 8 units", "abc", "abcd"],
            ["where one ends before an emoji", "abc", "abc\u{1F600}"],
            ["at a pair that unit 8 cuts", "abcdefg\uFF21", "abcdefg\u{1F600}"],
            [
                "at two pairs that unit 8 cuts",
                "abcdefg\u{1F600}",
                "abcdefg\u{1F601}",
            ],
            ["at half a pair within 8 units", "abc\uFF21", "abc\uD83D"],
        ])("orders two short texts that differ %s", (_kind, lower, higher) => {
            // docs/php-parity/Php/array-rank.json, "rank-1F600-and-FFFD"; JS-only for half a pair
            expect(Utils.compareValues(lower, higher)).toBe(-1);
            expect(Utils.compareValues(higher, lower)).toBe(1);
        });

        it("orders no two objects by a toString() that throws as it is read", () => {
            // JS-only: PHP has no getter, and asks no text of two objects.
            class Mute {
                get toString(): never {
                    throw new Error("read");
                }
            }

            expect(Utils.looseEqual(new Mute(), new Mute())).toBe(true);
            expect(Utils.compareValues(new Mute(), new Mute())).toBe(0);
        });

        it("reads no toString of what stands for an array", () => {
            // JS-only: PHP has no getter, and an array is never asked for a text.
            const record = {
                get toString(): never {
                    throw new Error("read");
                },
            };

            expect(Utils.looseEqual(record, "x")).toBe(false);
            expect(Utils.looseEqual("x", record)).toBe(false);
        });

        it("gives a keyed array no key for the missing index of a list", () => {
            // docs/php-parity/Collection/loose-equality.json, "arrays-missing-index-and-null" and
            // "arrays-missing-index-and-unset", JS-only where a Map or a plain object is the keyed array
            const list = listOf({ 1: 1 });

            for (const same of [{ 1: 1 }, new Map([[1, 1]])]) {
                expect(Utils.looseEqual(list, same)).toBe(true);
                expect(Utils.looseEqual(same, list)).toBe(true);
            }

            expect(Utils.looseEqual(list, { 0: null, 1: 1 })).toBe(false);
            expect(Utils.looseEqual(new Set([null, 1]), list)).toBe(false);
        });

        it("equates two lists of other lengths when the longer one ends in a missing index", () => {
            // JS-only: a gap after the last item is no item of the PHP array, and an undefined one is.
            expect(Utils.looseEqual(trailing(), [1, 3])).toBe(true);
            expect(Utils.looseEqual([1, 3], trailing())).toBe(true);
            expect(Utils.looseEqual(trailing(), [1, 4])).toBe(false);
            expect(Utils.looseEqual(trailing(), [1])).toBe(false);
            expect(Utils.looseEqual(new Array(3), [])).toBe(true);
            expect(Utils.looseEqual([1, undefined], [1])).toBe(false);
        });

        it("equates two lists with a far index without a look at each index", () => {
            // JS-only: farList() throws when a method looks at each of its missing indexes.
            expect(Utils.looseEqual(farList(), farList())).toBe(true);
            expect(Utils.looseEqual(farList(), ["a", "x"])).toBe(false);
            expect(Utils.looseEqual(farList(), { a: 1 })).toBe(false);
            expect(Utils.looseEqual(new Set(["a"]), farList())).toBe(false);
        });

        it("equates two lists by their items and no other property", () => {
            // JS-only: a match of a RegExp is a list with its groups and its input beside the items.
            const [match, other] = ["ab", "cab"].map((text) =>
                /a(b)/.exec(text),
            );

            expect(Utils.looseEqual(match, other)).toBe(true);
            expect(Utils.looseEqual(match, { 0: "ab", 1: "b" })).toBe(true);
            expect(Utils.looseEqual({ length: 1 }, [1])).toBe(false);
            expect(Utils.looseEqual({ length: 1 }, new Set([1]))).toBe(false);
        });

        it("compares the text of an object as PHP compares two texts", () => {
            // docs/php-parity/Collection/loose-equality.json, "text-object-and-10"
            expect(Utils.looseEqual("10", numericText)).toBe(true);
            expect(Utils.looseEqual(numericText, "1e2")).toBe(false);
            expect(Utils.looseEqual(numericText, "ten")).toBe(false);
        });

        it("equates two objects of other classes with the same fields", () => {
            // Recorded difference: PHP equates an object with one of its own class only.
            // docs/php-parity/Collection/loose-equality.json and docs/php-parity/Collection/uncomparable-sort.json,
            // "objects-of-two-classes"
            const first = Object.assign(new Textless(), { a: 1 });
            const second = Object.assign(new (class Other {})(), { a: 1 });

            expect(Utils.looseEqual(first, second)).toBe(true);
            expect(Utils.compareValues(first, second)).toBe(0);
        });

        it("equates an object with no array, not even one of its fields", () => {
            // docs/php-parity/Collection/loose-equality.json, "object-and-its-fields" and "date-and-empty-array"
            const object = Object.assign(new Textless(), { a: 1 });

            expect(Utils.looseEqual(object, { a: 1 })).toBe(false);
            expect(Utils.looseEqual({ a: 1 }, object)).toBe(false);
            expect(Utils.looseEqual(textless, {})).toBe(false);
        });

        it("asks an object and an array for no field, as each can hold itself", () => {
            // JS-only: PHP raises its Error "Nesting level too deep" only for two of one kind.
            const ring: Record<string, unknown> = {};
            const object = Object.assign(new Textless(), { self: {} });

            ring["self"] = ring;
            object.self = object;

            expect(Utils.looseEqual(ring, object)).toBe(false);
            expect(Utils.looseEqual(object, ring)).toBe(false);
        });

        it("tells two objects whose fields tie apart by the text of each", () => {
            // JS-only: the text shows what these hide, as docs/php-parity/Collection/loose-equality.json,
            // "private-field-equal-values" and "private-field-other-values", compares a private property.
            expect(Utils.looseEqual(new Hidden("10"), new Hidden("1e1"))).toBe(
                true,
            );
            expect(Utils.looseEqual(/a/, /b/)).toBe(false);
            expect(Utils.looseEqual(/a/, /a/)).toBe(true);
            expect(
                Utils.looseEqual(
                    new URL("https://a.b"),
                    new URL("https://a.c"),
                ),
            ).toBe(false);
            expect(Utils.looseEqual(new Error("a"), new Error("b"))).toBe(
                false,
            );
            expect(
                Utils.looseEqual(
                    Object.assign(new Error("a"), { status: 404 }),
                    Object.assign(new Error("b"), { status: 404 }),
                ),
            ).toBe(false);
        });

        it("equates two objects that nothing tells apart", () => {
            // JS-only: a field can be private here, where PHP compares every property.
            expect(Utils.looseEqual(new Sealed(1), new Sealed(2))).toBe(true);
            expect(
                Utils.looseEqual(Promise.resolve(1), Promise.resolve(2)),
            ).toBe(true);
            expect(Utils.looseEqual(new Hidden("a"), textless)).toBe(true);
            expect(Utils.looseEqual(textless, new Hidden("a"))).toBe(true);
            expect(Utils.compareValues(textless, new Hidden("a"))).toBe(0);
        });

        it("asks no text of two objects whose fields are only loosely equal", () => {
            // docs/php-parity/Collection/loose-equality.json, "collections-equal-items": PHP compares the properties
            // alone, so it equates two such objects whatever text they give.
            const one = Object.assign(new Hidden("a1"), { n: 1 });
            const text = Object.assign(new Hidden("a1.0"), { n: "1.0" });

            expect(Utils.looseEqual(one, text)).toBe(true);
            expect(Utils.compareValues(one, text)).toBe(0);
        });

        it("asks no text of two objects that each hold an object of their own", () => {
            // Recorded difference: PHP compares the private text too, "private-field-other-values" in
            // docs/php-parity/Collection/loose-equality.json. Two that share the Date do differ.
            const [first, second] = ["a", "b"].map((text) => {
                return Object.assign(new Hidden(text), { at: new Date(0) });
            });

            expect(Utils.looseEqual(first, second)).toBe(true);
            expect(Utils.compareValues(first, second)).toBe(0);
            expect(
                Utils.looseEqual(
                    Object.assign(new Hidden("a"), { at: carbon }),
                    Object.assign(new Hidden("b"), { at: carbon }),
                ),
            ).toBe(false);
        });

        it("asks no text of two collections, which is their JSON", () => {
            // docs/php-parity/Collection/loose-equality.json, "collections-other-order-of-integer-keys": the JSON has
            // the order of the keys, which PHP's == ignores.
            class Extending extends Marked {}

            for (const Kind of [Marked, Extending]) {
                const first = new Kind("[5, 2]");
                const second = new Kind("[2, 5]");

                expect(Utils.looseEqual(first, second)).toBe(true);
                expect(Utils.compareValues(first, second)).toBe(0);
            }
        });

        it("gives one answer for a collection and another object in both orders", () => {
            // Recorded difference: PHP equates no two objects of different classes.
            // docs/php-parity/Collection/loose-equality.json, "objects-of-two-classes"
            const collection = new Marked("[5, 2]");
            const other = new Hidden("[2, 5]");

            expect(Utils.looseEqual(collection, other)).toBe(true);
            expect(Utils.looseEqual(other, collection)).toBe(true);
            expect(Utils.compareValues(collection, other)).toBe(0);
            expect(Utils.compareValues(other, collection)).toBe(0);
        });

        it("ties two objects that cannot give their text", () => {
            // JS-only: PHP never asks two objects for a text, so an error of theirs may not reach the caller.
            class Mute {
                toString(): string {
                    throw new Error("no text");
                }
            }

            expect(Utils.looseEqual(new Mute(), new Mute())).toBe(true);
            expect(Utils.compareValues(new Mute(), new Mute())).toBe(0);
        });

        it("ends for two objects with a text that hold a ring", () => {
            // JS-only: PHP raises its Error "Nesting level too deep".
            const [first, second] = ["a", "b"].map((text) => {
                const ring: Record<string, unknown> = {};

                ring["next"] = ring;

                return Object.assign(new Hidden(text), { ring });
            });

            expect(Utils.compareValues(first, second)).toBe(0);
        });

        it("equates a function, a symbol and an invalid date with themselves only", () => {
            // docs/php-parity/Php/array-rank.json, "rank-two-Closures"; JS-only for a symbol and an invalid date
            const pairs: [unknown, unknown][] = [
                [closure, () => 1],
                [symbol, Symbol("a")],
                [invalidDate, new Date(NaN)],
            ];

            for (const [value, other] of pairs) {
                expect(Utils.looseEqual(value, value)).toBe(true);
                expect(Utils.looseEqual(value, other)).toBe(false);
                expect(Utils.looseEqual(value, "a")).toBe(false);
            }
        });

        it("equates a Map or a Set with nothing that stands for no array", () => {
            // JS-only: as in docs/php-parity/Php/array-rank.json, "rank-Carbon-and-array"
            expect(Utils.looseEqual(new Map(), textless)).toBe(false);
            expect(Utils.looseEqual(textless, new Set())).toBe(false);
            expect(Utils.looseEqual(new Map([["a", 1]]), "a")).toBe(false);
        });
    });

    describe("compareValues and looseEqual", () => {
        describe.each(dateZones)(
            "read a Date as its text in $timezone",
            ({ timezone, suffix, text }) => {
                beforeEach(() => Utils.setDateTimezone(timezone));

                // docs/php-parity/Php/carbon-text.json, the row of each label for the zone
                it.each([
                    ["compare-datetime-text", "2026-01-01 00:00:00"],
                    ["compare-new-york-datetime-text", "2025-12-31 19:00:00"],
                    ["compare-date-text", "2026-01-01"],
                    ["compare-iso-text", "2026-01-01T00:00:00.000000Z"],
                    ["compare-offset-text", "2026-01-01T00:00:00+00:00"],
                ])("%s", (label, other) => {
                    expect({
                        "$d == $t": Utils.looseEqual(newYear, other),
                        "$t == $d": Utils.looseEqual(other, newYear),
                        "$d <=> $t": Utils.compareValues(newYear, other),
                        "$t <=> $d": Utils.compareValues(other, newYear),
                    }).toEqual(carbonRows.get(`${label}-${suffix}`));
                });

                it("find it beside its text, and never as null", () => {
                    // docs/php-parity/Collection/date-as-text.json, "contains-utc", "search-utc", "contains-null-utc",
                    // "max-utc", "min-utc" and the same rows of New York
                    expect(Utils.looseEqual(newYear, text)).toBe(
                        dateRows.get(`contains-${suffix}`),
                    );
                    expect(dateRows.get(`search-${suffix}`)).toBe(0);
                    expect(Utils.looseEqual(newYear, null)).toBe(
                        dateRows.get(`contains-null-${suffix}`),
                    );
                    expect(dateRows.get(`max-${suffix}`)).toBe("2027");
                    expect(dateRows.get(`min-${suffix}`)).toBe(
                        `Carbon(${text})`,
                    );
                    expect(Utils.compareValues(newYear, "2027")).toBe(-1);
                });
            },
        );

        it("compare two dates by their time, also where they share a text", () => {
            const [first, second] = [
                new Date("2026-11-01T05:30:00Z"),
                new Date("2026-11-01T06:30:00Z"),
            ];
            const text = "2026-11-01 01:30:00";

            Utils.setDateTimezone("America/New_York");

            // docs/php-parity/Php/carbon-text.json, "compare-repeated-hour" and "compare-dates-of-two-zones"
            expect({
                "$a == $b": Utils.looseEqual(first, second),
                "$a <=> $b": Utils.compareValues(first, second),
                "$a == $t": Utils.looseEqual(first, text),
                "$b == $t": Utils.looseEqual(second, text),
            }).toEqual(carbonRows.get("compare-repeated-hour"));
            expect(Utils.looseEqual(newYear, new Date(newYear))).toBe(true);
            expect(Utils.compareValues(newYear, new Date(newYear))).toBe(0);
        });

        // Two names of one kind hold two values, of which some are equal.
        const values: Record<string, unknown> = {
            null: null,
            undefined: undefined,
            true: true,
            false: false,
            "0": 0,
            "-0": -0,
            "1": 1,
            "1.5": 1.5,
            "5": 5,
            "2**53": 2 ** 53,
            "2**63": 2 ** 63,
            "1.5e25": 1.5e25,
            NAN: NaN,
            INF: Infinity,
            "-INF": -Infinity,
            "text ''": "",
            "text ' '": " ",
            "text '0'": "0",
            "text '1'": "1",
            "text '1.0'": "1.0",
            "text ' 5'": " 5",
            "text '1e1'": "1e1",
            "text '10'": "10",
            "text 2**53": "9007199254740992",
            "text 2**53 + 1": "9007199254740993",
            "text 2**63": "9223372036854775808",
            "text +2**63": "+9223372036854775808",
            "text '1e999'": "1e999",
            "text '1e1000'": "1e1000",
            "text 'INF'": "INF",
            "text '-INF'": "-INF",
            "text 'NAN'": "NAN",
            "text '1.5E+25'": "1.5E+25",
            "text 'a'": "a",
            "text 'A'": "A",
            "text '/a/'": "/a/",
            "text of a date": String(carbon),
            "text of a URL": "https://a.test/",
            emoji: "\u{1F600}",
            "text U+FFFD": "\uFFFD",
            "half an emoji": "\uD83D",
            "0n": 0n,
            "5n": 5n,
            "10n": 10n,
            "2n ** 53n + 1n": 2n ** 53n + 1n,
            "2n ** 63n": 2n ** 63n,
            symbol,
            "symbol of the same name": Symbol("a"),
            function: closure,
            "function of the same source": () => 1,
            class: Textless,
            "[]": [],
            "[null]": [null],
            "[1]": [1],
            "['1']": ["1"],
            "[1, 2]": [1, 2],
            "[null, 1]": [null, 1],
            "[[1]]": [[1]],
            "[NAN]": [NaN],
            "a list with no item": new Array(1),
            "a list without index 0": listOf({ 1: 1 }),
            "a list that ends in a gap": trailing(),
            "[1, 3]": [1, 3],
            "{}": {},
            "{ a: 1 }": { a: 1 },
            "{ a: '1' }": { a: "1" },
            "{ a: null }": { a: null },
            "{ b: null }": { b: null },
            "{ a: 1, b: 2 }": { a: 1, b: 2 },
            "{ b: 2, a: 1 }": { b: 2, a: 1 },
            "{ 0: 1 }": { 0: 1 },
            "{ 1: 1 }": { 1: 1 },
            "{ '[object Object]': 1 }": { "[object Object]": 1 },
            "{ [symbol]: 1, a: 1 }": { [symbol]: 1, a: 1 },
            "a record with a toString": { toString: () => "a" },
            "Map {}": new Map(),
            "Map { a: 1 }": new Map([["a", 1]]),
            "Map { 1: 2, 0: 1 }": new Map([
                [1, 2],
                [0, 1],
            ]),
            "Map with an object as its key": new Map([[{}, 1]]),
            "Map with a symbol as its key": new Map([[symbol, 1]]),
            "Map with a key without a text": new Map([
                [Object.create(null), 1],
            ]),
            "Map with a toString": Object.assign(new Map(), {
                toString: () => "a",
            }),
            "Set {}": new Set(),
            "Set { 1 }": new Set([1]),
            "Set { null, 1 }": new Set([null, 1]),
            "Set with a toString": Object.assign(new Set(), {
                toString: () => "a",
            }),
            date: carbon,
            "same date": new Date(0),
            "later date": new Date(1),
            "invalid date": invalidDate,
            "other invalid date": new Date(NaN),
            "/a/": /a/,
            "same RegExp": /a/,
            "/b/": /b/,
            URL: new URL("https://a.test"),
            "same URL": new URL("https://a.test"),
            "other URL": new URL("https://b.test"),
            error: new Error("a"),
            "other error": new Error("b"),
            promise: Promise.resolve(1),
            "other promise": Promise.resolve(2),
            "typed array": new Uint8Array([1]),
            "other typed array": new Uint8Array([2]),
            "number object": Object(1),
            "text object": Object("a"),
            "instance without fields": textless,
            "other instance without fields": new Textless(),
            "instance with a field": Object.assign(new Textless(), { a: 1 }),
            "instance with a loosely equal field": Object.assign(
                new Textless(),
                { a: "1" },
            ),
            "instance with another field": Object.assign(new Textless(), {
                a: 2,
            }),
            "instance with a private field": new Sealed(1),
            "instance with another private field": new Sealed(2),
            "instance with a text": numericText,
            "instance with an equal text": new Text("10"),
            "instance with another text": new Text("a"),
            "instance with a private text": new Hidden("1e1"),
            "instance with an equal private text": new Hidden("10"),
            "instance with another private text": new Hidden("a"),
        };

        // JS-only as a whole, as PHP's <=> and == share one rule. unique() asks the one, and contains() the other.
        it.each(Object.entries(values))(
            "tie and equate the same values: %s",
            (_name, value) => {
                const others = Object.entries(values);
                const tied = others.filter(([, other]) => {
                    return Utils.compareValues(value, other) === 0;
                });
                const equal = others.filter(([, other]) => {
                    return Utils.looseEqual(value, other);
                });

                expect(tied.map(([name]) => name)).toEqual(
                    equal.map(([name]) => name),
                );
            },
        );
    });

    describe("strictEqual", () => {
        it("should return true for strictly equal primitives", () => {
            expect(Utils.strictEqual(1, 1)).toBe(true);
            expect(Utils.strictEqual("hello", "hello")).toBe(true);
            expect(Utils.strictEqual(true, true)).toBe(true);
            expect(Utils.strictEqual(null, null)).toBe(true);
        });

        it("should return false for different types", () => {
            expect(Utils.strictEqual(1, "1")).toBe(false);
            expect(Utils.strictEqual(true, 1)).toBe(false);
            expect(Utils.strictEqual(null, undefined)).toBe(false);
        });

        it("should perform deep comparison for arrays", () => {
            expect(Utils.strictEqual([1, 2, 3], [1, 2, 3])).toBe(true);
            expect(Utils.strictEqual(["a", "b"], ["a", "b"])).toBe(true);
            expect(Utils.strictEqual([[1], [2]], [[1], [2]])).toBe(true);
            // Different lengths
            expect(Utils.strictEqual([1, 2], [1, 2, 3])).toBe(false);
            // Different values
            expect(Utils.strictEqual([1, 2], [1, 3])).toBe(false);
            // Type mismatches within arrays
            expect(Utils.strictEqual([1], ["1"])).toBe(false);
        });

        it("asks two lists for the same missing indexes", () => {
            // docs/php-parity/Collection/loose-equality.json, "where-operators-missing-index" and
            // "where-operators-null"
            const list = listOf({ 1: 1 });

            expect(Utils.strictEqual(list, listOf({ 1: 1 }))).toBe(true);
            expect(Utils.strictEqual(list, listOf({ 1: "1" }))).toBe(false);
            expect(Utils.strictEqual(list, [undefined, 1])).toBe(false);
            expect(Utils.strictEqual([undefined, 1], list)).toBe(false);
            expect(Utils.strictEqual([list], [[null, 1]])).toBe(false);
            // JS-only: a gap after the last item is no item, and a list with a far index is not walked over.
            expect(Utils.strictEqual(trailing(), [1, 3])).toBe(true);
            expect(Utils.strictEqual([1], [1, undefined])).toBe(false);
            expect(Utils.strictEqual(farList(), farList())).toBe(true);
        });

        it("takes a list for another type than the keyed array of its items", () => {
            // JS-only: PHP has one kind of array, where the port counts JavaScript's kinds as types.
            const list = listOf({ 1: 1 });

            expect(Utils.strictEqual(list, { 1: 1 })).toBe(false);
            expect(Utils.strictEqual(new Map([[1, 1]]), list)).toBe(false);
        });

        it("should perform deep comparison for plain objects", () => {
            expect(Utils.strictEqual({ a: 1, b: 2 }, { a: 1, b: 2 })).toBe(
                true,
            );
            expect(Utils.strictEqual({ x: { y: 1 } }, { x: { y: 1 } })).toBe(
                true,
            );
            // Different key count
            expect(Utils.strictEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false);
            // Missing key
            expect(Utils.strictEqual({ a: 1, b: 2 }, { a: 1, c: 2 })).toBe(
                false,
            );
            // Different values
            expect(Utils.strictEqual({ a: 1 }, { a: 2 })).toBe(false);
        });

        it("requires a plain object's keys in the same order, like PHP's === on arrays", () => {
            // docs/php-parity/Collection/containsStrict.json, "containsStrict-key-order"
            expect(Utils.strictEqual({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(
                false,
            );
            expect(Utils.strictEqual({ a: 1, b: 2 }, { a: 1, b: 2 })).toBe(
                true,
            );
            expect(
                Utils.strictEqual({ n: { x: 1, y: 2 } }, { n: { y: 2, x: 1 } }),
            ).toBe(false);
        });

        it("should use reference equality for class instances", () => {
            class TestClass {
                value: number;
                constructor(v: number) {
                    this.value = v;
                }
            }
            const instance1 = new TestClass(1);
            const instance2 = new TestClass(1);
            // Same reference
            expect(Utils.strictEqual(instance1, instance1)).toBe(true);
            // Different references (same content)
            expect(Utils.strictEqual(instance1, instance2)).toBe(false);
            // Class instance vs plain object
            expect(Utils.strictEqual(instance1, { value: 1 })).toBe(false);
            // Plain object vs class instance
            expect(Utils.strictEqual({ value: 1 }, instance1)).toBe(false);
        });

        it("should return false for different types of objects", () => {
            expect(Utils.strictEqual({ a: 1 }, [1])).toBe(false);
            expect(Utils.strictEqual([], {})).toBe(false);
        });

        it("compares two plain objects with a field named constructor by value", () => {
            // docs/php-parity/Collection/strict-constructor-key.json,
            //   "containsStrict", "containsStrict-another-key-order"
            expect(
                Utils.strictEqual(
                    { constructor: "a", n: 1 },
                    { constructor: "a", n: 1 },
                ),
            ).toBe(true);
            expect(
                Utils.strictEqual(
                    { constructor: "a", n: 1 },
                    { n: 1, constructor: "a" },
                ),
            ).toBe(false);
        });

        it("compares an object without a prototype by value", () => {
            // JS-only: PHP arrays have no prototype to leave out.
            const bare = Object.assign(Object.create(null), { a: 1 }) as object;

            expect(Utils.strictEqual(bare, { a: 1 })).toBe(true);
            expect(Utils.strictEqual(bare, { a: 2 })).toBe(false);
        });

        it("compares a plain object of another realm by value, and an instance by identity", () => {
            // JS-only: PHP has no realms; an iframe or Node's vm has an Object.prototype of its own.
            const [plain, instance] = vm.runInNewContext(
                "[{ a: 1 }, new (class { a = 1 })()]",
            ) as unknown[];

            expect(Utils.strictEqual(plain, { a: 1 })).toBe(true);
            expect(Utils.strictEqual(instance, { a: 1 })).toBe(false);
            expect(Utils.strictEqual(instance, instance)).toBe(true);
        });

        it("compares an instance by identity when its class hides the constructor", () => {
            // JS-only: PHP compares two objects with === by identity, and has no constructor field to hide.
            class Hidden {
                a = 1;
            }

            Object.defineProperty(Hidden.prototype, "constructor", {
                value: undefined,
            });

            expect(Utils.strictEqual(new Hidden(), new Hidden())).toBe(false);
            expect(Utils.strictEqual(new Hidden(), { a: 1 })).toBe(false);
        });

        it("compares a Map and a Set by identity", () => {
            // JS-only: PHP has no Map or Set.
            const map = new Map([["a", 1]]);

            expect(Utils.strictEqual(map, map)).toBe(true);
            expect(Utils.strictEqual(map, new Map([["a", 1]]))).toBe(false);
            expect(Utils.strictEqual(new Set([1]), new Set([1]))).toBe(false);
        });

        it("compares an object made from another one by identity", () => {
            // JS-only: PHP has no prototypes; Object.create() gives an object the shape of a class instance.
            const base = { a: 1 };
            const item: unknown = Object.create(base);

            expect(Utils.strictEqual(item, Object.create(base))).toBe(false);
            expect(Utils.strictEqual(item, item)).toBe(true);
        });
    });

    describe("operatorMatch", () => {
        const dateOperators = {
            equal: "=",
            "not-equal": "!=",
            less: "<",
            greater: ">",
            "less-or-equal": "<=",
            "greater-or-equal": ">=",
            identical: "===",
            "not-identical": "!==",
        };

        describe.each(dateZones)(
            "compares a text with a Date in $timezone",
            ({ timezone, suffix }) => {
                beforeEach(() => Utils.setDateTimezone(timezone));

                // docs/php-parity/Collection/date-as-text.json, "where-equal-datetime-texts-utc" and the rows of the
                // other operators, texts and zone
                it.each([
                    [
                        "datetime",
                        [
                            "2025-12-31 19:00:00",
                            "2025-12-31 23:59:59",
                            "2026-01-01 00:00:00",
                            "2026-01-01 00:00:01",
                        ],
                    ],
                    ["date", ["2025-12-31", "2026-01-01", "2026-01-02"]],
                    [
                        "iso",
                        [
                            "2025-12-31T09:00:00.000000Z",
                            "2025-12-31T23:59:59.000000Z",
                            "2026-01-01T00:00:00.000000Z",
                            "2026-01-01T09:00:00.000000Z",
                            "2026-01-02T00:00:00.000000Z",
                        ],
                    ],
                ])("with %s texts", (kind, texts) => {
                    const nextDay = new Date("2026-01-02T00:00:00Z");
                    const isBetween = (text: string) =>
                        Utils.operatorMatch(text, ">=", newYear) &&
                        Utils.operatorMatch(text, "<=", nextDay);
                    const isOutside = (text: string) =>
                        Utils.operatorMatch(text, "<", newYear) ||
                        Utils.operatorMatch(text, ">", nextDay);

                    for (const [name, operator] of Object.entries(
                        dateOperators,
                    )) {
                        expect(
                            texts.filter((text) =>
                                Utils.operatorMatch(text, operator, newYear),
                            ),
                        ).toEqual(
                            dateRows.get(
                                `where-${name}-${kind}-texts-${suffix}`,
                            ),
                        );
                    }

                    expect(texts.filter(isBetween)).toEqual(
                        dateRows.get(`whereBetween-${kind}-texts-${suffix}`),
                    );
                    expect(texts.filter(isOutside)).toEqual(
                        dateRows.get(`whereNotBetween-${kind}-texts-${suffix}`),
                    );
                });
            },
        );

        it("compares two equal numbers with each of PHP's eleven operators", () => {
            // docs/php-parity/Collection/contains.json, "r3-operator-table",
            // "4 vs 4": the whole row, one assertion per recorded operator.
            expect(Utils.operatorMatch(4, "=", 4)).toBe(true);
            expect(Utils.operatorMatch(4, "==", 4)).toBe(true);
            expect(Utils.operatorMatch(4, "!=", 4)).toBe(false);
            expect(Utils.operatorMatch(4, "<>", 4)).toBe(false);
            expect(Utils.operatorMatch(4, "<", 4)).toBe(false);
            expect(Utils.operatorMatch(4, ">", 4)).toBe(false);
            expect(Utils.operatorMatch(4, "<=", 4)).toBe(true);
            expect(Utils.operatorMatch(4, ">=", 4)).toBe(true);
            expect(Utils.operatorMatch(4, "===", 4)).toBe(true);
            expect(Utils.operatorMatch(4, "!==", 4)).toBe(false);
            expect(Utils.operatorMatch(4, "<=>", 4)).toBe(false);
        });

        it("compares a number with its numeric string across the same eleven", () => {
            // Same row, "4 vs \"4\"": only `===` and `!==` tell the two spellings apart.
            expect(Utils.operatorMatch(4, "=", "4")).toBe(true);
            expect(Utils.operatorMatch(4, "==", "4")).toBe(true);
            expect(Utils.operatorMatch(4, "!=", "4")).toBe(false);
            expect(Utils.operatorMatch(4, "<>", "4")).toBe(false);
            expect(Utils.operatorMatch(4, "<", "4")).toBe(false);
            expect(Utils.operatorMatch(4, ">", "4")).toBe(false);
            expect(Utils.operatorMatch(4, "<=", "4")).toBe(true);
            expect(Utils.operatorMatch(4, ">=", "4")).toBe(true);
            expect(Utils.operatorMatch(4, "===", "4")).toBe(false);
            expect(Utils.operatorMatch(4, "!==", "4")).toBe(true);
            expect(Utils.operatorMatch(4, "<=>", "4")).toBe(false);
        });

        it("treats an unrecognised operator as PHP's switch default does", () => {
            // EnumeratesValues.php::operatorForWhere — `default:` shares the `=` arm.
            expect(Utils.operatorMatch(1, "nonsense", "1")).toBe(true);
            expect(Utils.operatorMatch(1, "nonsense", 2)).toBe(false);
        });

        it("answers PHP's spaceship truthiness, so only an equal pair is falsy", () => {
            // docs/php-parity/Collection/contains.json,
            // "r4-operator-table-extras", "1 vs 2", "2 vs 1" and "1 vs 1", each row's
            // "<=>" cell; and "r3-operator-table", "NAN vs 1", "1 vs NAN" and
            // "NAN vs NAN", the same cell. docs/php-parity/Php/spaceship.json,
            // "spaceship on an int and its numeric string": `1 <=> "1"` is 0.
            expect(Utils.operatorMatch(1, "<=>", 2)).toBe(true);
            expect(Utils.operatorMatch(2, "<=>", 1)).toBe(true);
            expect(Utils.operatorMatch(1, "<=>", 1)).toBe(false);
            expect(Utils.operatorMatch(1, "<=>", "1")).toBe(false);
            expect(Utils.operatorMatch(Number.NaN, "<=>", 1)).toBe(true);
            expect(Utils.operatorMatch(1, "<=>", Number.NaN)).toBe(true);
            expect(Utils.operatorMatch(Number.NaN, "<=>", Number.NaN)).toBe(
                true,
            );
        });

        it("leaves a NaN operand unordered against a number", () => {
            // Same file, "r3-operator-table", "NAN vs 1": PHP answers false for
            // <, >, <= and >= alike.
            expect(Utils.operatorMatch(Number.NaN, "<", 1)).toBe(false);
            expect(Utils.operatorMatch(Number.NaN, ">", 1)).toBe(false);
            expect(Utils.operatorMatch(Number.NaN, "<=", 1)).toBe(false);
            expect(Utils.operatorMatch(Number.NaN, ">=", 1)).toBe(false);
        });

        it("orders a NaN operand against a bool, which PHP casts both sides for", () => {
            // docs/php-parity/Collection/contains.json,
            // "r4-nan-bool-null-table", "NAN vs true" and "true vs NAN": NAN casts to
            // true, so the pair ties and `<=`/`>=` hold while `<=>` is falsy.
            expect(Utils.operatorMatch(Number.NaN, "<=", true)).toBe(true);
            expect(Utils.operatorMatch(Number.NaN, ">=", true)).toBe(true);
            expect(Utils.operatorMatch(Number.NaN, "<", true)).toBe(false);
            expect(Utils.operatorMatch(Number.NaN, ">", true)).toBe(false);
            expect(Utils.operatorMatch(Number.NaN, "<=>", true)).toBe(false);
            expect(Utils.operatorMatch(true, "<=", Number.NaN)).toBe(true);
            expect(Utils.operatorMatch(true, ">=", Number.NaN)).toBe(true);
            expect(Utils.operatorMatch(true, "<=>", Number.NaN)).toBe(false);
            // Same row, "NAN vs false" and "false vs NAN": a truthy NAN sorts above false.
            expect(Utils.operatorMatch(Number.NaN, ">", false)).toBe(true);
            expect(Utils.operatorMatch(Number.NaN, ">=", false)).toBe(true);
            expect(Utils.operatorMatch(Number.NaN, "<", false)).toBe(false);
            expect(Utils.operatorMatch(false, "<", Number.NaN)).toBe(true);
            expect(Utils.operatorMatch(false, "<=", Number.NaN)).toBe(true);
        });

        it("orders a NaN operand against null the same way", () => {
            // Same row, "NAN vs null" and "null vs NAN": null casts to false, NAN to
            // true, so NAN sorts above it and `<=>` answers 1 for the real difference.
            expect(Utils.operatorMatch(Number.NaN, ">", null)).toBe(true);
            expect(Utils.operatorMatch(Number.NaN, ">=", null)).toBe(true);
            expect(Utils.operatorMatch(Number.NaN, "<", null)).toBe(false);
            expect(Utils.operatorMatch(Number.NaN, "<=", null)).toBe(false);
            expect(Utils.operatorMatch(Number.NaN, "<=>", null)).toBe(true);
            expect(Utils.operatorMatch(null, "<", Number.NaN)).toBe(true);
            expect(Utils.operatorMatch(null, "<=", Number.NaN)).toBe(true);
            expect(Utils.operatorMatch(null, ">=", Number.NaN)).toBe(false);
        });

        it("orders a null operand the way PHP's comparison cast does", () => {
            // Same file, "r3-operator-table", "null vs 4", "1 vs null", "0 vs null",
            // "null vs null", "-1 vs null", "\"abc\" vs null" and "\"\" vs null": null
            // casts to false against a number, so every truthy value sorts above it,
            // and to "" against a string, which is why `"" > null` is false.
            expect(Utils.operatorMatch(null, "<", 4)).toBe(true);
            expect(Utils.operatorMatch(null, "<=", 4)).toBe(true);
            expect(Utils.operatorMatch(null, ">", 4)).toBe(false);
            expect(Utils.operatorMatch(1, ">", null)).toBe(true);
            expect(Utils.operatorMatch(1, ">=", null)).toBe(true);
            expect(Utils.operatorMatch(1, "<", null)).toBe(false);
            expect(Utils.operatorMatch(0, "<=", null)).toBe(true);
            expect(Utils.operatorMatch(0, ">", null)).toBe(false);
            expect(Utils.operatorMatch(null, "<=", null)).toBe(true);
            expect(Utils.operatorMatch(null, "<", null)).toBe(false);
            // The two JavaScript's own coercion answers the other way round.
            expect(Utils.operatorMatch(-1, ">", null)).toBe(true);
            expect(Utils.operatorMatch("abc", ">", null)).toBe(true);
            expect(Utils.operatorMatch("", ">", null)).toBe(false);
        });

        it("compares two numeric strings numerically, not lexically", () => {
            // docs/php-parity/Collection/contains.json, "r3-operator-table",
            // "\"10\" vs \"9\"", its ">" and "<" cells: the recorded `contains` calls, not
            // just the raw `"10" <=> "9"` in docs/php-parity/Php/spaceship.json.
            expect(Utils.operatorMatch("10", ">", "9")).toBe(true);
            expect(Utils.operatorMatch("10", "<", "9")).toBe(false);
        });

        it("orders an undefined operand exactly as it orders null", () => {
            // JS-only: PHP has no undefined, so no row records it. compareValues reads
            // it as PHP reads null, which is the value this port stores a missing path as.
            expect(Utils.operatorMatch(undefined, "<", 1)).toBe(true);
            expect(Utils.operatorMatch(1, ">", undefined)).toBe(true);
            expect(Utils.operatorMatch(undefined, "<=", 1)).toBe(true);
            expect(Utils.operatorMatch(1, ">=", undefined)).toBe(true);
        });

        it("compares two arrays under === by value, as PHP's === does", () => {
            // docs/php-parity/Collection/contains.json, "r4-strict-operators",
            // "[1,2] vs [1,2]", "[] vs []", "[[1]] vs [[1]]", "[1,2] vs [1,\"2\"]" and
            // "[1,2] vs [2,1]": same keys, same order and same types, recursing.
            expect(Utils.operatorMatch([1, 2], "===", [1, 2])).toBe(true);
            expect(Utils.operatorMatch([1, 2], "!==", [1, 2])).toBe(false);
            expect(Utils.operatorMatch([], "===", [])).toBe(true);
            expect(Utils.operatorMatch([[1]], "===", [[1]])).toBe(true);
            expect(Utils.operatorMatch([1, 2], "===", [1, "2"])).toBe(false);
            expect(Utils.operatorMatch([1, 2], "!==", [1, "2"])).toBe(true);
            expect(Utils.operatorMatch([1, 2], "===", [2, 1])).toBe(false);
        });

        it("compares two plain objects under === by value, but a class instance by identity", () => {
            // Same row "r4-strict-operators", "['a'=>1,'b'=>2] vs the same pairs" and
            // "['a'=>1,'b'=>2] vs the same pairs reordered": a plain
            // object models a PHP array, so key ORDER counts. "D4Point(1) vs another
            // D4Point(1)" / "vs itself" and "DateTimeImmutable@0 vs another" keep identity.
            class Point {
                constructor(public x: number) {}
            }

            const point = new Point(1);
            const stamp = new Date(0);

            expect(
                Utils.operatorMatch({ a: 1, b: 2 }, "===", { a: 1, b: 2 }),
            ).toBe(true);
            expect(
                Utils.operatorMatch({ a: 1, b: 2 }, "===", { b: 2, a: 1 }),
            ).toBe(false);
            expect(
                Utils.operatorMatch({ a: 1, b: 2 }, "!==", { b: 2, a: 1 }),
            ).toBe(true);
            expect(Utils.operatorMatch(point, "===", new Point(1))).toBe(false);
            expect(Utils.operatorMatch(point, "!==", new Point(1))).toBe(true);
            expect(Utils.operatorMatch(point, "===", point)).toBe(true);
            expect(Utils.operatorMatch(stamp, "===", new Date(0))).toBe(false);
            expect(Utils.operatorMatch(stamp, "!==", new Date(0))).toBe(true);
            // Same row "r4-strict-operators", "[1,2] vs 1": an array against a scalar is
            // never identical.
            expect(Utils.operatorMatch([1, 2], "===", 1)).toBe(false);
            expect(Utils.operatorMatch([1, 2], "!==", 1)).toBe(true);
        });

        it("answers only the inequality operators when one side alone is an object", () => {
            // EnumeratesValues.php::operatorForWhere — Laravel's guard ahead of the switch; raw PHP
            // would order the pair after a "could not be converted to int" notice.
            const stamp = new Date(0);

            expect(Utils.operatorMatch(stamp, "!=", 1)).toBe(true);
            expect(Utils.operatorMatch(stamp, "<>", 1)).toBe(true);
            expect(Utils.operatorMatch(stamp, "!==", 1)).toBe(true);
            expect(Utils.operatorMatch(stamp, "=", 1)).toBe(false);
            expect(Utils.operatorMatch(stamp, ">", 1)).toBe(false);
            // Two plain objects, or one against a string, fall through to the switch.
            // docs/php-parity/Collection/contains.json,
            // "r4-operator-table-extras", "assoc array vs the same pairs" and
            // "assoc array vs \"x\"", each row's "'='" cell.
            expect(Utils.operatorMatch({ a: 1 }, "=", { a: 1 })).toBe(true);
            expect(Utils.operatorMatch({ a: 1 }, "=", "x")).toBe(false);
        });

        it("refuses to order a class instance against a string, as PHP's guard does", () => {
            // docs/php-parity/Collection/contains.json,
            // "r4-object-scalar-guard", "stdClass vs \"\"", "\"\" vs stdClass",
            // "\"abc\" vs stdClass" and "stdClass vs true": a class instance is what
            // `is_object` counts, and it carries no `__toString`, so no string casting.
            class Point {
                constructor(public x: number) {}
            }

            const point = new Point(1);

            expect(Utils.operatorMatch(point, ">", "")).toBe(false);
            expect(Utils.operatorMatch(point, ">=", "")).toBe(false);
            expect(Utils.operatorMatch("", "<", point)).toBe(false);
            expect(Utils.operatorMatch("", "<=", point)).toBe(false);
            expect(Utils.operatorMatch("abc", ">", point)).toBe(false);
            expect(Utils.operatorMatch(point, "<", "abc")).toBe(false);
            expect(Utils.operatorMatch(point, "<=>", "abc")).toBe(false);
            expect(Utils.operatorMatch(point, "=", true)).toBe(false);
            expect(Utils.operatorMatch(point, "!=", true)).toBe(true);
        });

        it("keeps a plain object off that guard, because it models a PHP array", () => {
            // Same row, "assoc array vs true" and "empty array vs null": PHP's guard
            // never sees an array, so `['x' => 1] == true` and `[] == null` both hold.
            expect(Utils.operatorMatch({ x: 1 }, "=", true)).toBe(true);
            expect(Utils.operatorMatch({ x: 1 }, "!=", true)).toBe(false);
            expect(Utils.operatorMatch({ x: 1 }, "<=", true)).toBe(true);
            expect(Utils.operatorMatch({ x: 1 }, ">=", true)).toBe(true);
            expect(Utils.operatorMatch({ x: 1 }, "<", true)).toBe(false);
            expect(Utils.operatorMatch({ x: 1 }, "<=>", true)).toBe(false);
            expect(Utils.operatorMatch({}, "=", null)).toBe(true);
            expect(Utils.operatorMatch({}, "==", null)).toBe(true);
            expect(Utils.operatorMatch({}, "!=", null)).toBe(false);
            expect(Utils.operatorMatch({}, "===", null)).toBe(false);
            expect(Utils.operatorMatch({}, "!==", null)).toBe(true);
            expect(Utils.operatorMatch({}, ">", null)).toBe(false);
            expect(Utils.operatorMatch({}, "<=", null)).toBe(true);
            expect(Utils.operatorMatch({}, "<=>", null)).toBe(false);
        });

        // docs/php-parity/Collection/loose-equality.json, the row of each label in `operatorRows`
        it.each(operatorRows)("%s, with %s", (label, _, items, value) => {
            const row = transcript("Collection/loose-equality").get(label);
            const answers = Object.keys(row as object).map((operator) => [
                operator,
                [...items.keys()].filter((index) => {
                    return Utils.operatorMatch(items[index], operator, value);
                }),
            ]);

            expect(Object.fromEntries(answers)).toEqual(row);
        });

        it("takes a Map for an array but keeps === by identity for it", () => {
            // JS-only: strictEqual() knows a Map only as itself.
            const map = new Map([["a", 1]]);

            expect(Utils.operatorMatch(map, "=", true)).toBe(true);
            expect(Utils.operatorMatch(new Set(), "=", null)).toBe(true);
            expect(Utils.operatorMatch(map, "=", "a")).toBe(false);
            expect(Utils.operatorMatch(map, "===", { a: 1 })).toBe(false);
            expect(Utils.operatorMatch(map, "===", map)).toBe(true);

            // An array has no text, so Laravel's guard finds one object and one text only.
            const text = Object.assign(new Map(), { toString: () => "a" });

            for (const operator of ["<", "<=", ">", ">=", "<=>"]) {
                expect(Utils.operatorMatch(text, operator, new Text("b"))).toBe(
                    false,
                );
            }
        });

        it("counts a function as an object without text", () => {
            // docs/php-parity/Collection/loose-equality.json, "where-operators-array": only "!=" keeps the Closure
            expect(Utils.operatorMatch(closure, "!=", "z")).toBe(true);
            expect(Utils.operatorMatch(closure, ">", "a")).toBe(false);
            expect(Utils.operatorMatch(closure, "=", String(closure))).toBe(
                false,
            );
            expect(Utils.operatorMatch(null, "<", closure)).toBe(false);
            expect(Utils.operatorMatch(closure, "=", closure)).toBe(true);
        });

        it.each<[string, unknown, boolean]>([
            ["=", true, true],
            ["!=", true, false],
            [">", null, true],
            [">=", false, true],
            ["<", true, false],
            ["=", null, false],
        ])("compares a class as a text: %s %s", (operator, value, holds) => {
            // docs/php-parity/Collection/loose-equality.json, "where-component"
            class Panel {}

            expect(Utils.operatorMatch(Panel, operator, value)).toBe(holds);
        });

        it("tells a class from an object with a text", () => {
            // docs/php-parity/Collection/loose-equality.json, "where-class-name-and-text-object"
            class Panel {}
            // An instance, as a plain object is an array here.
            const text = new (class {
                toString(): string {
                    return "z";
                }
            })();

            expect(Utils.operatorMatch(Panel, "<=>", text)).toBe(true);
            expect(Utils.operatorMatch(text, "<=>", Panel)).toBe(true);
            expect(Utils.operatorMatch(Panel, "=", text)).toBe(false);
            expect(Utils.operatorMatch(text, "=", Panel)).toBe(false);
        });

        it.each(["<", "<=", ">", ">="])(
            "orders no class beside an object with a text: %s",
            (operator) => {
                class Panel {}
                // An instance, as a plain object is an array here.
                const text = new (class {
                    toString(): string {
                        return "z";
                    }
                })();

                // Recorded difference: PHP compares the class name with the text, and a class has no name here.
                // docs/php-parity/Collection/loose-equality.json, "where-class-name-and-text-object"
                expect(Utils.operatorMatch(Panel, operator, text)).toBe(false);
                expect(Utils.operatorMatch(text, operator, Panel)).toBe(false);
            },
        );

        it("orders a plain object above a string, as PHP orders an array", () => {
            // Same row, "assoc array vs \"abc\"" and "\"abc\" vs assoc array";
            // docs/php-parity/Php/array-rank.json, "rank-array-and-text"
            expect(Utils.operatorMatch({ x: 1 }, ">", "abc")).toBe(true);
            expect(Utils.operatorMatch({ x: 1 }, "<", "abc")).toBe(false);
            expect(Utils.operatorMatch("abc", "<", { x: 1 })).toBe(true);
            expect(Utils.operatorMatch("abc", ">", { x: 1 })).toBe(false);
        });
    });
});
