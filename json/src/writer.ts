import { depthMessage, field, maxDepth, quote } from "./path";

export class Writer {
    parts: string[];
    path: (uint32 | string)[];
    indent: uint32;
    unit: string;

    constructor(indent: uint32) {
        this.parts = [];
        this.path = [];
        this.indent = indent;
        this.unit = "";
    }

    error(message: string): Error {
        let names: string[] = ["$"];
        for (const p of this.path) {
            if (is<string>(p)) names.add(field(p));
            else names.add(`[${p}]`);
        }
        return new Error(names.join("") + " — " + message);
    }

    begin(this: mut<Writer>, opening: string): void {
        if (this.path.count === maxDepth) throw this.error(depthMessage);
        this.put(opening);
    }

    put(this: mut<Writer>, s: string): void { this.parts.add(s); }
    number(this: mut<Writer>, s: string): void {
        if (s === "NaN" || s === "-Infinity" || s === "Infinity") throw this.error("nonfinite number");
        this.put(s);
    }

    private line(this: mut<Writer>): void {
        if (this.indent === 0) return;
        this.parts.add("\n");
        if (this.unit === "" && this.path.count !== 0) {
            let spaces: string[] = [];
            for (let j: uint32 = 0; j < this.indent; j += 1) spaces.add(" ");
            this.unit = spaces.join("");
        }
        for (let i: uint32 = 0; i < this.path.count; i += 1) this.parts.add(this.unit);
    }

    key(this: mut<Writer>, name: string, first: boolean): void {
        if (!first) this.put(",");
        this.path.add(name);
        this.line();
        this.put(quote(name));
        this.put(this.indent > 0 ? ": " : ":");
    }

    element(this: mut<Writer>, index: uint32): void {
        if (index !== 0) this.put(",");
        this.path.add(index);
        this.line();
    }

    done(this: mut<Writer>): void { this.path.pop(); }
    end(this: mut<Writer>, closing: string, empty: boolean): void {
        if (!empty) this.line();
        this.put(closing);
    }
}
