/** PHP's SPL `RuntimeException`, the error `throwIf` and `throwUnless` throw by default. */
export class RuntimeException extends Error {
    override name = "RuntimeException";
}
