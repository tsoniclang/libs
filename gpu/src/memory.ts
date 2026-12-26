export declare class NativeQueue implements ImplicitlyCopyable {}
export declare class NativeBuffer<T extends Plain> implements ImplicitlyCopyable {}
export declare class NativeRoom<T extends Plain> implements ImplicitlyCopyable {}

export declare function countOf<T extends Plain>(buffer: NativeBuffer<T>): uint32;
export declare function firstQueue(): NativeQueue | null;
export declare function upload<T extends Plain>(queue: NativeQueue, values: Slice<T>): NativeBuffer<T>;
export declare function download<T extends Plain>(buffer: NativeBuffer<T>): Task<T[]>;
