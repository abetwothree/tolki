import { value } from "./cast.js";
import { isFunction, isPhpFalsy } from "./guards.js";
import { phpDebugType } from "./reflect.js";

/**
 * Apply the callback if the given "value" is (or resolves to) truthy.
 *
 * @param target - The instance using the trait, handed to the condition and the callbacks
 * @param condition - The value to evaluate, or a closure that returns it
 * @param callback - The callback to run if the value is truthy
 * @param defaultCallback - The callback to run if the value is falsy
 * @returns What the callback it runs returns, or the target when that is null or undefined or none runs
 * @throws Error `Value of type <type> is not callable` when the callback it would call is not a function
 *
 * @example
 *
 * conditionableWhen("subject", true, () => "ran", null); -> "ran"
 * conditionableWhen("subject", "0", () => "ran", null); -> "subject"
 */
/* @__NO_SIDE_EFFECTS__ */
export function conditionableWhen(
    target: unknown,
    condition: unknown,
    callback: unknown,
    defaultCallback: unknown,
): unknown {
    return applyConditionable(
        target,
        condition,
        callback,
        defaultCallback,
        false,
    );
}

/**
 * Apply the callback if the given "value" is (or resolves to) falsy.
 *
 * @param target - The instance using the trait, handed to the condition and the callbacks
 * @param condition - The value to evaluate, or a closure that returns it
 * @param callback - The callback to run if the value is falsy
 * @param defaultCallback - The callback to run if the value is truthy
 * @returns What the callback it runs returns, or the target when that is null or undefined or none runs
 * @throws Error `Value of type <type> is not callable` when the callback it would call is not a function
 *
 * @example
 *
 * conditionableUnless("subject", false, () => "ran", null); -> "ran"
 * conditionableUnless("subject", true, () => "ran", null); -> "subject"
 */
/* @__NO_SIDE_EFFECTS__ */
export function conditionableUnless(
    target: unknown,
    condition: unknown,
    callback: unknown,
    defaultCallback: unknown,
): unknown {
    return applyConditionable(
        target,
        condition,
        callback,
        defaultCallback,
        true,
    );
}

/**
 * Run the branch of the `Conditionable` trait that the resolved condition picks.
 *
 * @param target - The instance using the trait
 * @param condition - The value to evaluate, or a closure that returns it
 * @param callback - The callback of the method's own branch
 * @param defaultCallback - The callback of the other branch, run only when it is PHP-truthy
 * @param runsOnFalsy - Whether a falsy value picks the method's own branch, as in unless()
 * @returns What the picked callback returns, or the target
 * @throws Error when the picked callback is not a function
 */
function applyConditionable(
    target: unknown,
    condition: unknown,
    callback: unknown,
    defaultCallback: unknown,
    runsOnFalsy: boolean,
): unknown {
    const resolved = value(condition, target);

    if (isPhpFalsy(resolved) === runsOnFalsy) {
        return callBranch(callback, target, resolved);
    }

    if (!isPhpFalsy(defaultCallback)) {
        return callBranch(defaultCallback, target, resolved);
    }

    return target;
}

/**
 * Call a branch's callback as PHP's `$callback($this, $value) ?? $this` does.
 *
 * @param callback - The value to call
 * @param target - The instance using the trait
 * @param resolved - The resolved condition
 * @returns What the callback returns, or the target when that is null or undefined
 * @throws Error `Value of type <type> is not callable` when the callback is not a function, as PHP's does
 */
function callBranch(
    callback: unknown,
    target: unknown,
    resolved: unknown,
): unknown {
    if (!isFunction(callback)) {
        throw new Error(
            `Value of type ${phpDebugType(callback)} is not callable`,
        );
    }

    return callback(target, resolved) ?? target;
}
