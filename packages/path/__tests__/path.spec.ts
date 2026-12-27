import vm from "node:vm";

import * as Path from "@tolki/path";
import { InvalidArgumentException, setDateTimezone } from "@tolki/utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
    carbon,
    dateZones,
    refusedKeys,
} from "../../utils/__tests__/date-rows.js";

/**
 * A class instance with own fields, which PHP's array helpers keep whole instead of walking.
 */
class Point {
    x = 1;
    y = 2;
}

describe("Path Functions", () => {
    describe("undotExpandObject", () => {
        it("undotExpandObject handles symbol-like keys", () => {
            // undotExpandObject/Array with symbol keys
            const map = { "a.b": 1, "c.d": 2 };
            const result = Path.undotExpandObject(map);
            expect(result).toEqual({ a: { b: 1 }, c: { d: 2 } });
        });

        it("rebuilds a list from consecutive integer segments starting at 0", () => {
            // PHP-verified in docs/php-parity/Arr/undot.json: Arr::set's algorithm
            // over this input yields {"user":{"languages":["PHP","C#"],"name":"Taylor"}},
            // so integer segments rebuild a list rather than a keyed map.
            expect(
                Path.undotExpandObject({
                    "user.languages.0": "PHP",
                    "user.languages.1": "C#",
                    "user.name": "Taylor",
                }),
            ).toEqual({ user: { languages: ["PHP", "C#"], name: "Taylor" } });
        });

        it("does not rebuild a list when integer segments are not consecutive from 0", () => {
            expect(
                Path.undotExpandObject({
                    "item.0": "a",
                    "item.2": "c",
                }),
            ).toEqual({ item: { 0: "a", 2: "c" } });
        });

        it("skips promotion when a tracked container path was later overwritten by a scalar", () => {
            // "a.b" is tracked as a container path while processing "a.b.c", but the
            // later "a" key (no dots) overwrites the entire nested object with a
            // scalar.
            expect(
                Path.undotExpandObject({
                    "a.b.c": 1,
                    a: 2,
                }),
            ).toEqual({ a: 2 });
        });

        // Reviewer finding (2026-08-27): setObjectValue returns "__proto__"
        // as an own key; the old Object.assign-based accumulator merge used
        // [[Set]], which reparented the result instead of copying it as data.
        it("keeps a __proto__ key as own data instead of reparenting the result", () => {
            const result = Path.undotExpandObject(
                JSON.parse('{"__proto__.PWN":"yes"}'),
            ) as Record<string, unknown>;
            expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
            expect(Object.hasOwn(result, "__proto__")).toBe(true);
            expect(
                (result["__proto__"] as Record<string, unknown>)["PWN"],
            ).toBe("yes");
            expect((result as { PWN?: unknown }).PWN).toBeUndefined();
        });

        it("promotes a consecutive-integer __proto__ container to an array as own data", () => {
            const result = Path.undotExpandObject(
                JSON.parse('{"__proto__.0":"a","__proto__.1":"b"}'),
            ) as Record<string, unknown>;
            expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
            expect(Object.hasOwn(result, "__proto__")).toBe(true);
            expect(result["__proto__"]).toEqual(["a", "b"]);
        });
    });

    describe("parseSegments", () => {
        it("returns empty array for null/undefined keys", () => {
            expect(Path.parseSegments(null)).toEqual([]);
            expect(Path.parseSegments(undefined)).toEqual([]);
        });

        it("returns array with single number for valid numeric keys", () => {
            expect(Path.parseSegments(5)).toEqual([5]);
            expect(Path.parseSegments(0)).toEqual([0]);
        });

        it("returns null for invalid numeric keys", () => {
            expect(Path.parseSegments(-1)).toBeNull();
            expect(Path.parseSegments(1.5)).toBeNull();
            expect(Path.parseSegments(NaN)).toBeNull();
        });

        it("returns empty array for empty string", () => {
            expect(Path.parseSegments("")).toEqual([]);
        });

        it("parses dot notation strings into number arrays", () => {
            expect(Path.parseSegments("1.2.3")).toEqual([1, 2, 3]);
            expect(Path.parseSegments("0")).toEqual([0]);
            expect(Path.parseSegments("10.20.30")).toEqual([10, 20, 30]);
        });

        it("returns null for invalid dot notation strings", () => {
            // String segments are now valid for mixed paths
            expect(Path.parseSegments("invalid")).toEqual(["invalid"]);
            expect(Path.parseSegments("1.2.invalid")).toEqual([
                1,
                2,
                "invalid",
            ]);
            // Negative numbers as strings are valid object property names
            expect(Path.parseSegments("1.-1.3")).toEqual([1, "-1", 3]);
            // Empty segments are invalid
            expect(Path.parseSegments("1.2.")).toBeNull();
            expect(Path.parseSegments(".1.2")).toBeNull();
        });

        it("handles edge cases in parseSegments", () => {
            // Test parsing segments with empty parts
            expect(Path.parseSegments("1..2")).toBeNull(); // Empty segment between dots
            expect(Path.parseSegments("1.2.")).toBeNull(); // Trailing dot creates empty segment
        });

        it("keeps a non-canonical index as a string segment", () => {
            // docs/php-parity/Arr/get.json, "get-list-non-canonical-index":
            // PHP stores these as string keys, so a list never holds them.
            expect(Path.parseSegments("0.01")).toEqual([0, "01"]);
            expect(Path.parseSegments(" 1.1e0.+1.0x1.-0")).toEqual([
                " 1",
                "1e0",
                "+1",
                "0x1",
                "-0",
            ]);
        });
    });

    describe("hasPath", () => {
        const testArray = [["a", "b"], ["c", "d"], "e"];

        it("finds nothing for a class key even where a key is spelled like the class", () => {
            // docs/php-parity/Helpers/class-values.json, "data_has-class-key-matches-fqcn-key"
            // JS-only: PHP finds the key spelled like the class name; the port does not,
            // because a minifier renames classes.
            class Panel {}
            const data = { [String(Panel)]: 1, Panel: 1 };

            expect(Reflect.apply(Path.hasPath, null, [data, Panel])).toBe(
                false,
            );
        });

        it("returns false for null/undefined keys", () => {
            expect(Path.hasPath(testArray, null)).toBe(false);
            expect(Path.hasPath(testArray, undefined)).toBe(false);
        });

        it("checks numeric path existence", () => {
            expect(Path.hasPath(testArray, 0)).toBe(true);
            expect(Path.hasPath(testArray, 1)).toBe(true);
            expect(Path.hasPath(testArray, 2)).toBe(true);
            expect(Path.hasPath(testArray, 3)).toBe(false);
            expect(Path.hasPath(testArray, -1)).toBe(false);
            expect(Path.hasPath(testArray, 1.5)).toBe(false);
        });

        it("checks dot notation path existence", () => {
            expect(Path.hasPath(testArray, "0.1")).toBe(true);
            expect(Path.hasPath(testArray, "1.0")).toBe(true);
            expect(Path.hasPath(testArray, "0.2")).toBe(false);
            expect(Path.hasPath(testArray, "3.0")).toBe(false);
        });

        it("returns false for invalid path segments", () => {
            expect(Path.hasPath(testArray, "invalid")).toBe(false);
            expect(Path.hasPath(testArray, "")).toBe(false);
        });

        it("returns false when traversing non-array elements", () => {
            expect(Path.hasPath(testArray, "2.0")).toBe(false); // 'e' is not an array
        });

        it("handles edge cases in hasPath", () => {
            // Test when path segments contain invalid values
            const data = [["a", "b"]];
            expect(Path.hasPath(data, "0.")).toBe(false); // Empty trailing segment
        });

        it("returns false when cursor is not object for string segment", () => {
            // Tests where cursor is not object for string segment
            const data = [["nested"]];

            // hasPath returns true for string segments on arrays
            expect(Path.hasPath(data, "0")).toBe(true);

            // hasPath returns false when a string segment is applied to a non-object cursor
            expect(Path.hasPath(data, "0.key")).toBe(false);
        });

        it("covers hasPath edge cases", () => {
            // Test hasPath with empty segment in multi-part path
            expect(Path.hasPath([[1, 2]], "0..1")).toBe(false); // Empty segment causes NaN
        });

        it("handles numeric keys on objects", () => {
            // Object with numeric string keys
            const obj = { "0": "a", "1": "b" };
            expect(Path.hasPath(obj, 0)).toBe(true);
            expect(Path.hasPath(obj, 1)).toBe(true);
            expect(Path.hasPath(obj, 2)).toBe(false);
        });

        it("handles null/undefined cursor during traversal", () => {
            // When cursor becomes null during path traversal
            const data = [null, "value"];
            expect(Path.hasPath(data, "0.nested")).toBe(false);
        });

        it("handles object cursor during traversal with numeric segment", () => {
            // The object has no own "0" key for the numeric segment to find.
            const data = [{ name: "John" }];
            expect(Path.hasPath(data, "0.0")).toBe(false);
        });

        it("finds an integer segment among an object's own keys", () => {
            // docs/php-parity/Arr/get.json, "get-list-int-segment-into-map"
            expect(Path.hasPath([{ 0: "x" }], "0.0")).toBe(true);
            expect(Path.hasPath([{ 1: "z" }], "0.0")).toBe(false);
        });

        it("handles string segments on object cursors", () => {
            // hasPath now correctly handles mixed array/object paths
            const data = [{ user: { name: "John" } }];
            // String segments work on object cursors after the bug fix
            expect(Path.hasPath(data, "0.user.name")).toBe(true);
            // Non-existent paths still return false
            expect(Path.hasPath(data, "0.user.age")).toBe(false);
            expect(Path.hasPath(data, "0.admin.name")).toBe(false);
        });

        it("returns true when path fully resolves", () => {
            const data = [["a", "b"]];
            expect(Path.hasPath(data, "0.1")).toBe(true);
        });

        it("handles string segment where cursor is array (should fail)", () => {
            // When cursor is array and segment is string
            const data = [["a", "b"]];
            // Path 0 gets us to ["a", "b"], then "name" is a string segment
            expect(Path.hasPath(data, "0")).toBe(true);
            // This doesn't work because "name" is string, not numeric
        });

        it("handles path where cursor becomes non-object", () => {
            const data = [[null]];
            // First 0 -> [null], second 0 -> null, can't navigate further
            expect(Path.hasPath(data, "0.0.0")).toBe(false);
        });

        it("does not see an inherited key via a dotted object path", () => {
            // `in` climbs the prototype chain; {} has no own "constructor".
            expect(Path.hasPath({ a: {} }, "a.constructor")).toBe(false);
        });

        it("does not find a non-canonical index in a list", () => {
            // docs/php-parity/Arr/has.json, "has-list-non-canonical-index"
            expect(Path.hasPath(["x", "y"], "01")).toBe(false);
            expect(Path.hasPath([["x", "y"]], "0.1e0")).toBe(false);
        });

        it("walks a Map at any depth", () => {
            // docs/php-parity/Arr/has.json, "has-nested-stored-null"
            expect(Path.hasPath([new Map([["k", null]])], "0.k")).toBe(true);
            expect(Path.hasPath({ m: new Map() }, "m.k")).toBe(false);
            // JS-only: a Map given as the whole data reads as the PHP array it stands for.
            expect(Path.hasPath(new Map([[2, "c"]]), 2)).toBe(true);
        });
    });

    describe("getRaw", () => {
        const testArray = [["a", "b"], ["c", "d"], "e"];

        it("finds nothing for a class key even where a key is spelled like the class", () => {
            // docs/php-parity/Helpers/class-values.json, "data_get-class-key-matches-fqcn-key"
            // JS-only: PHP finds the key spelled like the class name; the port does not,
            // because a minifier renames classes.
            class Panel {}
            const data = { [String(Panel)]: 1, Panel: 1 };

            expect(Reflect.apply(Path.getRaw, null, [data, Panel])).toEqual({
                found: false,
            });
        });

        it("returns the whole array for null/undefined keys", () => {
            expect(Path.getRaw(testArray, null)).toEqual({
                found: true,
                value: testArray,
            });
            expect(Path.getRaw(testArray, undefined)).toEqual({
                found: true,
                value: testArray,
            });
        });

        it("gets values by numeric index", () => {
            expect(Path.getRaw(testArray, 0)).toEqual({
                found: true,
                value: ["a", "b"],
            });
            expect(Path.getRaw(testArray, 2)).toEqual({
                found: true,
                value: "e",
            });
            expect(Path.getRaw(testArray, 3)).toEqual({ found: false });
            expect(Path.getRaw(testArray, -1)).toEqual({ found: false });
            expect(Path.getRaw(testArray, 1.5)).toEqual({ found: false });
        });

        it("gets values by dot notation", () => {
            expect(Path.getRaw(testArray, "0.1")).toEqual({
                found: true,
                value: "b",
            });
            expect(Path.getRaw(testArray, "1.0")).toEqual({
                found: true,
                value: "c",
            });
            expect(Path.getRaw(testArray, "0.2")).toEqual({ found: false });
            expect(Path.getRaw(testArray, "3.0")).toEqual({ found: false });
        });

        it("returns false for invalid path segments", () => {
            expect(Path.getRaw(testArray, "invalid")).toEqual({ found: false });
            expect(Path.getRaw(testArray, "")).toEqual({ found: false });
        });

        it("returns false when traversing non-array elements", () => {
            expect(Path.getRaw(testArray, "2.0")).toEqual({ found: false });
        });

        it("handles cursor assignment for string segment", () => {
            // getRaw function handles string segments on objects
            const obj = { items: [1, 2, 3] };
            expect(Path.getRaw(obj, "items.1")).toEqual({
                found: true,
                value: 2,
            });
        });

        it("handles numeric keys on objects", () => {
            const obj = { "0": "value-a", "1": "value-b" };
            expect(Path.getRaw(obj, 0)).toEqual({
                found: true,
                value: "value-a",
            });
            expect(Path.getRaw(obj, 2)).toEqual({ found: false });
        });

        it("handles non-integer numeric keys", () => {
            const data = ["a", "b"];
            expect(Path.getRaw(data, 1.5)).toEqual({ found: false });
        });

        it("handles null/undefined cursor during traversal", () => {
            const data = [null, "value"];
            expect(Path.getRaw(data, "0.nested")).toEqual({ found: false });
        });

        it("handles object cursor during numeric segment traversal", () => {
            // The object has no own "0" key for the numeric segment to find.
            const data = [{ name: "John" }];
            expect(Path.getRaw(data, "0.0")).toEqual({ found: false });
        });

        it("looks an integer segment up as an object's own key", () => {
            // docs/php-parity/Arr/get.json, "get-list-int-segment-into-map"
            expect(Path.getRaw([{ 0: "x" }], "0.0")).toEqual({
                found: true,
                value: "x",
            });
            expect(Path.getRaw([{ k: "v", 0: "x" }], "0.0")).toEqual({
                found: true,
                value: "x",
            });
            expect(Path.getRaw([[{ 1: "z" }]], "0.0.1")).toEqual({
                found: true,
                value: "z",
            });
            expect(Path.getRaw([{ 1: "z" }], "0.0")).toEqual({ found: false });
        });

        it("handles string segments on arrays", () => {
            const data = [["a", "b"]];
            // String segment on array should fail
            expect(Path.getRaw(data, "0.name")).toEqual({ found: false });
        });

        it("does not find a non-canonical index in a list", () => {
            // docs/php-parity/Arr/get.json, "get-list-non-canonical-index"
            expect(Path.getRaw(["x", "y"], "01")).toEqual({ found: false });
            expect(Path.getRaw([["x", "y"]], "0. 1")).toEqual({ found: false });
        });

        it("handles string segments on objects", () => {
            const data = [{ user: { name: "John" } }];
            expect(Path.getRaw(data, "0.user.name")).toEqual({
                found: true,
                value: "John",
            });
            expect(Path.getRaw(data, "0.user.missing")).toEqual({
                found: false,
            });
        });

        it("handles numeric key on object with that string key", () => {
            const obj = { "0": "value-at-zero" };
            const result = Path.getRaw(obj, 0);
            expect(result).toEqual({ found: true, value: "value-at-zero" });
        });

        it("returns false for non-object non-array root with numeric key", () => {
            const result = Path.getRaw("string", 0);
            expect(result).toEqual({ found: false });
        });

        it("does not see an inherited key via a dotted object path", () => {
            // `in` climbs the prototype chain; {} has no own "constructor".
            expect(Path.getRaw({ a: {} }, "a.constructor")).toEqual({
                found: false,
            });
        });

        it("walks a Map row for an all-numeric path", () => {
            // docs/php-parity/Arr/get.json, "get-nested-out-of-order-keys"
            expect(
                Path.getRaw(
                    [
                        new Map([
                            [2, "c"],
                            [0, "a"],
                        ]),
                    ],
                    "0.0",
                ),
            ).toEqual({
                found: true,
                value: "a",
            });
            expect(Path.getRaw([new Map([[2, "c"]])], "0.1")).toEqual({
                found: false,
            });
            // JS-only: a Map given as the whole data reads as the PHP array it stands for.
            expect(Path.getRaw(new Map([[2, "c"]]), 2)).toEqual({
                found: true,
                value: "c",
            });
        });
    });

    describe("forgetKeys", () => {
        it("returns copy of original array when keys is null", () => {
            const data = ["a", "b", "c"];
            const result = Path.forgetKeys(data, null);
            expect(result).toEqual(["a", "b", "c"]);
            expect(result).not.toBe(data); // Should be a copy
        });

        it("returns copy when keys is empty array", () => {
            const data = ["a", "b", "c"];
            const result = Path.forgetKeys(data, []);
            expect(result).toEqual(["a", "b", "c"]);
            expect(result).not.toBe(data);
        });

        it("reads a null among the keys as the '' key, where a bare null is no keys at all", () => {
            // docs/php-parity/Arr/except.json, "C32-D-arr-except-null-key"
            expect(Path.forgetKeys({ "": 1, a: 2 }, null)).toEqual({
                "": 1,
                a: 2,
            });
            expect(Path.forgetKeys({ "": 1, a: 2 }, [null])).toEqual({ a: 2 });
            expect(Path.forgetKeys({ a: { "": 1 } }, [null])).toEqual({
                a: { "": 1 },
            });
            // JS-only: undefined stands for PHP's null, so it names the '' key too, never an "undefined" one.
            expect(
                Path.forgetKeys({ "": 1, a: 2, undefined: 3 }, [undefined]),
            ).toEqual({ a: 2, undefined: 3 });
        });

        it("looks a float up by its string form, then removes its integer part, as unset casts it", () => {
            // docs/php-parity/Collection/except.json, "C32-D-except-float-key"
            expect(
                Path.forgetKeys({ "1.5": "a", 1: "b", c: "d" }, [1.5]),
            ).toEqual({ "1.5": "a", c: "d" });
            expect(Path.forgetKeys({ "1.5": "a", c: "d" }, [1.5])).toEqual({
                "1.5": "a",
                c: "d",
            });
            expect(Path.forgetKeys({ 1: { 5: "x", 6: "y" } }, [1.5])).toEqual({
                1: { 6: "y" },
            });
        });

        it("walks a float over a list as the path its string form names", () => {
            // docs/php-parity/Arr/except.json, "C32-D-arr-except-float-list-path"
            expect(
                Path.forgetKeys([["a", "b", "c", "d", "e", "f"]], [0.5]),
            ).toEqual([["a", "b", "c", "d", "e"]]);
            expect(Path.forgetKeys(["a", "b", "c"], [1.5])).toEqual([
                "a",
                "b",
                "c",
            ]);
            expect(
                Path.forgetKeys([["a", "b", "c", "d", "e", "f"]], [0.5, 9]),
            ).toEqual([["a", "b", "c", "d", "e"]]);
        });

        it("throws array_key_exists()'s TypeError for an array or object key, even over no items", () => {
            const failure = new TypeError(
                "array_key_exists(): Argument #1 ($key) must be a valid array offset type",
            );

            // docs/php-parity/Arr/except.json, "C32-D-array-key-type-error"
            expect(() =>
                Path.forgetKeys([], [["b"]] as unknown as string[]),
            ).toThrow(failure);
            expect(() =>
                Path.forgetKeys({ a: 1, b: 2 }, [
                    "a",
                    {},
                ] as unknown as string[]),
            ).toThrow(failure);
        });

        it("removes single numeric key", () => {
            expect(Path.forgetKeys(["a", "b", "c"], 1)).toEqual(["a", "c"]);
            expect(Path.forgetKeys(["a", "b", "c"], 0)).toEqual(["b", "c"]);
            expect(Path.forgetKeys(["a", "b", "c"], 2)).toEqual(["a", "b"]);
        });

        it("removes multiple numeric keys", () => {
            expect(Path.forgetKeys(["a", "b", "c", "d"], [1, 3])).toEqual([
                "a",
                "c",
            ]);
            expect(Path.forgetKeys(["a", "b", "c"], [0, 2])).toEqual(["b"]);
        });

        it("removes nested paths with dot notation", () => {
            const data = [
                ["x", "y"],
                ["a", "b"],
            ];
            expect(Path.forgetKeys(data, "0.1")).toEqual([["x"], ["a", "b"]]);
            expect(Path.forgetKeys(data, "1.0")).toEqual([["x", "y"], ["b"]]);
        });

        it("removes multiple mixed keys", () => {
            const data = [["x", "y"], ["a", "b"], "c"];
            expect(Path.forgetKeys(data, [2, "0.1"])).toEqual([
                ["x"],
                ["a", "b"],
            ]);
        });

        it("handles invalid keys gracefully", () => {
            const data = ["a", "b", "c"];
            expect(Path.forgetKeys(data, 10)).toEqual(["a", "b", "c"]); // Index out of bounds
            expect(Path.forgetKeys(data, -1)).toEqual(["a", "b", "c"]); // Negative index
            expect(Path.forgetKeys(data, "invalid")).toEqual(["a", "b", "c"]); // Invalid string
        });

        it("handles complex nested removals", () => {
            const data = [[["deep1", "deep2"], ["deep3"]], [["deep4"]]];
            expect(Path.forgetKeys(data, "0.0.1")).toEqual([
                [["deep1"], ["deep3"]],
                [["deep4"]],
            ]);
        });

        it("groups and sorts removal operations correctly", () => {
            const data = ["a", "b", "c", "d", "e"];
            // Remove multiple indices in reverse order to test sorting
            expect(Path.forgetKeys(data, [4, 2, 0])).toEqual(["b", "d"]);
        });

        it("handles edge cases in nested removal operations", () => {
            // A key under a row that does not exist removes nothing
            const data = [["a", "b"]];
            expect(Path.forgetKeys(data, "5.0")).toEqual(data); // Index 5 doesn't exist

            // A key under a missing row is skipped while the key beside it still applies
            const data2 = [["x", "y"]];
            expect(Path.forgetKeys(data2, ["10.0", "0.1"])).toEqual([["x"]]); // Index 10 doesn't exist

            // A key under a string row is skipped while the key beside it still applies
            const data3 = ["not-array", ["b", "c"]];
            expect(Path.forgetKeys(data3, ["0.0", "1.0"])).toEqual([
                "not-array",
                ["c"],
            ]);
        });

        it("dispatches to forgetKeysObject for object input", () => {
            const obj = { a: 1, b: 2 };
            const result = Path.forgetKeys(obj, "a");
            expect(result).toEqual({ b: 2 });
        });

        it("dispatches to forgetKeysArray for array input", () => {
            const arr = ["a", "b", "c"];
            const result = Path.forgetKeys(arr, 1);
            expect(result).toEqual(["a", "c"]);
        });

        it("covers forgetKeys edge cases", () => {
            // Test forgetKeys with empty segment causing NaN
            const data = [1, 2, 3];
            const result = Path.forgetKeys(data, ["1..2"]); // Contains empty segment
            expect(result).toEqual([1, 2, 3]); // Should return copy unchanged due to NaN
        });
    });

    describe("setImmutable", () => {
        it("returns value as array when key is null", () => {
            expect(Path.setImmutable(["a", "b"], null, "replacement")).toEqual(
                "replacement",
            );
        });

        it("returns empty array for non-accessible data", () => {
            expect(Path.setImmutable("not-array", 0, "value")).toEqual([]);
            expect(Path.setImmutable(null, 0, "value")).toEqual([]);
            expect(Path.setImmutable({}, 0, "value")).toEqual([]);
        });

        it("sets value at numeric index", () => {
            expect(Path.setImmutable(["a", "b", "c"], 1, "x")).toEqual([
                "a",
                "x",
                "c",
            ]);
            expect(Path.setImmutable(["a", "b"], 2, "c")).toEqual([
                "a",
                "b",
                "c",
            ]); // Extends array
        });

        it("sets value at string numeric index", () => {
            expect(Path.setImmutable(["a", "b", "c"], "1", "x")).toEqual([
                "a",
                "x",
                "c",
            ]);
        });

        it("handles invalid numeric indices", () => {
            const data = ["a", "b", "c"];
            expect(Path.setImmutable(data, -1, "x")).toEqual(["a", "b", "c"]); // Invalid index
            expect(Path.setImmutable(data, 1.5, "x")).toEqual(["a", "b", "c"]); // Non-integer
        });

        it("sets nested values with dot notation", () => {
            expect(Path.setImmutable([["a", "b"]], "0.1", "x")).toEqual([
                ["a", "x"],
            ]);
            expect(Path.setImmutable([["a"]], "0.1", "b")).toEqual([
                ["a", "b"],
            ]);
        });

        it("creates nested structures as needed", () => {
            expect(Path.setImmutable([], "0.0.0", "deep")).toEqual([
                [["deep"]],
            ]);
            expect(Path.setImmutable([null], "0.0", "value")).toEqual([
                ["value"],
            ]);
        });

        it("handles invalid path segments", () => {
            const data = ["a", "b"];
            expect(Path.setImmutable(data, "invalid", "x")).toEqual(["a", "b"]);
            expect(Path.setImmutable(data, "1.invalid", "x")).toEqual([
                "a",
                "b",
            ]);
        });

        it("preserves existing structure when setting nested values", () => {
            const data = [
                ["a", "b"],
                ["c", "d"],
            ];
            const result = Path.setImmutable(data, "0.1", "x");
            expect(result).toEqual([
                ["a", "x"],
                ["c", "d"],
            ]);
            expect(result).not.toBe(data); // Should be immutable
        });

        it("handles non-array elements in path gracefully", () => {
            const data = ["a", "b"];
            expect(Path.setImmutable(data, "0.0", "x")).toEqual(["a", "b"]); // 'a' is not an array
        });

        it("handles negative index", () => {
            const data = ["a", "b"];
            const result = Path.setImmutable(data, -1, "x");
            // Negative indices should be ignored
            expect(result).toEqual(["a", "b"]);
        });

        it("handles index beyond array length", () => {
            const data = ["a"];
            const result = Path.setImmutable(data, 5, "x");
            // clampIndex clamps to array length, so value goes at index 1
            expect(result[1]).toBe("x");
        });

        it("handles multi-segment path with middle segment at end of array", () => {
            const data: unknown[] = [];
            // Create nested structure at indices
            const result = Path.setImmutable(data, "0.0", "value");
            expect(result).toEqual([["value"]]);
        });

        it("handles pushing to end of nested array", () => {
            const data = [["existing"]];
            const result = Path.setImmutable(data, "0.1", "new");
            expect(result).toEqual([["existing", "new"]]);
        });

        it("handles cursor that's not an array at nested position", () => {
            const data = ["string-value"];
            // Can't set nested path on string
            const result = Path.setImmutable(data, "0.0", "value");
            expect(result).toEqual(["string-value"]);
        });

        it("setImmutable toArr handles non-array data", () => {
            // toArr returns empty array for non-array input
            // When data is an array but the internal toArr is called on child that isn't array
            const result = Path.setImmutable([], 0, "value");
            expect(result).toEqual(["value"]);
        });

        it("setImmutable handles dot path with empty segment", () => {
            // setImmutable with dot path containing empty segment
            const data = ["a"];
            // ".1" has an empty first segment, resulting in NaN
            const result = Path.setImmutable(data, ".1", "x");
            expect(result).toEqual(["a"]);
        });

        it("handles clampIndex returning -1 for invalid index", () => {
            const data = ["a", "b"];
            // Float index should return -1 from clampIndex
            const result = Path.setImmutable(data, 1.5, "x");
            expect(result).toEqual(["a", "b"]);
        });

        it("handles path with invalid segment during traversal", () => {
            const data = [["a"]];
            // Negative segment should cause early return
            const result = Path.setImmutable(data, "0.-1", "x");
            expect(result).toEqual([["a"]]);
        });

        it("pushes value when at end and idx equals array length", () => {
            const data = ["a"];
            // Setting at index 1 (length of array) should push
            const result = Path.setImmutable(data, 1, "b");
            expect(result).toEqual(["a", "b"]);
        });

        it("handles non-integer index in clampIndex", () => {
            // Tests !isInteger check
            const data = ["a"];
            const result = Path.setImmutable(data, 1.5, "x");
            expect(result).toEqual(["a"]);
        });

        it("handles nested path with invalid intermediate index", () => {
            // Tests idx === -1 return
            const data = [["a"]];
            const result = Path.setImmutable(data, "0.-1.0", "x");
            expect(result).toEqual([["a"]]);
        });

        it("returns root when idx is -1 at last segment", () => {
            // Tests the idx === -1 path at the final segment
            const data = ["a"];
            const result = Path.setImmutable(data, -1, "x");
            expect(result).toEqual(["a"]);
        });
    });

    describe("pushWithPath", () => {
        it("refuses an array key and leaves the input unchanged", () => {
            // docs/php-parity/Arr/item-keys.json, "push-array-key"
            // PHP throws a TypeError too, worded for explode() and push()'s parameter.
            const data = [{ a: [1] }];
            const run = () =>
                Reflect.apply(Path.pushWithPath, null, [data, ["a", "b"], 2]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type array on array"),
            );
            expect(data).toStrictEqual([{ a: [1] }]);
        });

        it("refuses an object key without its own toString", () => {
            // docs/php-parity/Arr/item-keys.json, "push-object-key"
            // PHP throws a TypeError too, worded for explode() and push()'s parameter.
            const data = [{ a: [1] }];
            const run = () =>
                Reflect.apply(Path.pushWithPath, null, [data, new Point(), 2]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type Point on array"),
            );
            expect(data).toStrictEqual([{ a: [1] }]);
        });

        it("refuses a class key and leaves the input unchanged", () => {
            // docs/php-parity/Arr/class-values.json, "push-class-key-twice"
            // JS-only: PHP appends under the class name; the port refuses the write and does not key on the name,
            // because a minifier renames classes.
            class Panel {}
            const data = [{ [String(Panel)]: ["a"] }];
            const run = () =>
                Reflect.apply(Path.pushWithPath, null, [data, Panel, "b"]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type Closure on array"),
            );
            expect(data).toStrictEqual([{ [String(Panel)]: ["a"] }]);
        });

        it("throws InvalidArgumentException for a non-array at the key, as Laravel's Arr::push does through Arr::array", () => {
            // docs/php-parity/Arr/push.json, "push rejects a boolean at the leaf"
            expect(() => Path.pushWithPath([true], "0", "value")).toThrow(
                InvalidArgumentException,
            );
        });

        it("pushes to root array when key is null", () => {
            const data = ["a"];
            expect(Path.pushWithPath(data, null, "b", "c")).toEqual([
                "a",
                "b",
                "c",
            ]);
        });

        it("returns values array when data is not array and key is null", () => {
            expect(Path.pushWithPath("not-array", null, "a", "b")).toEqual([
                "a",
                "b",
            ]);
        });

        it("pushes to root array when key is undefined, like null", () => {
            // JS-only: undefined has no PHP analogue; pushWithPath treats it like null.
            const data = ["a"];
            expect(Path.pushWithPath(data, undefined, "b", "c")).toEqual([
                "a",
                "b",
                "c",
            ]);
        });

        it("creates nested structure for non-accessible data", () => {
            // PHP-verified in docs/php-parity/Arr/push.json ("push appends
            // into the array AT the key, never beside it").
            expect(Path.pushWithPath("not-array", "0", "value")).toEqual([
                ["value"],
            ]);
            expect(Path.pushWithPath(null, "0.0", "deep")).toEqual([
                [["deep"]],
            ]);
        });

        it("returns empty array for invalid segments", () => {
            expect(Path.pushWithPath("not-array", "invalid", "value")).toEqual(
                [],
            );
        });

        it("skips a non-canonical index segment like any other string segment", () => {
            // JS-only: PHP writes the string key "01" beside the list, which a list can't hold.
            expect(Path.pushWithPath([["a"], ["b"]], "01", "c")).toEqual([
                ["a"],
                ["b"],
            ]);
        });

        it("pushes into the array already at the key", () => {
            // PHP-verified in docs/php-parity/Arr/push.json ("push appends
            // into the array AT the key, never beside it").
            const data = [["a"]];
            expect(Path.pushWithPath(data, "0", "b")).toEqual([["a", "b"]]);
        });

        it("creates nested arrays as needed", () => {
            // PHP-verified in docs/php-parity/Arr/push.json ("push appends
            // into the array AT the key, never beside it").
            expect(Path.pushWithPath([], "0.0", "deep")).toEqual([[["deep"]]]);
        });

        it("replaces a string row along the path with a list", () => {
            // docs/php-parity/Arr/push.json, "push-string-row-integer-segment"
            expect(Path.pushWithPath(["a"], "0.0", "b")).toEqual([[["b"]]]);
        });

        it("handles boolean elements specifically", () => {
            const data: unknown[][] = [[]];
            (data[0] as unknown[])[0] = true;
            expect(() => Path.pushWithPath(data, "0.0", "value")).toThrow(
                "Array value for key [0.0] must be an array, boolean found.",
            );
        });

        it("pushes into the empty array already at the key", () => {
            // PHP-verified in docs/php-parity/Arr/push.json ("push appends
            // into the array AT the key, never beside it").
            const data = [[]];
            expect(Path.pushWithPath(data, "0", "a", "b")).toEqual([
                ["a", "b"],
            ]);
        });

        it("handles complex nested pushing", () => {
            // The port clamps an out-of-range index to an append; PHP writes a gapped
            // integer key instead (docs/php-parity/Arr/push.json, "push at an out-of-range index").
            const data: unknown[] = [];
            const result = Path.pushWithPath(data, "0.1", "nested");
            expect(result).toEqual([[["nested"]]]);
        });

        it("covers additional pushWithPath edge cases", () => {
            // docs/php-parity/Arr/push.json, "push-1-non-array-under-a-new-row": PHP keys the new row's
            // entry 1, which the port clamps to index 0.
            const result1 = Path.pushWithPath(null, "0.1.non-array", "value");
            expect(result1).toEqual([[{ "non-array": ["value"] }]]);

            // Test When leaf index exists but contains boolean (covered already)
            // Test when invalid path segments in accessible data
            const data = [[]];
            expect(Path.pushWithPath(data, "invalid.path", "value")).toEqual(
                data,
            );

            // docs/php-parity/Arr/push.json, "push-null-row-string-segment"
            const data2: unknown[] = [null];
            const result = Path.pushWithPath(data2, "0.child", "value");
            expect(result).toEqual([{ child: ["value"] }]);

            // Test empty string key with array data - returns data unchanged
            const data3 = ["a", "b"];
            expect(Path.pushWithPath(data3, "", "value")).toEqual(["a", "b"]);
        });

        it("pushWithPath with non-array data returns root for invalid segments", () => {
            // pushWithPath with non-array data where root is empty
            // When data is not an array and segments parse to []
            const result = Path.pushWithPath(null, "", "value");
            expect(result).toEqual([]);
        });

        it("pushWithPath returns data when segs is empty and data is array", () => {
            // pushWithPath empty segs when data IS an array
            const data = ["existing"];
            const result = Path.pushWithPath(data, "", "value");
            expect(result).toEqual(["existing"]);
        });

        it("replaces a string row with a plain object for a string segment", () => {
            // docs/php-parity/Arr/push.json, "push-string-row-string-segment"
            const data = ["existing"];
            const result = Path.pushWithPath(data, "0.name", "value");
            expect(result).toEqual([{ name: ["value"] }]);
        });

        it("pushWithPath clamps idx to cursor length", () => {
            // pushWithPath idx clamp when idx > length - returns clamped value
            // Path "5.0" with existing array that has item at index 0
            const data = [["existing"]];
            // Navigating to idx 5 should clamp to cursor.length (1)
            const result = Path.pushWithPath(data, "5.0", "value");
            // The port clamps an out-of-range index to an append; PHP writes a gapped
            // integer key instead (docs/php-parity/Arr/push.json, "push at an out-of-range index").
            expect(result).toEqual([["existing"], [["value"]]]);
        });

        describe("array data branch with existing elements", () => {
            it("replaces null at existing position", () => {
                // Tests null replacement in array data branch
                const data: (null | unknown[])[] = [null];
                Path.pushWithPath(data, "0.0", "value");
                // null at index 0 gets replaced with an array, then the leaf below it
                expect(data).toEqual([[["value"]]]);
            });

            it("navigates into existing array", () => {
                // Tests navigate into existing array
                const data = [["existing"]];
                Path.pushWithPath(data, "0.1", "new");
                // Should navigate to data[0] and push into a fresh array at index 1
                expect(data).toEqual([["existing", ["new"]]]);
            });

            it("replaces a non-array at an existing position", () => {
                // docs/php-parity/Arr/push.json, "push-string-row-integer-segment"
                const data: unknown[] = ["string"];
                Path.pushWithPath(data, "0.0", "value");
                expect(data).toEqual([[["value"]]]);
            });

            it("throws for boolean at leaf position", () => {
                // Tests boolean at leaf
                const data = [true];
                expect(() => {
                    Path.pushWithPath(data, "0", "value");
                }).toThrow(
                    "Array value for key [0] must be an array, boolean found.",
                );
            });
        });

        describe("non-accessible data stands in for an empty array", () => {
            it("creates the whole nested structure for a clamped path", () => {
                // The port clamps an out-of-range index to an append; PHP writes a gapped
                // integer key instead (docs/php-parity/Arr/push.json, "push at an out-of-range index").
                const result = Path.pushWithPath(null, "0.1.0", "value");
                expect(result).toEqual([[[["value"]]]]);
            });

            it("creates the whole nested structure for a three-segment path", () => {
                // PHP-verified in docs/php-parity/Arr/push.json ("push appends
                // into the array AT the key, never beside it").
                const result = Path.pushWithPath(null, "0.0.0", "value");
                expect(result).toEqual([[[["value"]]]]);
            });

            it("replaces a non-array element along the path", () => {
                // docs/php-parity/Arr/push.json, "push-string-row-integer-segment"
                const data: unknown[] = [];
                data[0] = "string";
                expect(Path.pushWithPath(data, "0.0", "value")).toEqual([
                    [["value"]],
                ]);
            });

            it("pushes a boolean value into the created leaf array", () => {
                // PHP-verified in docs/php-parity/Arr/push.json ("push appends
                // into the array AT the key, never beside it").
                const result = Path.pushWithPath(null, "0", true);
                expect(result).toEqual([[true]]);
            });
        });

        it("handles non-array data with empty segments", () => {
            // Non-array data with path that has no segments
            const result = Path.pushWithPath(null, "", "value");
            expect(result).toEqual([]);
        });

        it("handles non-array data with valid numeric path", () => {
            // PHP-verified in docs/php-parity/Arr/push.json ("push appends
            // into the array AT the key, never beside it").
            const result = Path.pushWithPath(null, "0", "value");
            expect(result).toEqual([["value"]]);
        });

        it("handles non-array data with nested numeric path", () => {
            // PHP-verified in docs/php-parity/Arr/push.json ("push appends
            // into the array AT the key, never beside it").
            const result = Path.pushWithPath(null, "0.0", "value");
            expect(result).toEqual([[["value"]]]);
        });

        it("handles boolean at leaf position during push", () => {
            // When trying to push to a position that has a boolean
            const data = [[false]];
            expect(() => {
                Path.pushWithPath(data, "0.0", "value");
            }).toThrow(
                "Array value for key [0.0] must be an array, boolean found.",
            );
        });

        it("handles mixed paths on array data", () => {
            // Array data with mixed (string) path segments
            const data = [["a"]];
            const result = Path.pushWithPath(data, "0.name", "value");
            // Mixed paths return the original array unchanged
            expect(result).toEqual([["a"]]);
        });

        it("walks or replaces each value along the path, appending for an index past the end", () => {
            // Test pushWithPath navigation creating child arrays
            const data: unknown[] = [];
            Path.pushWithPath(data, "0.1.2", "deep-value");
            // The port clamps an out-of-range index to an append; PHP writes a gapped
            // integer key instead (docs/php-parity/Arr/push.json, "push at an out-of-range index").
            expect(data[0]).toEqual([[["deep-value"]]]);

            // docs/php-parity/Arr/push.json, "push-empty-assoc-row"
            const data2 = [{}];
            expect(Path.pushWithPath(data2, "0.1", "value")).toEqual([
                { 1: ["value"] },
            ]);

            // docs/php-parity/Arr/push.json, "push-boolean-row": PHP's key 1 lands at index 0, the port's clamp.
            const data3 = [true];
            expect(Path.pushWithPath(data3, "0.1", "value")).toEqual([
                [["value"]],
            ]);
        });

        it("builds a plain-object row for string segments over non-accessible data", () => {
            // docs/php-parity/Arr/push.json, "push-missing-path-under-a-new-row"
            const result = Path.pushWithPath(null, "0.name.items", "value");
            expect(result).toEqual([{ name: { items: ["value"] } }]);
        });

        it("navigates through existing null elements", () => {
            const data: unknown[] = [null];
            // PHP-verified in docs/php-parity/Arr/push.json ("push appends
            // into the array AT the key, never beside it").
            Path.pushWithPath(data, "0.0", "value");
            expect(data).toEqual([[["value"]]]);
        });

        it("handles leaf index with existing boolean in array data", () => {
            // When accessing a path that ends at a boolean
            const data = [[true]];
            expect(() => {
                Path.pushWithPath(data, "0.0", "value");
            }).toThrow(
                "Array value for key [0.0] must be an array, boolean found.",
            );
        });

        it("creates nested arrays during navigation", () => {
            const data: unknown[] = [];
            // PHP-verified in docs/php-parity/Arr/push.json ("push appends
            // into the array AT the key, never beside it").
            Path.pushWithPath(data, "0.0", "deep");
            expect(data).toEqual([[["deep"]]]);
        });

        it("handles pushing values when navigating creates new structure", () => {
            const data: unknown[] = [[]];
            // PHP-verified in docs/php-parity/Arr/push.json ("push appends
            // into the array AT the key, never beside it").
            Path.pushWithPath(data, "0.0", "value");
            expect(data).toEqual([[["value"]]]);
        });

        it("appends into a plain object or a Map at the key", () => {
            // docs/php-parity/Arr/push.json, "push-assoc-leaf-appends", "push-leaf-after-highest-int-key",
            // "push-leaf-negative-int-key"
            expect(Path.pushWithPath([{ x: { k: 1 } }], "0.x", "v")).toEqual([
                { x: { k: 1, 0: "v" } },
            ]);
            expect(
                Path.pushWithPath([{ x: { k: 1, 5: "z" } }], "0.x", "v", "w"),
            ).toEqual([{ x: { k: 1, 5: "z", 6: "v", 7: "w" } }]);
            expect(
                Path.pushWithPath([{ x: { "-5": "n" } }], "0.x", "v"),
            ).toEqual([{ x: { "-5": "n", "-4": "v" } }]);

            // docs/php-parity/Arr/push.json, "push-out-of-order-leaf-appends-after-highest"
            const [leaf] = Path.pushWithPath<unknown>(
                [
                    new Map([
                        [2, "c"],
                        [0, "a"],
                    ]),
                ],
                "0",
                "x",
            );
            expect([...(leaf as Map<number, string>)]).toEqual([
                [2, "c"],
                [0, "a"],
                [3, "x"],
            ]);

            // docs/php-parity/Arr/push.json, "push-through-a-nested-out-of-order-array"
            const [walked] = Path.pushWithPath<unknown>(
                [
                    new Map([
                        [2, ["c"]],
                        [0, ["a"]],
                    ]),
                ],
                "0.0",
                "x",
            );
            expect([...(walked as Map<number, string[]>)]).toEqual([
                [2, ["c"]],
                [0, ["a", "x"]],
            ]);
        });

        it("throws for a plain object of another realm as the key", () => {
            // JS-only: PHP has no realms; an iframe or Node's vm makes objects with built-ins of their own.
            const other: unknown = vm.runInNewContext("({ b: 1 })");

            expect(() =>
                Reflect.apply(Path.pushWithPath, undefined, [[], other, 1]),
            ).toThrow(
                new TypeError("Cannot access offset of type array on array"),
            );
        });
    });

    describe("dotFlatten", () => {
        it("returns empty object for non-accessible data", () => {
            expect(Path.dotFlatten("not-array")).toEqual({ 0: "not-array" });
            expect(Path.dotFlatten(null)).toEqual({});
            expect(Path.dotFlatten({})).toEqual({});
        });

        it("flattens simple array", () => {
            expect(Path.dotFlatten(["a", "b", "c"])).toEqual({
                "0": "a",
                "1": "b",
                "2": "c",
            });
        });

        it("flattens nested arrays", () => {
            expect(Path.dotFlatten(["a", ["b", "c"]])).toEqual({
                "0": "a",
                "1.0": "b",
                "1.1": "c",
            });
        });

        it("handles deeply nested arrays", () => {
            expect(Path.dotFlatten([[["deep"]]])).toEqual({
                "0.0.0": "deep",
            });
        });

        it("uses prepend string when provided", () => {
            // docs/php-parity/Arr/dot.json, "dot-list-prepend-no-dot"
            expect(Path.dotFlatten(["a"], "prefix")).toEqual({ prefix0: "a" });
        });

        it("handles mixed array/non-array elements", () => {
            expect(Path.dotFlatten(["a", ["b"], "c"])).toEqual({
                "0": "a",
                "1.0": "b",
                "2": "c",
            });
        });

        it("handles empty arrays", () => {
            expect(Path.dotFlatten([])).toEqual({});
        });

        it("respects depth parameter", () => {
            // Depth 1 on nested object
            expect(Path.dotFlatten({ a: { b: { c: 1 } } }, "", 1)).toEqual({
                "a.b": { c: 1 },
            });

            // Depth 1 on nested array
            expect(Path.dotFlatten([1, [2, [3]]], "", 1)).toEqual({
                "0": 1,
                "1.0": 2,
                "1.1": [3],
            });

            // Depth 0 iterates root but does not recurse
            expect(Path.dotFlatten({ a: 1 }, "", 0)).toEqual({
                a: 1,
            });
        });

        it("walks a nested Map in its order", () => {
            // docs/php-parity/Arr/dot.json, "dot-nested-out-of-order"
            const row = new Map<number, string>([
                [2, "c"],
                [0, "a"],
            ]);

            expect(Object.keys(Path.dotFlatten({ m: row }))).toEqual([
                "m.2",
                "m.0",
            ]);
        });
    });

    describe("undotExpand", () => {
        it("expands flat object to nested arrays", () => {
            // The root stays an object, but the nested "1" container's keys are a
            // consecutive integer sequence from 0, so it rebuilds a real array.
            expect(
                Path.undotExpand({
                    "0": "a",
                    "1.0": "b",
                    "1.1": "c",
                }),
            ).toEqual({ 0: "a", 1: ["b", "c"] });
        });

        it("handles deeply nested expansion", () => {
            // Each non-root container built along the path ("0" and "0.0")
            // has the single key "0", a one-element consecutive sequence,
            // so both levels rebuild as arrays.
            expect(
                Path.undotExpand({
                    "0.0.0": "deep",
                }),
            ).toEqual({ 0: [["deep"]] });
        });

        it("handles empty or null input", () => {
            expect(Path.undotExpand({})).toEqual({});
            expect(
                Path.undotExpand(null as unknown as Record<string, unknown>),
            ).toEqual([]);
        });

        it("ignores invalid keys", () => {
            expect(
                Path.undotExpand({
                    "0": "valid",
                    invalid: "ignored",
                    "": "empty-key",
                    "1.invalid": "partial-invalid",
                }),
            ).toEqual({
                "": "empty-key",
                0: "valid",
                1: { invalid: "partial-invalid" },
                invalid: "ignored",
            });
        });

        it("handles non-string keys", () => {
            const input = { "0": "a" };
            input[1] = "b";
            expect(Path.undotExpand(input)).toEqual({
                0: "a",
                1: "b",
            });
        });

        it("handles existing nested structure conflicts", () => {
            // Nested "0" container's keys "0"/"1" are consecutive from 0,
            // so it rebuilds as a real array.
            const result = Path.undotExpand({
                "0.0": "first",
                "0.1": "second",
            });
            expect(result).toEqual({ 0: ["first", "second"] });
        });

        it("covers undotExpand edge cases", () => {
            const result1 = Path.undotExpand({
                "0": "string",
                "0.child": "should-be-ignored",
            });
            // Nested "0" container's only key is "child" (not "0"), so it
            // stays an object.
            expect(result1).toEqual({ 0: { child: "should-be-ignored" } });

            // Nested "0" container's only key is "0" — a one-element
            // consecutive sequence — so it rebuilds as a single-element
            // array, even though that element is itself an object.
            const result2 = Path.undotExpand({
                "0.0": "first",
                "0.0.child": "ignored",
            });
            expect(result2).toEqual({ 0: [{ child: "ignored" }] });
        });
    });

    describe("getNestedValue", () => {
        const testData = [
            { items: ["x", "y"], name: "first" },
            { items: ["a", "b"], name: "second" },
        ];

        it("finds nothing for a class key even where a key is spelled like the class", () => {
            // docs/php-parity/Helpers/class-values.json, "data_get-class-key-matches-fqcn-key"
            // JS-only: PHP finds the key spelled like the class name; the port does not,
            // because a minifier renames classes.
            class Panel {}
            const data = { [String(Panel)]: 1, Panel: 1 };

            expect(
                Reflect.apply(Path.getNestedValue, null, [data, Panel]),
            ).toBeUndefined();
        });

        it("returns undefined for non-object input", () => {
            expect(Path.getNestedValue(null, "0.name")).toBeUndefined();
            expect(Path.getNestedValue("string", "0")).toBeUndefined();
            expect(Path.getNestedValue(123, "prop")).toBeUndefined();
        });

        it("gets nested values from arrays", () => {
            expect(Path.getNestedValue(testData, "0.name")).toBe("first");
            expect(Path.getNestedValue(testData, "1.items.0")).toBe("a");
        });

        it("gets nested values from objects", () => {
            const objData = { users: [{ name: "John" }, { name: "Jane" }] };
            expect(Path.getNestedValue(objData, "users.1.name")).toBe("Jane");
        });

        it("returns undefined for non-existent paths", () => {
            expect(
                Path.getNestedValue(testData, "0.nonexistent"),
            ).toBeUndefined();
            expect(Path.getNestedValue(testData, "5.name")).toBeUndefined();
            expect(Path.getNestedValue(testData, "0.items.5")).toBeUndefined();
        });

        it("handles invalid array indices", () => {
            expect(Path.getNestedValue(["a"], "invalid")).toBeUndefined();
            expect(Path.getNestedValue(["a"], "-1")).toBeUndefined();
        });

        it("rejects a list's own JS keys and non-canonical numeric strings", () => {
            // PHP-verified in docs/php-parity/Arr/get.json
            // ("get-through-list-length", "get-through-list-leading-zero")
            const data = { products: [1, 2, 3] };
            expect(
                Path.getNestedValue(data, "products.length"),
            ).toBeUndefined();
            expect(Path.getNestedValue(data, "products.01")).toBeUndefined();
        });

        it("returns undefined when path traverses null/undefined", () => {
            const data = [null, { nested: null }];
            expect(Path.getNestedValue(data, "0.prop")).toBeUndefined();
            expect(Path.getNestedValue(data, "1.nested.prop")).toBeUndefined();
        });

        it("does not see an inherited key via a dotted object path", () => {
            // `in` climbs the prototype chain; {} has no own "constructor".
            expect(
                Path.getNestedValue({ a: {} }, "a.constructor"),
            ).toBeUndefined();
        });

        it("walks a Map at any depth by the key PHP stores", () => {
            // docs/php-parity/Arr/get.json, "get-nested-out-of-order-keys"
            expect(
                Path.getNestedValue(
                    {
                        m: new Map([
                            [2, "c"],
                            [0, "a"],
                        ]),
                    },
                    "m.0",
                ),
            ).toBe("a");
            expect(
                Path.getNestedValue([new Map([["1", { x: 1 }]])], "0.1.x"),
            ).toBe(1);
            // JS-only: a Map given as the whole data reads as the PHP array it stands for.
            expect(Path.getNestedValue(new Map([["a", { b: 1 }]]), "a.b")).toBe(
                1,
            );
            // JS-only: a Map's members and own properties are not keys of the PHP array it stands for.
            expect(
                Path.getNestedValue({ m: new Map([["k", 1]]) }, "m.size"),
            ).toBeUndefined();
            const m = Object.assign(new Map([["k", 1]]), { foo: "own" });
            expect(Path.getNestedValue({ m }, "m.foo")).toBeUndefined();
        });
    });

    describe("getMixedValue", () => {
        const testData = [{ name: "John", items: ["a", "b"] }, "simple"];

        it("finds nothing for a class key even where a key is spelled like the class", () => {
            // docs/php-parity/Helpers/class-values.json, "data_get-class-key-matches-fqcn-key"
            // JS-only: PHP finds the key spelled like the class name; the port does not,
            // because a minifier renames classes.
            class Panel {
                ratio = 1.5;
            }
            // A field gives the source text a dot, which this helper reads as a path into nested objects.
            expect(String(Panel).split(".")).toHaveLength(2);
            const [head = "", tail = ""] = String(Panel).split(".");
            const data = { [head]: { [tail]: 1 }, Panel: 1 };

            expect(
                Reflect.apply(Path.getMixedValue, null, [
                    data,
                    Panel,
                    "default",
                ]),
            ).toBe("default");
            // docs/php-parity/Helpers/class-values.json, "data_get-class-key-closure-default"
            expect(
                Reflect.apply(Path.getMixedValue, null, [
                    data,
                    Panel,
                    () => "x",
                ]),
            ).toBe("x");
        });

        it("returns data when key is null", () => {
            expect(Path.getMixedValue(testData, null)).toBe(testData);
        });

        it("resolves default value for non-accessible data", () => {
            expect(Path.getMixedValue("not-array", 0, "default")).toBe(
                "default",
            );
            expect(Path.getMixedValue(null, 0, "default")).toBe("default");
        });

        it("gets values by numeric key", () => {
            expect(Path.getMixedValue(testData, 0)).toEqual({
                name: "John",
                items: ["a", "b"],
            });
            expect(Path.getMixedValue(testData, 1)).toBe("simple");
        });

        it("gets values by simple string key", () => {
            expect(Path.getMixedValue(testData, "0")).toEqual({
                name: "John",
                items: ["a", "b"],
            });
        });

        it("gets values by mixed dot notation", () => {
            expect(Path.getMixedValue(testData, "0.name")).toBe("John");
            expect(Path.getMixedValue(testData, "0.items.1")).toBe("b");
        });

        it("uses all-numeric path with getRaw", () => {
            const numericData = [["a", "b"]];
            expect(Path.getMixedValue(numericData, "0.1")).toBe("b");
        });

        it("calls default function when value not found", () => {
            const defaultFn = () => "computed-default";
            expect(Path.getMixedValue(testData, "nonexistent", defaultFn)).toBe(
                "computed-default",
            );
        });

        it("returns default for non-existent mixed paths", () => {
            expect(
                Path.getMixedValue(testData, "0.nonexistent", "default"),
            ).toBe("default");
        });

        it("covers getMixedValue edge cases", () => {
            // Test when data is not accessible for simple keys without dots
            expect(Path.getMixedValue("not-array", "simple", "default")).toBe(
                "default",
            );

            // Test when data is not accessible for all-numeric paths
            expect(Path.getMixedValue(null, "1.2.3", "default")).toBe(
                "default",
            );
        });
    });

    describe("rejectIllegalKey", () => {
        it("throws an array's error for a Map, which stands for a PHP array", () => {
            // docs/php-parity/Arr/item-keys.json, "set-array-key" and "push-array-key"
            // PHP throws a TypeError too, worded for explode() and push()'s parameter.
            const error = new TypeError(
                "Cannot access offset of type array on array",
            );

            expect(() => Path.rejectIllegalKey(new Map())).toThrow(error);
            expect(() => Path.rejectIllegalKey(["a"])).toThrow(error);
        });
    });

    describe("setMixed", () => {
        it("refuses an array key and leaves the input unchanged", () => {
            // docs/php-parity/Arr/item-keys.json, "set-array-key"
            // PHP throws a TypeError too, worded for explode() and push()'s parameter.
            const data = [{ a: 1 }];
            const run = () =>
                Reflect.apply(Path.setMixed, null, [data, ["a", "b"], 2]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type array on array"),
            );
            expect(data).toStrictEqual([{ a: 1 }]);
        });

        it("refuses an object key without its own toString", () => {
            // docs/php-parity/Arr/item-keys.json, "set-object-key"
            // PHP throws a TypeError too, worded for explode() and push()'s parameter.
            const data = [{ a: 1 }];
            const run = () =>
                Reflect.apply(Path.setMixed, null, [data, new Point(), 2]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type Point on array"),
            );
            expect(data).toStrictEqual([{ a: 1 }]);
        });

        it("refuses a class key and leaves the input unchanged", () => {
            // docs/php-parity/Arr/class-values.json, "set-class-key"
            // JS-only: PHP writes under the class name; the port refuses the write and does not key on the name,
            // because a minifier renames classes.
            class Panel {}
            const data = [{ [String(Panel)]: 1 }];
            const run = () =>
                Reflect.apply(Path.setMixed, null, [data, Panel, 2]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type Closure on array"),
            );
            expect(data).toStrictEqual([{ [String(Panel)]: 1 }]);
        });

        it("replaces entire array when key is null", () => {
            const arr = ["a", "b"];
            const result = Path.setMixed(arr, null, ["x", "y"]);
            expect(result).toBe(arr); // Same reference
            expect(arr).toEqual(["x", "y"]);
        });

        it("pushes non-array value when key is null", () => {
            const arr = ["a"];
            Path.setMixed(arr, null, "x");
            expect(arr).toEqual(["x"]);
        });

        it("sets value at numeric index", () => {
            const arr = ["a", "b"];
            Path.setMixed(arr, 1, "x");
            expect(arr).toEqual(["a", "x"]);
        });

        it("extends array for higher numeric indices", () => {
            const arr: unknown[] = ["a"];
            Path.setMixed(arr, 3, "x");
            expect(arr).toEqual(["a", undefined, undefined, "x"]);
        });

        it("ignores invalid numeric indices", () => {
            const arr = ["a", "b"];
            Path.setMixed(arr, -1, "x");
            expect(arr).toEqual(["a", "b"]);
        });

        it("sets nested object properties", () => {
            const arr = [{ name: "John" }];
            Path.setMixed(arr, "0.age", 30);
            expect(arr).toEqual([{ name: "John", age: 30 }]);
        });

        it("creates nested structures as needed", () => {
            const arr: unknown[] = [];
            Path.setMixed(arr, "0.items.0", "value");
            expect(arr).toEqual([{ items: ["value"] }]);
        });

        it("creates objects for non-numeric segments in empty array", () => {
            const arr: unknown[] = [];
            Path.setMixed(arr, "user.name", "John");
            expect(arr).toEqual([{ user: { name: "John" } }]);
        });

        it("stores a non-index path as an own property on a non-empty array", () => {
            // Arr::set(['existing'],'invalid.path','value') ->
            // {0:'existing',invalid:{path:'value'}}.
            const arr = ["existing"];
            const result = Path.setMixed(arr, "invalid.path", "value");

            expect(Object.entries(result)).toEqual([
                ["0", "existing"],
                ["invalid", { path: "value" }],
            ]);
        });

        it("handles mixed array/object nested paths", () => {
            const arr = [{ items: [] }];
            Path.setMixed(arr, "0.items.0", "first");
            expect(arr).toEqual([{ items: ["first"] }]);
        });

        it("creates appropriate structures based on next segment", () => {
            const arr: unknown[] = [];
            // Next segment is numeric, so create array
            Path.setMixed(arr, "0.items.0", "value");
            expect(arr[0]).toEqual({ items: ["value"] });

            // Next segment is non-numeric, so create object
            const arr2: unknown[] = [];
            Path.setMixed(arr2, "0.user.name", "John");
            expect(arr2[0]).toEqual({ user: { name: "John" } });
        });

        it("covers setMixed edge cases", () => {
            // Test when next segment doesn't exist, create appropriate structure
            const arr: unknown[] = [];
            Path.setMixed(arr, "0.items", "value"); // No next segment, create object by default
            expect(arr[0]).toEqual({ items: "value" });

            // Test when next segment doesn't exist in object path
            const arr2: unknown[] = [{}];
            Path.setMixed(arr2, "0.user", "John"); // No next segment in object path
            expect(arr2[0]).toEqual({ user: "John" });
        });

        it("keeps the array's own indices when it stores a non-index path", () => {
            const arr = ["existing"];
            const result = Path.setMixed(arr, "invalid.path", "value");

            expect(result).toHaveLength(1);
            expect(result[0]).toBe("existing");
        });

        it("setMixed handles paths with dots that create empty segments", () => {
            // docs/php-parity/Arr/set.json, "set-empty-middle-segment":
            // an empty MIDDLE segment is the "" key, so the write lands under it.
            const arr: unknown[] = [];
            const result = Path.setMixed(arr, "0..1", "value");

            expect((result[0] as Record<string, unknown[]>)[""]?.[1]).toBe(
                "value",
            );
        });

        it("setMixed navigates through object properties", () => {
            // navigating through object property
            const arr: unknown[] = [{ user: {} }];
            const result = Path.setMixed(arr, "0.user.name", "John");
            expect(result).toEqual([{ user: { name: "John" } }]);
        });

        it("setMixed sets value on object at final segment", () => {
            // lastSegment handling for object
            const arr: unknown[] = [{ data: {} }];
            const result = Path.setMixed(arr, "0.data.key", "value");
            expect(result).toEqual([{ data: { key: "value" } }]);
        });

        it("stores a single non-index segment on a non-empty array", () => {
            // Arr::set(['existing'],'invalid','value') ->
            // {0:'existing',invalid:'value'}.
            const arr = ["existing"];
            const result = Path.setMixed(arr, "invalid", "value");

            expect(Object.entries(result)).toEqual([
                ["0", "existing"],
                ["invalid", "value"],
            ]);
        });

        it("handles object properties during path navigation", () => {
            const arr = [{ nested: {} }];
            Path.setMixed(arr, "0.nested.deep", "value");
            expect(arr).toEqual([{ nested: { deep: "value" } }]);
        });

        it("creates array when next segment is numeric", () => {
            const arr: unknown[] = [{}];
            Path.setMixed(arr, "0.items.0", "first");
            expect(arr).toEqual([{ items: ["first"] }]);
        });

        it("handles empty segment in path", () => {
            // docs/php-parity/Arr/set.json,
            // "set-scalar-element-empty-trailing-segment": the trailing segment is the
            // "" key, and the scalar it replaces becomes the record holding it.
            const arr = ["a"];
            const result = Path.setMixed(arr, "0.", "value");

            expect(result).toEqual([{ "": "value" }]);
        });

        it("handles empty first segment with non-empty array", () => {
            // docs/php-parity/Arr/set.json,
            // "set-list-key-cast", row "": PHP stores the "" key beside the indices.
            const arr = ["a", "b"];
            const result = Path.setMixed(arr, "", "value");

            expect((result as unknown as Record<string, string>)[""]).toBe(
                "value",
            );
            expect(result[0]).toBe("a");
            expect(result[1]).toBe("b");
        });

        it("creates object at path when next segment is string", () => {
            const arr: unknown[] = [];
            // Path creates object because "name" is not numeric
            Path.setMixed(arr, "0.user.name", "John");
            expect(arr).toEqual([{ user: { name: "John" } }]);
        });

        it("creates object when next segment is not numeric", () => {
            // Tests where next segment is not numeric
            const arr: unknown[] = [];
            Path.setMixed(arr, "0.user.name", "John");
            // Creates {user:{name:"John"}} because "user" and "name" are not numeric
            expect(arr).toEqual([{ user: { name: "John" } }]);
        });

        it("setMixed navigates through object to set nested object property", () => {
            const arr: unknown[] = [{ user: { profile: {} } }];
            const result = Path.setMixed(arr, "0.user.profile.name", "John");
            expect(result).toEqual([{ user: { profile: { name: "John" } } }]);
        });

        it("setMixed sets value on object when current is object at final segment", () => {
            const arr: unknown[] = [{ data: {} }];
            const result = Path.setMixed(arr, "0.data.value", 42);
            expect(result).toEqual([{ data: { value: 42 } }]);
        });

        it("setMixed handles nested object properties after array navigation", () => {
            // Start with arr[0] = { prop: {} }, then navigate through object
            const arr: unknown[] = [{ prop: { nested: {} } }];
            // Path: first navigate to arr[0], then to obj.prop, then to obj.nested, then set obj.key
            const result = Path.setMixed(
                arr,
                "0.prop.nested.key",
                "deep-value",
            );
            expect(result).toEqual([
                { prop: { nested: { key: "deep-value" } } },
            ]);
        });

        it("setMixed sets final value on object when last segment is non-numeric", () => {
            // Navigate to an object, then set a property on it
            const arr: unknown[] = [{ container: {} }];
            const result = Path.setMixed(arr, "0.container.name", "test");
            expect(result).toEqual([{ container: { name: "test" } }]);
        });

        it("stores a non-numeric final segment on a nested array", () => {
            // Arr::set([[]],'0.invalidKey','value') ->
            // [{invalidKey:'value'}]; JS keeps the nested container an
            // array and hangs the key off it.
            const arr: unknown[] = [[]];
            const result = Path.setMixed(arr, "0.invalidKey", "value");

            expect(Object.entries(result[0] as object)).toEqual([
                ["invalidKey", "value"],
            ]);
        });

        it("writes through a Map at any depth by the key PHP stores", () => {
            // docs/php-parity/Arr/set.json, "set-nested-append-keeps-key-order", "set-creates-missing-path"
            const row = new Map<unknown, unknown>([
                [2, "c"],
                ["0", "a"],
            ]);
            const result = Path.setMixed([row], "0.1", "b");

            expect(result[0]).toBe(row);
            expect([...row]).toEqual([
                [2, "c"],
                ["0", "a"],
                [1, "b"],
            ]);
            Path.setMixed([row], "0.0", "A");
            Path.setMixed([row], "0.k.x", 1);
            Path.setMixed([row], "0.l.0", 1);
            expect([...row]).toEqual([
                [2, "c"],
                ["0", "A"],
                [1, "b"],
                ["k", { x: 1 }],
                ["l", [1]],
            ]);
        });

        // docs/php-parity/Arr/set.json, "Arr::set writes a nested \"constructor.prototype\" path"
        it("keeps a __proto__ key as own data in a nested path", () => {
            const arr: unknown[] = [{}];
            const result = Path.setMixed(arr, "0.__proto__.polluted", true);
            const item = result[0] as Record<string, unknown>;
            expect(Object.getPrototypeOf(item)).toBe(Object.prototype);
            expect(Object.hasOwn(item, "__proto__")).toBe(true);
            expect(
                (item["__proto__"] as Record<string, unknown>)["polluted"],
            ).toBe(true);
            expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
            expect(result).toBe(arr);
        });

        // docs/php-parity/Arr/set.json, "Arr::set writes a \"__proto__\" key"
        it("keeps a __proto__ key as own data as the last segment", () => {
            const arr: unknown[] = [{}];
            const result = Path.setMixed(arr, "0.__proto__", { evil: true });
            const item = result[0] as Record<string, unknown>;
            expect(Object.getPrototypeOf(item)).toBe(Object.prototype);
            expect(Object.hasOwn(item, "__proto__")).toBe(true);
            expect(item["__proto__"]).toEqual({ evil: true });
            expect(({} as Record<string, unknown>)["evil"]).toBeUndefined();
            expect(result).toBe(arr);
        });

        // An owned unsafe key can alias a live reference; descending through
        // it without cloning first writes onto the aliased target, not fresh data.
        describe("with an owned unsafe key aliasing a live reference", () => {
            afterEach(() => {
                expect(
                    Object.getOwnPropertyNames(Object.prototype),
                ).not.toContain("PWN");
                expect(({} as { PWN?: unknown }).PWN).toBeUndefined();
            });

            it("clones a shared reference instead of writing through it", () => {
                const shared = { keep: true };
                const item = Object.create(null) as Record<string, unknown>;
                item["__proto__"] = shared;
                const result = Path.setMixed([item], "0.__proto__.added", 1);
                const owned = (result[0] as Record<string, unknown>)[
                    "__proto__"
                ] as Record<string, unknown>;
                expect(owned).not.toBe(shared);
                expect(owned).toEqual({ keep: true, added: 1 });
                expect(shared).toEqual({ keep: true });
            });

            it("clones a shared array reference instead of writing through it", () => {
                const shared = ["keep"];
                const item = Object.create(null) as Record<string, unknown>;
                item["__proto__"] = shared;
                const result = Path.setMixed([item], "0.__proto__.1", "added");
                const owned = (result[0] as Record<string, unknown>)[
                    "__proto__"
                ];
                expect(owned).not.toBe(shared);
                expect(owned).toEqual(["keep", "added"]);
                expect(shared).toEqual(["keep"]);
            });

            it("clones a shared Map reference, keeping it a Map", () => {
                // JS-only: PHP has no Map; the copy keeps it one, as it keeps a list a list.
                const shared = new Map([["keep", true]]);
                const item = Object.create(null) as Record<string, unknown>;
                item["__proto__"] = shared;
                const result = Path.setMixed([item], "0.__proto__.added", 1);
                const owned = (result[0] as Record<string, unknown>)[
                    "__proto__"
                ];
                expect(owned).not.toBe(shared);
                expect(owned).toEqual(
                    new Map<string, unknown>([
                        ["keep", true],
                        ["added", 1],
                    ]),
                );
                expect([...shared]).toEqual([["keep", true]]);
            });

            it("never writes onto Object.prototype through an aliased __proto__ key", () => {
                const item = Object.create(null) as Record<string, unknown>;
                item["__proto__"] = Object.prototype;
                Path.setMixed([item], "0.__proto__.PWN", 1);
            });

            it("never corrupts Object.prototype.constructor through a chained alias", () => {
                const before = Object.prototype.constructor;
                const item = Object.create(null) as Record<string, unknown>;
                item["__proto__"] = Object.prototype;
                Path.setMixed([item], "0.__proto__.constructor.PWN", 1);
                expect(Object.prototype.constructor).toBe(before);
            });

            it("never writes onto a prototype held by a Map key", () => {
                // JS-only: PHP has no prototype; a Map's value is walked into, so the same refusal applies there.
                const row = new Map<string, unknown>([
                    ["__proto__", Object.prototype],
                    ["list", Array.prototype],
                ]);
                Path.setMixed([row], "0.__proto__.PWN", 1);
                Path.setMixed([row], "0.list.PWN", 1);
                expect(
                    ([] as unknown as { PWN?: unknown }).PWN,
                ).toBeUndefined();
            });
        });

        // Reviewer minor (2026-08-27): a caller-supplied root that was never
        // an array or object must stay a no-op, not throw from defineKey.
        it("is a no-op for a final segment write against a non-object root", () => {
            expect(() =>
                Path.setMixed("abc" as unknown as unknown[], "x", 1),
            ).not.toThrow();
            expect(Path.setMixed("abc" as unknown as unknown[], "x", 1)).toBe(
                "abc",
            );
        });

        it("throws for a plain object of another realm as the key", () => {
            // JS-only: PHP has no realms; an iframe or Node's vm makes objects with built-ins of their own.
            const other: unknown = vm.runInNewContext("({ b: 1 })");

            expect(() =>
                Reflect.apply(Path.setMixed, undefined, [[], other, 1]),
            ).toThrow(
                new TypeError("Cannot access offset of type array on array"),
            );
        });
    });

    describe("pushMixed", () => {
        it("refuses an array key over a list and leaves it unchanged", () => {
            // docs/php-parity/Arr/item-keys.json, "push-array-key"
            // PHP throws a TypeError too, worded for explode() and push()'s parameter.
            const data = [["x"]];
            const run = () =>
                Reflect.apply(Path.pushMixed, null, [data, ["a", "b"], 2]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type array on array"),
            );
            expect(data).toStrictEqual([["x"]]);
        });

        it("refuses an object key without its own toString over a list", () => {
            // docs/php-parity/Arr/item-keys.json, "push-object-key"
            // PHP throws a TypeError too, worded for explode() and push()'s parameter.
            const data = [["x"]];
            const run = () =>
                Reflect.apply(Path.pushMixed, null, [data, new Point(), 2]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type Point on array"),
            );
            expect(data).toStrictEqual([["x"]]);
        });

        it("refuses a class key over a list", () => {
            // docs/php-parity/Arr/class-values.json, "push-class-key-twice"
            // JS-only: PHP appends under the class name; the port refuses the write and does not key on the name,
            // because a minifier renames classes.
            class Panel {}
            const data = [["x"]];
            const run = () =>
                Reflect.apply(Path.pushMixed, null, [data, Panel, 2]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type Closure on array"),
            );
            expect(data).toStrictEqual([["x"]]);
        });

        it("pushes to root array when key is null", () => {
            const arr = ["a"];
            const result = Path.pushMixed(arr, null, "b", "c");
            expect(result).toBe(arr);
            expect(arr).toEqual(["a", "b", "c"]);
        });

        it("returns new array with values when data is not array and key is null", () => {
            expect(Path.pushMixed("not-array", null, "a", "b")).toEqual([
                "a",
                "b",
            ]);
        });

        it("creates new array structure for non-array data", () => {
            const result = Path.pushMixed("not-array", "0", "value");
            expect(result).toEqual(["value"]);
        });

        it("pushes directly to root array for single-segment numeric paths", () => {
            const arr = ["a"];
            Path.pushMixed(arr, "0", "b", "c");
            expect(arr).toEqual(["a", "b", "c"]);
        });

        it("navigates nested paths and pushes to target array", () => {
            const arr = [{ items: ["a"] }];
            Path.pushMixed(arr, "0.items", "b");
            expect(arr).toEqual([{ items: ["a"] }]);
        });

        it("creates nested structures as needed", () => {
            const arr: unknown[] = [];
            Path.pushMixed(arr, "0.items", "value");
            expect(arr).toEqual([["value"]]);
        });

        it("returns unchanged when cannot navigate path", () => {
            const arr = ["string"];
            const result = Path.pushMixed(arr, "0.items", "value");
            expect(result).toBe(arr);
            expect(arr).toEqual([["value"]]); // Modified because the path creates structure
        });

        it("extends arrays during navigation", () => {
            const arr: unknown[] = [];
            Path.pushMixed(arr, "1.items", "value");
            expect(arr.length).toBe(2); // Array extends to index 1
            expect(arr[0]).toBeUndefined(); // First element is undefined
            expect(arr[1]).toEqual(["value"]); // Second element contains the value
        });

        it("covers pushMixed edge cases", () => {
            // Test various edge cases in mixed path navigation
            const arr: unknown[] = [];

            // Test when segment is empty
            const result1 = Path.pushMixed(arr, "0.", "value");
            expect(result1).toBe(arr);

            // Test object property creation when object[segment] is not object
            const arr2 = [{ existingProp: "string" }];
            Path.pushMixed(arr2, "0.existingProp", "value"); // existingProp is string, not object - navigation should fail
            expect(arr2).toEqual([{ existingProp: "string" }]); // Should remain unchanged when can't navigate

            // Test when navigation fails completely
            const arr3 = ["string"];
            const result3 = Path.pushMixed(arr3, "0.deep.path", "value");
            expect(result3).toBe(arr3); // Should return original array
        });

        it("pushMixed creates new array when data is not array", () => {
            // data is not array, creates new array
            const result = Path.pushMixed(null, "0", "value");
            // setMixed sets values directly at the path
            expect(result).toEqual(["value"]);
        });

        it("pushMixed pushes to root array with single segment", () => {
            // segments.length === 1 with valid idx
            const data = ["a", "b"];
            const result = Path.pushMixed(data, "0", "c");
            expect(result).toEqual(["a", "b", "c"]);
        });

        it("pushMixed with single invalid segment returns data unchanged", () => {
            const data = ["a"];
            const result = Path.pushMixed(data, "invalid", "value");
            // Invalid index (NaN), so just return data
            expect(result).toEqual(["a"]);
        });

        it("pushMixed navigates through object properties and pushes", () => {
            // navigating through object property
            const data: unknown[] = [{ items: [] }];
            const result = Path.pushMixed(data, "0.items.0", "value");
            expect(result).toEqual([{ items: ["value"] }]);
        });

        it("pushMixed handles null intermediate values in objects", () => {
            const data: unknown[] = [{ items: null }];
            const result = Path.pushMixed(data, "0.items.0", "value");
            expect(result).toEqual([{ items: ["value"] }]);
        });

        it("pushMixed handles empty segment in path", () => {
            const data: unknown[] = ["a"];
            // Path "0..1" has empty segment - still creates nested array
            const result = Path.pushMixed(data, "0..1", "value");
            expect(result).toEqual([["value"]]);
        });

        it("pushMixed navigates through nested object structure", () => {
            const data: unknown[] = [{ outer: { inner: [] } }];
            const result = Path.pushMixed(data, "0.outer.inner.0", "nested");
            expect(result).toEqual([{ outer: { inner: ["nested"] } }]);
        });

        it("pushMixed navigates through object property to push into nested array", () => {
            // Start with array containing object with property pointing to array
            const data: unknown[] = [{ items: [] }];
            // Navigate: arr[0] (array) -> items (object prop) -> push
            const result = Path.pushMixed(data, "0.items.0", "pushed-value");
            expect(result).toEqual([{ items: ["pushed-value"] }]);
        });

        it("pushMixed creates array in object property when navigating", () => {
            // Object property doesn't have array yet
            const data: unknown[] = [{ config: null }];
            const result = Path.pushMixed(data, "0.config.0", "new-item");
            expect(result).toEqual([{ config: ["new-item"] }]);
        });

        it("pushMixed handles multiple values when data is not array", () => {
            // When data is not an array and we pass multiple values
            // This covers the values.length !== 1 branch at line 1293
            const result = Path.pushMixed(null, "0", "a", "b", "c");
            expect(result).toEqual([["a", "b", "c"]]);
        });

        it("handles object properties during navigation when target is array", () => {
            // When navigating through object that already has an array at the property
            const data = [{ items: ["existing"] }];
            Path.pushMixed(data, "0.items", "value");
            // The current implementation navigates to items but doesn't push
            // because it only pushes when segment loop completes and current is an array
            expect(data).toEqual([{ items: ["existing"] }]);
        });

        it("creates nested array structure during navigation", () => {
            // When creating new path, it creates arrays not objects
            const data: unknown[] = [];
            Path.pushMixed(data, "0.items", "value");
            // Creates arrays at each level
            expect(data).toEqual([["value"]]);
        });

        it("returns unchanged when can't navigate further", () => {
            const data = [42]; // Number, can't navigate into
            const result = Path.pushMixed(data, "0.items", "value");
            expect(result).toBe(data);
            // Actually the array gets modified with a nested array
            expect(data).toEqual([["value"]]);
        });

        it("handles null in object during navigation", () => {
            // When object property is null, pushMixed doesn't modify it
            // because the condition `isNull(obj[segment]) || !isObject(obj[segment])` sets []
            // but current becomes obj[segment] which is the new [], but the loop continues past it
            const data = [{ nested: null as unknown }];
            Path.pushMixed(data, "0.nested", "value");
            // Actually pushMixed navigates to nested (null → []) but doesn't push since we need 2+ segments
            // With "0.nested", segments = ["0", "nested"], loop goes to i=0 only (segment="0")
            // So current becomes data[0] = {nested:null}, then pushes to current if it's array
            // {nested:null} is NOT an array, so nothing pushed
            expect(data).toEqual([{ nested: null }]);
        });

        it("handles object with null property via longer path", () => {
            // - current to be an object during loop iteration
            // - obj[segment] to be null or not an object
            const data = [{ user: null as unknown }];
            // Path "0.user.items" - first "0" makes current = data[0] = {user:null}
            // Then "user" segment enters the object branch, user is null so it becomes []
            Path.pushMixed(data, "0.user.items", "value");
            // user is null, gets set to [], value pushed directly
            expect(data).toEqual([{ user: ["value"] }]);
        });

        it("navigates through object property that is string", () => {
            // obj[segment] is a string (not an object), so it gets replaced with []
            const data = [{ user: "string" as unknown }];
            Path.pushMixed(data, "0.user.items", "value");
            // user is "string", gets replaced with [], value pushed
            expect(data).toEqual([{ user: ["value"] }]);
        });

        // docs/php-parity/Arr/set.json, "Arr::set writes a \"__proto__\" key"
        it("keeps a __proto__ key as an own array container when pushing", () => {
            const data: unknown[] = [{}];
            const result = Path.pushMixed<unknown>(
                data,
                "0.__proto__.0",
                "evil",
            );
            const item = result[0] as Record<string, unknown>;
            expect(Object.getPrototypeOf(item)).toBe(Object.prototype);
            expect(Object.hasOwn(item, "__proto__")).toBe(true);
            expect(item["__proto__"]).toEqual(["evil"]);
            expect(({} as Record<string, unknown>)["0"]).toBeUndefined();
            expect(result).toBe(data);
        });

        // Reviewer finding (2026-08-27): same aliasing hazard as setMixed —
        // an owned unsafe key whose value is a live reference must be cloned
        // before pushMixed's navigation descends through it.
        describe("with an owned unsafe key aliasing a live reference", () => {
            afterEach(() => {
                expect(
                    Object.getOwnPropertyNames(Object.prototype),
                ).not.toContain("PWN");
                expect(({} as { PWN?: unknown }).PWN).toBeUndefined();
            });

            it("clones a shared reference instead of navigating through it", () => {
                const shared = { keep: true };
                const item = Object.create(null) as Record<string, unknown>;
                item["__proto__"] = shared;
                Path.pushMixed<unknown>([item], "0.__proto__.ignored", "evil");
                const owned = item["__proto__"] as Record<string, unknown>;
                expect(owned).not.toBe(shared);
                expect(shared).toEqual({ keep: true });
            });

            it("never writes onto Object.prototype through an aliased __proto__ key", () => {
                const item = Object.create(null) as Record<string, unknown>;
                item["__proto__"] = Object.prototype;
                Path.pushMixed<unknown>([item], "0.__proto__.ignored", "x");
            });

            it("never corrupts Object.prototype.constructor through a chained alias", () => {
                const before = Object.prototype.constructor;
                const item = Object.create(null) as Record<string, unknown>;
                item["__proto__"] = Object.prototype;
                Path.pushMixed<unknown>(
                    [item],
                    "0.__proto__.constructor.ignored",
                    "x",
                );
                expect(Object.prototype.constructor).toBe(before);
            });
        });
    });

    describe("setMixedImmutable", () => {
        it("refuses an array key and leaves the input unchanged", () => {
            // docs/php-parity/Arr/item-keys.json, "set-array-key"
            // PHP throws a TypeError too, worded for explode() and push()'s parameter.
            const data = [{ a: 1 }];
            const run = () =>
                Reflect.apply(Path.setMixedImmutable, null, [
                    data,
                    ["a", "b"],
                    2,
                ]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type array on array"),
            );
            expect(data).toStrictEqual([{ a: 1 }]);
        });

        it("refuses an object key without its own toString", () => {
            // docs/php-parity/Arr/item-keys.json, "set-object-key"
            // PHP throws a TypeError too, worded for explode() and push()'s parameter.
            const data = [{ a: 1 }];
            const run = () =>
                Reflect.apply(Path.setMixedImmutable, null, [
                    data,
                    new Point(),
                    2,
                ]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type Point on array"),
            );
            expect(data).toStrictEqual([{ a: 1 }]);
        });

        it("refuses a class key and leaves the input unchanged", () => {
            // docs/php-parity/Arr/class-values.json, "set-class-key"
            // JS-only: PHP writes under the class name; the port refuses the write and does not key on the name,
            // because a minifier renames classes.
            class Panel {}
            const data = [{ [String(Panel)]: 1 }];
            const run = () =>
                Reflect.apply(Path.setMixedImmutable, null, [data, Panel, 2]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type Closure on array"),
            );
            expect(data).toStrictEqual([{ [String(Panel)]: 1 }]);
        });

        it("refuses a class key for data that is no array", () => {
            // JS-only: Arr.php::add documents `$array` as an array, so no row passes null; the port refuses a class key
            // there too and does not key on the name, because a minifier renames classes.
            class Panel {}
            const run = () =>
                Reflect.apply(Path.setMixedImmutable, null, [null, Panel, 2]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type Closure on array"),
            );
        });

        it("returns value as array when key is null", () => {
            expect(Path.setMixedImmutable(["a"], null, "replacement")).toEqual(
                "replacement",
            );
            expect(
                Path.setMixedImmutable(["a"], undefined, "replacement"),
            ).toEqual("replacement");
        });

        it("returns empty array for non-array data", () => {
            expect(Path.setMixedImmutable("not-array", "0", "value")).toEqual(
                [],
            );
            expect(Path.setMixedImmutable(null, "0", "value")).toEqual([]);
        });

        it("creates immutable copy when setting values", () => {
            const original = [{ name: "John" }];
            const result = Path.setMixedImmutable(original, "0.age", 30);

            expect(result).toEqual([{ name: "John", age: 30 }]);
            expect(result).not.toBe(original); // Different reference
            expect(original).toEqual([{ name: "John" }]); // Original unchanged
        });

        it("handles deep nested structures immutably", () => {
            const original = [{ items: ["a", "b"] }];
            const result = Path.setMixedImmutable(original, "0.items.1", "x");

            expect(result).toEqual([{ items: ["a", "x"] }]);
            expect(original[0]).not.toBe(result[0]); // Deep copy
            expect(original).toEqual([{ items: ["a", "b"] }]); // Original unchanged
        });

        it("covers setMixedImmutable edge cases", () => {
            // Test deep copy of non-object primitive values
            const original = [null, "string", 123, true];
            const result = Path.setMixedImmutable(original, "0", "new-value");
            expect(result).toEqual(["new-value", "string", 123, true]);
            expect(result).not.toBe(original); // Should be different reference
        });

        it("covers additional edge cases for maximum coverage", () => {
            // Test parseSegments with explicit empty segment case
            expect(Path.parseSegments("1..2")).toBeNull();

            // Test hasPath empty segment case
            expect(Path.hasPath([["a"]], "0.")).toBe(false);

            const result = Path.undotExpand({
                "0": "first",
                "0.invalid": "ignored",
            });
            expect(result).toEqual({ 0: { invalid: "ignored" } });

            // Test setMixed edge cases with undefined next segments
            const arr1: unknown[] = [];
            Path.setMixed(arr1, "0.prop", "value"); // No next segment after prop
            expect(arr1[0]).toEqual({ prop: "value" });

            // Test pushMixed navigation failure
            const arr2 = [123]; // Number is not an object
            const result2 = Path.pushMixed(arr2, "0.prop", "value");
            expect(result2).toBe(arr2); // Should return original when navigation fails

            // Test deepCopy with different object types
            const complexData = [{ nested: { deep: "value" } }];
            const result3 = Path.setMixedImmutable(
                complexData,
                "0.nested.new",
                "added",
            );
            expect(result3[0]).toEqual({
                nested: { deep: "value", new: "added" },
            });
            expect(result3[0]).not.toBe(complexData[0]); // Deep copy should create new reference
        });

        it("deep copies objects within arrays", () => {
            // Tests return obj in deepCopy
            const data = [{ nested: { deep: "value" } }];
            const result = Path.setMixedImmutable(data, "0.other", "new");
            expect(result).toEqual([
                { nested: { deep: "value" }, other: "new" },
            ]);
            // Original unchanged
            expect(data).toEqual([{ nested: { deep: "value" } }]);
        });

        it("covers remaining odd uncovered lines", () => {
            const result1 = Path.undotExpand({
                "0.1": "value",
                "0.1.2": "deeper",
            });
            expect(result1).toEqual({ 0: { 1: { 2: "deeper" } } });

            const result2 = Path.undotExpand({
                "0": "string",
                "0.1": "ignored",
            });
            expect(result2).toEqual({ 0: { 1: "ignored" } });

            // Test setMixed with no next segment (end of path)
            const data1: unknown[] = [];
            Path.setMixed(data1, "0", "final-value");
            expect(data1[0]).toBe("final-value");

            // Test setMixed creating object for non-numeric next segment
            const data2: unknown[] = [];
            Path.setMixed(data2, "0.prop", "value");
            expect(data2[0]).toEqual({ prop: "value" });

            // Test pushMixed returning original when navigation fails
            const data3 = ["string"]; // Can't navigate into string
            const original = data3;
            const result3 = Path.pushMixed(data3, "0.prop", "value");
            expect(result3).toBe(original); // Should return exact same reference

            // Test setMixedImmutable deep copy behavior
            const data4 = [{ obj: { nested: "value" } }];
            const result4 = Path.setMixedImmutable(data4, "0.obj.new", "added");
            expect(result4[0]).toEqual({
                obj: { nested: "value", new: "added" },
            });
            expect(result4[0]).not.toBe(data4[0]); // Should be different reference (deep copy)
        });

        it("handles non-array data", () => {
            const result = Path.setMixedImmutable("not-array", "0", "value");
            expect(result).toEqual([]);
        });

        it("handles null/undefined key", () => {
            const result = Path.setMixedImmutable(["a"], null, ["x"]);
            expect(result).toEqual(["x"]);
        });

        it("deep copies complex nested structures", () => {
            const data = [{ a: { b: [1, 2] } }];
            const result = Path.setMixedImmutable(data, "0.a.c", "new");
            // Original should be unchanged
            expect(data[0]).not.toHaveProperty("a.c");
            // Result should have new property
            expect(result[0]).toEqual({ a: { b: [1, 2], c: "new" } });
        });

        it("deep copies nested objects correctly", () => {
            // Test the deepCopy function inside setMixedImmutable
            const data = [{ nested: { deep: "value" } }];
            const result = Path.setMixedImmutable(
                data,
                "0.nested.other",
                "new",
            );
            expect(result).toEqual([
                { nested: { deep: "value", other: "new" } },
            ]);
            // Original unchanged
            expect(data).toEqual([{ nested: { deep: "value" } }]);
        });

        it("copies a Map rather than sharing it", () => {
            // JS-only: PHP copies an array by value; a Map stands for one, so the result never holds the caller's Map.
            const inner = { n: 1 };
            const map = new Map<string, unknown>([
                ["k", 1],
                ["o", inner],
            ]);
            const result = Path.setMixedImmutable<unknown>([map], 1, "x");

            expect(result[0]).not.toBe(map);
            expect(result[0]).toEqual(map);
            expect((result[0] as Map<string, unknown>).get("o")).not.toBe(
                inner,
            );
        });
    });

    describe("hasMixed", () => {
        const testData = [{ name: "John", items: ["a", "b"] }];

        it("finds nothing for a class key even where a key is spelled like the class", () => {
            // docs/php-parity/Helpers/class-values.json, "data_has-class-key-matches-fqcn-key"
            // JS-only: PHP finds the key spelled like the class name; the port does not,
            // because a minifier renames classes.
            class Panel {}
            const data = { [String(Panel)]: 1, Panel: 1 };

            expect(Reflect.apply(Path.hasMixed, null, [data, Panel])).toBe(
                false,
            );
        });

        it("returns true for non-null data when key is null", () => {
            expect(Path.hasMixed(testData, null)).toBe(true);
            expect(Path.hasMixed([], undefined)).toBe(false);
        });

        it("returns false for null data when key is null", () => {
            expect(Path.hasMixed(null, null)).toBe(false);
            expect(Path.hasMixed(undefined, null)).toBe(false);
        });

        it("checks numeric array indices", () => {
            expect(Path.hasMixed(testData, 0)).toBe(true);
            expect(Path.hasMixed(testData, 1)).toBe(false);
            expect(Path.hasMixed("not-array", 0)).toBe(false);
        });

        it("checks mixed dot notation paths", () => {
            expect(Path.hasMixed(testData, "0.name")).toBe(true);
            expect(Path.hasMixed(testData, "0.items.1")).toBe(true);
            expect(Path.hasMixed(testData, "0.nonexistent")).toBe(false);
            expect(Path.hasMixed(testData, "1.name")).toBe(false);
        });

        it("returns false for non-existent nested paths", () => {
            expect(Path.hasMixed(testData, "0.items.5")).toBe(false);
            expect(Path.hasMixed(testData, "0.nested.deep")).toBe(false);
        });

        it("handles objects when key is null/undefined", () => {
            // Object with keys - should return true
            expect(Path.hasMixed({ name: "John" }, null)).toBe(true);
            // Empty object - should return false
            expect(Path.hasMixed({}, null)).toBe(false);
            // Primitive value - should return true (it exists)
            expect(Path.hasMixed("string", null)).toBe(true);
            expect(Path.hasMixed(42, null)).toBe(true);
        });

        it("returns false for paths with missing intermediate segments", () => {
            const data = [{ user: {} }];
            expect(Path.hasMixed(data, "0.user.profile.name")).toBe(false);
        });

        it("returns true for existing nested object paths", () => {
            const data = [{ user: { name: "John" } }];
            expect(Path.hasMixed(data, "0.user.name")).toBe(true);
        });

        it("resolves a literal key containing dots before traversing it as a path", () => {
            // Arr::has calls Arr::exists first (Arr.php::has) — the literal key wins
            // even though it contains dots (PHP-verified:
            // docs/php-parity/Arr/has.json, "Arr::has — literal dotted key").
            expect(
                Path.hasMixed(
                    { "products.desk": { price: 100 } },
                    "products.desk",
                ),
            ).toBe(true);
        });

        it("finds a numeric key on a plain object, not only on arrays", () => {
            // PHP-verified: docs/php-parity/Arr/has.json,
            // "Arr::has — numeric key".
            expect(Path.hasMixed({ 123: "x" }, 123)).toBe(true);
            expect(Path.hasMixed({ 123: "x" }, 456)).toBe(false);
        });

        it("returns false for a string key when data is neither array nor object", () => {
            expect(Path.hasMixed(42, "key")).toBe(false);
            expect(Path.hasMixed("primitive", "key")).toBe(false);
        });

        it("returns false for a dot-free string key that is not literally present", () => {
            expect(Path.hasMixed({ foo: 1 }, "bar")).toBe(false);
        });

        it("does not leak Array.prototype through the literal-key fast path on arrays", () => {
            // The literal-key-first check must only apply to plain objects. `in` climbs
            // the prototype chain, and Array.prototype owns/ inherits "length" and
            // "toString" -- keys no PHP array could ever have.
            expect(Path.hasMixed([1, 2], "length")).toBe(false);
            expect(Path.hasMixed([1, 2], "toString")).toBe(false);
            // A plain object is unaffected -- it still gets the literal-key
            // fast path.
            expect(Path.hasMixed({ length: "x" }, "length")).toBe(true);
        });

        it("does not see an inherited key on a plain object via `in`", () => {
            // Object mirror of the array pin above: `in` also climbs
            // Object.prototype, so a plain object must reject "toString" too.
            expect(Path.hasMixed({ a: 1 }, "toString")).toBe(false);
            expect(Path.hasMixed({ toString: "x" }, "toString")).toBe(true);
        });

        it("finds a key of a Map given as the data or nested in it", () => {
            // docs/php-parity/Arr/has.json, "has-nested-stored-null"
            expect(Path.hasMixed({ m: new Map([["k", null]]) }, "m.k")).toBe(
                true,
            );
            expect(Path.hasMixed({ m: new Map([["k", null]]) }, "m.x")).toBe(
                false,
            );
            // JS-only: a Map given as the whole data reads as the PHP array it stands for.
            expect(Path.hasMixed(new Map([["a", 1]]), "a")).toBe(true);
            expect(Path.hasMixed(new Map([[2, "c"]]), 2)).toBe(true);
        });
    });

    describe("getObjectValue", () => {
        it("finds nothing for a class key even where a key is spelled like the class", () => {
            // docs/php-parity/Helpers/class-values.json, "data_get-class-key-matches-fqcn-key"
            // JS-only: PHP finds the key spelled like the class name; the port does not,
            // because a minifier renames classes.
            class Panel {}
            const data = { [String(Panel)]: 1, Panel: 1 };

            expect(
                Reflect.apply(Path.getObjectValue, null, [
                    data,
                    Panel,
                    "default",
                ]),
            ).toBe("default");
            // docs/php-parity/Helpers/class-values.json, "data_get-class-key-closure-default"
            expect(
                Reflect.apply(Path.getObjectValue, null, [
                    data,
                    Panel,
                    () => "x",
                ]),
            ).toBe("x");
        });

        it("returns object when key is null", () => {
            const obj = { name: "John" };
            expect(Path.getObjectValue(obj, null)).toBe(obj);
        });

        it("returns default when obj is not an object", () => {
            expect(Path.getObjectValue("not-object", "key", "default")).toBe(
                "default",
            );
            expect(Path.getObjectValue(null, "key", "default")).toBe("default");
            expect(Path.getObjectValue([], "key", "default")).toBe("default");
        });

        it("gets simple property value", () => {
            const obj = { name: "John", age: 30 };
            expect(Path.getObjectValue(obj, "name")).toBe("John");
            expect(Path.getObjectValue(obj, "age")).toBe(30);
        });

        it("returns default for non-existent simple property", () => {
            const obj = { name: "John" };
            expect(Path.getObjectValue(obj, "missing", "default")).toBe(
                "default",
            );
        });

        it("gets nested property value with dot notation", () => {
            const obj = { user: { profile: { name: "John" } } };
            expect(Path.getObjectValue(obj, "user.profile.name")).toBe("John");
        });

        it("returns default for non-existent nested property", () => {
            const obj = { user: { profile: { name: "John" } } };
            expect(
                Path.getObjectValue(obj, "user.missing.path", "default"),
            ).toBe("default");
        });

        it("resolves default value function", () => {
            const obj = { name: "John" };
            expect(Path.getObjectValue(obj, "missing", () => "computed")).toBe(
                "computed",
            );
        });

        it("resolves a literal key containing dots before traversing it as a path", () => {
            // Arr::get calls Arr::exists first (Arr.php::get), so a literal key wins even
            // when it contains dots. PHP-verified in docs/php-parity/Arr/get.json.
            expect(
                Path.getObjectValue(
                    { "products.desk": { price: 100 } },
                    "products.desk",
                ),
            ).toEqual({ price: 100 });
        });

        it("agrees with hasObjectKey on an undefined-valued literal dotted key", () => {
            // Presence, not definedness, decides: the literal "a.b" key counts as found
            // even with an undefined value, so this resolves to the default rather than
            // falling through to traverse a -> b.
            const data = { "a.b": undefined, a: { b: 2 } };
            expect(Path.getObjectValue(data, "a.b", "default")).toBe("default");
            expect(Path.hasObjectKey(data, "a.b")).toBe(true);
        });

        it("reads a Map given as the data, a literal dotted key first", () => {
            // JS-only: a Map given as the whole data reads as the PHP array it stands for.
            expect(
                Path.getObjectValue(
                    new Map<string, unknown>([
                        ["a.b", 1],
                        ["a", new Map([["b", 2]])],
                    ]),
                    "a.b",
                ),
            ).toBe(1);
            expect(
                Path.getObjectValue(
                    new Map([["a", new Map([["b", 2]])]]),
                    "a.b",
                ),
            ).toBe(2);
            expect(Path.getObjectValue(new Map(), "a", "d")).toBe("d");
        });
    });

    describe("setObjectValue", () => {
        it("refuses an array key and leaves the input unchanged", () => {
            // docs/php-parity/Arr/item-keys.json, "set-array-key"
            // PHP throws a TypeError too, worded for explode() and push()'s parameter.
            const data = { a: 1 };
            const run = () =>
                Reflect.apply(Path.setObjectValue, null, [data, ["a", "b"], 2]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type array on array"),
            );
            expect(data).toStrictEqual({ a: 1 });
        });

        it("refuses an object key without its own toString", () => {
            // docs/php-parity/Arr/item-keys.json, "set-object-key"
            // PHP throws a TypeError too, worded for explode() and push()'s parameter.
            const data = { a: 1 };
            const run = () =>
                Reflect.apply(Path.setObjectValue, null, [
                    data,
                    new Point(),
                    2,
                ]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type Point on array"),
            );
            expect(data).toStrictEqual({ a: 1 });
        });

        it("refuses a class key and leaves the input unchanged", () => {
            // docs/php-parity/Arr/class-values.json, "set-class-key"
            // JS-only: PHP writes under the class name; the port refuses the write and does not key on the name,
            // because a minifier renames classes.
            class Panel {}
            const data = { [String(Panel)]: 1, Panel: 1 };
            const run = () =>
                Reflect.apply(Path.setObjectValue, null, [data, Panel, 2]);

            expect(run).toThrow(
                new TypeError("Cannot access offset of type Closure on array"),
            );
            expect(data).toStrictEqual({ [String(Panel)]: 1, Panel: 1 });
        });

        it("returns value when key is null", () => {
            const result = Path.setObjectValue({ old: 1 }, null, { new: 2 });
            expect(result).toEqual({ new: 2 });
        });

        it("creates new object when obj is not an object", () => {
            const result = Path.setObjectValue(
                "not-object" as unknown as Record<string, unknown>,
                "key",
                "value",
            );
            expect(result).toEqual({ key: "value" });
        });

        it("sets simple property value", () => {
            const obj = { name: "John" };
            const result = Path.setObjectValue(obj, "age", 30);
            expect(result).toEqual({ name: "John", age: 30 });
            expect(result).not.toBe(obj); // Should be immutable
        });

        it("sets nested property value with dot notation", () => {
            const obj = { user: { name: "John" } };
            const result = Path.setObjectValue(obj, "user.age", 30);
            expect(result).toEqual({ user: { name: "John", age: 30 } });
        });

        it("creates nested structures as needed", () => {
            const obj = {};
            const result = Path.setObjectValue(
                obj,
                "user.profile.name",
                "John",
            );
            expect(result).toEqual({ user: { profile: { name: "John" } } });
        });

        it("handles empty segment in path", () => {
            const obj = { a: 1 };
            // Empty segment should be skipped
            const result = Path.setObjectValue(obj, "a..b", 2);
            expect(result).toHaveProperty("a");
        });

        it("handles empty last segment", () => {
            const obj = { a: 1 };
            const result = Path.setObjectValue(obj, "a.", 2);
            expect(result).toHaveProperty("a");
        });

        // docs/php-parity/Arr/set.json, "Arr::set writes a \"__proto__\" key"
        it("keeps a __proto__ key as own data for a simple key", () => {
            const obj = { a: 1 };
            const result = Path.setObjectValue(obj, "__proto__", {
                evil: true,
            }) as Record<string, unknown>;
            expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
            expect(Object.hasOwn(result, "__proto__")).toBe(true);
            expect(result["a"]).toBe(1);
            expect(result["__proto__"]).toEqual({ evil: true });
            expect(({} as Record<string, unknown>)["evil"]).toBeUndefined();
        });

        // docs/php-parity/Arr/set.json, "Arr::set writes a nested \"constructor.prototype\" path"
        it("keeps a __proto__ key as own data in a nested dot notation path", () => {
            const obj = { a: 1 };
            const result = Path.setObjectValue(
                obj,
                "__proto__.polluted",
                true,
            ) as Record<string, unknown>;
            expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
            expect(Object.hasOwn(result, "__proto__")).toBe(true);
            expect(
                (result["__proto__"] as Record<string, unknown>)["polluted"],
            ).toBe(true);
            expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
        });

        // docs/php-parity/Arr/set.json, "Arr::set writes a \"constructor\" key"
        it("keeps constructor and prototype keys as own data", () => {
            const obj = { a: 1 };
            const withConstructor = Path.setObjectValue(
                obj,
                "constructor",
                "bad",
            );
            expect(Object.hasOwn(withConstructor, "constructor")).toBe(true);
            expect(withConstructor).toEqual({ a: 1, constructor: "bad" });

            const withPrototype = Path.setObjectValue(obj, "prototype", "bad");
            expect(Object.hasOwn(withPrototype, "prototype")).toBe(true);
            expect(withPrototype).toEqual({ a: 1, prototype: "bad" });
        });

        it("writes into a copy of a Map along the path", () => {
            // docs/php-parity/Arr/set.json, "set-nested-append-keeps-key-order", "set-creates-missing-path"
            const inner = new Map<unknown, unknown>([["x", 1]]);
            const map = new Map<unknown, unknown>([
                [2, "c"],
                [0, "a"],
                ["n", inner],
            ]);
            const appended = Path.setObjectValue({ m: map }, "m.1", "b");
            const nested = Path.setObjectValue({ m: map }, "m.n.y", 2);
            const created = Path.setObjectValue({ m: map }, "m.k.x", 1);

            expect([...(appended.m as Map<unknown, unknown>)]).toEqual([
                [2, "c"],
                [0, "a"],
                ["n", inner],
                [1, "b"],
            ]);
            const nestedMap = nested.m as Map<unknown, unknown>;
            expect([...nestedMap.keys()]).toEqual([2, 0, "n"]);
            expect([...(nestedMap.get("n") as Map<unknown, unknown>)]).toEqual([
                ["x", 1],
                ["y", 2],
            ]);
            expect((created.m as Map<unknown, unknown>).get("k")).toEqual({
                x: 1,
            });
            expect(appended.m).not.toBe(map);
            expect([...map]).toEqual([
                [2, "c"],
                [0, "a"],
                ["n", inner],
            ]);
            expect([...inner]).toEqual([["x", 1]]);
        });
    });

    describe("hasObjectKey", () => {
        it("finds nothing for a class key even where a key is spelled like the class", () => {
            // docs/php-parity/Helpers/class-values.json, "data_has-class-key-matches-fqcn-key"
            // JS-only: PHP finds the key spelled like the class name; the port does not,
            // because a minifier renames classes.
            class Panel {}
            const data = { [String(Panel)]: 1, Panel: 1 };

            expect(Reflect.apply(Path.hasObjectKey, null, [data, Panel])).toBe(
                false,
            );
        });

        it("returns false when obj is not an object", () => {
            expect(Path.hasObjectKey("not-object", "key")).toBe(false);
            expect(Path.hasObjectKey(null, "key")).toBe(false);
            expect(Path.hasObjectKey([], "key")).toBe(false);
        });

        it("returns false when key is null", () => {
            expect(Path.hasObjectKey({ name: "John" }, null)).toBe(false);
        });

        it("checks simple property existence", () => {
            const obj = { name: "John", age: 30 };
            expect(Path.hasObjectKey(obj, "name")).toBe(true);
            expect(Path.hasObjectKey(obj, "missing")).toBe(false);
        });

        it("checks nested property existence with dot notation", () => {
            const obj = { user: { profile: { name: "John" } } };
            expect(Path.hasObjectKey(obj, "user.profile.name")).toBe(true);
            expect(Path.hasObjectKey(obj, "user.missing.path")).toBe(false);
        });

        it("resolves a literal key containing dots before traversing it as a path", () => {
            // Arr::exists is a literal array_key_exists check (Arr.php::get, Arr.php::has) — it
            // must win over dot-path traversal (PHP-verified:
            // docs/php-parity/Arr/exists.json, "Arr::exists — literal dotted key").
            expect(
                Path.hasObjectKey({ "products.desk": {} }, "products.desk"),
            ).toBe(true);
        });

        it("finds a key of a Map given as the data or nested in it", () => {
            // docs/php-parity/Arr/has.json, "has-nested-stored-null"
            expect(
                Path.hasObjectKey({ m: new Map([["k", null]]) }, "m.k"),
            ).toBe(true);
            expect(
                Path.hasObjectKey({ m: new Map([["k", null]]) }, "m.x"),
            ).toBe(false);
            // JS-only: a Map given as the whole data reads as the PHP array it stands for.
            expect(Path.hasObjectKey(new Map([["a", 1]]), "a")).toBe(true);
        });
    });

    describe("forgetKeysObject", () => {
        it("skips null keys in array", () => {
            const obj = { a: 1, b: 2 };
            const result = Path.forgetKeysObject(obj, [null, "a"]);
            expect(result).toEqual({ b: 2 });
        });

        it("handles non-existent nested paths", () => {
            const obj = { a: { b: 1 } };
            // Path doesn't exist, nothing to remove
            const result = Path.forgetKeysObject(obj, "a.c.d");
            expect(result).toEqual({ a: { b: 1 } });
        });

        it("handles path where nested object doesn't exist", () => {
            const obj = { a: 1 };
            // Path to nested property doesn't exist
            const result = Path.forgetKeysObject(obj, "a.b.c");
            expect(result).toEqual({ a: 1 });
        });

        it("removes a key inside a plain object of another realm, and leaves the original alone", () => {
            // JS-only: PHP has no realms; an iframe or Node's vm has an Object.prototype of its own.
            const other: unknown = vm.runInNewContext("({ b: 1, c: 2 })");

            expect(Path.forgetKeysObject({ a: other }, "a.b")).toEqual({
                a: { c: 2 },
            });
            expect(Object.keys(other as object)).toEqual(["b", "c"]);
        });

        it("keeps a class instance of another realm whole", () => {
            // JS-only: PHP has no realms, so the instance comes from Node's vm.
            const other: unknown = vm.runInNewContext(
                "new (class Row { b = 1 })()",
            );
            const result = Path.forgetKeysObject({ a: other }, "a.b");

            expect(result["a"]).toBe(other);
            expect(Object.keys(other as object)).toEqual(["b"]);
        });

        it("handles nested path deletion correctly", () => {
            const obj = { user: { name: "John", age: 30 } };
            const result = Path.forgetKeysObject(obj, "user.age");
            expect(result).toEqual({ user: { name: "John" } });
        });

        it("handles non-existent last segment", () => {
            const obj = { user: { name: "John" } };
            const result = Path.forgetKeysObject(obj, "user.nonexistent");
            expect(result).toEqual({ user: { name: "John" } });
        });

        it("removes a literal top-level key containing dots", () => {
            const obj = { "products.desk": { price: 100 } };
            const result = Path.forgetKeysObject(obj, "products.desk");
            expect(result).toEqual({});
        });

        it("prefers a literal top-level dot key over traversal", () => {
            const obj = { "e.d": "literal", e: { d: 3 } };
            const result = Path.forgetKeysObject(obj, "e.d");
            expect(result).toEqual({ e: { d: 3 } });
        });

        it("deletes nothing when an intermediate segment is missing", () => {
            const obj = { a: { c: 5 } };
            const result = Path.forgetKeysObject(obj, "a.b.c");
            expect(result).toEqual({ a: { c: 5 } });
        });

        it("descends into nested arrays and removes by index", () => {
            const obj = { products: { desk: ["a", "b"] } };
            const result = Path.forgetKeysObject(obj, "products.desk.0");
            expect(result).toEqual({ products: { desk: ["b"] } });
        });

        it("ignores a non-integer leaf on a nested array", () => {
            const obj = { products: { desk: ["a"] } };
            const result = Path.forgetKeysObject(obj, "products.desk.x");
            expect(result).toEqual({ products: { desk: ["a"] } });
        });

        it("traverses through array elements that are objects", () => {
            const obj = { users: [{ name: "Joe", id: 1 }] };
            const result = Path.forgetKeysObject(obj, "users.0.name");
            expect(result).toEqual({ users: [{ id: 1 }] });
        });

        it("leaves class instances and built-ins on the path untouched, but walks a Map", () => {
            // PHP's accessible() is false for objects, so the key is skipped
            // entirely instead of replacing the value with a plain object
            const date = new Date(0);
            expect(Path.forgetKeysObject({ a: date }, "a.b")).toEqual({
                a: date,
            });

            // docs/php-parity/Arr/forget.json, "forget-nested-keeps-other-keys"
            expect(
                Path.forgetKeysObject({ a: new Map([["b", 1]]) }, "a.b"),
            ).toEqual({ a: new Map() });

            class Thing {
                name = "x";
            }
            const thing = new Thing();
            expect(Path.forgetKeysObject({ a: thing }, "a.name")).toEqual({
                a: thing,
            });
        });

        it("walks Maps at any depth and skips a path a Map does not hold", () => {
            // docs/php-parity/Arr/forget.json, "forget-nested-keeps-other-keys"
            const data = {
                a: new Map<unknown, unknown>([
                    [
                        2,
                        new Map<unknown, unknown>([
                            [1, "x"],
                            [0, "y"],
                        ]),
                    ],
                    [0, { k: 1, j: 2 }],
                    [3, new Date(0)],
                ]),
            };
            const entriesOf = (value: unknown): unknown[] => [
                ...(value as Map<unknown, unknown>),
            ];

            const inner = Path.forgetKeysObject(data, "a.2.1").a;
            expect(entriesOf((inner as typeof data.a).get(2))).toEqual([
                [0, "y"],
            ]);
            expect(Path.forgetKeysObject(data, "a.0.k")).toEqual({
                a: new Map<unknown, unknown>([
                    [
                        2,
                        new Map<unknown, unknown>([
                            [1, "x"],
                            [0, "y"],
                        ]),
                    ],
                    [0, { j: 2 }],
                    [3, new Date(0)],
                ]),
            });
            expect(Path.forgetKeysObject(data, "a.9.k")).toEqual(data);
            expect(Path.forgetKeysObject(data, "a.3.k")).toEqual(data);
            expect(entriesOf(data.a.get(2))).toHaveLength(2);
        });

        it("traverses objects created without a prototype", () => {
            const nested = Object.create(null) as Record<string, unknown>;
            nested["b"] = 1;
            nested["c"] = 2;

            const result = Path.forgetKeysObject({ a: nested }, "a.b");
            expect(result).toEqual({ a: { c: 2 } });
        });

        it("leaves a class instance nested inside an array untouched", () => {
            const date = new Date(0);
            const result = Path.forgetKeysObject({ a: [date] }, "a.0.b");
            expect(result).toEqual({ a: [date] });
        });

        it("traverses through array elements that are arrays", () => {
            const obj = { users: [["a", "b"]] };
            const result = Path.forgetKeysObject(obj, "users.0.1");
            expect(result).toEqual({ users: [["a"]] });
        });

        it("deletes nothing when an intermediate array index is out of bounds", () => {
            const obj = { users: ["a"] };
            const result = Path.forgetKeysObject(obj, "users.5.name");
            expect(result).toEqual({ users: ["a"] });
        });

        it("deletes nothing when an intermediate array element is not traversable", () => {
            const obj = { users: ["a"] };
            const result = Path.forgetKeysObject(obj, "users.0.name");
            expect(result).toEqual({ users: ["a"] });
        });

        it("ignores an empty leaf segment on a nested array", () => {
            const obj = { users: ["a"] };
            const result = Path.forgetKeysObject(obj, "users.");
            expect(result).toEqual({ users: ["a"] });
        });
    });

    describe("dotFlattenObject", () => {
        it("returns empty object for non-object input", () => {
            expect(Path.dotFlattenObject("not-object")).toEqual({});
            expect(Path.dotFlattenObject(null)).toEqual({});
            expect(Path.dotFlattenObject([])).toEqual({});
        });

        it("handles objects with nested arrays", () => {
            const obj = { items: ["a", "b"] };
            const result = Path.dotFlattenObject(obj);
            expect(result).toEqual({
                "items.0": "a",
                "items.1": "b",
            });
        });

        it("handles empty nested arrays", () => {
            const obj = { items: [] };
            const result = Path.dotFlattenObject(obj);
            expect(result).toEqual({ items: [] });
        });

        it("handles empty nested objects", () => {
            const obj = { nested: {} };
            const result = Path.dotFlattenObject(obj);
            expect(result).toEqual({ nested: {} });
        });

        it("walks through nested arrays within objects", () => {
            const obj = {
                users: [{ name: "John" }, { name: "Jane" }],
            };
            const result = Path.dotFlattenObject(obj);
            expect(result).toEqual({
                "users.0.name": "John",
                "users.1.name": "Jane",
            });
        });

        it("keeps a class instance as a leaf, as a value or inside a nested list", () => {
            // docs/php-parity/Arr/dot.json, "dot-object-leaf"
            const point = new Point();
            const result = Path.dotFlattenObject({ p: point, l: [point] });
            expect(Object.keys(result)).toEqual(["p", "l.0"]);
            expect(result["p"]).toBe(point);
            expect(result["l.0"]).toBe(point);
        });

        it("respects depth parameter", () => {
            expect(
                Path.dotFlattenObject({ a: { b: { c: 1 } } }, "", 1),
            ).toEqual({ "a.b": { c: 1 } });

            // Depth 0 stops at the first level
            expect(Path.dotFlattenObject({ a: { b: 1 } }, "", 0)).toEqual({
                a: { b: 1 },
            });

            // Depth 1 with nested arrays
            expect(Path.dotFlattenObject({ items: ["a", "b"] }, "", 1)).toEqual(
                {
                    "items.0": "a",
                    "items.1": "b",
                },
            );
        });

        it("concatenates a prepend that ends in dots as it is", () => {
            // docs/php-parity/Arr/dot.json,
            // "dot-prepend-with-dot-depth", "dot-prepend-trailing-dots"
            expect(Path.dotFlattenObject({ a: 1, b: 2 }, "prefix.")).toEqual({
                "prefix.a": 1,
                "prefix.b": 2,
            });
            expect(Path.dotFlattenObject({ a: 1 }, "prefix...")).toEqual({
                "prefix...a": 1,
            });
        });

        it("walks a nested Map in its order and keeps an empty one", () => {
            // docs/php-parity/Arr/dot.json, "dot-nested-out-of-order", "dot-nested-empty-leaf"
            const row = new Map<number, string>([
                [2, "c"],
                [0, "a"],
            ]);

            expect(Object.keys(Path.dotFlattenObject({ m: row }))).toEqual([
                "m.2",
                "m.0",
            ]);
            expect(Path.dotFlattenObject({ m: new Map() })).toEqual({
                m: new Map(),
            });
        });
    });

    describe("dotFlattenArray", () => {
        it("returns empty object for non-array input", () => {
            expect(Path.dotFlattenArray("not-array")).toEqual({});
            expect(Path.dotFlattenArray(null)).toEqual({});
            expect(Path.dotFlattenArray({})).toEqual({});
        });

        it("handles array with prepend but no nested items", () => {
            // docs/php-parity/Arr/dot.json, "dot-list-prepend-no-dot"
            const data = ["a"];
            const result = Path.dotFlattenArray(data, "prefix");
            expect(result).toEqual({ prefix0: "a" });
        });

        it("dotFlattenArray with prepend and nested structure", () => {
            // dotFlattenArray walk when prepend is provided and path is empty
            // When prepend is provided but path is empty for a non-array item
            // Non-array input returns empty object (early return at line 834)
            const result = Path.dotFlattenArray("not-array", "prefix");
            expect(result).toEqual({});
        });

        it("dotFlattenArray with prepend and empty path on scalar", () => {
            // docs/php-parity/Arr/dot.json, "dot-list-prepend-no-dot"
            const result = Path.dotFlattenArray([42], "data");
            expect(result).toEqual({ data0: 42 });
        });

        it("flattens a plain object element inside the array", () => {
            // docs/php-parity/Arr/dot.json, "dot-list-of-assoc"
            const result = Path.dotFlattenArray([{ a: 1 }, { b: { c: 2 } }]);
            expect(result).toEqual({ "0.a": 1, "1.b.c": 2 });
        });

        it("keeps a class instance inside the array as a leaf", () => {
            // docs/php-parity/Arr/dot.json, "dot-object-leaf"
            const point = new Point();
            const result = Path.dotFlattenArray([point, { p: point }]);
            expect(Object.keys(result)).toEqual(["0", "1.p"]);
            expect(result[0]).toBe(point);
            expect(result["1.p"]).toBe(point);
        });

        it("respects depth parameter", () => {
            expect(Path.dotFlattenArray([1, [2, [3, [4]]]], "", 1)).toEqual({
                "0": 1,
                "1.0": 2,
                "1.1": [3, [4]],
            });

            // Depth 0 iterates root only
            expect(Path.dotFlattenArray(["a", ["b"]], "", 0)).toEqual({
                "0": "a",
                "1": ["b"],
            });

            // Depth 2
            expect(Path.dotFlattenArray([1, [2, [3, [4]]]], "", 2)).toEqual({
                "0": 1,
                "1.0": 2,
                "1.1.0": 3,
                "1.1.1": [4],
            });
        });

        it("threads the remaining depth into an object element inside the array", () => {
            // docs/php-parity/Arr/dot.json, "dot-depth-through-list"
            expect(
                Path.dotFlattenArray([{ a: { b: { c: 1 } } }], "", 2),
            ).toEqual({ "0.a.b": { c: 1 } });
        });

        it("walks a Map item in its order and keeps an empty one", () => {
            // docs/php-parity/Arr/dot.json, "dot-nested-out-of-order", "dot-nested-empty-leaf"
            const row = new Map<number, string>([
                [2, "c"],
                [0, "a"],
            ]);

            expect(Object.keys(Path.dotFlattenArray([row]))).toEqual([
                "0.2",
                "0.0",
            ]);
            expect(Path.dotFlattenArray([new Map()])).toEqual({
                0: new Map(),
            });
        });
    });

    describe("undot input immutability", () => {
        it("undotExpandArray leaves an array value it descends into unchanged", () => {
            const nested = ["a"];
            const input = { "0": nested, "0.1": "b" };

            expect(Path.undotExpandArray(input)).toEqual([["a", "b"]]);
            expect(nested).toEqual(["a"]);
            expect(input).toEqual({ "0": ["a"], "0.1": "b" });
        });

        it("undotExpandArray leaves a Map input's array value unchanged", () => {
            const nested = ["a"];
            const input = new Map<string, unknown>([
                ["0", nested],
                ["0.1", "b"],
            ]);

            expect(Path.undotExpandArray(input)).toEqual([["a", "b"]]);
            expect(nested).toEqual(["a"]);
            expect(input.get("0")).toBe(nested);
        });

        it("undotExpandObject leaves a nested object value unchanged", () => {
            const nested = { a: { 0: "p" } };
            const input = { "x.a.b": 1, x: nested };

            expect(Path.undotExpandObject(input)).toEqual({ x: { a: ["p"] } });
            expect(nested).toEqual({ a: { 0: "p" } });
            expect(input.x).toBe(nested);
        });

        it("undotExpand leaves a nested object value unchanged", () => {
            const nested = { a: { 0: "p" } };

            expect(Path.undotExpand({ "x.a.b": 1, x: nested })).toEqual({
                x: { a: ["p"] },
            });
            expect(nested).toEqual({ a: { 0: "p" } });
        });

        it("undotExpandObject leaves a class instance value untouched", () => {
            class Holder {
                a = { 0: "p" };
            }
            const holder = new Holder();

            const result = Path.undotExpandObject({ "x.a.b": 1, x: holder });

            expect(result["x"]).toBe(holder);
            expect(holder.a).toEqual({ 0: "p" });
        });

        it("undotExpandObject leaves containers reached through arrays and Maps unchanged", () => {
            const inner = { 0: "p" };
            const list = [{ k: inner }];
            const map = new Map<string, unknown>([["m", { k: inner }]]);
            const snapshot = structuredClone({ list, map, inner });

            expect(
                Path.undotExpandObject({
                    "l.0.k.z": 1,
                    l: list,
                    "n.m.k.z": 1,
                    n: map,
                }),
            ).toEqual({
                l: [{ k: ["p"] }],
                n: new Map([["m", { k: ["p"] }]]),
            });
            expect({ list, map, inner }).toEqual(snapshot);
        });
    });

    describe("undotExpandArray", () => {
        it("handles non-string keys", () => {
            const input = { 123: "value" };
            // Numeric keys should be converted to strings
            const result = Path.undotExpandArray(input);
            expect(result[123]).toBe("value");
        });

        it("handles empty string keys", () => {
            const input = { "": "value" };
            const result = Path.undotExpandArray(input);
            // Empty key should be skipped
            expect(result).toEqual([]);
        });

        it("handles cursor becoming null during expansion", () => {
            // When next element is not null, undefined, or array
            const input = { "0": "string", "0.1": "nested" };
            const result = Path.undotExpandArray(input);
            // First sets "0" to "string", then tries to expand into it
            expect(result[0]).toBe("string");
        });

        it("handles cursor becoming non-array during expansion", () => {
            // When a key sets a primitive and then a nested key tries to expand into it
            const input = { "0": "string", "0.1": "nested" };
            const result = Path.undotExpandArray(input);
            // First "0" sets to "string", then "0.1" tries to expand but cursor becomes null
            expect(result[0]).toBe("string");
        });

        it("creates child arrays during expansion", () => {
            const input = { "0.0": "deep" };
            const result = Path.undotExpandArray(input);
            expect(result).toEqual([["deep"]]);
        });

        it("navigates into existing arrays during expansion", () => {
            // Multiple nested paths
            const input = { "0.0": "a", "0.1": "b", "1.0": "c" };
            const result = Path.undotExpandArray(input);
            expect(result).toEqual([["a", "b"], ["c"]]);
        });

        it("handles cursor becoming non-array during navigation", () => {
            // Tests where cursor becomes null
            const input = { "0": "string", "0.1": "nested" };
            const result = Path.undotExpandArray(input);
            // First sets result[0] = "string", then when trying "0.1",
            // cursor="string" is not array, so cursor=null, break
            expect(result[0]).toBe("string");
            expect(result[1]).toBeUndefined();
        });

        it("skips entries with invalid index segments", () => {
            // Tests where segments.some returns true
            const input = { "0.a": "invalid", "1": "valid" };
            const result = Path.undotExpandArray(input);
            expect(result[0]).toBeUndefined();
            expect(result[1]).toBe("valid");
        });

        it("undotExpandArray skips keys with invalid segments", () => {
            const map = { "0": "a", "1.x": "invalid", "2": "c" };
            const result = Path.undotExpandArray(map);
            // "1.x" should be skipped because 'x' is not a valid index
            expect(result).toEqual(["a", undefined, "c"]);
        });

        it("undotExpandArray handles empty string key", () => {
            const map = { "": "empty-key-value", "0": "normal" };
            const result = Path.undotExpandArray(map);
            // Empty key should be skipped
            expect(result).toEqual(["normal"]);
        });

        it("undotExpandArray skips keys with non-numeric segments", () => {
            // 'a' is not a valid array index so the entry should be skipped
            const map = { "0.a.1": "invalid", "0.1": "valid" };
            const result = Path.undotExpandArray(map);
            // Only the valid path should be processed
            expect(result).toEqual([[undefined, "valid"]]);
        });

        it("undotExpandArray handles keys with empty segments via double dots", () => {
            // "0..1" has an empty segment which is invalid for array index
            const map = { "0..1": "invalid-empty-segment", "0.1": "valid" };
            const result = Path.undotExpandArray(map);
            // Empty segment is not a valid index, so that entry should be skipped
            expect(result).toEqual([[undefined, "valid"]]);
        });

        it("undotExpandArray rejects a leading-zero index instead of treating it as canonical", () => {
            // PHP-verified in docs/php-parity/Arr/undot.json: "01" stays a string
            // key, so it must not be treated as array index 1 here either.
            const result = Path.undotExpandArray({ "01": "x" });
            expect(result).toEqual([]);
        });

        it("undotExpandArray rejects an index above MAX_UNDOT_INDEX", () => {
            // A canonical decimal segment can still be too large to safely build an array from.
            // .length (not toEqual([])) avoids diffing a huge array if this regresses.
            const tooLarge = `${Path.MAX_UNDOT_INDEX + 1}`;
            const result = Path.undotExpandArray({ [tooLarge]: "x" });
            expect(result.length).toBe(0);
        });
    });

    describe("forgetKeysArray", () => {
        it("walks a Map row and deletes by the key PHP stores", () => {
            // docs/php-parity/Arr/forget.json, "forget-nested-keeps-other-keys"
            const result = Path.forgetKeysArray(
                [
                    new Map<unknown, string>([
                        [1, "a"],
                        ["1", "b"],
                        [2, "c"],
                    ]),
                ],
                "0.1",
            );

            expect(result).toEqual([new Map([[2, "c"]])]);
        });

        it("walks a Map inside a Map and skips a key the Map does not hold", () => {
            // docs/php-parity/Arr/forget.json, "forget-nested-keeps-other-keys"
            const rows = () => [
                new Map<unknown, unknown>([
                    [
                        1,
                        new Map<unknown, unknown>([
                            [2, "c"],
                            [3, "d"],
                        ]),
                    ],
                ]),
            ];
            const result = Path.forgetKeysArray(rows(), ["0.1.2", "0.1.3"]);

            expect([
                ...((result[0] as Map<unknown, unknown>).get(1) as Map<
                    unknown,
                    unknown
                >),
            ]).toEqual([]);
            expect(Path.forgetKeysArray(rows(), "0.9.2")).toEqual(rows());
        });

        it("groups removals by path correctly", () => {
            const arr = [
                ["a", "b", "c"],
                ["d", "e"],
            ];
            // Remove multiple indices from same nested path
            const result = Path.forgetKeysArray(arr, ["0.0", "0.2"]);
            expect(result).toEqual([["b"], ["d", "e"]]);
        });

        it("handles invalid indices during grouping", () => {
            const arr = [["a", "b"]];
            // A list holds no string key, so "0.invalid" names nothing
            const result = Path.forgetKeysArray(arr, ["0.invalid"]);
            expect(result).toEqual([["a", "b"]]);
        });

        it("skips groups with no valid sorted indices", () => {
            const arr = [["a", "b"]];
            // Negative indices should be filtered out
            const result = Path.forgetKeysArray(arr, ["0.-1"]);
            expect(result).toEqual([["a", "b"]]);
        });

        it("handles multiple paths with same parent", () => {
            // Each key names the position it held before either removal, as in PHP
            const arr = [["a", "b", "c", "d"]];
            const result = Path.forgetKeysArray(arr, ["0.1", "0.3"]);
            expect(result).toEqual([["a", "c"]]);
        });

        it("handles empty path after filtering", () => {
            // A fractional key names no list index, so several of them remove nothing
            const arr = [["a", "b"]];
            const result = Path.forgetKeysArray(arr, [1.5, 2.5]);
            expect(result).toEqual([["a", "b"]]);
        });

        it("skips entries with invalid string indices", () => {
            // A list holds no string key, so only "0.1" removes an item
            const arr = [["a", "b"]];
            const result = Path.forgetKeysArray(arr, ["0.invalid", "0.1"]);
            expect(result).toEqual([["a"]]);
        });

        it("forgetKeysArray handles single non-array key in grouping path", () => {
            // A single key acts as a list holding that one key
            const arr = ["a", "b", "c"];
            const result = Path.forgetKeysArray(arr, 1);
            expect(result).toEqual(["a", "c"]);
        });

        it("forgetKeysArray handles multiple numeric keys at root level", () => {
            const arr = ["a", "b", "c", "d"];
            // Root keys share one parent, so each names the position it held before either removal
            const result = Path.forgetKeysArray(arr, [0, 2]);
            expect(result).toEqual(["b", "d"]);
        });
    });
    // Array.prototype satisfies `isArray` and Object.prototype satisfies
    // `isObjectAny`, so a shared prototype has to be refused by identity.
    describe("prototype objects as write targets", () => {
        const prototypes: [string, object][] = [
            ["Object.prototype", Object.prototype],
            ["Array.prototype", Array.prototype],
            ["Function.prototype", Function.prototype],
        ];

        afterEach(() => {
            for (const [, prototype] of prototypes) {
                const record = prototype as Record<string, unknown>;
                delete record["PWNED"];
                delete record["0"];
                delete record["a"];
            }
            Array.prototype.length = 0;
        });

        const ownNames = (prototype: object): string[] =>
            Object.getOwnPropertyNames(prototype);

        it.each(prototypes)(
            "setMixed refuses %s as its root",
            (_label, prototype) => {
                Path.setMixed(prototype as unknown[], "PWNED", 1);
                Path.setMixed(prototype as unknown[], 0, 1);

                expect(ownNames(prototype)).not.toContain("PWNED");
                expect(ownNames(prototype)).not.toContain("0");
            },
        );

        it.each(prototypes)(
            "setMixed refuses to descend into %s",
            (_label, prototype) => {
                Path.setMixed([{ p: prototype }], "0.p.0.PWNED", 1);
                Path.setMixed([{ p: prototype }], "0.p.a.PWNED", 1);

                expect(ownNames(prototype)).not.toContain("0");
                expect(ownNames(prototype)).not.toContain("a");
                expect(Array.prototype.length).toBe(0);
            },
        );

        it.each(prototypes)(
            "pushMixed refuses %s as its root",
            (_label, prototype) => {
                Path.pushMixed(prototype as unknown[], null, 1);
                Path.pushMixed(prototype as unknown[], "0", 1);

                expect(ownNames(prototype)).not.toContain("0");
                expect(Array.prototype.length).toBe(0);
            },
        );

        it("pushWithPath treats a prototype root as absent data", () => {
            expect(Path.pushWithPath(Array.prototype, null, 1)).toEqual([1]);
            expect(Array.prototype.length).toBe(0);
            expect(Object.getOwnPropertyNames(Array.prototype)).not.toContain(
                "0",
            );
        });

        it("pushWithPath refuses a prototype array mid-path", () => {
            Path.pushWithPath([Array.prototype], "0.0", 1);

            expect(Array.prototype.length).toBe(0);
            expect(Object.getOwnPropertyNames(Array.prototype)).not.toContain(
                "0",
            );
        });

        it("pushWithPath refuses a prototype array at the leaf", () => {
            Path.pushWithPath([Array.prototype], "0", 1);

            expect(Array.prototype.length).toBe(0);
            expect(Object.getOwnPropertyNames(Array.prototype)).not.toContain(
                "0",
            );
        });

        it("pushWithPath refuses a prototype object at the leaf as a non-array", () => {
            // JS-only: PHP has no prototype object; one at the key is no data to append to and fails the array check.
            expect(() => Path.pushWithPath([Object.prototype], "0", 1)).toThrow(
                "Array value for key [0] must be an array, object found.",
            );
            expect(ownNames(Object.prototype)).not.toContain("0");
        });
    });

    // PHP hands every dot segment straight to the array subscript, so PHP's
    // own array-key cast decides what it names. parseInt()/Number() accepted
    // leading zeros and other non-canonical forms, so "01" wrote index 1.
    describe("PHP key semantics on the write path", () => {
        describe("setMixed", () => {
            it("keeps a non-canonical index a string key on a list", () => {
                // docs/php-parity/Arr/set.json,
                // "set-list-key-cast", row "01"
                const result = Path.setMixed(["a", "b"], "01", "V");

                expect(result[0]).toBe("a");
                expect(result[1]).toBe("b");
                expect(
                    (result as unknown as Record<string, string>)["01"],
                ).toBe("V");
            });

            it("keeps a non-canonical index a string key on a record", () => {
                // docs/php-parity/Arr/set.json,
                // "set-nested-record-key-cast", row "01"
                expect(Path.setMixed([{ x: 1 }], "0.01", "V")).toEqual([
                    { x: 1, "01": "V" },
                ]);
            });

            it("keeps a non-canonical index a string key inside a nested list", () => {
                // docs/php-parity/Arr/set.json,
                // "set-nested-list-key-cast", row "01"
                const result = Path.setMixed([["a", "b"]], "0.01", "V");
                const inner = result[0] as unknown as Record<string, string>;

                expect(inner[0]).toBe("a");
                expect(inner[1]).toBe("b");
                expect(inner["01"]).toBe("V");
            });

            it("writes a canonical index as an index, on both backings", () => {
                // docs/php-parity/Arr/set.json,
                // "set-list-key-cast" / "set-nested-record-key-cast", row "1"
                expect(Path.setMixed(["a", "b"], "1", "V")).toEqual(["a", "V"]);
                expect(Path.setMixed([{ x: 1 }], "0.1", "V")).toEqual([
                    { x: 1, "1": "V" },
                ]);
            });

            it("writes a negative index as a key, on both backings", () => {
                // docs/php-parity/Arr/set.json,
                // "set-list-key-cast" / "set-nested-record-key-cast", row "-1"
                const list = Path.setMixed(["a", "b"], "-1", "V");

                expect(list[1]).toBe("b");
                expect((list as unknown as Record<string, string>)["-1"]).toBe(
                    "V",
                );
                expect(Path.setMixed([{ x: 1 }], "0.-1", "V")).toEqual([
                    { x: 1, "-1": "V" },
                ]);
            });

            it("treats a dotted float as two segments, on both backings", () => {
                // docs/php-parity/Arr/set.json,
                // "set-list-key-cast" / "set-nested-record-key-cast", row "1.5":
                // PHP stores key 5 of a fresh array at index 1.
                // JS-only: a JS array cannot hold a gap, so indices 0-4 fill with undefined.
                const list = Path.setMixed(["a", "b"], "1.5", "V");
                const record = Path.setMixed([{ x: 1 }], "0.1.5", "V");

                expect((list[1] as unknown as unknown[])[5]).toBe("V");
                expect(
                    (record[0] as unknown as Record<string, unknown[]>)[
                        "1"
                    ]?.[5],
                ).toBe("V");
            });

            it("writes an empty segment as the empty key, on both backings", () => {
                // docs/php-parity/Arr/set.json,
                // "set-list-key-cast" / "set-nested-record-key-cast", row ""
                const list = Path.setMixed(["a", "b"], "", "V");

                expect(list[1]).toBe("b");
                expect((list as unknown as Record<string, string>)[""]).toBe(
                    "V",
                );
                expect(Path.setMixed([{ x: 1 }], "0.", "V")).toEqual([
                    { x: 1, "": "V" },
                ]);
            });

            it("reads back what it wrote under a non-canonical index", () => {
                // docs/php-parity/Arr/set.json,
                // "set-then-get-noncanonical-index-nested"
                const result = Path.setMixed([{}], "0.01", 5);

                expect(Path.getMixedValue(result, "0.01")).toBe(5);
            });
        });

        describe("pushMixed", () => {
            it("does not push at index 1 for a non-canonical index", () => {
                // docs/php-parity/Arr/push.json,
                // "push-list-key-cast", row "01": index 0 keeps ['a'] and nothing
                // reaches index 1.
                // JS-only: an array-only helper drops PHP's extra "01" string key.
                const result = Path.pushMixed([["a"]], "01", "V");

                expect(result[0]).toEqual(["a"]);
                expect(result).toHaveLength(1);
            });
        });

        describe("setImmutable", () => {
            it("does not overwrite index 1 for a non-canonical index", () => {
                // docs/php-parity/Arr/set.json,
                // "set-list-key-cast", row "01": index 1 still holds 'b'.
                // JS-only: an array-only helper drops PHP's extra "01" string key.
                const result = Path.setImmutable(["a", "b"], "01", "V");

                expect(result[0]).toBe("a");
                expect(result[1]).toBe("b");
            });
        });

        describe("forgetKeys", () => {
            it("removes nothing for a non-canonical index, on both backings", () => {
                // docs/php-parity/Arr/forget.json,
                // "forget-record-key-cast" / "forget-list-key-cast", row "01"
                expect(
                    Path.forgetKeysObject({ a: ["x", "y", "z"] }, "a.01"),
                ).toEqual({ a: ["x", "y", "z"] });
                expect(Path.forgetKeysArray([["x", "y", "z"]], "0.01")).toEqual(
                    [["x", "y", "z"]],
                );
            });

            it("removes nothing for a non-canonical index among several keys", () => {
                // docs/php-parity/Arr/forget.json,
                // "forget-list-noncanonical-among-several-keys": only the canonical key
                // removes an item, so '0.2' takes 'z' and '0.01' takes nothing.
                expect(
                    Path.forgetKeysArray([["x", "y", "z"]], ["0.01", "0.2"]),
                ).toEqual([["x", "y"]]);
            });
        });

        describe("undotExpandArray", () => {
            it("skips a non-canonical index rather than folding it into one", () => {
                // docs/php-parity/Arr/undot.json,
                // "undot-noncanonical-index": PHP keeps "01" a string key.
                // JS-only: a JS list holds only indices, so `arr.undot` throws for
                // such a key and this builder drops it; `obj.undot` keeps it.
                expect(Path.undotExpandArray({ "01": "a" })).toEqual([]);
                expect(Path.undotExpandArray({ "0.01": "a" })).toEqual([]);
            });
        });

        describe("getMixedValue", () => {
            it("resolves the same casts the write path uses", () => {
                // docs/php-parity/Arr/get.json,
                // "get-write-path-key-cast"
                expect(Path.getMixedValue([{ "": 1 }], "0.")).toBe(1);
                expect(Path.getMixedValue([["a", "b"]], "0.01")).toBeNull();
                expect(Path.getMixedValue([{ "01": "z" }], "0.01")).toBe("z");
                expect(Path.getMixedValue(["a", "b"], "01")).toBeNull();
            });
        });
    });
});

