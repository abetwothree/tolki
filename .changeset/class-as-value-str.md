---
"@tolki/str": minor
---

`Stringable`'s `when()`, `unless()` and `when*()` methods follow Laravel's rules for the condition, the callbacks and the result.

- **Breaking:** a missing or `null` callback throws `Value of type null is not callable` when it would run, instead of returning the string. Pass a callback, such as `(string) => string`.
- **Breaking:** the result is typed by what the callbacks return, so a callback that returns a number gives `Stringable | number`. Return a `Stringable` from the callback, or check the result before you chain on it.
- **Breaking:** the callback that runs for a false condition is typed with the `null` or `undefined` the condition can be. Handle that value in the callback.
- **Breaking:** a callback typed as `ConditionableClosure` makes the result `unknown`. Type the callback by what it returns instead.
- `"0"`, `[]` and `{}` are false as conditions and `NaN` is true, as in PHP.
- New `whenDoesntStartWith()` runs its callback when the string doesn't start with the given text.
