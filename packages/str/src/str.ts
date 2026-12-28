import type { StringSubject, StringSubjectResult } from "@tolki/types";
import {
    castToText,
    hasOwnToString,
    isArray,
    isClassConstructor,
    isIterable,
    isMap,
    isNumber,
    isObject,
    isPlainObject,
    isString,
    isUndefined,
    objectText,
    phpIntArgument,
    phpLtrim,
    phpRtrim,
    phpStringCast,
    phpTrim,
    toLower,
    useAsCallable,
} from "@tolki/utils";

import { title, upper } from "./convertcase/index.js";
import { randomInt, randomString } from "./random/index.js";
import { substr } from "./replacer/index.js";
import { textOrSelf } from "./text/index.js";
import { ltrim, rtrim, trim } from "./trimmer/index.js";
import { createUlidsNormally } from "./ulid/index.js";
import { createUuidsNormally } from "./uuid/index.js";
import { strimWidth, strWidth } from "./width/index.js";

/**
 * The cache of snake-cased words.
 */
const snakeCache = /* @__PURE__ */ new Map<string, string>();

/**
 * The cache of camel-cased words.
 */
const camelCache = /* @__PURE__ */ new Map<string, string>();

/**
 * The cache of studly-cased words.
 */
const studlyCache = /* @__PURE__ */ new Map<string, string>();

/**
 * The callback that should be used to generate random strings.
 */
let randomStringFactory: ((length: number) => string) | null = null;

/**
 * Return the remainder of a string after the first occurrence of a given value.
 *
 * @param subject - The string to search in
 * @param search - The value to search for
 * @returns The portion of the string after the first occurrence of the search value
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#after
 */
/* @__NO_SIDE_EFFECTS__ */
export function after(subject: string, search: string | number): string {
    if (search === "") {
        return subject;
    }

    const needle = String(textOrSelf(search));
    const index = subject.indexOf(needle);

    if (index === -1) {
        return subject;
    }

    return subject.slice(index + needle.length);
}

/**
 * Return the remainder of a string after the last occurrence of a given value.
 *
 * @param subject - The string to search in
 * @param search - The value to search for
 * @returns The portion of the string after the last occurrence of the search value
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#afterLast
 */
/* @__NO_SIDE_EFFECTS__ */
export function afterLast(subject: string, search: string | number): string {
    if (search === "") {
        return subject;
    }

    const needle = String(textOrSelf(search));
    const position = subject.lastIndexOf(needle);

    if (position === -1) {
        return subject;
    }

    return subject.slice(position + needle.length);
}

/**
 * Get the portion of a string before the first occurrence of a given value.
 *
 * @param subject - The string to search in
 * @param search - The value to search for
 * @returns The portion of the string before the first occurrence of the search value
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#before
 */
/* @__NO_SIDE_EFFECTS__ */
export function before(subject: string, search: string | number): string {
    if (search === "") {
        return subject;
    }

    const result = subject.indexOf(String(textOrSelf(search)));

    return result === -1 ? subject : subject.slice(0, result);
}

/**
 * Get the portion of a string before the last occurrence of a given value.
 *
 * @param subject - The string to search in
 * @param search - The value to search for
 * @returns The portion of the string before the last occurrence of the search value
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#beforelast
 */
/* @__NO_SIDE_EFFECTS__ */
export function beforeLast(subject: string, search: string | number): string {
    if (search === "") {
        return subject;
    }

    const pos = subject.lastIndexOf(String(textOrSelf(search)));

    if (pos === -1) {
        return subject;
    }

    return subject.slice(0, pos);
}

/**
 * Get the portion of a string between two given values.
 *
 * @param subject - The string to search in
 * @param from - The starting value
 * @param to - The ending value
 * @returns The portion of the string between the two given values
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#between
 */
/* @__NO_SIDE_EFFECTS__ */
export function between(
    subject: string,
    from: string | number,
    to: string | number,
): string {
    if (from === "" || to === "") {
        return subject;
    }

    return beforeLast(after(subject, from), to);
}

/**
 * Get the smallest possible portion of a string between two given values.
 *
 * @param subject - The string to search in
 * @param from - The starting value
 * @param to - The ending value
 * @returns The smallest portion of the string between the two given values
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#betweenfirst
 */
/* @__NO_SIDE_EFFECTS__ */
export function betweenFirst(
    subject: string,
    from: string | number,
    to: string | number,
): string {
    if (from === "" || to === "") {
        return subject;
    }

    return before(after(subject, from), to);
}

/**
 * Convert a value to camel case.
 *
 * @param value - The string to convert
 * @returns The camel-cased string
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#camel
 */
/* @__NO_SIDE_EFFECTS__ */
export function camel(value: string): string {
    value = textOrSelf(value);

    if (camelCache.has(value)) {
        return camelCache.get(value)!;
    }

    const result = lcfirst(studly(value));

    camelCache.set(value, result);

    return result;
}

/**
 * Get the character at the specified index.
 *
 * @param subject - The string to get the character from
 * @param index - The index of the character to get
 * @returns The character at the specified index, or false if the index is out of bounds
 * @throws TypeError for a NaN index, as PHP's mb_substr() does
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#charat
 */
/* @__NO_SIDE_EFFECTS__ */
export function charAt(subject: string, index: number): string | false {
    const characters = Array.from(subject);
    const count = characters.length;

    if (index < 0 ? index < -count : index > count - 1) {
        return false;
    }

    // Laravel checks the bounds on the index as given; only mb_substr() converts it to an int.
    const at = phpIntArgument(
        index,
        "mb_substr(): Argument #2 ($start) must be of type int, float given",
    );

    return characters[at < 0 ? at + count : at] as string;
}

/**
 * Remove the given string(s) if it exists at the start of the haystack.
 *
 * @param subject - The string to chop from
 * @param needle - The string or strings to remove
 * @returns The string with the given string(s) removed from the start
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#chopstart
 */
/* @__NO_SIDE_EFFECTS__ */
export function chopStart(subject: string, needle: string | string[]): string {
    for (const item of isArray(needle) ? needle : [needle]) {
        const n = textOrSelf(item);

        if (n !== "" && subject.startsWith(n)) {
            // Use spread operator to properly handle multibyte characters
            const chars = [...subject];
            const needleChars = [...n];
            return chars.slice(needleChars.length).join("");
        }
    }

    return subject;
}

/**
 * Remove the given string(s) if it exists at the end of the haystack.
 *
 * @param subject - The string to chop from
 * @param needle - The string or strings to remove
 * @returns The string with the given string(s) removed from the end
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#chopend
 */
/* @__NO_SIDE_EFFECTS__ */
export function chopEnd(subject: string, needle: string | string[]): string {
    for (const item of isArray(needle) ? needle : [needle]) {
        const n = textOrSelf(item);

        if (n !== "" && subject.endsWith(n)) {
            // Use spread operator to properly handle multibyte characters
            const chars = [...subject];
            const needleChars = [...n];
            return chars.slice(0, -needleChars.length).join("");
        }
    }

    return subject;
}

/**
 * Determine if a given string contains a given substring.
 *
 * @param haystack - The string to search in
 * @param needles - The substring or substrings to search for
 * @param ignoreCase - Whether to ignore case when searching
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#contains
 */
/* @__NO_SIDE_EFFECTS__ */
export function contains(
    haystack: string,
    needles: string | Iterable<string>,
    ignoreCase = false,
): boolean {
    if (ignoreCase) {
        haystack = haystack.toLowerCase();
    }

    needles = textOrSelf(needles);

    let needlesArray: string[];
    if (typeof needles === "string") {
        needlesArray = [needles];
    } else {
        needlesArray = Array.from(needles);
    }

    for (let needle of needlesArray) {
        needle = textOrSelf(needle);

        if (ignoreCase) {
            needle = needle.toLowerCase();
        }

        if (needle !== "" && haystack.includes(needle)) {
            return true;
        }
    }

    return false;
}

/**
 * Extracts an excerpt from text that matches the first instance of a phrase.
 *
 * @param text - The text to extract the excerpt from
 * @param phrase - The phrase to search for
 * @param options - Additional options for excerpt extraction
 * @returns The extracted excerpt, or null if the phrase is not found
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#excerpt
 */
/* @__NO_SIDE_EFFECTS__ */
export function excerpt(
    text: string | null,
    phrase: string | null = "",
    options: { radius?: number; omission?: string } = {},
): string | null {
    const { radius = 100, omission = "..." } = options;

    const subject = String(textOrSelf(text) ?? "");
    const phraseStr = textOrSelf(phrase) ?? "";

    // Build a unicode & case-insensitive regex matching first occurrence of the phrase
    const pattern = new RegExp(`^(.*?)(${escapeRegExp(phraseStr)})(.*)$`, "iu");
    const matches = pattern.exec(subject);

    if (!matches) {
        return null;
    }

    // Extract captured groups — each group uses .* / .*? so they always
    // produce a string, but TypeScript types RegExpExecArray indices as
    // string | undefined, so we narrow with String() which also satisfies
    // the branch-coverage tool (unlike ?? or destructuring defaults).
    const beforePhrase = String(matches[1]);
    const matchedPhrase = String(matches[2]);
    const afterPhrase = String(matches[3]);

    // Left segment before phrase
    const rawStart = phpLtrim(beforePhrase);
    const startLen = Array.from(rawStart).length;
    const startSlice = substr(rawStart, Math.max(startLen - radius, 0), radius);
    let startOut = ltrim(startSlice);
    if (startOut !== rawStart) {
        startOut = textOrSelf(omission) + startOut;
    }

    // Right segment after phrase
    const rawEnd = phpRtrim(afterPhrase);
    const endSlice = substr(rawEnd, 0, radius);
    let endOut = rtrim(endSlice);
    if (endOut !== rawEnd) {
        endOut = endOut + textOrSelf(omission);
    }

    // Middle phrase (may be empty string when phrase is empty)
    const middle = matchedPhrase;

    return startOut + middle + endOut;
}

/**
 * Determine if a given string contains all array values.
 *
 * @param haystack - The string to search in
 * @param needles - The substrings to search for
 * @param ignoreCase - Whether to ignore case when searching
 * @returns True if all substrings are found, false otherwise
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#containsall
 */