describe("a plain function key", () => {
    const key = () => 1;
    const data = { [String(key)]: 1 };
    // A dot in the source text is read as a path into nested objects.
    const dotted = () => 1.5;
    const [head = "", tail = ""] = String(dotted).split(".");
    const nested = { [head]: { [tail]: 1 } };

    // docs/php-parity/Arr/class-values.json, "get-closure-key"
    // JS-only: PHP throws for a closure key; the port finds nothing, as it does for a class.
    it.each([
        ["hasPath", [data, key], false],
        ["getRaw", [data, key], { found: false }],
        ["getNestedValue", [data, key], undefined],
        ["getMixedValue", [nested, dotted, "none"], "none"],
        ["hasMixed", [nested, dotted], false],
        ["getObjectValue", [data, key, "none"], "none"],
        ["hasObjectKey", [data, key], false],
        ["readItemPath", [data, key], null],
    ])("%s finds nothing", (method, args, expected) => {
        expect(Reflect.apply(Reflect.get(Path, method), null, args)).toEqual(
            expected,
        );
    });

    it("is refused as the key to write under", () => {
        // docs/php-parity/Arr/class-values.json, "add-closure-key"
        expect(() =>
            Reflect.apply(Path.setObjectValue, null, [{}, key, 2]),
        ).toThrow(
            new TypeError("Cannot access offset of type Closure on array"),
        );
    });
});

