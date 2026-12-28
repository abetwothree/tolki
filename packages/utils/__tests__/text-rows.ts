/**
 * The rows for `diff()` and `intersect()` of objects with a text, which arr, obj and collection answer alike. This file
 * matches neither Vitest include pattern, so it is never collected as a test.
 */

import { objectText } from "@tolki/utils";

import { transcript } from "./transcript.js";

/** An object with a __toString() of PHP. */
export class Text {
    /** @param text - What the object gives as its text */
    constructor(private readonly text: string) {}

    toString(): string {
        return this.text;
    }
}

/** An object that shows nothing of what it holds but its text, as one with a private property and a __toString(). */
export class Hidden {
    readonly #text: string;

    constructor(text: string) {
        this.#text = text;
    }

    toString(): string {
        return this.#text;
    }
}

/** An object whose __toString() throws, as `Gh201Mute` of the probes. */
export class Mute {
    toString(): string {
        throw new Error("no text");
    }
}

/** An object that counts how often its text is read, and gives the number as the text. */
export class Reads {
    #count = 0;

    toString(): string {
        return `${++this.#count}-`;
    }
}

/** Objects with a toString() that cannot give a text, each made anew by a call. */
export const mutes: [kind: string, make: () => object][] = [
    ["an object whose toString() throws", () => new Mute()],
    // A private field is no property, so the proxy has none to read, as one of Vue's.
    ["a proxy of a private text", () => new Proxy(new Hidden("a"), {})],
];

const recorded = transcript("Collection/loose-equality");
const epoch = new Date(0);

const methods = ["diff", "diffAssoc", "intersect", "intersectAssoc"];

// docs/php-parity/Collection/loose-equality.json, each row under its label
const pairs: [label: string, left: unknown, right: unknown][] = [
    ["diff-dates-same-second", epoch, new Date(0)],
    ["diff-dates-other-milliseconds", epoch, new Date(500)],
    ["diff-dates-later-second", epoch, new Date(5000)],
    ["diff-date-and-its-text", epoch, objectText(epoch)],
    ["diff-two-text-objects", new Text("1e1"), new Text("1e1")],
    ["diff-text-objects-of-equal-numbers", new Text("1e1"), new Text("10")],
];

/** Two values, and how many items diff(), diffAssoc(), intersect() and intersectAssoc() keep of the first of them. */
export const textRows = pairs.map(([label, left, right]) => {
    const row = recorded.get(label) as Record<string, number[]>;
    const kept = methods.map((method) => row[`${method}([$b])`]?.length);

    return { label, left, right, kept };
});
