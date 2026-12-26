import { unfilled, unfilledArray } from "@tsonic/memory";
import { hrtime, stdout } from "node:process";

function sum(values: Slice<uint8>): uint32 {
    let total: uint32 = 0;
    for (let i: uint32 = 0; i < values.count; i += 1) total += uint32(values[i]);
    return total;
}

export async function bench(name: string): Task<void> {
    let total: uint32 = 0;
    const start = hrtime();
    if (name === "unfilled") {
        for (let i: uint32 = 0; i < 512; i += 1) {
            let values = unsafe(() => unfilled<uint8>(4096));
            for (let j: uint32 = 0; j < 4096; j += 1) values[j] = uint8((j + i) % 256);
            total += sum(values);
        }
    } else if (name === "fixed") {
        for (let i: uint32 = 0; i < 512; i += 1) {
            let values = unsafe(() => unfilledArray<uint8, 4096>());
            for (let j: uint32 = 0; j < 4096; j += 1) values[j] = uint8((j + i) % 256);
            total += sum(values);
        }
    } else throw new Error("Unknown storage case");
    stdout().write(`${hrtime() - start} ${total}\n`);
}