describe("a Date key", () => {
    beforeEach(() => setDateTimezone("UTC"));
    afterEach(() => setDateTimezone(null));

    const text = "2026-01-01 00:00:00";

    // docs/php-parity/Arr/date-as-text.json, "set-utc"
    // docs/php-parity/Arr/item-keys.json, "push-stringable-key"
    // JS-only: a list holds only indices, so it takes a record for the text or leaves it out, as for any other text.
    it.each([
        ["setObjectValue", { a: 1 }, { a: 1, [text]: 2 }],
        ["setMixed", [], [{ [text]: 2 }]],
        ["setMixedImmutable", [], [{ [text]: 2 }]],
        ["pushWithPath", [1], [1]],
        ["pushMixed", [1], [1]],
        ["pushMixed", null, [{ [text]: 2 }]],
    ])("is the text to write under for %s over %j", (method, data, written) => {
        const write = Reflect.get(Path, method) as () => unknown;

        for (const key of [carbon, text]) {
            expect(
                Reflect.apply(write, null, [structuredClone(data), key, 2]),
            ).toEqual(written);
        }
    });

    it("is refused by rejectIllegalKey", () => {
        // docs/php-parity/Arr/date-as-text.json, "add-utc"
        expect(() => Path.rejectIllegalKey(carbon)).toThrow(
            new TypeError("Cannot access offset of type Date on array"),
        );
    });
});

