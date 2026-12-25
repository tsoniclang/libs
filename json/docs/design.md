# Typed JSON

The package owns JSON syntax and conversion. The frontend owns type descriptions,
typed code generation and ownership checks under LLD 13, 20, 22 and 23.
The same Tsonic source serves each supported target. The package manifest
enables JavaScript. The package has no runtime dependency on a platform
parser. Reading a number through a platform floating-point value would lose
some 64-bit integers. Building a dictionary first would hide duplicate keys.

## Package boundary

The release contains `@tsonic/json` 0.1.0 as the sixth npm archive, after
`@tsonic/globals-js`. Clients install the package independently and import
its public functions from `@tsonic/json`. The archive contains the Tsonic
source, its manifest, package metadata and README.

| File | Responsibility |
| --- | --- |
| package.json | Installed package contents and test command |
| tsonic.json | Package name, supported targets and private modules |
| src/index.ts | The public functions below |
| src/reader.ts | Syntax, document tokens, lookup, positions and input paths |
| src/generate.ts | Typed readers, union selection and typed writers |
| src/writer.ts | Output fragments, indentation and output paths |
| src/path.ts | String quoting and field names in paths |
| test/run.mjs | Build and run independent clients in test/cases and check diagnostics in test/refused |
| README.md | Client example and supported values |

`parse<T>(source: string): T` reads one complete value and returns an owned
result. `stringify<T>(value: T): string` borrows its input and returns compact
JSON. `stringify<T>(value: T, indent: uint32): string` uses that many spaces
per level, a newline before each item and closing delimiter of a nonempty
container, and a space after each colon. Zero means compact output.

## Typed functions

At compile time, inspect one level of `ast<T>()` for each closed type. Use
`code` with a typed arrow and the ordered child type references. Child calls
use the same generic functions. A recursive class containing a list of itself
therefore reuses its closed instance. Quote field names in generated literals.
The input document never contributes program text.

## Reading and writing

Validate the complete input before constructing values. An iterative scanner
records a value’s kind, text or number spelling, input position, parent, name
or index, size and the first token after its subtree. Parent links track open
containers. Each object indexes its decoded names once. Token zero stands for
an omitted nullable field. The root is token one. Skip a validated subtree by
its end index. Typed readers borrow the document.

Reject malformed numbers, invalid escapes, unpaired surrogates, duplicate
decoded names and trailing input even in documents with ignored fields.
The writer collects fragments, tracks its current path, builds its indentation
unit on demand and joins once. Render paths only on error.

| Type | Representation and rule |
| --- | --- |
| null, boolean, string | JSON literals and strings. Combine surrogate pairs. Escape controls, quotation marks and backslashes on output. |
| Integer | Require an integer token in the requested range. Parse the original spelling in the requested type. |
| Floating point | Accept decimal and exponent forms. Reject overflow and nonfinite output. |
| List or fixed array | Use an array in index order. Check a fixed length before construction. |
| Map with string keys | Use an object in iteration order. |
| Other supported maps | Use an array of key and value pairs in iteration order. Require unique typed keys. |
| Record or class | Use an object. Ignore unknown names. Omitted nullable fields become null. Require the other fields. Write records in layout order and classes in field declaration order. |

Read classes through a public constructor covering their fields. Pass values
in constructor order, moving owned inputs and spreading rest inputs. Reject
hidden fields, incomplete construction and a finish obligation on read.
Preserve ordinary cleanup on every exit.

## Unions

Recognize null through the absent flag. For multiple alternatives, validate
kinds, required names, nested values, lengths and scalar ranges without
constructing class instances. A match that recognizes every name in the
input outranks one ignoring any name. This includes names inside every
field, list or fixed-array element and map value. A child that fails rules
out its parent. A child that ignores names makes the parent a partial
match. An object that ignores a name of its own is also partial. Extra
names do not count towards a score. Select the unique highest match.
Zero matches and ties fail. For an object with a and b, a member declaring
both wins over one declaring only a. Two members declaring a and b separately
tie. Construct the selected value once and propagate any constructor failure.
Write the actual member using the language’s type tests. Distinct types with
the same representation may give ambiguous input.

The cases in `test/cases/unions.ts` and `test/cases/nested-unions.ts` cover
selection at the root and across containers, including ties and failures.

## Failures

Throw an Error with a path starting at `$`. Use field names, zero-based
indices and quoted brackets for other names. Syntax failures include a
zero-based UTF-16 position. Report a missing field at its own path and a
constructor failure at its object. Report the first unwritable value at its
path. Reject unsupported types during generation. Never include the full
input in an error.

## Public calls

The complete test run inspects the checked calls in successful installed
clients using the shared JavaScript target reader. Each public function in
`src/index.ts` has its own declaration location. The two writer overloads
must both be called. Missing calls fail the run. The tests in `test/refused`
exercise diagnostics and never count towards this check. Set `TSONIC_USES`
to the path of the JavaScript target’s `test/support/uses.mjs` and
`TSONIC_ROOT` to the compiler root when the checkouts are not siblings.

The check in `test/run.mjs` compares the public modules from `tsonic.json`
and the declarations of `src/index.ts` with the package boundary above.
The only public module is `index.ts`. Every exported function starts at the
beginning of a line. The example in `README.md` is the client in
`test/cases/basic.ts`. Its two writes compare the complete strings.
The full run checks the example, the signatures and the resolved calls
together. For sibling checkouts the reader and compiler are beside `libs`,
one level above the package's parent.

| Client | Required observation |
| --- | --- |
| `test/cases/paths.ts` | Empty and quoted names, nested indices, the first nonfinite value, UTF-16 offsets after a supplementary character, and a failed constructor at its own path |
| `test/cases/objects.ts` | Empty class and map output, indentation of a map with key and value pairs, a borrowed input after both writer calls, and selection by a nullable nested field |
| `test/refused/set.ts`, `test/refused/set.txt` | A set has no type description, so the compiler reports AST02 |
