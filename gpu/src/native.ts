import type { At } from "./device";
import type { NativeQueue } from "./memory";

export declare function each(queue: NativeQueue, count: uint32, kernel: (at: At) => void): void;
