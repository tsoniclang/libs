# @tsonic/json

Read and write JSON with Tsonic types. Install `@tsonic/json` for the JavaScript target.

```ts
import { parse, stringify } from "@tsonic/json";

type Item = { id: int64, note: string | null };

export function main(): void {
    const item = parse<Item>('{"id":9007199254740993,"extra":true}');
    const compact = stringify<Item>(item);
    const indented = stringify<Item>(item, 2);
    if (compact !== '{"id":9007199254740993,"note":null}') throw new Error(compact);
    if (indented === compact) throw new Error(indented);
}
```

The result keeps the integer exact and writes the absent note as null. The second argument of stringify is the number of spaces per level. Zero selects compact output. Both forms borrow their input.

## Rules

- The scanner checks the whole input. Duplicate decoded names, invalid escapes, unpaired surrogates, invalid numbers and trailing input fail even inside skipped values.
- Integer fields require integer tokens in range. Output rejects nonfinite floating-point values.
- Lists and fixed arrays use JSON arrays. A map with text keys uses an object. Maps with integral or boolean keys use arrays of key and value pairs. Keys must be unique.
- Missing nullable fields become null. Other fields are required. Objects can have extra names. Record output follows the layout order. Class output follows field declaration order.
- A class must expose all its fields. Reading requires a public constructor covering them all, and no finish obligation. Arguments follow constructor order and the declared ownership. The selected constructor runs once. An error from it ends conversion.
- Among matching union members, prefer a unique member that recognizes every supplied name, including names nested in objects, lists, arrays and map values. When none recognizes all names, accept only a unique match. Other combinations are ambiguous. A first member with only field a loses to a second member with a and b when both fields are present. A member with only a and another with only b tie on that object.
- Paths begin at the root dollar sign. Input positions in scanner diagnostics count UTF-16 units from zero. The current compiler reports unsupported generated constructions as CONST04 with a related location at the failing guard in src/generate.ts.

## Testing

Run `npm test` with the tsonic-js command installed, or set TSONIC_JS to its start.mjs. The harness creates independent temporary clients. Each case under test/cases must build and run successfully. Each case under test/refused must report its expected diagnostic. The suite includes compiled calls to private helpers, a recursive class, owned constructor arguments, a throwing constructor, and shallow and deeply nested ignored input.

The scanner tracks open containers with parent indices. Typed construction and writing of recursive values still use nested function calls. Very deep accepted values and very large indentation requests can exhaust the host's resources.
