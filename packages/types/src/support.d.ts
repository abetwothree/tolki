declare const blankBrand: unique symbol;
declare const filledBrand: unique symbol;

/** Marks a value that `blank()` accepted. */
export type Blank = { readonly [blankBrand]?: never };

/** Marks a value that `filled()` accepted. */
export type Filled = { readonly [filledBrand]?: never };

/**
 * What `blank(value)` proves about a value: `null` and `undefined` stay, a number, boolean or bigint can never be blank.
 */
export type BlankNarrow<T> =
    | Extract<T, null | undefined>
    | (Exclude<T, number | boolean | bigint | null | undefined> & Blank);

/**
 * What `filled(value)` proves about a value: a number, boolean or bigint stays whole, `null`, `undefined` and `""` go.
 */
export type FilledNarrow<T> =
    | Extract<T, number | boolean | bigint>
    | (Exclude<T, number | boolean | bigint | null | undefined | ""> & Filled);
