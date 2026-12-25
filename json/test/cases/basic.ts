import { parse, stringify } from "@tsonic/json";
type Item = { id: int64, note: string | null };
export function main(): void {
    const item = parse<Item>('{"id":9007199254740993,"extra":true}');
    const text = stringify<Item>(item);
    if (text !== '{"id":9007199254740993,"note":null}') throw new Error("basic " + text);
    if (stringify<Item>(item, 2) !== '{\n  "id": 9007199254740993,\n  "note": null\n}') throw new Error("indent");
}
