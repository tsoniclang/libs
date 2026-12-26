import { Gpu } from "gpu:core";

export async function main(): Task<void> {
    const gpu = await Gpu.first();
    if (gpu === null) throw new Error("No device");
    const output = gpu.empty<uint32>(1);
    gpu.each(1, at => {
        at.fail("first note");
        at.cells(output).store(8, 99);
    });
    const earlier = gpu.mark();
    gpu.each(1, at => at.cells(output).store(1, 46));
    let count: int32 = 0;
    try {
        await earlier.reached();
    } catch (error) {
        if (error.message.includes("first note") && error.message.includes("main.ts:")) count += 1;
    }
    try {
        await gpu.done();
    } catch (error) {
        if (error.message.includes("index")) count += 1;
    }
    await earlier.reached();
    gpu.each(1, at => at.set(output, uint32(7) / at.index));
    try {
        await output.read();
    } catch (error) {
        if (error.message.includes("division")) count += 1;
    }
    if (count !== 3) throw new Error("Wrong error sequence");
    gpu.each(1, at => at.set(output, 9));
    if ((await output.read())[0] !== 9) throw new Error("Device did not recover");
}
