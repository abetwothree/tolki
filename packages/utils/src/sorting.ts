import { phpIntCast } from "./cast.js";
import { isBoolean, isNumber } from "./guards.js";

/**
 * Read a comparator's answers as PHP's `usort()`, `uasort()` and `uksort()` read them, for `Array.prototype.sort`.
 *
 * A number is cast to an int, so a fraction below 1 ties. A bool is deprecated in PHP 8 but still sorts: `true` is 1,
 * and `false` asks again with the operands swapped, where `true` is -1.
 *
 * @param compare - A comparator of two items, answering a number or a bool
 * @returns A comparator answering -1, 0 or 1
 *
 * @example
 * [3, 1, 2].sort(phpSortComparator((a, b) => a > b)); -> [1, 2, 3]
 * [3, 1, 2].sort(phpSortComparator((a, b) => (a - b) / 10)); -> [3, 1, 2]
 */
/* @__NO_SIDE_EFFECTS__ */
export function phpSortComparator<TValue>(
    compare: (a: TValue, b: TValue) => unknown,
): (a: TValue, b: TValue) => number {
    return (a, b) => {
        const answer = compare(a, b);

        if (answer === false) {
            return -comparatorSign(compare(b, a));
        }

        return comparatorSign(answer);
    };
}

/**
 * The sign of a comparator's answer once PHP casts it to an int.
 *
 * @param answer - The comparator's answer
 * @returns 1 for true, the sign of the int PHP casts a number to (1e19's is -1, as its low 64 bits are), else 0
 */
function comparatorSign(answer: unknown): number {
    if (isBoolean(answer)) {
        return answer ? 1 : 0;
    }

    return isNumber(answer) ? Math.sign(phpIntCast(answer)) : 0;
}