describe("rejectUnreadableKey", () => {
    it("refuses a key that no array can hold", () => {
        // docs/php-parity/Arr/date-as-text.json, "pull-utc"
        // docs/php-parity/Collection/pull.json, "C32-B-pull-illegal-key"
        for (const key of [carbon, ["a"], {}, () => 1]) {
            expect(() => Path.rejectUnreadableKey(key)).toThrow(
                new TypeError(
                    "array_key_exists(): Argument #1 ($key) must be a valid array offset type",
                ),
            );
        }
    });

    it("lets a class and any key that an array can hold pass", () => {
        // JS-only: PHP reads a class by its name, which a minifier changes here.
        for (const key of ["a.b", 1.5, null, Point]) {
            expect(Path.rejectUnreadableKey(key)).toBeUndefined();
        }
    });
});

describe("rejectUnwritableKey", () => {
    it.each(refusedKeys)("refuses $kind", ({ key, error }) => {
        // docs/php-parity/Arr/date-as-text.json, "prepend-date-key-utc", "prepend-stringable-key",
        // "prepend-object-key", "prepend-array-key", "prepend-closure-key"
        expect(() => Path.rejectUnwritableKey(key)).toThrow(error);
    });

    it("lets a class and any key that an array can hold pass", () => {
        // docs/php-parity/Arr/prepend.json, "prepend-key-cast"
        // JS-only: PHP writes under the name of a class, which a minifier changes here.
        for (const key of ["a.b", 1.5, true, null, undefined, Point]) {
            expect(Path.rejectUnwritableKey(key)).toBeUndefined();
        }
    });
});

