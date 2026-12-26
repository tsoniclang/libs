import { quote } from "./path";
import { Document, nullKind, booleanKind, numberKind, stringKind, objectKind, arrayKind } from "./reader";
import { Writer } from "./writer";

type Program = { text: string, types: TypeReference[] };

// The generated arrows see their enclosing T and each immediate child type.
// Neither program text nor type names are derived from the JSON document.
function child(refs: mut<TypeReference[]>, type: TypeReference): string {
    const name = `J${refs.count}`;
    refs.add(type);
    return name;
}

function nullable(t: TypeAst): boolean {
    if (is<BasicType>(t)) return t.name === "null";
    return is<UnionType>(t) && t.absent;
}

function stringKey(t: TypeAst): boolean { return is<BasicType>(t) && t.name === "string"; }

function kind(name: string, mode: string): string {
    const tag = name === "string" ? stringKind : name === "boolean" ? booleanKind
        : name === "null" ? nullKind : name === "object" ? objectKind : name === "array" ? arrayKind : numberKind;
    if (mode === "match") return `if(d.kinds[i]!==${tag}) return 0;`;
    return `d.require(i,${tag},${quote(name)});`;
}

// A scalar that cannot fail needs neither a path entry nor a recursive writer.
function simple(name: string, value: string): string {
    if (name === "null") return '"null"';
    if (name === "boolean") return value + '?"true":"false"';
    if (name === "int8" || name === "uint8" || name === "int16" || name === "uint16"
        || name === "int32" || name === "uint32" || name === "int64" || name === "uint64") {
        return '`${' + value + '}`';
    }
    return "";
}

function leaf(type: TypeAst, value: string): string {
    if (is<BasicType>(type)) return simple(type.name, value);
    return "";
}

function scalar(name: string, mode: string): string {
    const word = name === "string" || name === "boolean" || name === "null";
    if (name === "string" && mode === "write") return "w.quoted(x);";
    const text = simple(name, "x");
    if (text === "" && name !== "string" && name !== "float32" && name !== "float64") {
        throw new Error("The compiler supplied an unknown BasicType name for JSON: " + name);
    }
    if (mode === "write") return text === "" ? 'w.number(`${x}`);' : "w.put(" + text + ");";
    const test = kind(word ? name : "number", mode);
    if (word) {
        if (mode === "match") return test + "return 2;";
        if (name === "null") return test + "return null;";
        if (name === "string") return test + "return d.text(i);";
        return test + 'return d.data[i]!==0;';
    }
    const number = test + `const n=${name}.parse(d.text(i));`;
    if (mode === "match") return number + "return n===null?0:2;";
    return number + `if(n===null)throw d.error(i,"expected ${name}");return n;`;
}

// A match can only get worse as each child is examined.
function matchChild(type: string, position: string): string {
    return `const r${type}=rank<${type}>(d,${position});if(r${type}===0)return 0;if(r${type}===1)matched=1;`;
}

function sequence(t: ListType | ArrayType, mode: string, refs: mut<TypeReference[]>): string {
    const element = child(refs, t.element);
    if (mode === "write") return 'w.begin("[");let k:uint32=0;for(const v of x){w.element(k);emit<'
        + element + '>(w,v);k+=1;}w.end("]",k===0);';
    let body = kind("array", mode);
    if (is<ArrayType>(t)) {
        body += `if(d.sizes[i]!==${t.length})` + (mode === "match" ? 'return 0;' : 'throw d.error(i,"array length");');
    }
    body += "let p=i+1;";
    if (mode === "match") return body + "let matched=2;while(p<d.after[i]){"
        + matchChild(element, "p") + "p=d.after[p];}return matched;";
    if (is<ListType>(t)) return body + `let a:${element}[]=[];a.reserve(d.sizes[i]);while(p<d.after[i]){a.add(decode<${element}>(d,p));p=d.after[p];}return move(a);`;
    let values: string[] = [];
    for (let k: uint32 = 0; k < t.length; k += 1) {
        if (k !== 0) body += "p=d.after[p];";
        body += `const v${k}=decode<${element}>(d,p);`;
        values.add(`move(v${k})`);
    }
    return body + "return [" + values.join(",") + "];";
}

