import { mkdtempSync, mkdirSync, readdirSync, writeFileSync, readFileSync, copyFileSync, rmSync, symlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { checkStructure } from "./structure.mjs";
const root = resolve(import.meta.dirname, "../..");
checkStructure(root);
const cli = process.env.TSONIC_JS;
const filters = process.argv.slice(2);
const dir = mkdtempSync(join(tmpdir(), "json-probes-"));
const clients = [];
let count = 0;
let failed = 0;
try {
    for (const group of ["cases", "refused"]) {
        const source = join(root, "test", group);
        for (const name of readdirSync(source).filter(name => name.endsWith(".ts")).sort()) {
            if (filters.length && !filters.some(f => name.startsWith(f))) continue;
            count++;
            const cwd = join(dir, name);
            mkdirSync(join(cwd, "node_modules/@tsonic"), { recursive: true });
            symlinkSync(root, join(cwd, "node_modules/@tsonic/json"), "dir");
            mkdirSync(join(cwd, "src"));
            copyFileSync(join(source, name), join(cwd, "src/main.ts"));
            writeFileSync(join(cwd, "tsonic.json"), JSON.stringify({ main: "src/main.ts", targets: ["js"] }));
            writeFileSync(join(cwd, "package.json"), JSON.stringify({private:true, type:"module", dependencies:{"@tsonic/json":"*"}}));
            const opts = {cwd, encoding:"utf8", timeout:60000};
            const b = cli ? spawnSync(process.execPath, [cli, "build"], opts) : spawnSync("tsonic-js", ["build"], opts);
            try {
                if (group === "refused") {
                    assert.equal(b.status, 1);
                    const text = readFileSync(join(source, name.slice(0,-3)+".txt"), "utf8").trim();
                    const diagnostic = b.stderr + b.stdout;
                    if (text.startsWith("JSON ")) {
                        const generator = readFileSync(join(root, "src/generate.ts"), "utf8").split("\n");
                        const line = generator.findIndex(s => s.includes('throw new Error("' + text + '")')) + 1;
                        assert.ok(line > 0, text);
                        const lines = readFileSync(join(source, name), "utf8").split("\n");
                        const caller = lines.findIndex(row => row.includes("parse<"));
                        assert.ok(caller >= 0, name);
                        const at = "src/main.ts:" + (caller + 1) + ":" + (lines[caller].indexOf("parse<") + 1);
                        const [first, ...related] = diagnostic.trim().split("\n");
                        assert.ok(first.startsWith(at + " CONST04 found Throw ") && first.endsWith(text), diagnostic);
                        assert.ok(related.some(row => row.trimStart().startsWith("related ") &&
                            row.includes("src/generate.ts:" + line + ":")), diagnostic);
                    } else assert.ok(diagnostic.includes(text), diagnostic);
                } else {
                    assert.equal(b.status, 0, b.stderr+b.stdout);
                    const result = spawnSync(process.execPath, ["out/js/start.mjs"], opts);
                    assert.equal(result.status, 0, result.stderr+result.stdout);
                    clients.push(readFileSync(join(source, name), "utf8"));
                }
                console.log("PASS", name);
            } catch(e) {
                console.error("FAIL", name, e.message);
                failed++;
            }
        }
    }
} finally { rmSync(dir,{force:true, recursive:true}); }
console.log(count-failed, "of", count, "cases passed");
if (failed || !count) process.exitCode = 1;

if (!filters.length) {
    process.env.TSONIC_ROOT ??= resolve(root, "../../tsonic");
    const reader = process.env.TSONIC_USES ?? resolve(root, "../../tsonic-js/test/support/uses.mjs");
    const { collectUses } = await import(pathToFileURL(reader));
    const used = new Set(collectUses(root, clients).filter(row => row.module === "index.ts").map(row => row.start));
    const read = path => readFileSync(join(root, path), "utf8");
    const { internal } = JSON.parse(read("tsonic.json"));
    const modules = readdirSync(join(root, "src"), { recursive: true })
        .filter(path => path.endsWith(".ts") && !internal.includes(path.slice(0, -3)));
    assert.deepEqual(modules, ["index.ts"], "Check client calls for each public module");
    const design = read("docs/design.md");
    const source = read("src/index.ts");
    const declarations = [...source.matchAll(/^export .+/gm)];
    assert.ok(declarations.length, "No public functions found");
    for (const item of declarations) {
        const signature = /^export function (.+?) \{/.exec(item[0])?.[1];
        assert.ok(signature, "Unexpected public declaration " + item[0]);
        assert.ok(design.includes("`" + signature + "`"), "Missing documented signature for " + signature);
        assert.ok(used.has(item.index), "Missing client call for " + signature);
    }
    const example = /```ts\n([^]*?)```/.exec(read("README.md"))?.[1];
    assert.equal(example, read("test/cases/basic.ts"), "The README must show the tested client");
    console.log(declarations.length, "public declarations documented and called");
}
