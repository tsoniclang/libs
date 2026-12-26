import { unitCount, unit, part, plainEnd } from "./units";
import { depthMessage, field, maxDepth } from "./path";

export const nullKind: uint32 = 0;
export const booleanKind: uint32 = 1;
export const numberKind: uint32 = 2;
export const stringKind: uint32 = 3;
export const arrayKind: uint32 = 4;
export const objectKind: uint32 = 5;

export class Document {
    // Slot zero supplies null for an omitted nullable field. The root is at one.
    kinds: uint32[];
    data: uint32[];
    positions: uint32[];
    parents: uint32[];
    labels: uint32[];
    after: uint32[];
    sizes: uint32[];
    names: Map<string, uint32>[];
    texts: string[];

    constructor(length: uint32) {
        this.kinds = [];
        this.data = [];
        this.positions = [];
        this.parents = [];
        this.labels = [];
        this.after = [];
        this.sizes = [];
        this.texts = [];
        this.names = [];
        const estimate: uint32 = length / 10 + 2;
        const capacity: uint32 = estimate > 1024 ? 1024 : estimate;
        this.kinds.reserve(capacity);
        this.kinds.add(0);
        this.data.reserve(capacity);
        this.data.add(0);
        this.positions.reserve(capacity);
        this.positions.add(0);
        this.parents.reserve(capacity);
        this.parents.add(0);
        this.labels.reserve(capacity);
        this.labels.add(0);
        this.after.reserve(capacity);
        this.after.add(0);
        this.sizes.reserve(capacity);
        this.sizes.add(0);
    }

    append(this: mut<Document>, kind: uint32, data: uint32, position: uint32, parent: uint32, label: uint32): void {
        this.kinds.add(kind);
        this.data.add(data);
        this.positions.add(position);
        this.parents.add(parent);
        this.labels.add(label);
        this.after.add(this.kinds.count);
        this.sizes.add(0);
        this.sizes[parent] += 1;
    }

    store(this: mut<Document>, text: string): uint32 {
        const n = this.texts.count;
        this.texts.add(text);
        return n;
    }

    key(i: uint32): borrow<string, this> { return this.texts[this.labels[i]]; }
    text(i: uint32): borrow<string, this> { return this.texts[this.data[i]]; }

    find(i: uint32, key: string, next: uint32): uint32 {
        if (next !== 0 && next < this.after[i] && this.key(next) === key) return next;
        const table = this.data[i];
        if (table !== 0) {
            if (!this.names[table - 1].has(key)) return 0;
            return this.names[table - 1][key];
        }
        let child = i + 1;
        for (let n: uint32 = 0; n < this.sizes[i]; n += 1) {
            if (child !== next && this.key(child) === key) return child;
            child = this.after[child];
        }
        return 0;
    }

    addName(this: mut<Document>, i: uint32, key: string, id: uint32): void {
        const size = this.sizes[i];
        if (size < 8) return;
        if (size === 8) {
            let index = new Map<string, uint32>();
            let child = i + 1;
            for (let n: uint32 = 0; n < size; n += 1) {
                index.set(this.key(child), child);
                child = this.after[child];
            }
            this.names.add(move(index));
            this.data[i] = this.names.count;
        }
        const table = this.data[i];
        this.names[table - 1].set(key, id);
    }

    path(i: uint32): string {
        let parts: string[] = [];
        let p = i;
        while (p > 1) {
            const parent = this.parents[p];
            if (this.kinds[parent] === arrayKind) parts.add(`[${this.labels[p]}]`);
            else parts.add(field(this.key(p)));
            p = parent;
        }
        let out: string[] = ["$"];
        for (let i = parts.count; i !== 0; i -= 1) out.add(parts[i - 1]);
        return out.join("");
    }

    error(i: uint32, message: string): Error {
        return new Error(`${this.path(i)} — ${message} at UTF-16 offset ${this.positions[i]}`);
    }

    require(i: uint32, kind: uint32, name: string): void {
        if (this.kinds[i] !== kind) throw this.error(i, "expected " + name);
    }

    required(i: uint32, key: string, next: uint32): uint32 {
        const child = this.find(i, key, next);
        if (child === 0) throw new Error(this.path(i) + field(key) + " — missing required field");
        return child;
    }
}

function digit(c: uint32): boolean { return c >= 48 && c <= 57; }

class Scanner {
    source: string;
    at: uint32;
    current: uint32;
    offset: uint32;
    depth: uint32;
    doc: Document;
    parent: uint32;
    key: string;
    hasKey: boolean;

    constructor(s: string) {
        this.source = s;
        this.at = 0;
        this.current = unsafe(() => unit(s, 0));
        this.offset = 0;
        this.depth = 0;
        this.doc = new Document(unitCount(s));
        this.parent = 0;
        this.key = "";
        this.hasKey = false;
    }

    error(why: string): Error {
        let path = this.doc.path(this.parent);
        if (this.hasKey) path += field(this.key);
        else if (this.parent !== 0 && this.doc.kinds[this.parent] === arrayKind) path += `[${this.doc.sizes[this.parent]}]`;
        return new Error(`${path} at UTF-16 offset ${this.offset} — ${why}`);
    }

