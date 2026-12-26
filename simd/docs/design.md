# Processor and device vectors

[Part 29](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/target-access/29-simd.md)
defines the shared vector contract. The ordinary package `@tsonic/simd`
exports `Vector`, `Mask` and the nine whole-number functions of part 29. The `gpu:core` re-export resolves to these
same identities. Both packages import `numeric_type` from
`tsonic_runtime.number` to select a Mojo DType. CPU programs require
neither a device nor a second Tsonic package.

| Files | Owner | Imports within the package |
| --- | --- | --- |
| `index.ts` | Public names | vector, whole |
| `whole.ts`, `whole.rules.json`, `whole.mojo`, `whole.mjs` | Whole-number bitwise operations, shifts and saturation | vector |
| `vector.ts`, `vector.rules.json`, `vector.mojo`, `vector.mjs` | Vector, Mask, lane storage and arithmetic | none |

`src/__init__.mojo` makes this a Mojo package. `tsonic.json` and
`package.json` list the modules, three targets and shipped files.
The ordinary library limits apply. Keep every file at most 600 lines,
functions at most 60 lines, up to five inputs excluding the receiver
and 20 names per folder after grouping companions.

## Storage and operations

The private `Packed<T, N>` stores a snapshot of N numeric values. The
count is a static uint32 and the alignment is that of T. In Mojo an
array of N adjacent elements supports vector operations on blocks whose
length is a power of two. For an odd tail the scalar operations reach
only the remaining elements. A comparison produces zero or one in each
byte of the mask. Any nonzero input byte selects the receiver. Mask
storage has the same shape as the other byte vectors. For both types,
`get` checks the index in Tsonic. It reads one valid element with
`Packed.lane`, reserving an ordinary array access for the failure path.

The JavaScript side receives a numeric code for the lane type. Typed
arrays keep the widths. Use `Math.imul` for 32-bit integer products.
For bfloat16 the input to a typed array already has its exact value
and the Tsonic scalar operations perform each rounding. For multiply-add,
Mojo may fuse the two operations. JavaScript first rounds at the lane
width for multiplication, then again for addition.

The shared source owns integer division, conversions and the order of
the reductions. `Packed.ordered` accumulates a short vector in lane
order in registers on Mojo. Larger vectors use the same left fold.
JavaScript rounds after every addition with one element of the typed
array. The bfloat16 fold remains in the shared source.
Each conversion follows a closed branch for the destination type, then
`typedLane` returns the converted scalar unchanged. Dot multiplies the
lanes before adding in increasing order, starting at zero. Min and max
start at the first value, keeping the earliest equal value and a NaN
once encountered. Empty input fails at the read of lane zero.

`lanes()` takes an independent snapshot of the vector. Use one snapshot
per input to each whole-number operation. Saturation compares the wrapped
result with the first input. Adding a positive value or subtracting a
negative value cannot make a result smaller unless it has wrapped. The
opposite applies for a negative change. Clamp at the affected endpoint.
An unsigned lane has zero for its minimum. For addition, Mojo uses
the signed or unsigned saturating addition intrinsic. Its packed operations
also implement AND and the left shift. JavaScript uses the same lane width
and clamps the exact sum, using BigInt for 64-bit lanes. The mask queries count nonzero
bytes. For a shuffle read the constant positions in order, checking the
array subscript in the selected vector.

## Rust lanes

The Rust root links vector.rs and whole.rs. Packed is a transparent
array with scalar alignment. Complete blocks use std::arch SSE2 on
x86-64 or NEON on AArch64 for float32 and float64. Scalar tails use
the same operators. Multiply-add rounds each operation separately.
The reduction folds from zero in index order, wrapping at integer
lane width. Short floats use the runtime scalar types. The whole
operations use integer AND, wrapping shift and saturating addition.
Inactive mask lanes never form an address into the source.

## Access

`load` and `store` check the complete range before entering the two
native primitives. Reject a start past the end before subtracting.
The width must fit in the difference. A rejected write leaves every
element intact. An empty range at the end takes no address.
`loadAt` and `storeAt` require the caller to prove the range at the
call, including in test mode. Both pairs address an element relative
to the start of the slice. The mutable slice changes in place. Storage
never escapes or crosses a thread boundary. These four host operations
take no device position. Kernel programs use buffers of vectors.

Before a gather or scatter check every index against the slice count.
The private `within` uses a block maximum where possible. The empty
list of positions fits any count. Use the same test for a permutation.
The checked `maskedLoad` calls `masked` only after validation. Mojo
uses the mask to load each block with its fallback and skips blocks
without active lanes before forming an address.
Before a masked load or store check only the active offsets. An inactive
lane takes its fallback or leaves the destination unchanged. The At forms
acknowledge the caller's obligation to prove all active positions in range
and access each selected element with a single unsafe subscript, except for
the native gather. As with `loadAt`, the native gather reads the supplied
positions without another check. For a single-vector shuffle, check positions
in Tsonic and unroll small permutations on Mojo so that constant positions
are visible when choosing the instruction. Repeated
scatter indices observe the last write in lane order.

## Checks

`test/values.ts` checks all twelve kinds, widths across native blocks,
slice offsets and boundaries, an unchanged output after a failed store,
wraparound, both mask directions, casts and order of reduction. Run
`test/lanes.ts` with the
[host memory check](https://github.com/tsoniclang/tsonic-mojo/blob/main/docs/design/lld/08-tests.md#memory-checks)
on Mojo as well. Linux checks masked loads at the end of an allocation
with AddressSanitizer. macOS checks for leaks at exit.
`test/lanes.ts` checks bit operations, shifts, both saturation directions,
permutations, masks, repeated positions, failed writes and active offsets.
`test/access.ts` checks acknowledgement at all six calls.
`test/whole.ts` checks refusal of a floating argument to a whole-number function.
`test/run.mjs` installs an isolated CPU client with either backend.
`test/cost.ts` computes dot products, multiply-add, shuffle of constant
positions, saturating addition and masked loads over slices.
`test/control.ts` declares the timer, reporting and the comparison functions
of `test/control.mjs` and `test/control.mojo`. Their calls have the contracts
in `test/control.rules.json`. Each receives the same inputs as the Tsonic
program. Validate the run length and width before entering a hand loop.
The checked loop also tests the range for each vector. The unchecked loop
advances from zero to the end in exact multiples of the vector length.
Each timed dot contributes to a sum that the program checks. Every timed
multiply-add updates the previous destination. Check all elements at the end.
Warm up once, then compare the best of fifteen times on each side.
Check every result before comparing times. Part 29 sets the 1.10 goal
for Mojo. On JavaScript the times are informative. Node has no native
vector instructions for this API, so the implementation takes snapshots
and uses scalar operations for portability. Keep the same checks of the
results on both targets.
The kernel program of the GPU package tests both import paths and uses
a vector as a buffer element.
