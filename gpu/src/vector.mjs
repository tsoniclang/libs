const arrays = [
    Int8Array, Int16Array, Int32Array, BigInt64Array, Uint8Array, Uint16Array,
    Uint32Array, BigUint64Array, Float16Array, Float32Array, Float32Array, Float64Array
];

export class Packed {
    constructor(values, kind) {
        this.data = new arrays[kind](values);
    }
    static lanes(self) { return self.data.slice(); }
    static plus(self, other) { return self.data.map((x, i) => x + other.data[i]); }
    static minus(self, other) { return self.data.map((x, i) => x - other.data[i]); }
    static times(self, other) {
        if (self.data instanceof Int32Array || self.data instanceof Uint32Array) {
            return self.data.map((x, i) => Math.imul(x, other.data[i]));
        }
        return self.data.map((x, i) => x * other.data[i]);
    }
}

export function typedLane(value, destination) { return value; }
