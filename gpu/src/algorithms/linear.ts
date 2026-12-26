import type { Buffer, Gpu } from "../core";
import { min as smaller, max as larger } from "../math";

export type Numeric = int8 | int16 | int32 | int64 | uint8 | uint16 | uint32 | uint64 | float16 | bfloat16 | float32 | float64;

export function map<T extends Plain, R extends Plain>(
    gpu: Gpu, from: Buffer<T>, to: Buffer<R>, change: (value: T) => R
): void {
    if (from.count !== to.count) throw new Error("GPU map lengths differ");
    gpu.each(from.count, at => at.set(to, change(at.read(from)[at.index])));
}

export function zip<A extends Plain, B extends Plain, R extends Plain>(
    gpu: Gpu, left: Buffer<A>, right: Buffer<B>, to: Buffer<R>, join: (left: A, right: B) => R
): void {
    if (left.count !== right.count || left.count !== to.count) throw new Error("GPU zip lengths differ");
    gpu.each(to.count, at => at.set(to, join(at.read(left)[at.index], at.read(right)[at.index])));
}

function pair<T extends Plain>(gpu: Gpu, from: Buffer<T>, to: Buffer<T>, join: (left: T, right: T) => T): void {
    gpu.each(to.count, at => {
        const items = at.read(from);
        const left = at.index * 2;
        if (left + 1 < from.count) at.set(to, join(items[left], items[left + 1]));
        else at.set(to, items[left]);
    });
}

async function result<T extends Plain>(values: Buffer<T>): Task<T> {
    if (values.count === 0) throw new Error("Cannot reduce an empty GPU buffer without an identity");
    let single = await values.read();
    return single.remove(0);
}

function fold<T extends Plain>(gpu: Gpu, values: Buffer<T>, join: (left: T, right: T) => T): Task<T> {
    let from = values;
    while (from.count > 0) {
        const count = from.count / 2 + from.count % 2;
        const to = gpu.empty<T>(count);
        pair(gpu, from, to, join);
        from = to;
        if (count === 1) break;
    }
    return result(from);
}

async function immediate<T extends Plain>(value: owned<T>): Task<T> {
    return move(value);
}

export function reduce<T extends Plain>(
    gpu: Gpu, values: Buffer<T>, identity: owned<T>, join: (left: T, right: T) => T
): Task<T> {
    if (values.count === 0) return immediate<T>(move(identity));
    return fold(gpu, values, join);
}

export function sum<T extends Numeric>(gpu: Gpu, values: Buffer<T>): Task<T> {
    if (values.count === 0) return immediate<T>(0);
    return fold<T>(gpu, values, (a, b) => a + b);
}

export function min<T extends Numeric>(gpu: Gpu, values: Buffer<T>): Task<T> {
    return fold<T>(gpu, values, (a, b) => smaller<T>(a, b));
}

export function max<T extends Numeric>(gpu: Gpu, values: Buffer<T>): Task<T> {
    return fold<T>(gpu, values, (a, b) => larger<T>(a, b));
}

function totals<T extends Numeric>(gpu: Gpu, from: Buffer<T>, to: Buffer<T>, span: uint32): void {
    gpu.each(from.count, at => {
        const values = at.read(from);
        const i = at.index;
        at.set(to, i < span ? values[i] : values[i - span] + values[i]);
    });
}

export function scan<T extends Numeric>(gpu: Gpu, values: Buffer<T>): Buffer<T> {
    const count = values.count;
    const first = gpu.empty<T>(count);
    totals(gpu, values, first, 1);
    if (count <= 2) return first;
    let source = first;
    let target = gpu.empty<T>(count);
    let span: uint32 = 2;
    while (span < count) {
        totals(gpu, source, target, span);
        if (span >= count - span) return target;
        const previous = source;
        source = target;
        target = previous;
        span *= 2;
    }
    return source;
}
