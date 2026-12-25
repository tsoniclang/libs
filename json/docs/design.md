# Typed JSON

The package owns JSON syntax and conversion. The frontend owns type descriptions,
typed code generation and ownership checks under LLD 13, 20, 22 and 23.
The same Tsonic source serves each supported target. The package manifest
enables JavaScript and Mojo. The package has no runtime dependency on a platform
parser. Reading a number through a platform floating-point value would lose
some 64-bit integers. Building a dictionary first would hide duplicate keys.

## Package boundary

The npm package is `@tsonic/json` 0.1.0. Clients install it independently
and import its public functions from `@tsonic/json`. The archive contains the Tsonic
source, its manifest, package metadata and README.

| File | Responsibility |
| --- | --- |
| package.json | Installed package contents and test command |
| tsonic.json | Package name, supported targets and private modules |
| src/index.ts | The public functions below |
| src/reader.ts | Syntax, document tokens, lookup, positions and input paths |
| src/generate.ts | Typed readers, union selection and typed writers |
| src/writer.ts | Output fragments, indentation and output paths |
| src/path.ts | String quoting, field names in paths and the path depth limit |
| test/support/structure.mjs | Compare the module map, public boundary, import order, inventories and limits with the checkout |
| test/support/run.mjs | Build and run independent clients in test/cases and check diagnostics in test/refused |
| README.md | Client example and supported values |

`parse<T>(source: string): T` reads one complete value and returns an owned
result. `stringify<T>(value: T): string` borrows its input and returns compact
JSON. `stringify<T>(value: T, indent: uint32): string` uses that many spaces
per level, a newline before each item and closing delimiter of a nonempty
container, and a space after each colon. Zero means compact output.

In a quoted control escape each hexadecimal digit comes from a number
between 0 and 15. Its code point must be ASCII. Failure of that conversion
is an internal error. Omitting a digit would produce invalid JSON.

## Structure

The package provides one importable module. The typed functions call a
generator which uses the reader and writer. Both use path formatting.
Imports between files must have no cycle. The table above gives the full
paths of the package and runner files. The test tables name the clients
and their companions.

| Module folder | Owns | May import | Public files | Part | Tests |
| --- | --- | --- | --- | --- | --- |
| `src` | Typed JSON input and output | — | `index.ts` | Typed functions, reading and writing, unions and failures | `test/cases`, `test/refused` |

| Test folder | Files |
| --- | --- |
| `test/cases` | `test/cases/basic.ts`, `test/cases/classes.ts`, `test/cases/collections.ts`, `test/cases/construct.ts`, `test/cases/depth.ts`, `test/cases/errors.ts`, `test/cases/nested-unions.ts`, `test/cases/numbers.ts`, `test/cases/objects.ts`, `test/cases/optional.ts`, `test/cases/paths.ts`, `test/cases/syntax.ts`, `test/cases/unions.ts` |
| `test/refused` | `test/refused/finish.ts`, `test/refused/finish.txt`, `test/refused/hidden.ts`, `test/refused/hidden.txt`, `test/refused/incomplete.ts`, `test/refused/incomplete.txt`, `test/refused/internal.ts`, `test/refused/internal.txt`, `test/refused/private.ts`, `test/refused/private.txt`, `test/refused/set.ts`, `test/refused/set.txt` |

A file has at most 600 lines, preferably 500. A folder has at most 20
units, preferably 15. Count a file and companions such as `x.ts`,
`x.rules.json`, `x.mjs` and `x.out` once. Subfolders do not count.
Group three or more names starting with the same word under that word.
Divide by subject. Only test tools use `support`. The names `internal`,
`misc`, `common` and `helpers` give no subject. Tests belong below
their subject, never directly in `test`. The runner checks these rules,
the declared public files and all file lists before running the clients.

## Typed functions

At compile time, inspect one level of `ast<T>()` for each closed type. Use
`code` with a typed arrow and the ordered child type references. Child calls
use the same generic functions. A recursive class containing a list of itself
therefore reuses its closed instance. Quote field names in generated literals.
The input document never contributes program text.

### Generator cases

The compiler evaluates `src/generate.ts`. The installed clients exercise
the selected code. The table names the type forms used to select each path.
Case names refer to `test/cases` unless marked as refusals.

| Decision | Type forms and expected results | Clients |
| --- | --- | --- |
| Scalar conversion | null, boolean and string tokens, signed and unsigned integers of all four widths, two floating types. Check bounds, exact text and invalid tokens. | numbers.ts, syntax.ts, unions.ts |
| Sequence | Variable lists, empty and nonempty fixed arrays. Check fixed length, nested elements and selection within a union. | collections.ts, errors.ts, nested-unions.ts, unions.ts |
| Dictionary | String keys select objects. Other keys select pairs. Test both forms inside unions, duplicate keys, wrong lengths, empty and indented output. | collections.ts, objects.ts, nested-unions.ts, unions.ts |
| Member lookup | Required members, missing nullable fields, a null-only field, explicit null and nested nullable selections. | basic.ts, optional.ts, objects.ts, classes.ts |
| Object generation | Empty and populated classes and records, recursive and owned fields, constructor order, rest and nullable inputs, constructor failure, cleanup and exact field order. | classes.ts, construct.ts, objects.ts, paths.ts |
| Class refusal | Hidden fields, finish obligation, nonpublic constructor and constructor missing a public field. | refused/hidden.ts, refused/finish.ts, refused/private.ts, refused/incomplete.ts |
| Union dispatch | Single nullable member, several alternatives, exact and partial matches, ambiguous and missing alternatives. No construction of unselected members. Check each writer arm. | unions.ts, nested-unions.ts, optional.ts, objects.ts, construct.ts |
| Type descriptions | Set has no description and the compiler rejects it before generation. | refused/set.ts |

