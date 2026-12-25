import { parse, stringify } from "@tsonic/json";

class Empty { constructor() {} }
type Choice = { child: int32 | null };
type Text = { child: string };

export function main(): void {
    const empty = parse<Empty>("{}");
    if (stringify<Empty>(empty, 3) !== "{}") throw new Error("empty object");
    const map = parse<Map<string, string>>("{}");
    if (stringify<Map<string, string>>(map, 2) !== "{}") throw new Error("empty map");

    const pairs = parse<Map<boolean, string>>('[[true,"x"],[false,"y"]]');
    if (stringify<Map<boolean, string>>(pairs) !== '[[true,"x"],[false,"y"]]') throw new Error("compact pairs");
    const pretty = stringify<Map<boolean, string>>(pairs, 1);
    if (pretty !== '[\n [\n  true,\n  "x"\n ],\n [\n  false,\n  "y"\n ]\n]') throw new Error(pretty);
    if (pairs[false] !== "y") throw new Error("writer consumed input");

    const missing = parse<Choice | Text>("{}");
    if (!is<Choice>(missing) || missing.child !== null) throw new Error("missing nullable field");
    const explicit = parse<Choice | Text>('{"child":null}');
    if (stringify<Choice | Text>(explicit) !== '{"child":null}') throw new Error("explicit null");
    const number = parse<Choice | Text>('{"child":8}');
    if (!is<Choice>(number) || (number.child ?? 0) !== 8) throw new Error("nullable number");
}
