---
"@tolki/lang": patch
---

Match Laravel 13.46 and PHP 8.6 when choosing a plural form.

- `choose()` and `transChoice()`/`choice()` now read a condition with spaces around it or inside its brackets, such as `{0} none | { 1 } one`.
- `choice()` picks the plural form by the first locale that has the line, including locales added with `determineLocalesUsing()`.
- A matched segment also loses a trailing form feed, as PHP 8.6 trims it.
