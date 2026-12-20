declare const blankBrand: unique symbol;
declare const filledBrand: unique symbol;

// A declaration file exports every top-level name unless it holds an `export {}`; the brands stay private.
export {};

type PhpValue =
    | string
    | number
    | boolean
    | bigint
    | symbol
    | object
    | null
    | undefined;

// TypeScript turns `unknown` into `{}` once a check removes `null` and `undefined`; `{}` spreads like `unknown`.
type Spread<T> = unknown extends T
    ? PhpValue
    : [string | number | boolean | bigint | symbol] extends [T]
      ? [object] extends [T]
          ? Exclude<PhpValue, null | undefined> | Extract<T, null | undefined>
          : T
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

/** The function members of a property type `V`, which the proxy of `tap(value)` can call. */
type TapMethod<V> = Extract<V, (...args: never[]) => unknown>;

// A mapped type cannot keep an overloaded method's other overloads or a generic method's type parameters.
/** What `tap(value)` returns: each method of `T` with its parameters, returning `T`; no other keys. */
export type TapProxy<T> = {
    [K in keyof T as [TapMethod<T[K]>] extends [never] ? never : K]:
        | (TapMethod<T[K]> extends (...args: infer A) => unknown
              ? (...args: A) => T
              : never)
        // A member that is not a function reads as undefined on the proxy.
        | ([T[K]] extends [TapMethod<T[K]>] ? never : undefined);
};

/**
 * What a default resolves to at run time: a function member becomes its result, a direct `undefined` becomes `null`.
 */
export type ResolvedDefault<T> = T extends (...args: never[]) => infer R
    ? R
    : T extends undefined
      ? null
      : T;

/** The values PHP reads as falsy that a TypeScript literal type can name. */
export type PhpFalsy = null | undefined | false | 0 | 0n | "" | "0";

// Intersecting with U keeps a branded primitive (`number & { currency }`); an impossible literal becomes `never`.
type PhpFalsyMember<U> = U extends PhpFalsy
    ? U
    : U extends string
      ? string extends U
          ? "" | "0"
          : ("" | "0") & U
      : U extends number
        ? number extends U
            ? 0
            : 0 & U
        : U extends bigint
          ? bigint extends U
              ? 0n
              : 0n & U
          : U extends boolean
            ? false & U
            : U;

/**
 * What `throwIf(value)` proves once it returns: PHP-falsy strings, numbers, bigints and booleans narrow to their
 * falsy literals, `null`, `undefined`, arrays and objects stay.
 */
export type PhpFalsyNarrow<T> = PhpFalsyMember<Spread<T>>;

/** What `throwUnless(value)` proves once it returns: every member PHP reads as falsy is gone. */
export type PhpTruthyNarrow<T> = Exclude<Spread<T>, PhpFalsy>;

/** A class that builds an `Error` from parameters `P`, such as `Error` or a subclass; the default accepts any arity. */
export type ErrorClass<P extends unknown[] = never[]> = new (
    ...parameters: P
) => Error;

/**
 * What `throwIf` and `throwUnless` throw: an error, a message, an error class, or a function that answers one.
 * `P` types the parameters the class or the function receives; the default accepts a class or function of any arity.
 */
export type ThrowIfException<P extends unknown[] = never[]> =
    | Error
    | string
    | ErrorClass<P>
    | ((...parameters: P) => Error | string | ErrorClass<P>);

/**
 * The class-or-function half of `ThrowIfException`, which a wrapper can forward to `throwIf` and `throwUnless` with
 * its parameters `P`. A message or an `Error` takes no parameters, so it is left out of this type.
 */
export type ThrowIfFactory<P extends unknown[] = never[]> =
    | ErrorClass<P>
    | ((...parameters: P) => Error | string | ErrorClass<NoInfer<P>>);

/** An object that renders itself as HTML, which `e()` returns without escaping. */
export interface Htmlable {
    toHtml(): string | null;
}

/** An object that resolves to the value `e()` escapes. */
export interface DeferringDisplayableValue {
    resolveDisplayableValue(): unknown;
}
