import { Buffer } from "./buffer";
import type { At } from "./device";
import { NativeQueue, firstQueue, upload } from "./memory";
import { each } from "./native";

export { Buffer, Room } from "./buffer";
export { At, Cells, Wave } from "./device";
export { Grid, Triple } from "./shape";

export class Gpu implements ImplicitlyCopyable {
    private readonly native: NativeQueue;

    private constructor(queue: NativeQueue) {
        this.native = queue;
    }

    static async first(): Task<Gpu | null> {
        const queue = firstQueue();
        if (queue === null) return null;
        return new Gpu(queue);
    }

    buffer<T extends Plain>(values: Slice<T>): Buffer<T> {
        return new Buffer<T>(upload<T>(this.native, values), values.length);
    }

    each(count: uint32, kernel: (at: At) => void): void {
        each(this.native, count, kernel);
    }
}
