import { depthMessage, field, maxDepth, quote } from "./path";
import { unitCount, plainEnd } from "./units";

export class Writer {
    out: string;
    path: (uint32 | string)[];
    pending: uint32 | string;
    indent: uint32;
    unit: string;

    constructor(indent: uint32) {
        this.out = "";
        this.path = [];
        this.pending = uint32(0);
        this.indent = indent;
        this.unit = "";
    }

    error(message: string): Error {
        let names: string[] = ["$"];
        // The first container has no label. The leaf hasn't opened a container.
        for (let i: uint32 = 1; i < this.path.count; i += 1) names.add(segment(this.path[i]));
        if (this.path.count !== 0) names.add(segment(this.pending));
        return new Error(names.join("") + " — " + message);
    }

    begin(this: mut<Writer>, opening: string): void {
        if (this.path.count === maxDepth) throw this.error(depthMessage);
        this.path.add(this.pending);
        this.put(opening);
    }

    quoted(this: mut<Writer>, s: string): void {
        const end = unsafe(() => plainEnd(s, 0));
        if (end === unitCount(s)) {
            this.out += '"';
            this.out += s;
            this.out += '"';
        } else this.out += quote(s);
    }

    put(this: mut<Writer>, s: string): void { this.out += s; }
    number(this: mut<Writer>, s: string): void {
        if (s === "NaN" || s === "-Infinity" || s === "Infinity") throw this.error("nonfinite number");
        this.put(s);
    }

    private line(this: mut<Writer>): void {
        if (this.indent === 0) return;
        this.out += "\n";
        if (this.unit === "" && this.path.count !== 0) {
            let spaces: string[] = [];
            for (let j: uint32 = 0; j < this.indent; j += 1) spaces.add(" ");
            this.unit = spaces.join("");
        }
        for (let i: uint32 = 0; i < this.path.count; i += 1) this.out += this.unit;
    }

    key(this: mut<Writer>, name: string, label: string, first: boolean): void {
        this.pending = name;
        this.label(label, first);
    }

    leaf(this: mut<Writer>, label: string, first: boolean, text: string): void {
        if (this.indent === 0) {
            if (!first) this.out += ",";
            this.out += label;
            this.out += text;
        } else {
            this.label(label, first);
            this.put(text);
        }
    }

    label(this: mut<Writer>, label: string, first: boolean): void {
        if (!first) this.put(",");
        this.line();
        this.put(label);
        if (this.indent > 0) this.put(" ");
    }

    element(this: mut<Writer>, index: uint32): void {
        if (index !== 0) this.put(",");
        this.pending = index;
        this.line();
    }

    end(this: mut<Writer>, closing: string, empty: boolean): void {
        this.path.pop();
        if (!empty) this.line();
        this.put(closing);
    }
}

function segment(p: uint32 | string): string {
    if (is<string>(p)) return field(p);
    return `[${p}]`;
}
