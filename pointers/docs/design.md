# Plain addresses and allocation

[Storage and addresses](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/target-access/30-memory.md)
defines the contracts, including the owner's last visible use. Mojo and Rust provide native addresses. JavaScript reports LINK07 at the import.

## Files and calls

`src/index.ts` owns Pointer, Allocator, Heap, AllocatedList and AllocatedBox.
`src/index.rules.json` requires acknowledgement on raw operations, release
of a heap block and construction with an allocator. The list and box each
borrow the allocator for reading. Neither exposes a raw address. The constructor
acknowledgement covers the allocator's future behavior, including its
promise to release a valid block without throwing. A list reserves first,
transfers only initialized values, installs the block and returns the old
one with its original count. A failed allocation leaves the owner intact.

`src/index.mojo` wraps a native address. The empty `src/__init__.mojo`
marks a package. `pointer` takes the first address of a mutable view.
The address may escape, the Tsonic loan ends at the call. The caller
must keep the source alive and stationary. `offset` counts elements.
`read` and `write` transfer a complete plain representation. None retains
the input, synchronizes threads, calls another Tsonic function or checks
bounds. Under the stated conditions they cannot fail.

The private native operations are as follows.

| Operation | Responsibility |
| --- | --- |
| `heapAllocate` | Check the byte size and allocate aligned storage, using a sentinel when no bytes are needed. |
| `freeBlock` | Return a block to the heap, skipping a sentinel. |
| `copyPrefix` | Copy initialized elements between nonoverlapping blocks. |
| `view` | Form a read-only slice of the initialized prefix with the lifetime of the owner's address field. |
| `edit` | Form the mutable suffix after `slice(start)` checks the start. The mutable address field supplies its lifetime. |

The no-argument `slice()` reads. The mutable overload takes a start, with
zero for the full view. `pop()` reads one element and reduces the count,
or returns null for an empty list. `clear()` sets the count to zero.
Neither returns storage to the allocator. An empty owner holds a dangling
sentinel until its first reservation. No heap allocation occurs for zero.

The heap is safe to use from any thread. On Rust both an invalid allocation layout
and a null allocation produce a catchable failure. Mojo checks the size
before allocation. Other operations need only the caller's live allocation
and access rights, including exclusive access on write. No operation
retains a Tsonic input or calls out. The view borrows from the owner and
never outlives it. A pointer cannot be sent to another thread.

## Rust provider

The native root exposes index.rs. Pointer is transparent over a raw
mutable pointer. It keeps the provenance of the original range. It
implements neither Send nor Sync. Read inputs borrow the pointer wrapper,
including receivers, release and prefix transfer. A write copies one Plain
element from its read input. Both view and edit borrow the pointer
field for the lifetime of their slice. The caller proves that the
selected elements are initialized and remain accessible for that loan.
The compiler checks Plain and the 16-byte alignment ceiling. The heap
uses the ordinary array layout for allocation and release. Zero-sized
blocks use an aligned dangling pointer and need no release.

## Checks

`../memory/test/run.mjs` builds installed clients from `test/cases` and
`test/refused`. Apply the
[host memory check](https://github.com/tsoniclang/tsonic-mojo/blob/main/docs/design/lld/08-tests.md#memory-checks)
and check refusal at import on JavaScript. A client allocator tracks every allocation and release, and
two lists share a bounded arena. It keeps the current count in the first
word and updates that word through a pointer. No call overlaps another,
and the pointer prevents sharing the arena across threads. One failed
growth must leave the initialized prefix and current count unchanged. The comparison
under `test/cost` uses an arena with a direct Mojo implementation.
