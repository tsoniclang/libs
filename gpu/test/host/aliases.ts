import { Gpu, line } from "gpu:core";

export async function main(): Task<void> {
    const gpu = await Gpu.first();
    if (gpu === null) throw new Error("No device");
    const all = gpu.buffer<uint32>([1, 2, 3, 4, 0, 0, 0, 0]);
    const input = all.part(0, 4);
    const output = all.part(4, 4);
    const overlap = all.part(3, 4);
    let refused = false;
    try {
        gpu.each(4, at => at.set(overlap, at.read(input)[at.index]));
    } catch (error) {
        refused = true;
    }
    if (!refused) throw new Error("Overlapping views");
    gpu.each(4, at => {
        if (at.has("tiles")) at.set(overlap, 1);
        else at.set(output, at.read(input)[at.index]);
    });
    if ((await output.read())[3] !== 4) throw new Error("Inactive view conflicted");
    const room = gpu.room<uint32>(4);
    gpu.run(line(1, 4), at => {
        const local = at.shared<uint32, 4>();
        const more = at.shared(room);
        local.store(at.index, at.read(input)[at.index]);
        more.store(at.index, 10);
        at.barrier();
        at.set(output, local.load(3 - at.index) + more.load(at.index));
    });
    const result = await output.read();
    if (result[0] !== 14 || result[3] !== 11) throw new Error("Independent ranges");
}