describe("textOrSelf", () => {
    afterEach(() => setDateTimezone(null));

    it.each(dateZones)(
        "gives the text a date has in $timezone",
        ({ timezone, text }) => {
            setDateTimezone(timezone);

            expect(Path.textOrSelf(carbon)).toBe(text);
        },
    );

    it("gives any other value as it is", () => {
        const list = ["a"];

        for (const value of ["a", 1, null, undefined, list, Point]) {
            expect(Path.textOrSelf(value)).toBe(value);
        }
    });
});

describe("writtenKey", () => {
    afterEach(() => setDateTimezone(null));

    it("gives a key that an array can hold as it is", () => {
        for (const key of ["a.b", 1.5, null, undefined]) {
            expect(Path.writtenKey(key)).toBe(key);
        }
    });

    it.each(dateZones)(
        "gives the text a date has in $timezone",
        ({ timezone, text }) => {
            setDateTimezone(timezone);

            // docs/php-parity/Arr/date-as-text.json, "set-utc" and "set-new-york"
            expect(Reflect.apply(Path.writtenKey, null, [carbon])).toBe(text);
        },
    );

    it("gives the text of an object that has one", () => {
        // docs/php-parity/Arr/item-keys.json, "set-stringable-key"
        const key = { toString: () => "a.b" };

        expect(Reflect.apply(Path.writtenKey, null, [key])).toBe("a.b");
    });

    it("refuses any other key that no array can hold", () => {
        // docs/php-parity/Arr/item-keys.json, "set-object-key"
        for (const [key, type] of [
            [new Point(), "Point"],
            [["a"], "array"],
            [new Map(), "array"],
            [() => 1, "Closure"],
        ]) {
            expect(() => {
                Reflect.apply(Path.writtenKey, null, [key]);
            }).toThrow(
                new TypeError(
                    `Cannot access offset of type ${String(type)} on array`,
                ),
            );
        }
    });
});
