# @tsonic/json

Read and write JSON with Tsonic types. Both targets import `@tsonic/json`.
Install `@tsonic/json` with npm on both targets. JavaScript uses
Node 26 from 26.13.1. Mojo uses version 1.3.0 on Linux x64 with glibc
2.38 or later.

## Use the package with Mojo

In an empty folder on Linux x64 with glibc 2.38 or later, create
`pixi.toml` for the native packages.

```toml
[workspace]
name = "app"
channels = ["https://conda.modular.com/max", "conda-forge"]
platforms = [{ subdir = "linux-64", glibc = "2.38" }]

[dependencies]
mojo = "==1.3.0"
```

Install the compiler and library with npm.

```sh
pixi install
npm init -y
npm install --save-dev tsonic @tsonic/mojo
npm install @tsonic/json
npx tsonic new mojo
```

Replace `src/main.ts` with this program.

```ts
import { parse, stringify } from "@tsonic/json";

type Item = { id: int64, note: string | null };

export function main(): void {
    const item = parse<Item>('{"id":9007199254740993,"extra":true}');
    const compact = stringify<Item>(item);
    const indented = stringify<Item>(item, 2);
    if (compact !== '{"id":9007199254740993,"note":null}') throw new Error(compact);
    if (indented !== '{\n  "id": 9007199254740993,\n  "note": null\n}') throw new Error(indented);
}
```

Build the program and run it.

```sh
pixi run npx tsonic check
pixi run npx tsonic build
pixi run mojo build -I out/mojo out/mojo/start.mojo -o app
./app
```

The result keeps the integer exact and writes the absent note as null. The second argument of stringify is the number of spaces per level. Zero selects compact output. Both forms borrow their input.

## Rules

- Parsing runs at run time. The scanner checks the whole input. Duplicate decoded names, invalid escapes, unpaired surrogates, invalid numbers and trailing input fail even inside skipped values.
- Integer fields require integer tokens in range. Output rejects nonfinite floating-point values.
- Lists and fixed arrays use JSON arrays. A map with text keys uses an object. Maps with integral or boolean keys use arrays of key and value pairs. Keys must be unique.
- Missing nullable fields become null. Other fields are required. Objects can have extra names. Record output follows the layout order. Class output follows field declaration order.
- A class must expose all its fields. Reading requires a public constructor covering them all, and no finish obligation. Arguments follow constructor order and the declared ownership. The selected constructor runs once. An error from it ends conversion.
- Among matching union members, prefer a unique member that recognizes every supplied name, including names nested in objects, lists, arrays and map values. When none recognizes all names, accept only a unique match. Other combinations are ambiguous. A first member with only field a loses to a second member with a and b when both fields are present. A member with only a and another with only b tie on that object.
- Paths begin at the root dollar sign. Input positions in scanner diagnostics count UTF-16 units from zero. The current compiler reports unsupported generated constructions as CONST04 with a related location at the failing guard in src/generate.ts.

Both reading and writing allow up to 1,000 nested arrays and objects.
The root container counts as one. The limit also covers ignored fields.
Opening another container reports its path and "nested more than 1000 deep".

## Testing

Put `libs`, `tsonic` and `tsonic-js` beside one another. Use the build host of the compiler for the full run. In `libs/json`, run `npm install --no-save tsonic @tsonic/javascript` and `npm test`. Each project runs `tsonic build js` under `.temp` so the launcher finds the installed compiler. To use a local JavaScript build instead, set `TSONIC_JS` to the absolute path of its `dist/start.mjs` file.

Each case in `test/cases` builds and runs as a separate client, including the example above. The full run checks the [documented signatures](docs/design.md#package-boundary) and resolved client calls to all three declarations. Each case in `test/refused` must report its expected diagnostic. To run individual clients without checking the full set, use `npm test -- paths objects`. If the repositories are elsewhere, set `TSONIC_ROOT` to the compiler checkout and `TSONIC_USES` to `test/support/uses.mjs` of the JavaScript target.

For Mojo, set `TSONIC_DRIVER` to the absolute path of `test/support/client.mjs` in a built `tsonic-mojo` checkout, and `TSONIC_MOJO` to the Mojo executable. Run `npm test` again. This runs each client in an optimized build and with the address checker.