function dictionary(t: MapType, mode: string, refs: mut<TypeReference[]>): string {
    const keyed = stringKey(ast(t.key));
    const k = child(refs, t.key);
    const v = child(refs, t.value);
    if (mode === "write") {
        if (keyed) return `w.begin("{");let first=true;for(const e of x){w.key(e.key,quote(e.key)+":",first);emit<${v}>(w,e.value);first=false;}w.end("}",first);`;
        return `w.begin("[");let n:uint32=0;for(const e of x){w.element(n);w.begin("[");w.element(0);emit<${k}>(w,e.key);w.element(1);emit<${v}>(w,e.value);w.end("]",false);n+=1;}w.end("]",n===0);`;
    }
    let body = kind(keyed ? "object" : "array", mode);
    if (mode === "read") body += `let m=new Map<${k},${v}>();`;
    else {
        body += "let matched=2;";
        if (!keyed) body += `let seen=new Set<${k}>();`;
    }
    body += 'let p=i+1;while(p<d.after[i]){';
    if (keyed) {
        body += mode === "match" ? matchChild(v, "p") : `m.set(d.key(p),decode<${v}>(d,p));`;
    } else {
        const bad = mode === "match" ? 'return 0;' : 'throw d.error(p,"expected key and value");';
        body += `if(d.kinds[p]!==${arrayKind}||d.sizes[p]!==2)${bad}const key=p+1;const val=d.after[key];`;
        if (mode === "match") body += matchChild(k, "key") + matchChild(v, "val")
            + `const a=decode<${k}>(d,key);if(seen.has(a))return 0;seen.add(a);`;
        else body += `let a=decode<${k}>(d,key);if(m.has(a))throw d.error(key,"duplicate map key");m.set(move(a),decode<${v}>(d,val));`;
    }
    body += 'p=d.after[p];}';
    return body + (mode === "match" ? "return matched;" : "return move(m);");
}

function object(t: RecordType | ClassType, mode: string, refs: mut<TypeReference[]>): string {
    if (is<ClassType>(t) && t.hidden) throw new Error("JSON cannot expose hidden fields");
    let body = mode === "write" ? 'w.begin("{");' : kind("object", mode);
    if (mode === "match") body += 'let matched=2;let known:uint32=0;';
    let args: string[] = [];
    let next = "i+1";
    if (is<ClassType>(t) && mode === "read") {
        if (t.finish) throw new Error("JSON cannot take a finish obligation");
        const ctor: borrow<ConstructorAst | null> = t.construction;
        if (ctor === null || ctor.missing.count !== 0) throw new Error("JSON needs complete public construction");
        for (const input of ctor.inputs) {
            const a = child(refs, input.type);
            const value = "v" + a;
            const get = nullable(ast(input.type)) ? "find" : "required";
            body += `const p${a}=d.${get}(i,${quote(input.name)},${next});let ${value}=decode<${a}>(d,p${a});`;
            next = `d.after[p${a}]`;
            const arg = input.owned ? "move(" + value + ")" : value;
            args.add((input.rest ? "..." : "") + arg);
        }
        return body + "try{return new T(" + args.join(",") + ");}catch(e){throw d.error(i,e.message);}";
    }
    for (const f of t.fields) {
        const a = child(refs, f.type);
        const key = quote(f.name);
        if (mode === "write") {
            const first = refs.count === 1 ? "true" : "false";
            const type = ast(f.type);
            const text = leaf(type, "x." + f.name);
            const label = quote(key + ":");
            if (is<BasicType>(type) && type.name === "string") body += `w.label(${label},${first});w.quoted(x.${f.name});`;
            else if (text !== "") body += `w.leaf(${label},${first},${text});`;
            else body += `w.key(${key},${label},${first});emit<${a}>(w,x.${f.name});`;
        } else if (mode === "match") {
            body += `const p${a}=d.find(i,${key},${next});if(p${a}!==0)known+=1;` + matchChild(a, "p" + a);
        } else {
            const get = nullable(ast(f.type)) ? "find" : "required";
            body += `const p${a}=d.${get}(i,${key},${next});`;
            body += `let v${a}=decode<${a}>(d,p${a});`;
            args.add(`${f.name}:move(v${a})`);
        }
        next = `d.after[p${a}]`;
    }
    if (mode === "write") return body + (refs.count === 0 ? 'w.end("}",true);' : 'w.end("}",false);');
    if (mode === "match") return body + 'return known===d.sizes[i]?matched:1;';
    return body + 'return {' + args.join(",") + '};';
}

