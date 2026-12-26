# Unfilled storage

[Storage and addresses](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/target-access/30-memory.md)
defines the two constructors, the element bound and the conditions on use.
The package includes JavaScript, Mojo and Rust providers.

## Files and calls

In `src/index.ts`, `unfilled` and `unfilledArray` select storage from the
element type. The private `listMemory` and `arrayMemory` adapters take a
count and a representation number. The latter gets the same extent as a
static argument. Number 1 means bytes, 2 means fixed half precision and
0 means ordinary elements. The two JavaScript operations in `src/index.mjs`
make a Uint8Array, a Float16Array or an Array respectively. The Mojo
operations in `src/index.mojo` use a List with an uninitialized length or
a fixed Array with its extent in the type. They need no representation
number. The empty `src/__init__.mojo` marks a package.

`src/index.rules.json` records the public promise to fill before use.
Each adapter makes fresh storage with no callback, shared variable or
retained input. Either may run on any thread. The dynamic form checks
the element count against the representable native byte size and can
fail. The fixed form needs no dynamic size calculation. The Rust provider in src/index.rs checks the complete
array layout. It uses the global allocator's alloc_zeroed and transfers
the block to Vec with the original length and capacity. This lets the
system provide lazy zero pages. Empty lists and zero-sized elements
require no allocation. Layout and allocation failures are catchable. Fixed arrays have a static extent, and allocation failure
terminates the program. The binding proves that the closed Plain type
allows zero bits and has no release obligation. Rust initializes the
storage before publishing its length. The caller must still fill every
element before reading or relocating it.

## Checks

`test/run.mjs` installs this package and the separate pointers package
in temporary applications and runs the programs under `test/cases`.
Programs in `test/refused` must give the stated diagnostics. Use both
the optimized native build and the
[host memory check](https://github.com/tsoniclang/tsonic-mojo/blob/main/docs/design/lld/08-tests.md#memory-checks).
The comparison under
`test/cost` fills unfilled storage and checks the same total on each
target against a direct loop. Compare the same 4,096-element list of
uint32 values twice, once using unfilled space and once after a resize
filled with zeroes. On JavaScript the handwritten controls are an array
with empty slots and an array filled with zeroes. Time initialization
along with the same user writes and checksum in each case. The runner
also accepts the arena comparison from the pointers package.

The JavaScript limit for both `words` and `zeroed` is 1.5 times the
handwritten loop. Tsonic wraps each addition to uint32. The handwritten
loop adds JavaScript numbers. In `zeroed`, Tsonic grows an empty list
and the handwritten program constructs a sized array.

The Mojo `unfilled` byte list limit is 1.5 times the handwritten time.
Both programs allocate 4,096 bytes once per iteration, write and sum all
bytes, release the list and repeat 512 times. Neither grows or copies it.
At `-O3` the two inner loops use the same instructions apart from register
choices. On a Ryzen 9 5900X the timing followed the placement of those
loops. Linking the same two object files a second time with a 16-byte
offset changed the Tsonic to handwritten ratio from 1.361 to 0.701.
Comparing loops at equal offsets modulo 32 gave 1.007 at offset 0 and
0.947 at offset 16. The ordinary test uses the unmodified binaries and
checks every result. Other Mojo memory pairs retain the 1.1 limit.
