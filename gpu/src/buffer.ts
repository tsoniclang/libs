import { NativeBuffer, NativeRoom, download } from "./memory";

export class Buffer<T extends Plain> implements ImplicitlyCopyable {
    readonly native: NativeBuffer<T>;
    readonly count: uint32;

    constructor(native: NativeBuffer<T>, count: uint32) {
        this.native = native;
        this.count = count;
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