// A full match outranks a match that ignored one or more names. Ties fail.
// No constructor runs until exactly one member has been selected.
function union(t: UnionType, mode: string, refs: mut<TypeReference[]>): string {
    let body = "";
    if (t.absent) {
        if (mode === "write") body = 'if(x===null){w.put("null");return;}';
        else body = `if(d.kinds[i]===${nullKind})` + (mode === "match" ? "return 2;" : "return null;");
    }
    if (t.members.count === 1 && mode !== "write") {
        const a = child(refs, t.members[0]);
        return body + (mode === "match" ? `return rank<${a}>(d,i);` : `return decode<${a}>(d,i);`);
    }
    if (mode !== "write") body += "let best=0;let winner=0;let tie=false;";
    let calls: string[] = [];
    for (const item of t.members) {
        const a = child(refs, item);
        const slot = refs.count;
        const last = slot === t.members.count;
        if (mode === "write") {
            if (last) body += `emit<${a}>(w,x);`;
            else body += `if(is<${a}>(x)){emit<${a}>(w,x);return;}`;
        } else {
            body += `const r${slot}=rank<${a}>(d,i);if(r${slot}>best){best=r${slot};winner=${slot};tie=false;}else if(r${slot}===best)tie=true;`;
            if (!last) calls.add(`if(winner===${slot})`);
            calls.add(`return decode<${a}>(d,i);`);
        }
    }
    if (mode === "write") return body;
    if (mode === "match") return body + "return tie?0:best;";
    return body + 'if(best===0)throw d.error(i,"no union member");if(tie)throw d.error(i,"ambiguous union");'
        + calls.join("");
}

function generate(t: TypeAst, mode: string): Program {
    let refs: TypeReference[] = [];
    let body = "";
    if (is<BasicType>(t)) body = scalar(t.name, mode);
    else if (is<ArrayType>(t)) body = sequence(t, mode, refs);
    else if (is<ListType>(t)) body = sequence(t, mode, refs);
    else if (is<MapType>(t)) body = dictionary(t, mode, refs);
    else if (is<UnionType>(t)) body = union(t, mode, refs);
    else if (is<ClassType>(t)) body = object(t, mode, refs);
    else if (is<RecordType>(t)) body = object(t, mode, refs);
    else throw new Error("The compiler supplied the reserved LaterType or an unknown TypeAst to JSON");
    let names: string[] = [];
    for (let i: uint32 = 0; i < refs.count; i += 1) names.add(`J${i}`);
    const head = names.count === 0 ? "" : "<" + names.join(",") + ">";
    const inputs = mode === "write" ? "(w,x)" : "(d,i)";
    return { text: head + inputs + "=>{" + body + "}", types: move(refs) };
}

function rank<T>(d: Document, i: uint32): int32 {
    const f = code<(d: Document, i: uint32) => int32>(generate(ast<T>(), "match"));
    return f(d, i);
}
export function decode<T>(d: Document, i: uint32): T {
    const f = code<(d: Document, i: uint32) => T>(generate(ast<T>(), "read"));
    return f(d, i);
}
export function emit<T>(w: mut<Writer>, x: T): void {
    const f = code<(w: mut<Writer>, x: T) => void>(generate(ast<T>(), "write"));
    f(w, x);
}
