---
"@tolki/str": minor
---

`Stringable`'s `when()`, `unless()` and `when*()` methods follow Laravel's rules for the condition, the callbacks and the result.

- **Breaking:** `null` as the first callback throws `Value of type null is not callable` when that callback would run, instead of returning the string. Pass `(string) => string` to get the string back; the default callback can still be `null`.
- **Breaking:** `when()` and `unless()` require the first callback, and TypeScript rejects `undefined` there. Where it can be `undefined`, call the method only when you have a callback.
- **Breaking:** conditions follow PHP: `"0"`, `[]`, `{}` and an empty `Map` or `Set` are false, and `NaN` is true. To keep the old result, pass a boolean, such as `when(Boolean(value), callback)`, or `when((string) => Boolean(value(string)), callback)` if the value is a function; the callback then receives that boolean.
- **Breaking:** the result is typed by what the callbacks return, so a callback that returns a number gives `Stringable | number`. Return a `Stringable` from the callback, or check the result before you chain on it.
- **Breaking:** a `when*()` callback's value is typed as a `boolean`. In `when()` and `unless()`, the callback that runs for a false condition gets `null` in its value's type when the condition can be `null`. Handle that `null`, and add it to explicit type arguments, such as `when<string | null, Stringable>(value, callback)`.
- **Breaking:** a callback typed as `ConditionableClosure` makes the result `unknown`. Use `ConditionableClosure<Stringable>` for one that returns a `Stringable`, or `ConditionableClosure<Stringable, Stringable, ConditionableValue | null>` if it runs for a false condition that can be `null`.
- **Breaking:** a subclass that overrides one of these methods with its old signature no longer compiles. Copy the new signature from `Stringable`.
- New `whenDoesntStartWith()` runs its callback when the string doesn't start with the given text.
