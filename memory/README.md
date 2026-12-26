# Lists and fixed arrays to fill

Install `@tsonic/memory` with npm in a Tsonic project for JavaScript or Mojo.

```ts
import { unfilled, unfilledArray } from "@tsonic/memory";

export function example(): int32 {
    let page = unsafe(() => unfilled<uint8>(4096));
    for (let i: uint32 = 0; i < page.count; i += 1) page[i] = uint8(i % 256);
    let pair = unsafe(() => unfilledArray<int32, 2>());
    pair[0] = int32(page[20]);
    pair[1] = int32(page[22]);
    return pair[0] + pair[1];
}
```

Each element must be `Plain`. It may contain numbers, fixed arrays or
plain records. The list has the requested count immediately. On both
targets, fill every element in full before reading, copying, lending or
relocating the storage. JavaScript may initialize the storage. Never rely
on the initial contents. If filling fails the container can be dropped.

When elements own resources, use an ordinary list and call `reserve` and `add`.
[Design and checks](docs/design.md)
