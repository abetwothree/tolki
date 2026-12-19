import type { TapProxy } from "@tolki/types";

/**
 * Create a proxy that forwards each method call to the target and returns the target.
 *
 * @param target - The object being tapped
 * @returns A proxy whose method calls return the target; any other key reads as undefined
 *
 * @example
 * higherOrderTapProxy(counter).increment(); -> counter
 */
/* @__NO_SIDE_EFFECTS__ */
export function higherOrderTapProxy<T extends object>(target: T): TapProxy<T> {
    // The real target is the receiver, so a method that reads a `#private` field still works.
    return new Proxy({} as TapProxy<T>, {
        has(_proxy, key) {
            return typeof Reflect.get(target, key) === "function";
        },
        get(_proxy, key) {
            const method: unknown = Reflect.get(target, key);

            if (typeof method !== "function") {
                return undefined;
            }

            return (...args: unknown[]): T => {
                Reflect.apply(method, target, args);

                return target;
            };
        },
    });
}