/* @__NO_SIDE_EFFECTS__ */
export function containsAll(
    haystack: string,
    needles: Iterable<string>,
    ignoreCase = false,
): boolean {
    let any = false;

    for (const needle of needles) {
        any = true;

        if (!contains(haystack, needle, ignoreCase)) {
            return false;
        }
    }

    return any;
}

/**
 * Determine if a given string doesn't contain a given substring.
 *
 * @param haystack - The string to search in
 * @param needles - The substring or substrings to search for
 * @param ignoreCase - Whether to ignore case when searching
 * @returns True if the substring is not found, false otherwise
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#doesntcontain
 */
/* @__NO_SIDE_EFFECTS__ */
export function doesntContain(
    haystack: string,
    needles: string | Iterable<string>,
    ignoreCase = false,
): boolean {
    return !contains(haystack, needles, ignoreCase);
}

/**
 * Replace consecutive instances of a given character with a single character in the given string.
 *
 * @param value - The string to process
 * @param character - The character or characters to deduplicate
 * @returns The string with consecutive instances of the character(s) replaced by a single instance
 * @throws SyntaxError for an empty character
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#deduplicate
 */
/* @__NO_SIDE_EFFECTS__ */
export function deduplicate(value: string, character: string | string[] = " ") {
    const characters = isArray(character) ? character : [character];

    return characters.reduce((carry, item) => {
        const char = textOrSelf(item);

        return carry.replace(new RegExp(`${escapeRegExp(char)}+`, "gu"), () => {
            return char;
        });
    }, value);
}

/**
 * Determine if a given string ends with a given substring.
 *
 * @param haystack - The string to search in
 * @param needles - The substring or substrings to search for
 * @returns True if the string ends with any of the substrings, false otherwise
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#endswith
 */
/* @__NO_SIDE_EFFECTS__ */
export function endsWith(
    haystack: string | number | null,
    needles: string | number | Iterable<string>,
): boolean {
    if (haystack === null) {
        return false;
    }

    haystack = String(textOrSelf(haystack));

    if (!isArray(needles)) {
        needles = [String(textOrSelf(needles))];
    } else {
        needles = Array.from(needles) as string[];
    }

    for (const item of needles) {
        const needle = textOrSelf(item);

        if (needle !== "" && haystack.endsWith(needle)) {
            return true;
        }
    }

    return false;
}

/**
 * Determine if a given string doesn't end with a given substring.
 *
 * @param haystack - The string to search in
 * @param needles - The substring or substrings to search for
 * @returns True if the string does not end with any of the substrings, false otherwise
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#doesntendwith
 */
/* @__NO_SIDE_EFFECTS__ */
export function doesntEndWith(
    haystack: string | number | null,
    needles: string | number | Iterable<string>,
): boolean {
    return !endsWith(haystack, needles);
}

/**
 * Cap a string with a single instance of a given value.
 *
 * @param value - The string to cap
 * @param cap - The string to cap with
 * @returns The capped string
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#finish
 */
/* @__NO_SIDE_EFFECTS__ */
export function finish(value: string, cap: string): string {
    // Cast as PHP does: an untyped caller's number or Stringable has no length for the scan below to step by.
    const subject = phpStringCast(value);
    const ending = phpStringCast(cap);

    // Every string ends with "", so an empty cap would never leave the loop below.
    if (ending === "") {
        return subject;
    }

    // Reads back from the end: (?:cap)+$ retries at every cap in the string, so a long run of caps is quadratic.
    let end = subject.length;

    while (subject.endsWith(ending, end)) {
        end -= ending.length;
    }

    return `${subject.slice(0, end)}${ending}`;
}

/**
 * Wrap the string with the given strings.
 *
 * @param value - The string to wrap
 * @param before - The string to prepend
 * @param after - The string to append (if null, use the 'before' string)
 * @returns The wrapped string
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#wrap
 */
/* @__NO_SIDE_EFFECTS__ */
export function wrap(
    value: string,
    before: string,
    after: string | null = null,
): string {
    return textOrSelf(before) + textOrSelf(value) + textOrSelf(after ?? before);
}

/**
 * Unwrap the string with the given strings.
 *
 * @param value - The string to unwrap
 * @param before - The string to remove from the start
 * @param after - The string to remove from the end (if null, use the 'before' string)
 * @returns The unwrapped string
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#unwrap
 */
/* @__NO_SIDE_EFFECTS__ */
export function unwrap(
    value: string,
    before: string,
    after: string | null = null,
): string {
    if (startsWith(value, before)) {
        value = substr(textOrSelf(value), length(textOrSelf(before)));
    }

    if (endsWith(value, (after ??= before))) {
        value = substr(textOrSelf(value), 0, -length(textOrSelf(after)));
    }

    return value;
}

/**
 * Determine if a given string matches a given pattern.
 *
 * @param pattern - The pattern or patterns to match against
 * @param value - The string or number to check
 * @param ignoreCase - Whether to ignore case when matching
 * @return True if the string matches the pattern, false otherwise
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#is
 */
/* @__NO_SIDE_EFFECTS__ */
export function is(
    pattern: string | Iterable<string>,
    value: string | number,
    ignoreCase: boolean = false,
): boolean {
    value = String(textOrSelf(value));
    pattern = textOrSelf(pattern);

    let patterns: string[];
    if (typeof pattern === "string") {
        patterns = [pattern];
    } else {
        patterns = Array.from(pattern);
    }

    for (let pattern of patterns) {
        pattern = String(textOrSelf(pattern));

        // If the given value is an exact match we can of course return true right
        // from the beginning. Otherwise, we will translate asterisks and do an
        // actual pattern match against the two strings to see if they match.
        if (pattern === value) {
            return true;
        }

        if (ignoreCase && toLower(pattern) === toLower(value)) {
            return true;
        }

        // Escape regex special characters in the pattern
        pattern = pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

        // Asterisks are translated into zero-or-more regular expression wildcards
        // to make it convenient to check if the strings starts with the given
        // pattern such as "library/*", making any string check convenient.
        pattern = pattern.replace(/\\\*/g, ".*");

        const regexFlags = ignoreCase ? "iu" : "u";
        // Use JavaScript end-of-string anchor ($) instead of PHP's \z
        const regex = new RegExp(`^${pattern}$`, regexFlags);
        if (regex.test(value)) {
            return true;
        }
    }

    return false;
}

/**
 * Determine if a given string is 7 bit ASCII.
 *
 * @param value - The string to check
 * @returns True if the string is ASCII, false otherwise
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#isascii
 */
/* @__NO_SIDE_EFFECTS__ */
export function isAscii(value: string): boolean {
    for (let i = 0; i < value.length; i++) {
        if (value.charCodeAt(i) > 0x7f) {
            return false;
        }
    }

    return true;
}

/**
 * Determine if a given value is valid JSON.
 *
 * @param value - The value to check if it's JSON
 * @returns True if the value is valid JSON, false otherwise
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#isjson
 */
/* @__NO_SIDE_EFFECTS__ */
export function isJson(value: unknown): boolean {
    if (!isString(value)) {
        return false;
    }

    try {
        JSON.parse(value as string);
    } catch {
        return false;
    }

    return true;
}

/**
 * Determine if a given value is a valid URL.
 *
 * @param value - The value to check if it's URL
 * @param protocols - An optional array of allowed protocols (e.g., ['http', 'https'])
 * @return True if the value is a valid URL, false otherwise
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#isurl
 */
