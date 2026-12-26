# Plain addresses and allocation

[Storage and addresses](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/target-access/30-memory.md)
defines the contracts, including the owner's last visible use. Mojo and C#
provide this package. JavaScript reports LINK07 at the import.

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

The heap is safe to use from any thread. Only the size check can raise a
recoverable error. Other operations need only the caller's live allocation
and access rights, including exclusive access on write. No operation
retains a Tsonic input or calls out. The view borrows from the owner and
never outlives it. A pointer cannot be sent to another thread.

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

## C# addresses

The pointers.csproj provider in src/index.cs uses the generated unmanaged
element type. The compiler enforces at most 16-byte alignment. NativeMemory
supplies that alignment on supported 64-bit hosts. A zero count has a null
base. The heap checks the byte extent and translates allocation failure to
InvalidOperationException for the adapter. It leaves the old block live.
Flat blocks use uninitialized storage and disjoint native prefix copies.

For descriptors the compiler supplies both physical copy and end functions.
Storage starts zeroed. Reading duplicates a claim. Writing duplicates the
incoming claim before releasing the old one. Growth copies only initialized
elements. Freeing visits the entire capacity in reverse, including any stale
claims after a pop. Offset preserves the two operations. A view or edit
returns an address and count without taking ownership.

The probe in test/native/Probe.cs checks alignment, borrowed offsets, empty
storage, replacement, prefix transfer and release accounting. It compares
copying 65,536 unsigned words with a direct NativeMemory.Copy.

Run the native probe from the package directory with
`dotnet publish pointers.csproj -c Release -p:Probe=true -o .temp/probe`
and execute `.temp/probe/pointers`. The normal build includes only the provider.
The probe checks results and prints provider and direct C# ticks for
15 alternating pairs after warmup. Divide the two minima. The limit is 1.10.
This measures the native entry, excluding compiler adapters.