    take(this: mut<Scanner>): uint32 {
        const c = this.current;
        if (c < 128) {
            this.at += 1;
            this.offset += 1;
        } else if (c === 128) {
            throw this.error("unexpected end");
        } else if (c <= 132) {
            this.at += c - 128;
            this.offset += 1;
        } else {
            this.at += c - 132;
            this.offset += 2;
        }
        this.current = unsafe(() => unit(this.source, this.at));
        return c;
    }
    expect(this: mut<Scanner>, c: uint32): void {
        if (this.current !== c) throw this.error("unexpected token");
        this.take();
    }
    space(this: mut<Scanner>): void {
        while (true) {
            const c = this.current;
            if (c !== 32 && c !== 9 && c !== 10 && c !== 13) return;
            this.take();
        }
    }
    hex(this: mut<Scanner>): uint32 {
        let n: uint32 = 0;
        for (let i = 0; i < 4; i += 1) {
            const c = this.take();
            n *= 16;
            if (digit(c)) n += c - 48;
            else if (c >= 97 && c <= 102) n += c - 87;
            else if (c >= 65 && c <= 70) n += c - 55;
            else throw this.error("expected hexadecimal digit");
        }
        return n;
    }
    escape(this: mut<Scanner>): uint32 {
        const c = this.take();
        if (c === 34 || c === 47 || c === 92) return c;
        if (c === 98) return 8;
        if (c === 102) return 12;
        if (c === 110) return 10;
        if (c === 114) return 13;
        if (c === 116) return 9;
        if (c !== 117) throw this.error("invalid escape");
        const high = this.hex();
        if (high < 55296 || high > 56319) return high;
        this.expect(92);
        this.expect(117);
        const low = this.hex();
        if (low < 56320 || low > 57343) throw this.error("unpaired high surrogate");
        return 65536 + (high - 55296) * 1024 + low - 56320;
    }
    text(this: mut<Scanner>): string {
        if (this.current !== 34) throw this.error("unexpected token");
        // plainEnd reads the first unit after the quote.
        this.at += 1;
        this.offset += 1;
        let value = "";
        let start = this.at;
        while (true) {
            const end = unsafe(() => plainEnd(this.source, this.at));
            this.offset += end - this.at;
            this.at = end;
            this.current = unsafe(() => unit(this.source, end));
            const c = this.current;
            if (c === 34 || c === 92) {
                if (end !== start) {
                    const run = unsafe(() => part(this.source, start, end));
                    if (value === "") value = run;
                    else value += run;
                }
                this.take();
                if (c === 34) return value;
                const ch = string.fromCode(this.escape());
                if (ch === null) throw this.error("unpaired low surrogate");
                value += ch;
                start = this.at;
            } else {
                if (c < 32) throw this.error("unescaped control");
                this.take();
            }
        }
    }
    digits(this: mut<Scanner>): void {
        if (!digit(this.current)) throw this.error("expected digit");
        let i = this.at + 1;
        let c = unsafe(() => unit(this.source, i));
        while (digit(c)) {
            i += 1;
            c = unsafe(() => unit(this.source, i));
        }
        this.offset += i - this.at;
        this.at = i;
        this.current = c;
    }
    number(this: mut<Scanner>): string {
        const start = this.at;
        if (this.current === 45) this.take();
        if (this.current === 48) this.take();
        else this.digits();
        if (this.current === 46) {
            this.take();
            this.digits();
        }
        if (this.current === 69 || this.current === 101) {
            this.take();
            if (this.current === 43 || this.current === 45) this.take();
            this.digits();
        }
        return unsafe(() => part(this.source, start, this.at));
    }

    // Parent links of open containers are the parser stack. No recursive descent.
    value(this: mut<Scanner>): void {
        const pos = this.offset;
        const c = this.current;
        let kind = numberKind;
        let data: uint32 = 0;
        if (c === 123 || c === 91) {
            if (this.depth === maxDepth) throw this.error(depthMessage);
            this.depth += 1;
            this.take();
            kind = c === 123 ? objectKind : arrayKind;
        } else if (c === 34) {
            kind = stringKind;
            const value = this.text();
            data = this.doc.store(value);
        } else if (c === 110 || c === 116 || c === 102) {
            const value = c === 110 ? "null" : c === 116 ? "true" : "false";
            kind = c === 110 ? nullKind : booleanKind;
            if (c === 116) data = 1;
            for (const letter of value) this.expect(letter);
        } else {
            const value = this.number();
            data = this.doc.store(value);
        }
        const id = this.doc.kinds.count;
        const parent = this.parent;
        let label: uint32 = 0;
        if (this.hasKey) {
            this.doc.addName(parent, this.key, id);
            label = this.doc.store(this.key);
            this.key = "";
            this.hasKey = false;
        } else label = this.doc.sizes[parent];
        this.doc.append(kind, data, pos, parent, label);
        if (c === 123 || c === 91) this.parent = id;
    }

    scan(this: mut<Scanner>): void {
        this.space();
        this.value();
        while (this.parent !== 0) {
            this.space();
            const p = this.parent;
            const obj = this.doc.kinds[p] === objectKind;
            const close: uint32 = obj ? 125 : 93;
            if (this.current === close) {
                this.take();
                this.depth -= 1;
                this.doc.after[p] = this.doc.kinds.count;
                this.parent = this.doc.parents[p];
                continue;
            }
            const hasEntries = this.doc.sizes[p] !== 0;
            if (hasEntries) {
                this.expect(44);
                this.space();
            }
            if (obj) {
                const key = this.text();
                this.key = key;
                this.hasKey = true;
                if (hasEntries && this.doc.find(p, this.key, 0) !== 0) throw this.error("duplicate name");
                this.space();
                this.expect(58);
                this.space();
            }
            this.value();
        }
        this.space();
        if (this.current !== 128) throw this.error("trailing input");
    }
}
export function scan(source: string): Document {
    let s = new Scanner(source);
    s.scan();
    const { doc } = move(s);
    return move(doc);
}