/* @__NO_SIDE_EFFECTS__ */
export function isUrl(
    value: string | unknown,
    protocols: string[] = [],
): boolean {
    if (!isString(value)) {
        return false;
    }

    const protocolList =
        protocols.length === 0
            ? "aaa|aaas|about|acap|acct|acd|acr|adiumxtra|adt|afp|afs|aim|amss|android|appdata|apt|ark|attachment|aw|barion|beshare|bitcoin|bitcoincash|blob|bolo|browserext|calculator|callto|cap|cast|casts|chrome|chrome-extension|cid|coap|coap+tcp|coap+ws|coaps|coaps+tcp|coaps+ws|com-eventbrite-attendee|content|conti|crid|cvs|dab|data|dav|diaspora|dict|did|dis|dlna-playcontainer|dlna-playsingle|dns|dntp|dpp|drm|drop|dtn|dvb|ed2k|elsi|example|facetime|fax|feed|feedready|file|filesystem|finger|first-run-pen-experience|fish|fm|ftp|fuchsia-pkg|geo|gg|git|gizmoproject|go|gopher|graph|gtalk|h323|ham|hcap|hcp|http|https|hxxp|hxxps|hydrazone|iax|icap|icon|im|imap|info|iotdisco|ipn|ipp|ipps|irc|irc6|ircs|iris|iris.beep|iris.lwz|iris.xpc|iris.xpcs|isostore|itms|jabber|jar|jms|keyparc|lastfm|ldap|ldaps|leaptofrogans|lorawan|lvlt|magnet|mailserver|mailto|maps|market|message|mid|mms|modem|mongodb|moz|ms-access|ms-browser-extension|ms-calculator|ms-drive-to|ms-enrollment|ms-excel|ms-eyecontrolspeech|ms-gamebarservices|ms-gamingoverlay|ms-getoffice|ms-help|ms-infopath|ms-inputapp|ms-lockscreencomponent-config|ms-media-stream-id|ms-mixedrealitycapture|ms-mobileplans|ms-officeapp|ms-people|ms-project|ms-powerpoint|ms-publisher|ms-restoretabcompanion|ms-screenclip|ms-screensketch|ms-search|ms-search-repair|ms-secondary-screen-controller|ms-secondary-screen-setup|ms-settings|ms-settings-airplanemode|ms-settings-bluetooth|ms-settings-camera|ms-settings-cellular|ms-settings-cloudstorage|ms-settings-connectabledevices|ms-settings-displays-topology|ms-settings-emailandaccounts|ms-settings-language|ms-settings-location|ms-settings-lock|ms-settings-nfctransactions|ms-settings-notifications|ms-settings-power|ms-settings-privacy|ms-settings-proximity|ms-settings-screenrotation|ms-settings-wifi|ms-settings-workplace|ms-spd|ms-sttoverlay|ms-transit-to|ms-useractivityset|ms-virtualtouchpad|ms-visio|ms-walk-to|ms-whiteboard|ms-whiteboard-cmd|ms-word|msnim|msrp|msrps|mss|mtqp|mumble|mupdate|mvn|news|nfs|ni|nih|nntp|notes|ocf|oid|onenote|onenote-cmd|opaquelocktoken|openpgp4fpr|pack|palm|paparazzi|payto|pkcs11|platform|pop|pres|prospero|proxy|pwid|psyc|pttp|qb|query|redis|rediss|reload|res|resource|rmi|rsync|rtmfp|rtmp|rtsp|rtsps|rtspu|s3|secondlife|service|session|sftp|sgn|shttp|sieve|simpleledger|sip|sips|skype|smb|sms|smtp|snews|snmp|soap.beep|soap.beeps|soldat|spiffe|spotify|ssh|steam|stun|stuns|submit|svn|tag|teamspeak|tel|teliaeid|telnet|tftp|tg|things|thismessage|tip|tn3270|tool|ts3server|turn|turns|tv|udp|unreal|urn|ut2004|v-event|vemmi|ventrilo|videotex|vnc|view-source|wais|webcal|wpid|ws|wss|wtai|wyciwyg|xcon|xcon-userid|xfire|xmlrpc.beep|xmlrpc.beeps|xmpp|xri|ymsgr|z39.50|z39.50r|z39.50s"
            : protocols.join("|");

    // Build a JS-compatible regex (simplified IPv6 part for maintainability).
    const escapedProtocols = protocolList
        .split("|")
        .map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
        .join("|");

    // Quick validation using URL parser for typical schemes (http/https etc.)
    try {
        const u = new URL(value);
        const scheme = u.protocol.replace(":", "");
        const host = u.hostname;
        // Reject dot-only hosts and URLs with empty authority (e.g. http:///path)
        const afterScheme = value.slice(value.indexOf("://") + 3);
        const hasEmptyAuthority = afterScheme.startsWith("/");
        const validHost =
            host.length > 0 && !/^\.+$/.test(host) && !hasEmptyAuthority;
        const validFileUrl = scheme === "file" && hasEmptyAuthority;
        if (
            escapedProtocols.split("|").includes(scheme) &&
            (validHost || validFileUrl)
        ) {
            return true;
        }
    } catch {
        /* ignore and fall back to regex */
    }

    /*
     * This pattern is derived from Symfony\Component\Validator\Constraints\UrlValidator (5.0.7).
     *
     * (c) Fabien Potencier <fabien@symfony.com> http://symfony.com
     */
    const regexSource = [
        "^(",
        escapedProtocols,
        "):\\/\\/",
        "(?:((?:[_.\\p{L}\\p{N}-]|%[0-9A-Fa-f]{2})+:)?((?:[_.\\p{L}\\p{N}-]|%[0-9A-Fa-f]{2})+)@)?",
        "(",
        "(?:(?:[\\p{L}\\p{N}\\p{S}\\p{M}_-]+\\.)+(?:xn--[a-z0-9-]+|[\\p{L}\\p{N}\\p{M}]+)|[a-z0-9_-]+)\\.?",
        "|",
        "(?:\\d{1,3}\\.){3}\\d{1,3}",
        "|",
        "\\[(?:[0-9A-Fa-f:.]+)\\]",
        ")",
        "(?::[0-9]+)?",
        '(?:/(?:[\\p{L}\\p{N}\\-._~!$&"()*,;=:@]|%[0-9A-Fa-f]{2})*)*',
        '(?:\\?(?:[\\p{L}\\p{N}\\-._~!$&"()*,;=:@/?\\[\\]]|%[0-9A-Fa-f]{2})*)?',
        '(?:#(?:[\\p{L}\\p{N}\\-._~!$&"()*,;=:@/?]|%[0-9A-Fa-f]{2})*)?',
        "$",
    ].join("");

    return new RegExp(regexSource, "iu").test(value);
}

/**
 * Convert a string to kebab case.
 *
 * @param value - The string to convert
 * @returns The kebab-cased string
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#kebab
 */
/* @__NO_SIDE_EFFECTS__ */
export function kebab(value: string): string {
    return snake(value, "-");
}

/**
 * Return the length of the given string.
 *
 * @param value - The string to measure
 * @returns The number of Unicode code points in the string
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#length
 */
/* @__NO_SIDE_EFFECTS__ */
export function length(value: string): number {
    let count = 0;

    for (const _ of value) {
        count++;
    }

    return count;
}

/**
 * Limit the number of characters in a string.
 *
 * @param value - The string to limit
 * @param limit - The maximum display width, where an emoji or a Chinese, Japanese or Korean character counts as two
 * @param end - The string to append if the value is truncated
 * @param preserveWords - Whether to preserve whole words when truncating
 * @returns The limited string
 * @throws Error for a negative limit past the string's full width, as PHP's mb_strimwidth() throws its ValueError
 * @throws TypeError for a NaN limit, as PHP's mb_strimwidth() does
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#limit
 */
/* @__NO_SIDE_EFFECTS__ */
export function limit(
    value: string,
    limit: number = 100,
    end: string = "...",
    preserveWords: boolean = false,
): string {
    if (strWidth(value) <= limit) {
        return value;
    }

    end = textOrSelf(end);

    if (!preserveWords) {
        return phpRtrim(strimWidth(value, limit)) + end;
    }

    value = phpTrim(stripTags(value).replace(/[\n\r]+/g, " "));

    const trimmed = phpRtrim(strimWidth(value, limit));

    // PHP's pattern has no /u flag, so its \s is ASCII whitespace only.
    // A cut with none has no word to cut back to, and the pattern below would retry from every character.
    if (substr(value, limit, 1) === " " || !/[ \t\n\v\f\r]/.test(trimmed)) {
        return trimmed + end;
    }

    return trimmed.replace(/(.*)[ \t\n\v\f\r].*/, "$1") + end;
}

/**
 * Convert the given string to lower-case.
 *
 * @param value - The string to convert
 * @returns The lower-cased string
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#lower
 */
/* @__NO_SIDE_EFFECTS__ */
export function lower(value: string): string {
    return toLower(value);
}

/**
 * Limit the number of words in a string.
 *
 * @param value - The string to limit
 * @param words - The maximum number of words
 * @param end - The string to append if the value is truncated
 * @returns The limited string
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#words
 */
/* @__NO_SIDE_EFFECTS__ */
export function words(
    value: string,
    words: number = 100,
    end: string = "...",
): string {
    if (words <= 0) {
        return value;
    }

    // JavaScript RegExp lacks possessive quantifiers; approximate the original PCRE pattern
    // If the requested word count is zero or negative, keep current test suite semantics (return original string)
    const safeWords = words; // safeWords >= 1 here
    const regex = new RegExp(`^\\s*(?:\\S+\\s*){1,${safeWords}}`, "u");
    const matches = value.match(regex);

    if (!matches || length(value) === length(matches[0])) {
        return value;
    }

    return phpRtrim(matches[0]) + textOrSelf(end);
}

/**
 * Masks a portion of a string with a repeated character.
 *
 * @param value - The string to mask
 * @param character - The character to use for masking
 * @param index - The starting index to begin masking (can be negative)
 * @param length - The number of characters to mask (if null, mask to the end of the string)
 * @returns The masked string
 * @throws TypeError for a NaN or infinite index or length, as PHP's mb_substr() does
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#mask
 */
/* @__NO_SIDE_EFFECTS__ */
export function mask(
    value: string,
    character: string,
    index: number,
    length: number | null = null,
): string {
    if (character === "") {
        return value;
    }

    const segment = substr(value, index, length);

    if (segment === "") {
        return value;
    }

    const strlen = Array.from(value).length;
    let startIndex = index;

    if (index < 0) {
        startIndex = index < -strlen ? 0 : strlen + index;
    }

    const start = substr(value, 0, startIndex);
    const segmentLen = Array.from(segment).length;
    const end = substr(value, startIndex + segmentLen);

    return start + substr(textOrSelf(character), 0, 1).repeat(segmentLen) + end;
}

/**
 * Get the string matching the given pattern.
 *
 * @param pattern - The regex pattern to match
 * @param subject - The string to search within
 * @returns The matched string or an empty string if no match
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#match
 */
/* @__NO_SIDE_EFFECTS__ */
export function match(pattern: string, subject: string): string {
    // Emulate Laravel's Str::match behavior:
    // - Accept PCRE-style patterns delimited with slashes (e.g. /foo (.*)/i)
    // - Return the first captured group if it exists; otherwise the full match
    // - Return empty string when there is no match or pattern invalid
    pattern = textOrSelf(pattern);

    let flags = "u"; // always use unicode like Laravel's 'u' modifier
    let source = pattern;

    if (pattern.length >= 2 && pattern[0] === "/") {
        // Find the final unescaped delimiter '/'
        let lastSlash = -1;
        for (let i = pattern.length - 1; i > 0; i--) {
            if (pattern[i] === "/") {
                // Count preceding backslashes to decide if this slash is escaped
                let backslashes = 0;
                for (let j = i - 1; j >= 0 && pattern[j] === "\\"; j--) {
                    backslashes++;
                }
                if (backslashes % 2 === 0) {
                    // even => not escaped
                    lastSlash = i;
                    break;
                }
            }
        }

        if (lastSlash > 0) {
            source = pattern.slice(1, lastSlash);
            const providedFlags = pattern.slice(lastSlash + 1);
            if (providedFlags) {
                // Allow only JS-supported safe flags (excluding 'g' since we only need first match)
                for (const f of providedFlags) {
                    if (/[imsuy]/.test(f) && !flags.includes(f)) {
                        flags += f;
                    }
                }
            }
        }
    }

    try {
        const regex = new RegExp(source, flags);
        const matches = regex.exec(textOrSelf(subject));
        if (!matches) {
            return "";
        }
        return matches[1] !== undefined ? matches[1] : matches[0];
    } catch {
        return ""; // On invalid pattern, stay silent and return empty string like Laravel's graceful failure intent
    }
}

/**
 * Determine if a given string matches a given pattern.
 *
 * @param pattern - The pattern or patterns to match against
 * @param value - The string to check
 * @return True if the string matches the pattern, false otherwise
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#ismatch
 */
