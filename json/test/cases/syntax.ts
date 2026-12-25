import { parse, stringify } from "@tsonic/json";

type Items = { items: { id: int64 }[] };

function malformed(s: string, path: string): void {
    try { parse<Items>(s); } catch (e) {
        if (e.message.find(path) === null) throw new Error("wrong path " + e.message);
        return;
    }
    throw new Error("accepted malformed input");
}

function badEscape(source: string, detail: string): void {
    try { parse<string>(source); }
    catch (e) {
        if (e.message !== "$ at UTF-16 offset " + detail) throw move(e);
        return;
    }
    throw new Error("accepted invalid escape");
}

export function main(): void {
    badEscape('"\\u12', "5 — unexpected end");
    badEscape('"\\uABcz"', "7 — expected hexadecimal digit");
    badEscape('"\\uD800\\u0041"', "13 — unpaired high surrogate");
    badEscape('"\\uD800\\uE000"', "13 — unpaired high surrogate");
    badEscape('"\\uDC00"', "7 — unpaired low surrogate");
    if (parse<string>('"\\u00aF\\u00Af"') !== "¯¯") throw new Error("hexadecimal letter case");
    if (stringify<string>("\u000b\u001e") !== '"\\u000b\\u001e"') throw new Error("control text");
    malformed('{"items":[{}]}', "$.items[0].id");
    malformed('{"items":[{"id":1.5}]}', "$.items[0].id");
    malformed('{"items":null}', "$.items");
    malformed('{"items":[],"x.y":[trux]}', '$["x.y"][0]');
    malformed('{"items":[],"more":true,"m\\u006fre":false}', "$.more");
    malformed('{"items":[],"unused":{"x":1,"x":2}}', "$.unused.x");
    malformed('{"items":[],"unused":123e+}', "$.unused");
    malformed('{"items":[],"unused":"\\uD800"}', "$.unused");
    malformed('{"items":[],"unused":"\\uDE00"}', "$.unused");
    malformed('{"items":[],"unused":"\\t\\w"}', "$.unused");
    malformed('{"items":[],"unused":"\n"}', "$.unused");
    malformed('{"items":[],}', "$");
    malformed('{"items":[{},]}', "$.items[1]");
    malformed('{"items":[]} false', "$");
    malformed('{"items":[],"a":01}', "$");
    malformed('{"items":[],"a":NaN}', "$");
    malformed('', "$");
    malformed(' {', "$");
    const scalar = parse<string>(' "\\uD83D\\uDE00\\n\\r\\t\\b\\f\\/\\\\\\"\\u0001" ');
    if (scalar !== '😀\n\r\t\b\f/\\"\u0001') throw new Error("escapes");
    if (parse<string>(stringify<string>(scalar)) !== scalar) throw new Error("escapes on output");
    let brackets: string[] = [];
    for (let k = 0; k < 12000; k += 1) brackets.add("[");
    const left = brackets.join("");
    brackets.clear();
    for (let k = 0; k < 12000; k += 1) brackets.add("]");
    const doc = parse<Items>('{"unknown":' + left + 'true' + brackets.join("") + ',"items":[]}');
    if (doc.items.count !== 0) throw new Error("skip");
}
