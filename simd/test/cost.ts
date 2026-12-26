import { Vector } from "@tsonic/simd";
import { now, report, handDot, handAdd } from "./control";

function load(data: Slice<float32>, i: uint32, checked: boolean): Vector<float32, 8> {
    if (checked) return Vector.load<float32, 8>(data, i);
    return unsafe(() => Vector.loadAt<float32, 8>(data, i));
}

function dot(a: Slice<float32>, b: Slice<float32>, checked: boolean): float32 {
    if (a.count % 8 !== 0 || a.count !== b.count) throw new Error("dot inputs");
    let total: float32 = 0;
    for (let i: uint32 = 0; i < a.count; i += 8) {
        total += load(a, i, checked).dot(load(b, i, checked));
    }
    return total;
}

function add(a: Slice<float32>, b: Slice<float32>, z: mut<Slice<float32>>, checked: boolean): void {
    if (a.count % 8 !== 0 || a.count !== b.count || a.count !== z.count) throw new Error("multiply-add inputs");
    for (let i: uint32 = 0; i < a.count; i += 8) {
        const value = load(a, i, checked).multiplyAdd(load(b, i, checked), load(z, i, checked));
        if (checked) value.store(z, i);
        else unsafe(() => value.storeAt(z, i));
    }
}

function sample(a: Slice<float32>, b: Slice<float32>, checked: boolean, hand: boolean): void {
    const kind = (hand ? "hand-" : "vector-") + (checked ? "checked-" : "raw-");
    let total: float32 = 0;
    const start = now();
    for (let k = 0; k < 8; k += 1) {
        total += hand ? handDot(a, b, checked) : dot(a, b, checked);
    }
    report(kind + "dot", now() - start);
    if (total !== 114688) throw new Error("dot result");

    let output: float32[] = [];
    for (let i: uint32 = 0; i < a.count; i += 1) output.add(0);
    const next = now();
    for (let k = 0; k < 8; k += 1) {
        if (hand) handAdd(a, b, output, checked);
        else add(a, b, output, checked);
    }
    report(kind + "add", now() - next);
    for (let i: uint32 = 0; i < a.count; i += 1) {
        if (output[i] !== float32(i % 8) * 0.5) throw new Error("multiply-add result");
    }
}

export function main(): void {
    let x: float32[] = [];
    let y: float32[] = [];
    for (let i: uint32 = 0; i < 65536; i += 1) {
        x.add(float32(i % 8) * 0.125);
        y.add(0.5);
    }
    for (let run = 0; run < 6; run += 1) {
        const first = run % 2 === 0;
        sample(x, y, true, first);
        sample(x, y, true, !first);
        sample(x, y, false, !first);
        sample(x, y, false, first);
    }
}
