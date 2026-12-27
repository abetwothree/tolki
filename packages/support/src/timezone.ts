import { chosenTimezone, dateTimezone, setDateTimezone } from "@tolki/utils";

/**
 * Set the time zone that dates are written in, or go back to the user's own with null.
 *
 * Every request of a server shares the zone, so use `withTimezone()` for a zone of one request.
 *
 * @sideEffects state sets the time zone that every package writes dates in
 *
 * @param timezone - A name such as "UTC", "America/New_York" or "+02:00", or null.
 * @returns void
 * @throws Error `Unknown or bad timezone (Nope)` for a zone that the runtime does not know, and keeps the one set.
 *
 * @example
 * useTimezone("UTC");
 * useTimezone(null);
 *
 * @see https://tolki.abe.dev/support/helpers-list.html#usetimezone
 */
export function useTimezone(timezone: string | null): void {
    setDateTimezone(timezone);
}

/**
 * Run the callback with another time zone, and put the one before it back.
 *
 * The zone is put back when the callback returns, so an async callback keeps it only up to its first `await`.
 *
 * @sideEffects callback runs the caller callback around a temporary time zone swap
 *
 * @param timezone - The zone for the callback, or null for the user's own.
 * @param callback - The callback to execute.
 * @returns The result of the callback.
 * @throws Error `Unknown or bad timezone (Nope)` for a name that the runtime does not know, before the callback runs.
 *
 * @example
 * withTimezone("UTC", () => Arr.join([new Date(0)], ", ")); -> "1970-01-01 00:00:00"
 *
 * @see https://tolki.abe.dev/support/helpers-list.html#withtimezone
 */
export function withTimezone<TReturn>(
    timezone: string | null,
    callback: () => TReturn,
): TReturn {
    const previousTimezone = chosenTimezone();

    useTimezone(timezone);

    try {
        return callback();
    } finally {
        useTimezone(previousTimezone);
    }
}

/**
 * The time zone that dates are written in.
 *
 * @returns The zone that is set, else the user's own.
 *
 * @example
 * defaultTimezone(); -> "Europe/Madrid"
 *
 * @see https://tolki.abe.dev/support/helpers-list.html#defaulttimezone
 */
/* @__NO_SIDE_EFFECTS__ */
export function defaultTimezone(): string {
    return dateTimezone();
}
