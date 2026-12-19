declare const blankBrand: unique symbol;
declare const filledBrand: unique symbol;

// A declaration file exports every top-level name unless it holds an `export {}`; the brands stay private.
export {};

type Spread<T> = unknown extends T
    ? string | number | boolean | bigint | symbol | object | null | undefined
    : T;

/** Marks a value that `blank()` accepted. */
export type Blank = { readonly [blankBrand]?: never };

/** Marks a value that `filled()` accepted. */
export type Filled = { readonly [filledBrand]?: never };

/**
 * What `blank(value)` proves: `null` and `undefined` stay, a number, boolean or bigint is never blank.
 */
export type BlankNarrow<T> =
    | Extract<Spread<T>, null | undefined>
    | (Exclude<Spread<T>, number | boolean | bigint | null | undefined> &
          Blank);

/**
 * What `filled(value)` proves: a number, boolean or bigint stays whole, `null`, `undefined` and `""` go.
 */
export type FilledNarrow<T> =
    | Extract<Spread<T>, number | boolean | bigint>
    | (Exclude<Spread<T>, number | boolean | bigint | null | undefined | ""> &
          Filled);

// A mapped type cannot keep an overloaded method's other overloads or a generic method's type parameters.
/** What `tap(value)` returns: each method of `T` with its parameters, returning `T`; no other keys. */
export type TapProxy<T> = {
    [K in keyof T as T[K] extends (...args: never[]) => unknown
        ? K
        : never]: T[K] extends (...args: infer A) => unknown
        ? (...args: A) => T
        : never;
};

/** An omitted or `undefined` default reads as PHP's `null`: `undefined` in `T` becomes `null`. */
export type NullIfUndefined<T> =
    | Exclude<T, undefined>
    | (undefined extends T ? null : never);