/* @__NO_SIDE_EFFECTS__ */
export function isMatch(
    pattern: string | Iterable<string>,
    value: string,
): boolean {
    value = String(textOrSelf(value));
    pattern = textOrSelf(pattern);

    const patterns: string[] =
        typeof pattern === "string" ? [pattern] : Array.from(pattern);

    for (const item of patterns) {
        const p = textOrSelf(item);

        if (typeof p !== "string" || p === "") continue;

        let flags = "u";
        let source = p;

        if (p.length >= 2 && p[0] === "/") {
            // Find last unescaped '/'
            let lastSlash = -1;
            for (let i = p.length - 1; i > 0; i--) {
                if (p[i] === "/") {
                    let backslashes = 0;
                    for (let j = i - 1; j >= 0 && p[j] === "\\"; j--) {
                        backslashes++;
                    }
                    if (backslashes % 2 === 0) {
                        // not escaped
                        lastSlash = i;
                        break;
                    }
                }
            }
            if (lastSlash > 0) {
                source = p.slice(1, lastSlash);
                const providedFlags = p.slice(lastSlash + 1);
                if (providedFlags) {
                    for (const f of providedFlags) {
                        if (/[imsuy]/.test(f) && !flags.includes(f)) {
                            flags += f;
                        }
                    }
                }
            }
        }

        try {
            const regex = new RegExp(source, flags);
            if (regex.test(value)) {
                return true;
            }
        } catch {
            // ignore invalid regex pattern
        }
    }

    return false;
}

/**
 * Get the string(s) matching the given pattern.
 *
 * @param pattern - The regex pattern to match
 * @param subject - The string to search within
 * @returns An array of all matched strings
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#matchall
 */
/* @__NO_SIDE_EFFECTS__ */
export function matchAll(pattern: string, subject: string): string[] {
    pattern = textOrSelf(pattern);
    subject = textOrSelf(subject);

    let flags = "u"; // always unicode
    let source = pattern;

    if (pattern.length >= 2 && pattern[0] === "/") {
        // Find last unescaped slash delimiter
        let lastSlash = -1;
        for (let i = pattern.length - 1; i > 0; i--) {
            if (pattern[i] === "/") {
                let backslashes = 0;
                for (let j = i - 1; j >= 0 && pattern[j] === "\\"; j--) {
                    backslashes++;
                }
                if (backslashes % 2 === 0) {
                    lastSlash = i;
                    break;
                }
            }
        }
        if (lastSlash > 0) {
            source = pattern.slice(1, lastSlash);
            const providedFlags = pattern.slice(lastSlash + 1);
            if (providedFlags) {
                for (const f of providedFlags) {
                    if (/[gimsuy]/.test(f) && !flags.includes(f)) {
                        flags += f;
                    }
                }
            }
        }
    }

    // We need global iteration, so ensure 'g'
    if (!flags.includes("g")) {
        flags += "g";
    }

    let results: string[] = [];
    try {
        const regex = new RegExp(source, flags);
        let match: RegExpExecArray | null;
        while ((match = regex.exec(subject)) !== null) {
            results.push(match[1] !== undefined ? match[1] : match[0]);
            // Safety: avoid infinite loops on zero-width matches
            if (match[0] === "") {
                regex.lastIndex++;
            }
        }
    } catch {
        results = [];
    }

    return results;
}

/**
 * Remove all non-numeric characters from a string.
 *
 * @param value - The string or array of strings to process
 * @returns The numeric-only string or array of strings
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#numbers
 */
export function numbers(value: string): string;
export function numbers(value: string[]): string[];
export function numbers(value: string | string[]): string | string[];
/* @__NO_SIDE_EFFECTS__ */
export function numbers(value: string | string[]): string | string[] {
    if (isArray(value)) {
        return value.map((item) => item.replace(/\D/g, ""));
    }

    return value.replace(/\D/g, "");
}

/**
 * Pad both sides of a string with another string to a certain length.
 *
 * @param value - The string to pad
 * @param length - The desired total length after padding
 * @param pad - The string to use for padding
 * @returns The padded string
 * @throws Error for an empty pad string when the value needs padding, as PHP's mb_str_pad() throws its ValueError
 * @throws TypeError for a NaN or infinite length, as PHP's mb_str_pad() does
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#padboth
 */
/* @__NO_SIDE_EFFECTS__ */
export function padBoth(
    value: string,
    length: number,
    pad: string = " ",
): string {
    pad = textOrSelf(pad);

    const total = paddingNeeded(value, length, pad);
    const left = Math.floor(total / 2);
    const right = total - left; // right gets the extra char when odd (Laravel / PHP str_pad behavior)

    return makePad(pad, left) + value + makePad(pad, right);
}

/**
 * Pad the left side of a string with another string to a certain length.
 *
 * @param value - The string to pad
 * @param length - The desired total length after padding
 * @param pad - The string to use for padding
 * @returns The padded string
 * @throws Error for an empty pad string when the value needs padding, as PHP's mb_str_pad() throws its ValueError
 * @throws TypeError for a NaN or infinite length, as PHP's mb_str_pad() does
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#padleft
 */
/* @__NO_SIDE_EFFECTS__ */
export function padLeft(
    value: string,
    length: number,
    pad: string = " ",
): string {
    pad = textOrSelf(pad);

    return makePad(pad, paddingNeeded(value, length, pad)) + value;
}

/**
 * Pad the right side of a string with another string to a certain length.
 *
 * @param value - The string to pad
 * @param length - The desired total length after padding
 * @param pad - The string to use for padding
 * @returns The padded string
 * @throws Error for an empty pad string when the value needs padding, as PHP's mb_str_pad() throws its ValueError
 * @throws TypeError for a NaN or infinite length, as PHP's mb_str_pad() does
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#padright
 */
/* @__NO_SIDE_EFFECTS__ */
export function padRight(
    value: string,
    length: number,
    pad: string = " ",
): string {
    pad = textOrSelf(pad);

    return value + makePad(pad, paddingNeeded(value, length, pad));
}

/**
 * Count the pad characters mb_str_pad() adds to reach a length.
 *
 * @param value - The string to pad
 * @param targetLength - The desired total length, read as PHP reads its int parameter
 * @param pad - The string to pad with
 * @returns How many pad characters are needed, or 0 when the value is already long enough
 * @throws TypeError for a NaN or infinite length, and Error for an empty pad string when padding is needed
 */
function paddingNeeded(
    value: string,
    targetLength: number,
    pad: string,
): number {
    const needed =
        phpIntArgument(
            targetLength,
            "mb_str_pad(): Argument #2 ($length) must be of type int, float given",
        ) - length(value);

    // PHP checks the length before the pad string, so an empty pad only throws when padding is needed.
    if (needed <= 0) {
        return 0;
    }

    if (pad === "") {
        throw new Error(
            "mb_str_pad(): Argument #3 ($pad_string) must not be empty",
        );
    }

    return needed;
}

/**
 * Create a padding string.
 *
 * @param padStr - The string to use for padding
 * @param needed - The total length of padding needed
 * @returns The generated padding string
 *
 * @example
 *
 * makePad(" ", 5); -> "     "
 * makePad("-", 5); -> "-----"
 * makePad("❤", 5); -> "❤❤❤❤❤"
 */
/* @__NO_SIDE_EFFECTS__ */
export function makePad(padStr: string, needed: number): string {
    if (needed <= 0) {
        return "";
    }

    const chars = Array.from(padStr);

    if (chars.length === 0) {
        return "";
    }

    const repeatTimes = Math.ceil(needed / chars.length);

    return Array.from(padStr.repeat(repeatTimes)).slice(0, needed).join("");
}

/**
 * Generate a random, secure password.
 *
 * Takes one character from each enabled set while the length allows, then fills the rest from every enabled set.
 *
 * @param length The desired length of the password (default: 32)
 * @param letters Whether to include letters (default: true)
 * @param numbers Whether to include numbers (default: true)
 * @param symbols Whether to include symbols (default: true)
 * @param spaces Whether to include spaces (default: false)
 * @returns The generated password string
 * @throws Error if every character set is turned off.
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#password
 */
/* @__NO_SIDE_EFFECTS__ */
export function password(
    length: number = 32,
    letters: boolean = true,
    numbers: boolean = true,
    symbols: boolean = true,
    spaces: boolean = false,
): string {
    // Build character classes based on flags
    const lettersSet = letters
        ? [
              "a",
              "b",
              "c",
              "d",
              "e",
              "f",
              "g",
              "h",
              "i",
              "j",
              "k",
              "l",
              "m",
              "n",
              "o",
              "p",
              "q",
              "r",
              "s",
              "t",
              "u",
              "v",
              "w",
              "x",
              "y",
              "z",
              "A",
              "B",
              "C",
              "D",
              "E",
              "F",
              "G",
              "H",
              "I",
              "J",
              "K",
              "L",
              "M",
              "N",
              "O",
              "P",
              "Q",
              "R",
              "S",
              "T",
              "U",
              "V",
              "W",
              "X",
              "Y",
              "Z",
          ]
        : null;
    const numbersSet = numbers
        ? ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"]
        : null;
    const symbolsSet = symbols
        ? [
              "~",
              "!",
              "#",
              "$",
              "%",
              "^",
              "&",
              "*",
              "(",
              ")",
              "-",
              "_",
              ".",
              ",",
              "<",
              ">",
              "?",
              "/",
              "\\",
              "{",
              "}",
              "[",
              "]",
              "|",
              ":",
              ";",
          ]
        : null;
    const spacesSet = spaces ? [" "] : null;

    const enabledSets: string[][] = [
        lettersSet,
        numbersSet,
        symbolsSet,
        spacesSet,
    ].filter((s): s is string[] => isArray(s));

    if (enabledSets.length === 0) {
        throw new Error("At least one character pool must be enabled.");
    }

    const allCharacters = enabledSets.flat();

    // At most one character per pool, so a password shorter than the pool count keeps its length.
    const poolCharacters = shuffled(enabledSets)
        .slice(0, Math.max(0, length))
        .map((set) => set[randomInt(0, set.length - 1)]!);

    const fillCharacters = Array.from(
        { length: Math.max(0, length - poolCharacters.length) },
        () => allCharacters[randomInt(0, allCharacters.length - 1)]!,
    );

    return shuffled([...poolCharacters, ...fillCharacters]).join("");
}

/**
 * Shuffle a copy of the given items with the Fisher-Yates algorithm.
 *
 * @param items - The items to shuffle.
 * @returns A new array holding the same items in random order.
 */
function shuffled<TItem>(items: readonly TItem[]): TItem[] {
    const result = [...items];

    for (let i = result.length - 1; i > 0; i--) {
        const j = randomInt(0, i);

        [result[i], result[j]] = [result[j]!, result[i]!];
    }

    return result;
}

