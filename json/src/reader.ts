import { depthMessage, field, maxDepth } from "./path";

class Token {
    readonly kind: string;
    readonly value: string;
    readonly position: uint32;
    readonly parent: uint32;
    readonly key: string;
    readonly ordinal: uint32;
    readonly table: uint32;
    after: uint32;
    size: uint32;

    constructor(kind: string, value: string, position: uint32, parent: uint32, key: string, ordinal: uint32, table: uint32) {
        this.kind = kind;
        this.value = value;
        this.position = position;
        this.parent = parent;
        this.key = key;
        this.ordinal = ordinal;
        this.table = table;
        this.after = 0;
        this.size = 0;
    }
}

export class Document {
    // Slot zero supplies null for an omitted nullable field. The root is at one.
    tokens: Token[];
    names: Map<string, uint32>[];

    constructor() {
        this.tokens = [new Token("null", "", 0, 0, "", 0, 0)];
        this.names = [];
    }

    find(i: uint32, key: string): uint32 {
        const table = this.tokens[i].table;
        if (!this.names[table].has(key)) return 0;
        return this.names[table][key];
    }

    path(i: uint32): string {
        let parts: string[] = [];
        let p = i;
        while (p > 1) {
            const parent = this.tokens[p].parent;
            if (this.tokens[parent].kind === "array") parts.add(`[${this.tokens[p].ordinal}]`);
            else parts.add(field(this.tokens[p].key));
            p = parent;
        }
        let out: string[] = ["$"];
        for (let i = parts.count; i !== 0; i -= 1) out.add(parts[i - 1]);
        return out.join("");
    }

    error(i: uint32, message: string): Error {
        return new Error(`${this.path(i)} — ${message} at UTF-16 offset ${this.tokens[i].position}`);
    }

    require(i: uint32, kind: string): void {
        if (this.tokens[i].kind !== kind) throw this.error(i, "expected " + kind);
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
    offset: uint32;
    depth: uint32;
    doc: Document;
    parent: uint32;
    key: string;
    hasKey: boolean;

    constructor(s: string) {
        this.source = s;
        this.at = s.start;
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
        else if (this.parent !== 0 && this.doc.tokens[this.parent].kind === "array") path += `[${this.doc.tokens[this.parent].size}]`;
        return new Error(`${path} at UTF-16 offset ${this.offset} — ${why}`);
    }

    peek(): uint32 { return this.at.code ?? 1114112; }
    take(this: mut<Scanner>): uint32 {
        const c = this.peek();
        const next = this.at.next();
        if (next === null) throw this.error("unexpected end");
        this.at = next;
        this.offset += c >= 65536 ? 2 : 1;
        return c;
    }
    expect(this: mut<Scanner>, c: uint32): void {
        if (this.peek() !== c) throw this.error("unexpected token");
        this.take();
    }
    space(this: mut<Scanner>): void {
        while (true) {
            const c = this.peek();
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
            const c = this.peek();
            if (c === 34 || c === 92) {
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
        if (!digit(this.peek())) throw this.error("expected digit");
        while (digit(this.peek())) this.take();
    }
    number(this: mut<Scanner>): string {
        const start = this.at;
        if (this.peek() === 45) this.take();
        if (this.peek() === 48) this.take();
        else this.digits();
        if (this.peek() === 46) {
            this.take();
            this.digits();
        }
        if (this.peek() === 69 || this.peek() === 101) {
            this.take();
            if (this.peek() === 43 || this.peek() === 45) this.take();
            this.digits();
        }
        return this.source.slice(start, this.at);
    }

    // Parent links of open containers are the parser stack. No recursive descent.
    value(this: mut<Scanner>): void {
        this.space();
        const pos = this.offset;
        const c = this.peek();
        let kind = "number";
        let value = "";
        const table = this.doc.names.count;
        if (c === 123 || c === 91) {
            if (this.depth === maxDepth) throw this.error(depthMessage);
            this.depth += 1;
            this.take();
            if (c === 123) {
                kind = "object";
                this.doc.names.add(new Map<string, uint32>());
            } else kind = "array";
        } else if (c === 34) {
            kind = "string";
            value = this.text();
        } else if (c === 110 || c === 116 || c === 102) {
            value = c === 110 ? "null" : c === 116 ? "true" : "false";
            kind = c === 110 ? "null" : "boolean";
            for (const letter of value) this.expect(letter);
        } else value = this.number();
        const id = this.doc.tokens.count;
        const parent = this.parent;
        const ordinal = this.doc.tokens[parent].size;
        if (this.hasKey) {
            const t = this.doc.tokens[parent].table;
            this.doc.names[t].set(this.key, id);
        }
        this.doc.tokens[parent].size += 1;
        this.doc.tokens.add(new Token(kind, value, pos, parent, this.key, ordinal, table));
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
            const obj = this.doc.tokens[p].kind === "object";
            const close: uint32 = obj ? 125 : 93;
            if (this.peek() === close) {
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
