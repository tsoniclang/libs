import { parse, stringify } from "@tsonic/json";

type A = { a: int32 };
type Both = { a: int32, b: int32 };
type B = { b: int32 };
type C = { c: string };
type Pair = A | Both;

export function main(): void {
    const big = parse<Pair>('{"b":2,"a":1}');
    if (!is<Both>(big)) throw new Error("must prefer both names");
    if (big.a + big.b !== 3) throw new Error("fields");
    if (stringify<Pair>(big) !== '{"a":1,"b":2}') throw new Error("union output");
    const small = parse<Pair>('{"a":1,"extra":[] }');
    if (!is<A>(small)) throw new Error("unique partial match");
    let tested1 = false;
    try { parse<A | B>('{"a":1,"b":2}'); } catch (e) { tested1 = e.message.find("ambiguous union") !== null; }
    if (!tested1) throw new Error("rejection 1");
    let tested2 = false;
    try { parse<A | B>('{"a":1,"b":2,"unknown":1}'); } catch (e) { tested2 = e.message.find("ambiguous union") !== null; }
    if (!tested2) throw new Error("rejection 2");
    let tested3 = false;
    try { parse<A | C>('{"b":2}'); } catch (e) { tested3 = e.message.find("no union member") !== null; }
    if (!tested3) throw new Error("rejection 3");
    let tested4 = false;
    try { parse<int8 | int32>("23"); } catch (e) { tested4 = e.message.find("ambiguous union") !== null; }
    if (!tested4) throw new Error("rejection 4");
    const n = parse<int8 | int32>("500");
    if (!is<int32>(n)) throw new Error("range");
    if (parse<string | null>("null") !== null) throw new Error("null");
}