/**
 * Find the multi-byte safe position of the first occurrence of a given substring in a string.
 *
 * @param haystack - The string to search within
 * @param needle - The substring to search for
 * @param offset - The position to start searching from (can be negative)
 * @returns The position of the first occurrence or false if not found
 * @throws Error If the offset is outside the haystack, as mb_strpos() does
 * @throws TypeError If the offset is NaN or infinite, as mb_strpos() does
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#position
 */
/* @__NO_SIDE_EFFECTS__ */
export function position(
    haystack: string,
    needle: string,
    offset: number = 0,
): number | false {
    needle = textOrSelf(needle);

    const haystackPoints = Array.from(haystack);
    const needlePoints = Array.from(needle);

    const at = phpIntArgument(
        offset,
        "mb_strpos(): Argument #3 ($offset) must be of type int, float given",
    );
    const start = at >= 0 ? at : haystackPoints.length + at;
    if (start < 0 || start > haystackPoints.length) {
        throw new Error(
            "mb_strpos(): Argument #3 ($offset) must be contained in argument #1 ($haystack)",
        );
    }

    if (needle === "") {
        return start;
    }

    const lastStart = haystackPoints.length - needlePoints.length;
    for (let i = start; i <= lastStart; i++) {
        let match = true;
        for (let j = 0; j < needlePoints.length; j++) {
            if (haystackPoints[i + j] !== needlePoints[j]) {
                match = false;
                break;
            }
        }
        if (match) {
            return i;
        }
    }

    return false;
}

/**
 * Generate a more truly "random" alpha-numeric string.
 *
 * @param length - The desired length of the random string (default: 16)
 * @returns The generated random string
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#random
 */
/* @__NO_SIDE_EFFECTS__ */
export function random(length: number = 16): string {
    const factory = randomStringFactory ?? ((len: number) => randomString(len));

    return factory(length);
}

/**
 * Set the callable that will be used to generate random strings.
 *
 * @sideEffects state - sets `randomStringFactory`.
 *
 * @param factory - The factory function to generate random strings
 * @returns void
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#random
 */
export function createRandomStringsUsing(
    factory: ((length: number) => string) | null,
): void {
    randomStringFactory = factory;
}

/**
 * Set the sequence that will be used to generate random strings.
 *
 * @sideEffects state - sets `randomStringFactory`.
 *
 * @param sequence - An array of strings to use in sequence
 * @param whenMissing - An optional callable to generate strings when the sequence is exhausted
 * @returns void
 *
 * @example
 *
 * createRandomStringsUsingSequence(['a', 'b', 'c']);
 * createRandomStringsUsingSequence(['x', 'y', 'z'], (length) => "z".repeat(length));
 */
export function createRandomStringsUsingSequence(
    sequence: string[],
    whenMissing?: (length: number) => string,
): void {
    let next = 0;

    const missingHandler: (length: number) => string =
        whenMissing ??
        function (length: number) {
            const factoryCache = randomStringFactory;

            randomStringFactory = null;

            const randomString = random(length);

            randomStringFactory = factoryCache;

            next++;

            return randomString;
        };

    createRandomStringsUsing((length: number): string => {
        if (next < sequence.length) {
            return String(textOrSelf(sequence[next++]));
        }

        return missingHandler(length);
    });
}

/**
 * Indicate that random strings should be created normally and not using a custom factory.
 *
 * @sideEffects state - clears `randomStringFactory`.
 *
 * @returns void
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#random
 */
export function createRandomStringsNormally(): void {
    randomStringFactory = null;
}

/**
 * Repeat the given string.
 *
 * @param string - The string to repeat
 * @param times - The number of times to repeat the string
 * @returns The repeated string
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#repeat
 */
/* @__NO_SIDE_EFFECTS__ */
export function repeat(string: string, times: number): string {
    if (times <= 0) {
        return "";
    }

    return string.repeat(times);
}

/**
 * Replace a given value in the string sequentially with an array.
 *
 * @param search - The value to search for
 * @param replace - The array or record of replacements
 * @param subject - The string to perform replacements on
 * @returns The resulting string after replacements
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#replacearray
 */
/* @__NO_SIDE_EFFECTS__ */
export function replaceArray(
    search: string,
    replace: Record<string, string> | Iterable<string>,
    subject: string,
): string {
    let replacements: string[];
    if (typeof replace === "object" && !isArray(replace)) {
        replacements = Object.values(replace);
    } else {
        replacements = isArray(replace)
            ? ([...replace] as string[])
            : Array.from(replace);
    }

    search = textOrSelf(search);

    const segments = subject.split(search);

    if (segments.length === 1) {
        return subject;
    }

    let result = segments[0];

    for (let i = 1; i < segments.length; i++) {
        const next = replacements.length
            ? textOrSelf(replacements.shift()!)
            : search;
        result += next + segments[i];
    }

    return String(result);
}

/**
 * Convert the given value to a string or return the given fallback on failure.
 *
 * @param value - The value to convert
 * @param fallback - The fallback string to return on failure
 * @returns The converted string or the fallback
 *
 * @example
 *
 * toStringOr(123);
 */
/* @__NO_SIDE_EFFECTS__ */
export function toStringOr(value: unknown, fallback: string): string {
    try {
        const str = String(textOrSelf(value));
        if (str.length) {
            return str;
        }

        throw new Error("Failed to convert value to string");
    } catch {
        return fallback;
    }
}

/**
 * Replace the given value in the given string.
 *
 * When ignoring case, ASCII search terms only match ASCII case variants,
 * while non-ASCII search terms match case-insensitively across Unicode,
 * mirroring Laravel's behavior.
 *
 * @param search - The value or values to search for
 * @param replacement - The value or values to replace with
 * @param subject - The string, or the strings in a list, object, Map, collection or iterable
 * @param caseSensitive - Whether the search should be case-sensitive (default: true)
 * @returns The resulting string, or the strings in the subject's shape: a list for a list or iterable, an object for an
 * object, a Map for a Map, and what all() holds for a collection
 * @throws TypeError when the search term is a string but the replacement is a list, mirroring PHP's str_replace
 * @throws Error when an item of a list or of the subject is a function or an instance without a toString() of its own
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#replace
 */
/* @__NO_SIDE_EFFECTS__ */
export function replace<TSubject extends StringSubject<TSubject>>(
    search: string | Iterable<string>,
    replacement: string | Iterable<string>,
    subject: TSubject,
    caseSensitive = true,
): StringSubjectResult<TSubject> {
    search = textOrSelf(search);
    replacement = textOrSelf(replacement);

    if (isString(search) && !isString(replacement)) {
        throw new TypeError(
            "The replacement must be a string when the search term is a string.",
        );
    }

    const searches = isString(search)
        ? [search]
        : Array.from(search, (item) => castToText(item));
    // PHP reads no replacement past the last search text, so one there cannot throw.
    const replacements = isString(replacement)
        ? searches.map(() => replacement)
        : Array.from(replacement)
              .slice(0, searches.length)
              .map((item) => castToText(item));

    const apply = (input: string): string => {
        if (!caseSensitive) {
            return replaceWhileIgnoringCase(searches, replacements, input);
        }

        return searches.reduce((acc, s, i) => {
            if (s === "") {
                return acc; // skip empty needles (PHP str_replace behavior)
            }

            return acc.split(s).join(replacements[i] ?? "");
        }, input);
    };

    return mapSubject(subject, apply) as StringSubjectResult<TSubject>;
}

/**
 * Escape the characters a regular expression treats as syntax, as preg_quote() does.
 *
 * @param value - The string to escape
 * @returns The string, safe to embed in a RegExp
 */
