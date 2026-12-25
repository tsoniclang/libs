import { depthMessage, field, maxDepth } from "./path";

export const nullKind: uint8 = 0;
export const booleanKind: uint8 = 1;
export const numberKind: uint8 = 2;
export const stringKind: uint8 = 3;
export const arrayKind: uint8 = 4;
export const objectKind: uint8 = 5;

class Token {
    readonly kind: uint8;
    data: uint32;
    readonly position: uint32;
    readonly parent: uint32;
    readonly label: uint32;
    after: uint32;
    size: uint32;

    constructor(kind: uint8, data: uint32, position: uint32, parent: uint32, label: uint32) {
        this.kind = kind;
        this.data = data;
        this.position = position;
        this.parent = parent;
        this.label = label;
        this.after = 0;
        this.size = 0;
    }
}

export class Document {
    // Slot zero supplies null for an omitted nullable field. The root is at one.
    tokens: Token[];
    names: Map<string, uint32>[];
    texts: string[];

    constructor() {
        this.tokens = [new Token(nullKind, 0, 0, 0, 0)];
        this.texts = [];
        this.names = [];
    }

    store(this: mut<Document>, text: string): uint32 {
        const n = this.texts.count;
        this.texts.add(text);
        return n;
    }

    key(i: uint32): string { return this.texts[this.tokens[i].label]; }
    text(i: uint32): string { return this.texts[this.tokens[i].data]; }

    find(i: uint32, key: string): uint32 {
        const table = this.tokens[i].data;
        if (table !== 0) {
            if (!this.names[table - 1].has(key)) return 0;
            return this.names[table - 1][key];
        }
        let child = i + 1;
        for (let n: uint32 = 0; n < this.tokens[i].size; n += 1) {
            if (this.key(child) === key) return child;
            child = this.tokens[child].after;
        }
        return 0;
    }

    addName(this: mut<Document>, i: uint32, key: string, id: uint32): void {
        const size = this.tokens[i].size;
        if (size < 8) return;
        if (size === 8) {
            let index = new Map<string, uint32>();
            let child = i + 1;
            for (let n: uint32 = 0; n < size; n += 1) {
                index.set(this.key(child), child);
                child = this.tokens[child].after;
            }
            this.names.add(move(index));
            this.tokens[i].data = this.names.count;
        }
        const table = this.tokens[i].data;
        this.names[table - 1].set(key, id);
    }

    path(i: uint32): string {
        let parts: string[] = [];
        let p = i;
        while (p > 1) {
            const parent = this.tokens[p].parent;
            if (this.tokens[parent].kind === arrayKind) parts.add(`[${this.tokens[p].label}]`);
            else parts.add(field(this.key(p)));
            p = parent;
        }
        let out: string[] = ["$"];
        for (let i = parts.count; i !== 0; i -= 1) out.add(parts[i - 1]);
        return out.join("");
    }

    error(i: uint32, message: string): Error {
        return new Error(`${this.path(i)} — ${message} at UTF-16 offset ${this.tokens[i].position}`);
    }

    require(i: uint32, kind: uint8, name: string): void {
        if (this.tokens[i].kind !== kind) throw this.error(i, "expected " + name);
    }

    required(i: uint32, key: string): uint32 {
        const child = this.find(i, key);
        if (child === 0) throw new Error(this.path(i) + field(key) + " — missing required field");
        return child;
    }
}

function digit(c: uint32): boolean { return c >= 48 && c <= 57; }

class Scanner {
    source: string;
    at: Position;
    current: uint32;
    offset: uint32;
    depth: uint32;
    doc: Document;
    parent: uint32;
    key: string;
    hasKey: boolean;

    constructor(s: string) {
        this.source = s;
        this.at = s.start;
        this.current = this.at.code ?? 1114112;
        this.offset = 0;
        this.depth = 0;
        this.doc = new Document();
        this.parent = 0;
        this.key = "";
        this.hasKey = false;
    }

    error(why: string): Error {
        let path = this.doc.path(this.parent);
        if (this.hasKey) path += field(this.key);
        else if (this.parent !== 0 && this.doc.tokens[this.parent].kind === arrayKind) path += `[${this.doc.tokens[this.parent].size}]`;
        return new Error(`${path} at UTF-16 offset ${this.offset} — ${why}`);
    }

    take(this: mut<Scanner>): uint32 {
        const c = this.current;
        const next = this.at.next();
        if (next === null) throw this.error("unexpected end");
        this.current = next.code ?? 1114112;
        this.at = next;
        this.offset += c >= 65536 ? 2 : 1;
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
        this.expect(34);
        let parts: string[] = [];
        let start = this.at;
        while (true) {
            const c = this.current;
            if (c === 34 || c === 92) {
                if (c === 34 && parts.count === 0) {
                    const value = this.source.slice(start, this.at);
                    this.take();
                    return value;
                }
                if (this.at !== start) parts.add(this.source.slice(start, this.at));
                this.take();
                if (c === 34) return parts.join("");
                const ch = string.fromCode(this.escape());
                if (ch === null) throw this.error("unpaired low surrogate");
                parts.add(ch);
                start = this.at;
            } else {
                if (c < 32) throw this.error("unescaped control");
                this.take();
            }
        }
    }
    digits(this: mut<Scanner>): void {
        if (!digit(this.current)) throw this.error("expected digit");
        while (digit(this.current)) this.take();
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
        return this.source.slice(start, this.at);
    }

    // Parent links of open containers are the parser stack. No recursive descent.
    value(this: mut<Scanner>): void {
        this.space();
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
        const id = this.doc.tokens.count;
        const parent = this.parent;
        let label = this.doc.tokens[parent].size;
        if (this.hasKey) {
            this.doc.addName(parent, this.key, id);
            label = this.doc.store(this.key);
        }
        this.doc.tokens[parent].size += 1;
        this.doc.tokens.add(new Token(kind, data, pos, parent, label));
        this.key = "";
        this.hasKey = false;
        if (c === 123 || c === 91) this.parent = id;
        else this.doc.tokens[id].after = id + 1;
    }

    scan(this: mut<Scanner>): void {
        this.value();
        while (this.parent !== 0) {
            this.space();
            const p = this.parent;
            const obj = this.doc.tokens[p].kind === objectKind;
            const close: uint32 = obj ? 125 : 93;
            if (this.current === close) {
                this.take();
                this.depth -= 1;
                this.doc.tokens[p].after = this.doc.tokens.count;
                this.parent = this.doc.tokens[p].parent;
                continue;
            }
            if (this.doc.tokens[p].size !== 0) {
                this.expect(44);
                this.space();
            }
            if (obj) {
                const key = this.text();
                this.key = key;
                this.hasKey = true;
                if (this.doc.find(p, this.key) !== 0) throw this.error("duplicate name");
                this.space();
                this.expect(58);
            }
            this.value();
        }
        this.space();
        if (this.at !== this.source.end) throw this.error("trailing input");
    }
}
export function scan(source: string): Document {
    let s = new Scanner(source);
    s.scan();
    const { doc } = move(s);
    return move(doc);
}
