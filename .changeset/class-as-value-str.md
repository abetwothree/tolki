---
"@tolki/str": minor
---

`Stringable`'s `when()`, `unless()` and `when*()` methods follow Laravel's rules for the condition, the callbacks and the result.

- **Breaking:** a `null` callback throws `Value of type null is not callable` when it would run, instead of returning the string. `when()` and `unless()` also require the callback argument now, and `null` is still allowed there. Pass a callback, such as `(string) => string`.
- **Breaking:** conditions follow PHP: `"0"`, `[]`, `{}` and an empty `Map` or `Set` are false, and `NaN` is true. To keep the old result, pass a boolean, such as `when(Boolean(value), callback)`; the callback then receives that boolean.
- **Breaking:** the result is typed by what the callbacks return, so a callback that returns a number gives `Stringable | number`. Return a `Stringable` from the callback, or check the result before you chain on it.
- **Breaking:** the callback that runs for a false condition is typed with the `null` or `undefined` the condition can be. Handle that value in the callback.
- **Breaking:** a callback typed as `ConditionableClosure` makes the result `unknown`, and its `value` is a `boolean`. Use `ConditionableClosure<Stringable>` for a callback that returns a `Stringable`. For a `when()` or `unless()` condition that isn't a boolean, type the callback's parameters instead.
- New `whenDoesntStartWith()` runs its callback when the string doesn't start with the given text.
