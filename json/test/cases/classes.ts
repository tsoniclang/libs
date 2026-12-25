import { parse, stringify } from "@tsonic/json";
class Many {
    readonly items: int32[];
    constructor(...items: owned<int32[]>) { this.items = move(items); }
}
class Clean {
    readonly id: int32;
    constructor(id: int32) { this.id = id; }
    @drop end(this: mut<Clean>): void {}
}
export function main(): void {
    const many = parse<Many>('{"items":[1,2,3]}');
    if (many.items.count !== 3 || many.items[2] !== 3) throw new Error("rest");
    const all = parse<Clean[]>('[{"id":2},{"id":3}]');
    if (stringify<Clean[]>(all) !== '[{"id":2},{"id":3}]') throw new Error("drop");
    try { parse<Clean[]>('[{"id":1},{"id":false}]'); }
    catch (e) { if (e.message.find("$[1].id") === null) throw new Error(e.message); return; }
    throw new Error("accepted wrong type");
}
