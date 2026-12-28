import { hasOwnToString, objectText } from "@tolki/utils";

/** PHP's SPL `RuntimeException`, the error `throwIf` and `throwUnless` throw by default. */
export class RuntimeException extends Error {
    /**
     * Create a new exception instance.
     *
     * @param message - The exception message
     */
    constructor(message = "") {
        super(hasOwnToString(message) ? objectText(message) : message);

        this.name = "RuntimeException";
    }
}
