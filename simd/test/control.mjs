export const now = () => performance.now() * 1e6;
export function report(name, value) { console.log(name, value); }

function range(data, start) {
    if (start > data.count || data.count - start < 8) throw new Error("The vector exceeds the slice");
}

export function handDot(a, b, checked) {
    if (a.count % 8 || a.count !== b.count) throw new Error("dot inputs");
    let total = 0;
    for (let i = 0; i < a.count; i += 8) {
        if (checked) {
            range(a, i);
            range(b, i);
        }
        let block = 0;
        for (let j = 0; j < 8; j++) {
            block = Math.fround(block + Math.fround(a.data[a.start + i + j] * b.data[b.start + i + j]));
        }
        total = Math.fround(total + block);
    }
    return total;
}

export function handAdd(a, b, z, checked) {
    if (a.count % 8 || a.count !== b.count || a.count !== z.count) throw new Error("multiply-add inputs");
    for (let i = 0; i < a.count; i += 8) {
        if (checked) {
            range(a, i);
            range(b, i);
            range(z, i);
        }
        for (let j = 0; j < 8; j++) {
            const at = z.start + i + j;
            const product = Math.fround(a.data[a.start + i + j] * b.data[b.start + i + j]);
            z.data[at] = Math.fround(product + z.data[at]);
        }
    }
}
