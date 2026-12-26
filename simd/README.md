# Tsonic vectors and masks

Install `@tsonic/simd` with npm in a Tsonic project for JavaScript or Mojo.

```sh
npm install @tsonic/simd
```

The element type and lane count are part of the type. A load takes a
snapshot. The offset counts elements relative to the input slice.

```ts
import { Vector } from "@tsonic/simd";

export function total(values: Slice<float32>): float32 {
    const weights = new Vector<float32, 4>([1, 2, 3, 4]);
    return Vector.load<float32, 4>(values, 0).dot(weights);
}
```

Use `load` and `store` to check all lanes before touching the slice.
An author using `unsafe(() => Vector.loadAt<float32, 4>(values, i))` or
`unsafe(() => weights.storeAt(output, i))` must establish that at least
four lanes remain starting at `i`. This requirement also holds with `--test`.

Arithmetic works lane by lane. `a.multiplyAdd(b, c)` computes `a * b + c`
and may fuse the floating operations on Mojo. `a.less(b)` and `a.equal(b)`
return masks. `a.choose(mask, b)` keeps the lanes of `a` with a true mask.
`sum` and `dot` accumulate in increasing lane order. `min` and `max` need
a nonempty vector. `cast<T>` applies the ordinary conversion to every lane.

The GPU package re-exports these same types in `gpu:core`. A program using
only this package needs no GPU or MAX.
