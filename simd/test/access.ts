import { Vector } from "@tsonic/simd";

export function main(): void {
    let items: int32[2] = [1, 2];
    const value = new Vector<int32, 2>(1);
    Vector.loadAt<int32, 2>(items, 0);
    value.storeAt(items, 0);
}
