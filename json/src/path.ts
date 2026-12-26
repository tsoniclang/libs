export const maxDepth: uint32 = 1000;
export const depthMessage: string = "nested more than 1000 deep";

function hex(n: uint32): string {
    const digit = string.fromCode(n < 10 ? 48 + n : 87 + n);
    if (digit === null) throw new Error("A JSON escape digit must be ASCII");
    return digit;
}

// Copy unchanged spans together. A control character is never emitted literally.
export function quote(s: string): string {
    for (const c of s) {
        if (c < 32 || c === 34 || c === 92) return escaped(s);
    }
    return '"' + s + '"';
}

function escaped(s: string): string {
    let pieces: string[] = ['"'];
    let from = s.start;
    let at = from;
    while (true) {
        const c = at.code;
        const next = at.next();
        if (c === null || next === null) break;
        if (c < 32 || c === 34 || c === 92) {
            if (from !== at) pieces.add(s.slice(from, at));
            if (c === 34) pieces.add('\\"');
            else if (c === 92) pieces.add('\\\\');
            else if (c === 10) pieces.add('\\n');
            else if (c === 13) pieces.add('\\r');
            else if (c === 9) pieces.add('\\t');
            else if (c === 8) pieces.add('\\b');
            else if (c === 12) pieces.add('\\f');
            else pieces.add('\\u00' + hex(c / 16) + hex(c % 16));
            from = next;
        }
        at = next;
    }
    if (from !== at) pieces.add(s.slice(from, at));
    pieces.add('"');
    return pieces.join("");
}

export function field(name: string): string {
    let first = true;
    for (const c of name) {
        if (!(c === 95 || c === 36 || (c >= 65 && c <= 90) || (c >= 97 && c <= 122)
            || (!first && c >= 48 && c <= 57))) return "[" + quote(name) + "]";
        first = false;
    }
    return first ? '[""]' : "." + name;
}