function escapeRegExp(value: string): string {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Replace the given value in the given string regardless of case.
 *
 * ASCII search terms only match ASCII case variants, while non-ASCII search
 * terms use Unicode case-insensitive matching, mirroring Laravel's behavior.
 *
 * @param searches - The values to search for
 * @param replacements - The values to replace them with, by position
 * @param subject - The string to perform replacements on
 * @returns The resulting string after replacements
 */
function replaceWhileIgnoringCase(
    searches: string[],
    replacements: string[],
    subject: string,
): string {
    return searches.reduce((acc, term, i) => {
        if (term === "") {
            return acc; // skip empty needles (PHP str_ireplace behavior)
        }

        const r = replacements[i] ?? "";
        // ASCII terms avoid the "u" flag so Unicode case folding does not
        // match ASCII letters to lookalikes (e.g. "s" must not match "ſ")
        const re = new RegExp(escapeRegExp(term), isAscii(term) ? "gi" : "giu");

        return acc.replace(re, () => r);
    }, subject);
}

/**
 * Apply a string transform to a subject's strings, keeping the subject's shape.
 *
 * @param subject - The string, or the strings in a list, object, Map, collection or iterable
 * @param transform - The transform to apply to each string
 * @returns The transformed string, or the transformed strings in the subject's shape
 * @throws Error `Object of class X could not be converted to string` for an item that castToText() cannot cast
 */
function mapSubject(
    subject: unknown,
    transform: (value: string) => string,
): unknown {
    const change = (item: unknown): string => {
        return transform(castToText(item));
    };

    const mapOwnValues = (items: object): Record<string, string> => {
        // fromEntries defines a __proto__ key as an own key, where assigning it would set the prototype
        return Object.fromEntries(
            Object.entries(items).map(([key, item]) => [key, change(item)]),
        );
    };

    if (isString(subject)) {
        return transform(subject);
    }

    if (isArray(subject)) {
        return subject.map((item) => change(item));
    }

    if (isMap(subject)) {
        return new Map(
            Array.from(subject, ([key, item]): [unknown, string] => [
                key,
                change(item),
            ]),
        );
    }

    // A plain object models a PHP array, so an all key in it is data; one with an iterator is no PHP array.
    if (isPlainObject(subject) && !isIterable(subject)) {
        return mapOwnValues(subject);
    }

    if (isObject(subject) && useAsCallable(subject["all"])) {
        return mapSubject(subject["all"](), transform);
    }

    if (isIterable(subject)) {
        return Array.from(subject, (item) => change(item));
    }

    // PHP casts a Stringable subject that is not Traversable to a string
    if (hasOwnToString(subject)) {
        return transform(objectText(subject));
    }

    if (isObject(subject)) {
        return mapOwnValues(subject);
    }

    return change(subject);
}

/**
 * Replace the first occurrence of a given value in the string.
 *
 * @param search - The value to search for
 * @param replace - The value to replace with
 * @param subject - The string to perform the replacement on
 * @returns The resulting string after replacement
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#replacefirst
 */
/* @__NO_SIDE_EFFECTS__ */
export function replaceFirst(
    search: string | number,
    replace: string,
    subject: string,
): string {
    search = String(textOrSelf(search));

    if (search === "") {
        return subject;
    }

    const position = subject.indexOf(search);

    if (position !== -1) {
        return (
            subject.slice(0, position) +
            textOrSelf(replace) +
            subject.slice(position + search.length)
        );
    }

    return subject;
}

/**
 * Replace the first occurrence of the given value if it appears at the start of the string.
 *
 * @param search - The value to search for
 * @param replace - The value to replace with
 * @param subject - The string to perform the replacement on
 * @returns The resulting string after replacement
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#replacestart
 */
/* @__NO_SIDE_EFFECTS__ */
export function replaceStart(
    search: string | number,
    replace: string,
    subject: string,
): string {
    search = String(textOrSelf(search));

    if (search === "") {
        return subject;
    }

    if (startsWith(subject, search)) {
        return replaceFirst(search, replace, textOrSelf(subject));
    }

    return subject;
}

/**
 * Replace the last occurrence of a given value in the string.
 *
 * @param search - The value to search for
 * @param replace - The value to replace with
 * @param subject - The string to perform the replacement on
 * @returns The resulting string after replacement
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#replacelast
 */
/* @__NO_SIDE_EFFECTS__ */
export function replaceLast(
    search: string | number,
    replace: string,
    subject: string,
): string {
    search = String(textOrSelf(search));

    if (search === "") {
        return subject;
    }

    const position = subject.lastIndexOf(search);

    if (position !== -1) {
        return (
            subject.slice(0, position) +
            textOrSelf(replace) +
            subject.slice(position + search.length)
        );
    }

    return subject;
}

/**
 * Replace the last occurrence of a given value if it appears at the end of the string.
 *
 * @param search - The value to search for
 * @param replace - The value to replace with
 * @param subject - The string to perform the replacement on
 * @returns The resulting string after replacement
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#replaceend
 */
/* @__NO_SIDE_EFFECTS__ */
export function replaceEnd(
    search: string | number,
    replace: string,
    subject: string,
): string {
    search = String(textOrSelf(search));

    if (search === "") {
        return subject;
    }

    if (endsWith(subject, search)) {
        return replaceLast(search, replace, textOrSelf(subject));
    }

    return subject;
}

/**
 * Replace the patterns matching the given regular expression.
 *
 * @param pattern - The regex pattern or patterns to search for
 * @param replace - The replacement string, array of strings, or closure
 * @param subject - The string, or the strings in a list, object, Map, collection or iterable
 * @param limit - The maximum number of replacements per pattern in each string (-1 for no limit)
 * @returns The resulting string, the strings in the subject's shape as replace() gives them, or null on error
 * @throws Error when an instance without a toString() of its own has to become text, or a function that is neither the
 * callback nor a pattern
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#replacematches
 */
export function replaceMatches(
    pattern: string | string[] | RegExp | RegExp[],
    replace: string | string[] | ((match: string[]) => string),
    subject: string,
    limit?: number,
): string | null;
export function replaceMatches(
    pattern: string | string[] | RegExp | RegExp[],
    replace: string | string[] | ((match: string[]) => string),
    subject: string[],
    limit?: number,
): string[] | null;
export function replaceMatches<TSubject extends StringSubject<TSubject>>(
    pattern: string | string[] | RegExp | RegExp[],
    replace: string | string[] | ((match: string[]) => string),
    subject: TSubject,
    limit?: number,
): StringSubjectResult<TSubject> | null;
// Last, though not the most general: an assignment and ReturnType read the last overload.
export function replaceMatches(
    pattern: string | string[] | RegExp | RegExp[],
    replace: string | string[] | ((match: string[]) => string),
    subject: string | string[],
    limit?: number,
): string | string[] | null;
/* @__NO_SIDE_EFFECTS__ */
export function replaceMatches(
    pattern: string | string[] | RegExp | RegExp[],
    replace: string | string[] | ((match: string[]) => string),
    subject: unknown,
    limit = -1,
): unknown {
    // PHP reads a list by the order of its values, not by their keys. A pattern past the last replacement gets "".
    // A callback gets the groups by their number only, where PHP adds the names of named groups.

    const toArray = <T>(v: T | T[]): T[] => (isArray(v) ? v : [v]);

    // Only an object is cast, such as a Stringable: null is an error below, as it is for PHP.
    const rawPatterns = toArray(valuesOfArray(pattern) as typeof pattern).map(
        (p) => (isObject(p) && !(p instanceof RegExp) ? castToText(p) : p),
    );

    // Convert a PHP-style pattern string or RegExp to a global, unicode-aware RegExp.
    function buildRegex(p: string | RegExp): RegExp | null {
        try {
            if (p instanceof RegExp) {
                let flags = p.flags;
                if (!flags.includes("g")) flags += "g"; // global replacements
                if (!flags.includes("u")) flags += "u"; // strive for unicode like Laravel's 'u'
                return new RegExp(p.source, flags);
            }

            // If pattern looks like /.../flags extract; else treat whole string as source.
            let source = p;
            let flags = "gu"; // always global + unicode by default
            if (p.length >= 2 && p[0] === "/") {
                // Find last unescaped '/'
                let lastSlash = -1;
                for (let i = p.length - 1; i > 0; i--) {
                    if (p[i] === "/") {
                        let backslashes = 0;
                        for (let j = i - 1; j >= 0 && p[j] === "\\"; j--)
                            backslashes++;
                        if (backslashes % 2 === 0) {
                            lastSlash = i;
                            break;
                        }
                    }
                }
                if (lastSlash > 1) {
                    source = p.slice(1, lastSlash);
                    const providedFlags = p.slice(lastSlash + 1);
                    if (providedFlags) {
                        // Allow only JS supported flags; always keep 'g' (global) & add 'u'
                        for (const f of providedFlags) {
                            if (/[imsuy]/.test(f) && !flags.includes(f)) {
                                flags += f;
                            }
                        }
                    }
                }
            }
            return new RegExp(
                source,
                Array.from(new Set(flags.split(""))).join(""),
            );
        } catch {
            return null;
        }
    }

    const patternsCompiled: RegExp[] = [];
    for (const p of rawPatterns) {
        const r = buildRegex(p);
        if (!r) return null; // mimic preg_replace returning null on error
        patternsCompiled.push(r);
    }

    const isFunctionReplace = useAsCallable(replace);
    const replacements = valuesOfArray(replace);
    // A list holds one text for each pattern; a plain string serves every pattern.
    const textFor = (index: number): string => {
        const item = isArray(replacements) ? replacements[index] : replacements;
        const text = castToText(item);

        // The source of a class is code, so a $1 in it is no reference to a group.
        return isClassConstructor(item) ? text.replace(/[\\$]/g, "\\$&") : text;
    };

    const applyToString = (input: string): string => {
        let result = input;

        for (const [i, regex] of patternsCompiled.entries()) {
            const text = isFunctionReplace ? "" : textFor(i);
            let count = 0;

            result = result.replace(regex, (full: string, ...rest) => {
                if (limit >= 0 && count >= limit) {
                    return full;
                }

                count++;

                const groups = [full, ...capturedGroups(rest)];

                return isFunctionReplace
                    ? castToText(
                          (replace as (match: string[]) => string)(groups),
                      )
                    : expandReplacement(text, groups);
            });
        }

        return result;
    };

    return mapSubject(subject, applyToString);
}

/**
 * List the values of what models a PHP array with keys: a plain object or a Map.
 *
 * @param value - The value to read
 * @returns The values in their order, or any other value as it is
 */
function valuesOfArray(value: unknown): unknown {
    if (isMap(value)) {
        return Array.from(value.values());
    }

    return isPlainObject(value) ? Object.values(value) : value;
}

/**
 * List the groups of a match as PHP does: "" for one that took no part, and none after the last one that did.
 *
 * @param rest - What `String.prototype.replace` hands its callback after the whole match
 * @returns The text of each group
 */
function capturedGroups(rest: readonly unknown[]): string[] {
    // The offset, the subject and, for a pattern that names a group, the names follow the groups.
    const groups = rest.slice(0, isObject(rest.at(-1)) ? -3 : -2) as (
        | string
        | undefined
    )[];
    const last = groups.findLastIndex((group) => !isUndefined(group));

    return groups.slice(0, last + 1).map((group) => group ?? "");
}

/**
 * Expand the references in a replacement text as PHP's `preg_replace()` does: `$n`, `${n}` and `\n`, up to two digits.
 *
 * @param text - The replacement text, where a backslash escapes a backslash or a dollar sign
 * @param groups - The whole match, then the text of each group
 * @returns The text with each reference replaced, by nothing when there is no such group
 */
function expandReplacement(text: string, groups: readonly string[]): string {
    return text.replace(
        /\\([\\$])|[\\$](\d{1,2})|\$\{(\d{1,2})\}/g,
        (_reference, escaped?: string, digits?: string, braced?: string) => {
            return escaped ?? groups[Number(digits ?? braced)] ?? "";
        },
    );
}

/**
 * Strip HTML tags from a string.
 *
 * @param value - The string to process
 * @returns The string with HTML tags removed
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#striptags
 */
/* @__NO_SIDE_EFFECTS__ */
export function stripTags(value: string): string {
    let result = "";
    let inTag = false;

    for (let i = 0; i < value.length; i++) {
        const ch = value[i];
        if (ch === "<") {
            inTag = true;
        } else if (ch === ">") {
            inTag = false;
        } else if (!inTag) {
            result += ch;
        }
    }

    return result;
}

/**
 * Remove any occurrence of the given string in the subject.
 *
 * When ignoring case, ASCII search terms only match ASCII case variants,
 * while non-ASCII search terms match case-insensitively across Unicode,
 * mirroring Laravel's behavior.
 *
 * @param search - The string or strings to remove
 * @param subject - The string, or the strings in a list, object, Map, collection or iterable
 * @param caseSensitive - Whether the search should be case-sensitive (default: true)
 * @returns The resulting string, or the strings in the subject's shape: a list for a list or iterable, an object for an
 * object, a Map for a Map, and what all() holds for a collection
 * @throws Error when an item of the search or of the subject is a function or an instance without a toString() of its
 * own
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#remove
 */
/* @__NO_SIDE_EFFECTS__ */
export function remove<TSubject extends StringSubject<TSubject>>(
    search: string | Iterable<string>,
    subject: TSubject,
    caseSensitive = true,
): StringSubjectResult<TSubject> {
    return replace(search, "", subject, caseSensitive);
}

/**
 * Reverse the given string.
 *
 * @param value - The string to reverse
 * @returns The reversed string
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#reverse
 */
/* @__NO_SIDE_EFFECTS__ */
export function reverse(value: string): string {
    return Array.from(value).reverse().join("");
}

/**
 * Begin a string with a single instance of a given value.
 *
 * @param value - The string to process
 * @param prefix - The prefix to ensure at the start
 * @returns The resulting string starting with the prefix
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#start
 */
/* @__NO_SIDE_EFFECTS__ */
export function start(value: string, prefix: string): string {
    // Cast as PHP does: an untyped caller's number or Stringable has no length for the scan below to step by.
    const subject = phpStringCast(value);
    const opening = phpStringCast(prefix);

    // Every string starts with "", so an empty prefix would never leave the loop below.
    if (opening === "") {
        return subject;
    }

    let from = 0;

    while (subject.startsWith(opening, from)) {
        from += opening.length;
    }

    return `${opening}${subject.slice(from)}`;
}

/**
 * Convert the given string to proper case for each word.
 *
 * @param value - The string to convert
 * @returns The converted string in headline case
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#headline
 */
/* @__NO_SIDE_EFFECTS__ */
export function headline(value: string): string {
    const trimmed = String(textOrSelf(value)).trim();
    if (trimmed === "") {
        return "";
    }

    let parts = trimmed.split(/\s+/u);

    if (parts.length > 1) {
        parts = parts.map((p) => title(p));
    } else {
        parts = ucsplit(parts.join("_")).map((p) => title(p));
    }

    const collapsed = parts.join("_").replace(/[-_ ]+/gu, "_");

    return collapsed
        .split("_")
        .filter((s: string) => s.length > 0)
        .join(" ");
}

/**
 * Get the "initials" representing each word in the provided string, optionally capitalizing.
 *
 * @param value - The string to extract initials from
 * @param capitalize - Whether to capitalize the initials
 * @returns The initials of the string
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#initials
 */
/* @__NO_SIDE_EFFECTS__ */
export function initials(value: string, capitalize: boolean = false): string {
    const parts = value.split(/\s+/u).filter((s) => s.length > 0);

    const result = parts.map((part) => [...part][0]).join("");

    if (capitalize) {
        return upper(result);
    }

    return result;
}

/**
 * Convert the given string to APA-style title case.
 *
 * @param value - The string to convert
 * @returns The converted string in APA title case
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#apa
 * @see https://apastyle.apa.org/style-grammar-guidelines/capitalization/title-case
 */
/* @__NO_SIDE_EFFECTS__ */
export function apa(value: string): string {
    if (value.trim() === "") {
        return value;
    }

    const minorWords = new Set([
        "and",
        "as",
        "but",
        "for",
        "if",
        "nor",
        "or",
        "so",
        "yet",
        "a",
        "an",
        "the",
        "at",
        "by",
        "for",
        "in",
        "of",
        "off",
        "on",
        "per",
        "to",
        "up",
        "via",
        "et",
        "ou",
        "un",
        "une",
        "la",
        "le",
        "les",
        "de",
        "du",
        "des",
        "par",
        "à",
    ]);

    const endPunctuation = new Set([".", "!", "?", ":", "—", ","]);

    const words = value.split(/\s+/u);

    const capFirst = (s: string): string => {
        if (!s) return s;
        const chars = Array.from(s);
        const first = chars[0]!.toLocaleUpperCase();
        const rest = chars.slice(1).join("");
        return first + rest;
    };

    for (let i = 0; i < words.length; i++) {
        const lower = words[i]!.toLocaleLowerCase();

        if (lower.includes("-")) {
            const parts = lower.split("-");
            const mapped = parts.map((part) => {
                if (minorWords.has(part) && part.length <= 3) {
                    return part; // keep lowercase for minor short words inside hyphenated compound
                }
                return capFirst(part);
            });
            words[i] = mapped.join("-");
        } else {
            const prev = i > 0 ? words[i - 1]! : "";
            const prevLast = prev ? Array.from(prev).slice(-1)[0] : undefined;
            const isSentenceStart =
                i === 0 ||
                (prevLast !== undefined && endPunctuation.has(prevLast));

            if (
                minorWords.has(lower) &&
                lower.length <= 3 &&
                !isSentenceStart
            ) {
                words[i] = lower; // keep lowercase for minor words not at start of sentence/title
            } else {
                words[i] = capFirst(lower);
            }
        }
    }

    return words.join(" ");
}

/**
 * Convert a string to snake case.
 *
 * @param value - The string to convert
 * @param delimiter - The word delimiter to use (default: "_")
 * @returns The converted string in snake case
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#snake
 */
/* @__NO_SIDE_EFFECTS__ */
export function snake(value: string, delimiter: string = "_"): string {
    delimiter = textOrSelf(delimiter);

    const key = value;
    const cacheKey = `${key}|${delimiter}`;

    if (snakeCache.has(cacheKey)) {
        return snakeCache.get(cacheKey)!;
    }

    // If the string isn't purely lowercase ASCII letters, perform the transformation
    // (mirrors PHP ctype_lower guard used by Laravel)
    let transformed = value;
    if (!/^[a-z]+$/.test(value)) {
        transformed = ucwords(value).replace(/\s+/gu, "");
        transformed = transformed.replace(/(.)(?=[A-Z])/g, `$1${delimiter}`);
        transformed = lower(transformed);
    }

    snakeCache.set(cacheKey, transformed);

    return transformed;
}

/**
 * Remove all "extra" blank space from the given string.
 *
 * @param value - The string to process
 * @returns The resulting string with extra spaces removed
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#squish
 */
/* @__NO_SIDE_EFFECTS__ */
export function squish(value: string): string {
    const trimmed = trim(value);

    // Collapse runs of: standard whitespace (\s), Hangul Filler (U+3164), or Jungseong Filler (U+1160)
    return trimmed.replace(/[\s\u3164\u1160]+/gu, " ");
}

/**
 * Determine if a given string starts with a given substring.
 *
 * @param haystack - The string to search in
 * @param needles - The substring or substrings to search for
 * @returns True if the haystack starts with any of the needles, false otherwise
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#startsWith
 */
/* @__NO_SIDE_EFFECTS__ */
export function startsWith(
    haystack: string | number | null,
    needles: string | number | null | Iterable<string | number | null>,
): boolean {
    // Laravel: null haystack -> false
    if (haystack == null) {
        return false;
    }

    // Null / undefined needles can't match
    if (needles == null) {
        return false;
    }

    // Normalize needles into array (support string, number, iterable of strings/numbers)
    let list: Array<string | number | null>;

    if (isString(needles) || isNumber(needles)) {
        list = [needles];
    } else if (Symbol.iterator in Object(needles)) {
        list = Array.from(needles as Iterable<string | number | null>);
    } else {
        // Fallback for non-iterable objects - treat as single item
        list = [needles as string | number | null];
    }

    const hay = String(textOrSelf(haystack));

    for (const raw of list) {
        if (raw == null) {
            continue; // skip null entries in iterable
        }

        const needle = String(textOrSelf(raw));
        if (needle !== "" && hay.startsWith(needle)) {
            return true;
        }
    }

    return false;
}

/**
 * Determine if a given string doesn't start with a given substring.
 *
 * @param haystack - The string to search in
 * @param needles - The substring or substrings to search for
 * @returns True if the haystack doesn't start with any of the needles, false otherwise
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#doesntstartwith
 */
/* @__NO_SIDE_EFFECTS__ */
export function doesntStartWith(
    haystack: string | number | null,
    needles: string | number | null | Iterable<string | number | null>,
): boolean {
    return !startsWith(haystack, needles);
}

/**
 * Convert a value to studly caps case.
 *
 * @param value - The string to convert
 * @param normalize - When true, all-uppercase words (e.g. acronyms) are lowercased before conversion so "CBOR" becomes "Cbor" instead of "CBOR". Defaults to false.
 * @returns The converted string in studly caps case
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#studly
 */
/* @__NO_SIDE_EFFECTS__ */
export function studly(value: string, normalize: boolean = false): string {
    let transformed = textOrSelf(value);

    if (normalize) {
        transformed = transformed.replace(
            /(^|[-_ \s])([A-Z]+)(?=[-_ \s]|$)/gu,
            (_, sep: string, word: string) => sep + word.toLowerCase(),
        );
    }

    const key = transformed;

    if (studlyCache.has(key)) {
        return studlyCache.get(key)!;
    }

    // Replace hyphens/underscores with spaces, then split on whitespace
    const normalized = String(transformed).replace(/[-_]+/g, " ");
    const words = normalized.trim() === "" ? [] : normalized.split(/\s+/u);

    const capFirst = (word: string): string => {
        if (!word) return word;
        const chars = Array.from(word);
        const first = chars[0]!.toUpperCase();
        const rest = chars.slice(1).join("");
        return first + rest;
    };

    const result = words.map(capFirst).join("");
    studlyCache.set(key, result);

    return result;
}

/**
 * Convert a value to Pascal case.
 *
 * @param value - The string to convert
 * @param normalize - When true, all-uppercase words (e.g. acronyms) are lowercased before conversion so "CBOR" becomes "Cbor" instead of "CBOR". Defaults to false.
 * @returns The converted string in Pascal case
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#pascal
 */
/* @__NO_SIDE_EFFECTS__ */
export function pascal(value: string, normalize: boolean = false): string {
    return studly(value, normalize);
}

/**
 * Swap multiple keywords in a string with other keywords.
 *
 * @param map - The record of replacements
 * @param subject - The string to perform replacements on
 * @returns The resulting string after replacements
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#swap
 */
/* @__NO_SIDE_EFFECTS__ */
export function swap(map: Record<string, string>, subject: string): string {
    if (!map || Object.keys(map).length === 0) {
        return subject;
    }

    const keys = Object.keys(map).filter((k) => k !== "");
    if (keys.length === 0) {
        return subject;
    }

    // Longest keys first to mimic PHP strtr behavior
    keys.sort((a, b) => b.length - a.length);

    const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp(keys.map(escape).join("|"), "gu");

    // Match will always be a key from the map since the regex is built from keys
    return subject.replace(pattern, (match) => textOrSelf(map[match]!));
}

/**
 * Take the first or last {$limit} characters of a string.
 *
 * @param value - The string to process
 * @param limit - The number of characters to take (negative for from end)
 * @returns The resulting substring
 * @throws TypeError for a NaN or infinite limit, as Laravel's int $limit parameter does
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#take
 */
/* @__NO_SIDE_EFFECTS__ */
export function take(value: string, limit: number): string {
    // Laravel declares an int $limit, so PHP converts it before the sign check.
    const count = phpIntArgument(
        limit,
        "Str::take(): Argument #2 ($limit) must be of type int, float given",
    );

    if (count < 0) {
        return substr(value, count);
    }

    return substr(value, 0, count);
}

/**
 * Make a string's first character lowercase.
 *
 * @param value - The string to process
 * @returns The resulting string with the first character in lowercase
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#lcfirst
 */
/* @__NO_SIDE_EFFECTS__ */
export function lcfirst(value: string): string {
    return lower(substr(value, 0, 1)) + substr(value, 1);
}

/**
 * Make a string's first character uppercase.
 *
 * @param value - The string to process
 * @returns The resulting string with the first character in uppercase
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#ucfirst
 */
/* @__NO_SIDE_EFFECTS__ */
export function ucfirst(value: string): string {
    return upper(substr(value, 0, 1)) + substr(value, 1);
}

/**
 * Split a string into pieces by uppercase characters.
 *
 * @param value - The string to split
 * @returns An array of string segments split at uppercase characters
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#ucsplit
 */
/* @__NO_SIDE_EFFECTS__ */
export function ucsplit(value: string): string[] {
    return value.split(/(?=\p{Lu})/u).filter(Boolean);
}

/**
 * Uppercase the first letter of each word in a string.
 *
 * @param value - The string to process
 * @param separators - The word separators to use (default: whitespace characters)
 * @returns The resulting string with each word capitalized
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#ucwords
 */
/* @__NO_SIDE_EFFECTS__ */
export function ucwords(
    value: string,
    separators: string | string[] = " \t\r\n\f\v",
): string {
    // Build a character class of separators, similar to PHP's preg_quote behavior.
    const sepStr = isArray(separators)
        ? separators.map((separator) => textOrSelf(separator)).join("")
        : textOrSelf(separators);
    const escapeForCharClass = (s: string) =>
        s.replace(/[-\\^$*+?.()|[\]{}]/g, "\\$&");

    const chars = sepStr.length ? escapeForCharClass(sepStr) : "";
    // Always treat whitespace as a separator, and add custom separators when provided.
    const classSource = chars.length ? `(?:\\s|[${chars}])` : `\\s`;

    const pattern = new RegExp(`(^|${classSource})(\\p{Ll})`, "gu");
    return value.replace(pattern, (_m: string, p1: string, p2: string) => {
        return p1 + p2.toUpperCase();
    });
}

/**
 * Get the number of words a string contains.
 *
 * @param value - The string to analyze
 * @param characters - Additional characters to consider as part of words
 * @returns The word count in the string
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#wordcount
 */
/* @__NO_SIDE_EFFECTS__ */
export function wordCount(
    value: string,
    characters: string | null = null,
): number {
    characters = textOrSelf(characters);

    // Emulate PHP's str_word_count($string, 0, $characters) using Unicode-aware regex.
    const extra =
        characters && characters.length > 0
            ? characters.replace(/[-\\^$*+?.()|[\]{}]/g, "\\$&")
            : "";
    const pattern =
        extra.length > 0
            ? new RegExp(`[\\p{L}\\p{N}${extra}]+`, "gu")
            : /[\p{L}\p{N}]+/gu;

    const matches = value.match(pattern);

    return matches ? matches.length : 0;
}

/**
 * Determine whether a single character is whitespace.
 *
 * @param char - The character to check
 * @returns True when the character is whitespace
 */
function isWhitespaceChar(char: string): boolean {
    return char.trim() === "";
}

/**
 * Find the first non whitespace character at or after the given position.
 *
 * @param chars - The characters to scan
 * @param from - The position to start scanning from
 * @param end - The position to stop scanning at
 * @returns The position of the first non whitespace character
 */
function skipLeadingWhitespace(
    chars: string[],
    from: number,
    end: number,
): number {
    let start = from;

    while (start < end && isWhitespaceChar(chars[start] as string)) {
        start++;
    }

    return start;
}

/**
 * Find the position just past the last non whitespace character in a range.
 *
 * @param chars - The characters to scan
 * @param start - The position the range starts at
 * @param from - The position to start scanning backwards from
 * @returns The position just past the last non whitespace character
 */
function skipTrailingWhitespace(
    chars: string[],
    start: number,
    from: number,
): number {
    let end = from;

    while (end > start && isWhitespaceChar(chars[end - 1] as string)) {
        end--;
    }

    return end;
}

/**
 * Wrap a string to a given number of characters.
 *
 * The width is measured in Unicode characters rather than UTF-16 code units,
 * so characters outside the Basic Multilingual Plane such as emoji count as a
 * single character.
 *
 * Three long standing differences from Laravel's `Str::wordWrap()` are
 * deliberate and are pinned by the "known differences from PHP" tests:
 *
 * - `cutLongWords` breaks strictly every `characters` characters here, while
 *   PHP breaks at word boundaries first and only splits words that are longer
 *   than the width on their own.
 * - Leading whitespace on a line is dropped here, while PHP keeps it and emits
 *   it as its own line.
 * - Line breaks already present in the string are replaced with `breakStr`
 *   here, while PHP leaves them as they are and only inserts `breakStr` where
 *   it wraps.
 *
 * @param value - The string to wrap
 * @param characters - The maximum number of characters per line (default: 75)
 * @param breakStr - The string to insert as a line break (default: "\n")
 * @param cutLongWords - Whether to cut words longer than the limit (default: false)
 * @returns The resulting wrapped string
 *
 * @see https://tolki.abe.dev/strings/string-utilities-list.html#wordwrap
 */
/* @__NO_SIDE_EFFECTS__ */
export function wordWrap(
    value: string,
    characters: number = 75,
    breakStr: string = "\n",
    cutLongWords: boolean = false,
): string {
    if (value.length === 0 || characters < 1 || breakStr === "") {
        return value;
    }

    const lines = value.split(/\r\n|\n|\r/);
    const out: string[] = [];

    for (const original of lines) {
        // Split into characters so multibyte characters count as one character
        const line = [...original];
        const end = line.length;

        if (end === 0) {
            out.push("");
            continue;
        }

        // The remainder is tracked with a moving cursor rather than by
        // re-slicing, so wrapping a long string stays linear in its length
        let start = 0;

        if (cutLongWords) {
            // Hard wrap strictly at width; trim spaces around chunk boundaries
            while (start < end) {
                // Skip leading whitespace so chunks don't start with spaces
                start = skipLeadingWhitespace(line, start, end);
                if (start === end) {
                    break;
                }

                if (end - start <= characters) {
                    out.push(line.slice(start, end).join(""));
                    break;
                }

                // Remove trailing whitespace from the chunk
                const chunkEnd = skipTrailingWhitespace(
                    line,
                    start,
                    start + characters,
                );
                out.push(line.slice(start, chunkEnd).join(""));
                // Advance past the full width, whitespace included
                start += characters;
            }
            continue;
        }

        // Soft wrap: break only at whitespace; do not split words
        while (end - start > characters) {
            // Skip any leading spaces so lines do not start with whitespace
            const trimmed = skipLeadingWhitespace(line, start, end);
            if (trimmed !== start) {
                start = trimmed;
                if (end - start <= characters) {
                    break;
                }
            }

            // Find last whitespace within the window [start..start + characters]
            const windowEnd = Math.min(end, start + characters + 1);
            let lastSpace = -1;
            for (let i = windowEnd - 1; i >= start; i--) {
                if (isWhitespaceChar(line[i] as string)) {
                    lastSpace = i;
                    break;
                }
            }

            if (lastSpace > start) {
                out.push(line.slice(start, lastSpace).join(""));
                start = lastSpace + 1;
                continue;
            }

            // No whitespace within window: break at next whitespace ahead if present, else keep the whole line
            let nextSpace = -1;
            for (let i = start; i < end; i++) {
                if (isWhitespaceChar(line[i] as string)) {
                    nextSpace = i;
                    break;
                }
            }

            if (nextSpace >= 0) {
                out.push(line.slice(start, nextSpace).join(""));
                start = nextSpace + 1;
                continue;
            }

            // No whitespace at all; output remainder as a single line
            out.push(line.slice(start, end).join(""));
            start = end;
            break;
        }

        if (end - start > 0) {
            out.push(line.slice(start, end).join(""));
        }
    }

    return out.join(textOrSelf(breakStr));
}

/**
 * Get the size of the snake cache.
 *
 * @returns The size of the snake cache
 *
 * @example
 *
 * snakeCacheSize();
 */
/* @__NO_SIDE_EFFECTS__ */
export function snakeCacheSize(): number {
    return snakeCache.size;
}

/**
 * Get the size of the camel cache.
 *
 * @returns The size of the camel cache
 *
 * @example
 *
 * camelCacheSize();
 */
/* @__NO_SIDE_EFFECTS__ */
export function camelCacheSize(): number {
    return camelCache.size;
}

/**
 * Get the size of the studly cache.
 *
 * @returns The size of the studly cache
 *
 * @example
 *
 * studlyCacheSize();
 */
/* @__NO_SIDE_EFFECTS__ */
export function studlyCacheSize(): number {
    return studlyCache.size;
}

/**
 * Remove all strings from the casing caches.
 *
 * @sideEffects state - empties the snake, camel and studly caches.
 *
 * @returns void
 */
export function flushCache(): void {
    snakeCache.clear();
    camelCache.clear();
    studlyCache.clear();
}

/**
 * Return all factory functions to their default state.
 *
 * @sideEffects state - clears the random string, ULID and UUID factories.
 *
 * @returns void
 */
export function resetFactoryState(): void {
    createRandomStringsNormally();
    createUlidsNormally();
    createUuidsNormally();
}
