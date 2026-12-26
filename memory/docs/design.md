# Unfilled storage

[Storage and addresses](https://github.com/tsoniclang/tsonic/blob/main/spec/current/lld/target-access/30-memory.md)
defines the two constructors, the element bound and the conditions on use.
JavaScript, Mojo and C# provide this package.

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
fail. The fixed form needs no dynamic size calculation. The dynamic operation can report allocation failure on C#.
Exhaustion of fixed storage ends the process.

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

## C# storage

The memory.csproj provider in src/index.cs returns fixed arrays through 4096 bytes as the generated inline value.
Default initialization leaves descriptor slots empty. Lists and larger
fixed arrays transfer a native address and
unsigned element count. Empty storage has address zero. The caller adopts
the result and frees it with NativeMemory.Free. Even an unmanaged type may
contain counted descriptors. NativeMemory.AllocZeroed gives them empty
claims and lets the system supply fresh zero pages without a separate fill
loop. A managed array could not transfer ownership through this ABI.
The source still requires initialization before use.

The fixed extent is checked before allocation. The dynamic operation
translates an allocation failure to InvalidOperationException so the
adapter can deliver a Tsonic error. The fixed operation cannot fail by
contract. Exhaustion there calls FailFast.

The probe in test/native/Probe.cs covers empty storage, descriptor slots,
fixed half precision and mismatched extents. It compares reserving and
releasing 16 MiB with the same native allocator called directly.

Run the native probe from the package directory with
`dotnet publish memory.csproj -c Release -p:Probe=true -o .temp/probe`
and execute `.temp/probe/memory`. The normal build includes only the provider.
The probe checks results and prints provider and direct C# ticks for
15 alternating pairs after warmup. Divide the two minima. The limit is 1.10.
This measures the native entry, excluding compiler adapters.
