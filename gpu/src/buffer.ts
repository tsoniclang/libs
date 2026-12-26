import { NativeBuffer, NativeRoom, countOf, download, part } from "./memory";

export class Buffer<T extends Plain> implements ImplicitlyCopyable {
    readonly native: NativeBuffer<T>;
    readonly count: uint32;

    constructor(native: NativeBuffer<T>) {
        this.native = native;
        this.count = countOf<T>(native);
    }

    part(start: uint32, count: uint32): Buffer<T> {
        return new Buffer<T>(part<T>(this.native, start, count));
    }

    read(): Task<T[]> {
        return download<T>(this.native);
    }
}

export class Room<T extends Plain> implements ImplicitlyCopyable {
    readonly native: NativeRoom<T>;

    constructor(native: NativeRoom<T>) {
        this.native = native;
    }
}