LLD 22 enumerates every basic name and reserves `LaterType` without a
constructible value. The two errors for an unknown scalar or description
name the unexpected BasicType or reserved LaterType and identify the
compiler type description as its source. The generator emits arrows for reading, writing
and ranking only.

## Reading and writing

Validate the complete input before constructing values. An iterative scanner
records a value’s kind, text or number spelling, input position, parent, name
or index, size and the first token after its subtree. Parent links track open
containers. Count UTF-16 code units as the scanner advances. An input
character above U+FFFF contributes two units, every other character one.
Store the current count at the start of a token and report it on errors.

Both directions admit at most 1,000 nested containers, counting each
object and array, including the outermost. Before entering another,
report "nested more than 1000 deep" at its path. This keeps recursively
generated code within the stacks of both targets. The scanner counts open
containers even inside ignored fields. The writer uses the length of its
path when starting a container. A scalar at depth 1,000 is valid.
The same check covers a map encoded as an array of pairs.

Each object indexes its decoded names once. Token zero stands for
an omitted nullable field. The root is token one. Skip a validated subtree by
its end index. Typed readers borrow the document.

Reject malformed numbers, invalid escapes, unpaired surrogates, duplicate
decoded names and trailing input even in documents with ignored fields.
The quoting pass stops when the scalar and its next position are absent.
The writer collects fragments, tracks its current path, builds its indentation
unit on demand and joins once. Render paths only on error. Read path
segments in reverse index order without popping them. Decode a high
surrogate only with a following low surrogate. The scalar conversion
rejects a lone low surrogate. A truncated escape reports the offset at
the end of the input.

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
Write the actual member using the language’s type tests. The typed reader validates
the winner once. After each earlier member has been excluded, the last
member is the only possible reader or writer. Distinct types with the
same representation may give ambiguous input.

The cases in `test/cases/unions.ts` and `test/cases/nested-unions.ts` cover
selection at the root and across containers, including ties and failures.
A record in an outer choice can itself contain a choice of two non-null
types. A unique match on the inner field selects the record. An inner
tie gives that record no rank, so the outer choice can fail with no
matching member.

## Failures

Throw an Error with a path starting at `$`. Use field names, zero-based
indices and quoted brackets for other names. Syntax failures include a
zero-based UTF-16 position. Report a missing field at its own path and a
constructor failure at its object. Report the first unwritable value at its
path. Reject unsupported types during generation. For a class rejected by a generator guard, require CONST04 at the client call with the reason thrown by the guard and the guard line in the related locations. Never include the full
input in an error.

## Public calls

The complete test run inspects the checked calls in successful installed
clients using the shared JavaScript target reader. The default run uses
JavaScript. Setting `TSONIC_DRIVER` selects the Mojo installed client driver
and runs both an optimized build and one with the address checker. Each
run uses a fresh folder and checks all results, status codes and resolved
public calls independently. Successful programs have empty output. A
refusal requires build exit status 1 and the same diagnostic on both
targets. Each public function in
`src/index.ts` has its own declaration location. The two writer overloads
must both be called. Missing calls fail the run. The tests in `test/refused`
exercise diagnostics and never count towards this check. Set `TSONIC_USES`
to the path of the JavaScript target’s `test/support/uses.mjs` and
`TSONIC_ROOT` to the compiler root when the checkouts are not siblings.

The check in `test/support/run.mjs` compares the public modules from `tsonic.json`
and the declarations of `src/index.ts` with the package boundary above.
The only public module is `index.ts`. Every exported function starts at the
beginning of a line. The example in `README.md` is the client in
`test/cases/basic.ts`. Its two writes compare the complete strings.
The full run checks the example, the signatures and the resolved calls
together. For sibling checkouts the reader and compiler are beside `libs`,
one level above the package's parent.

| Client | Required observation |
| --- | --- |
| `test/cases/syntax.ts` | Truncated escapes, both surrogate errors, hexadecimal digits of both cases, escaped controls, embedded NUL and rejection of invalid UTF-8 at string construction |
| `test/cases/numbers.ts` | Every integer width and its limits, signed zero, exponent overflow, largest decimal exponent, minimum subnormal and a 17-digit round trip |
| `test/cases/depth.ts` | At depths 1,000, 1,001 and 100,000, read and write a chain of objects with child lists and check the path of the first rejected container |
| `test/cases/unions.ts` | First, middle and final alternatives on both input and output, malformed map pairs and nested kind mismatches |
| `test/cases/paths.ts` | Empty and quoted names, nested indices, the first nonfinite value, UTF-16 offsets after a supplementary character, and a failed constructor at its own path |
| `test/cases/objects.ts` | Empty class and map output, indentation of a map with key and value pairs, a borrowed input after both writer calls, and selection by a nullable nested field |
| `test/refused/set.ts`, `test/refused/set.txt` | A set has no type description, so the compiler reports AST02 |
