import type { Grid, Triple } from "./shape";
import type { Buffer, Room } from "./buffer";

export declare class Wave implements ImplicitlyCopyable {
    readonly lane: uint32;
    readonly size: uint32;
    readonly index: uint32;
}

export declare class At implements ImplicitlyCopyable {
    readonly index: uint32;
    readonly global: Triple;
    readonly group: Triple;
    readonly thread: Triple;
    readonly grid: Grid;
    readonly wave: Wave;

    read<T extends Plain>(buffer: Buffer<T>): origins<Slice<T>, buffer>;
    set<T extends Plain>(buffer: Buffer<T>, value: T): void;
    cells<T extends Plain>(buffer: Buffer<T>): Cells<T>;
    shared<T extends Plain, N extends comptime<uint32>>(): Cells<T>;
    shared<T extends Plain>(room: Room<T>): Cells<T>;
    barrier(): void;
    fence(): void;
    fail(message: string): void;
    has(feature: string): boolean;
}

export declare class Cells<T extends Plain> implements ImplicitlyCopyable {
    load(index: uint32): T;
    loadAt(index: uint32): T;
    store(index: uint32, value: T): void;
    storeAt(index: uint32, value: T): void;
    add(index: uint32, value: T): T;
    subtract(index: uint32, value: T): T;
    min(index: uint32, value: T): T;
    max(index: uint32, value: T): T;
    and(index: uint32, value: T): T;
    or(index: uint32, value: T): T;
    xor(index: uint32, value: T): T;
    exchange(index: uint32, value: T): T;
    compareExchange(index: uint32, expected: T, desired: T): T;
}
