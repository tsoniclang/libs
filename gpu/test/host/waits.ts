import { Gpu, type Buffer } from "gpu:core";
import { schedulerWait } from "node:timers/promises";

function abandon(buffer: Buffer<uint32>): void {
    const pending = buffer.read();
}

export async function main(): Task<void> {
    const gpu = await Gpu.first();
    if (gpu === null) throw new Error("No device");
    const values = gpu.empty<uint32>(65536);
    gpu.each(values.count, at => at.set(values, at.index));
    abandon(values);
    const pending = values.read();
    await schedulerWait(1);
    const result = await pending;
    await gpu.done();
    if (result[65535] !== 65535) throw new Error("Dropped wait interfered");
}
