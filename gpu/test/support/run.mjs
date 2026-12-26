import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";
import { install } from "./install.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const env = process.env;
const targets = ["js", "mojo", "native"];
const args = process.argv.slice(2);
const wanted = new Set(args.filter(name => !name.startsWith("--")));
const selected = args.filter(name => name.startsWith("--") && name !== "--pool").map(flag => flag.slice(2));
if (selected.length > 1 || selected.some(name => !targets.includes(name))) throw new Error("Select --js, --mojo or --native");
const pool = env.TSONIC_POOL;
if (args.includes("--pool") && !pool) throw new Error("--pool needs TSONIC_POOL");
const mojo = env.GPU_MOJO ?? env.TSONIC_MOJO;
const cpu = new Set(["host/discovery", "kernel/numbers", "kernel/vectors", "kernel/conversion", "kernel/slices"]);

function required(path, name) {
    if (!path || !isAbsolute(path)) throw new Error("Set " + name + " to an absolute path");
    return path;
}

function invoke(cwd, job, words, device = false) {
    const limit = device ? 60 : 180;
    const base = device && !pool ? ["flock", required(env.TSONIC_GPU_LOCK, "TSONIC_GPU_LOCK"), ...words] : words;
    const timeout = ["timeout", "--kill-after=5s", String(limit), ...base];
    const line = pool
        ? [required(pool, "TSONIC_POOL"), ...(device ? ["--gpu"] : []), "Dora", "gpu", job.replaceAll("/", "-"), "2", "6144", String(limit), "--", ...words]
        : ["systemd-run", "--user", "--scope", "-q", "-p", "MemoryMax=6G", "-p", "MemorySwapMax=0",
            "-p", "TasksMax=256", "-p", "RuntimeMaxSec=" + (limit + 15), ...timeout];
    const result = spawnSync(line[0], line.slice(1), {
        cwd, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8", maxBuffer: 1024 * 1024, env: { ...env, TSONIC_MOJO: mojo }
    });
    writeFileSync(join(cwd, job.split("/").at(-1) + ".log"), (result.stdout ?? "") + (result.stderr ?? ""));
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(job + " exited " + (result.status ?? result.signal)
        + "\n" + result.stdout.slice(-2500) + result.stderr.slice(-2500));
    return result.stdout;
}

function compiler(target) {
    const name = target === "js" ? "TSONIC_JS" : "TSONIC_MOJO_COMMAND";
    const file = required(env[name], name);
    return file.endsWith(".mjs") ? [process.execPath, file, "build"] : [file, "build"];
}

function timers(directory, target) {
    const js = target === "js";
    const path = js ? "TSONIC_NODE_JS" : "TSONIC_NODE_MOJO";
    const source = required(env[path], path);
    const { name, version } = JSON.parse(readFileSync(join(source, "package.json"), "utf8"));
    const local = name.split("/").at(-1);
    const prefix = join(directory, ".pixi/envs/default");
    const dest = js ? join(directory, "node_modules", name) : join(prefix, "share/tsonic", local);
    mkdirSync(dest, { recursive: true });
    for (const file of ["src", "tsonic.json"]) cpSync(join(source, file), join(dest, file), { recursive: true });
    if (js) cpSync(join(source, "package.json"), join(dest, "package.json"));
    else {
        const marker = join(prefix, "conda-meta", local + "-" + version + "-0.json");
        writeFileSync(marker, JSON.stringify({ name: local, version, depends: [] }));
    }
    return js ? name : local;
}

async function prepare(directory, name, target) {
    mkdirSync(join(directory, "src"), { recursive: true });
    cpSync(join(root, "test", name + ".ts"), join(directory, "src/main.ts"));
    await install(directory, [target]);
    const dependencies = [target === "js" ? "@tsonic/gpu" : "gpu"];
    if (name === "host/waits") dependencies.push(timers(directory, target));
    if (target === "js") {
        const packages = Object.fromEntries(dependencies.map(item => [item, "*"]));
        writeFileSync(join(directory, "package.json"), JSON.stringify({ private: true, type: "module", dependencies: packages }));
    } else {
        const packages = dependencies.map(item => item + ' = "*"').join("\n");
        writeFileSync(join(directory, "pixi.toml"), '[workspace]\nname = "gpu-example"\n\n[dependencies]\n' + packages + "\n");
    }
    writeFileSync(join(directory, "tsonic.json"), JSON.stringify({ main: "src/main.ts", targets: [target] }));
}

function buildNative(directory, name, job, native) {
    const file = native ? join(root, "test", name + ".mojo") : "out/mojo/start.mojo";
    const includes = native ? ["-I", root, "-I", required(env.TSONIC_RUNTIME, "TSONIC_RUNTIME")] : ["-I", "out/mojo"];
    const tool = required(mojo, "GPU_MOJO or TSONIC_MOJO");
    invoke(directory, job + "-build", [tool, "build", ...includes, file, "-o", "app"]);
    const output = invoke(directory, job + "-run", [join(directory, "app")], true);
    if (native && !output.includes("checks passed")) throw new Error("Missing native completion message");
    if (!native && output !== "") throw new Error("Unexpected program output " + output.slice(0, 300));
}

async function run(work, name, target) {
    const directory = join(work, target, name);
    mkdirSync(directory, { recursive: true });
    const job = target + "-" + name;
    if (target === "native") return buildNative(directory, name, job, true);
    await prepare(directory, name, target);
    invoke(directory, job + "-emit", compiler(target));
    if (target === "mojo") return buildNative(directory, name, job, false);
    if (!cpu.has(name)) return "compiled";
    const output = invoke(directory, job + "-run", [process.execPath, "out/js/start.mjs"]);
    if (output !== "") throw new Error("Unexpected JavaScript output " + output.slice(0, 300));
}

function programs(target) {
    const native = target === "native";
    const folders = native ? ["native"] : ["host", "kernel", "algorithms"];
    const ending = native ? ".mojo" : ".ts";
    return folders.flatMap(folder => readdirSync(join(root, "test", folder)).filter(file => file.endsWith(ending))
        .map(file => folder + "/" + file.slice(0, -ending.length))).sort();
}

mkdirSync(join(root, ".temp"), { recursive: true });
const work = mkdtempSync(join(root, ".temp/clients-"));
console.log(work);
const matched = new Set();
let executed = 0, compiled = 0, failed = 0, skipped = 0;
for (const target of selected.length ? selected : targets) {
    for (const name of programs(target)) {
        if (wanted.size && !wanted.has(name)) continue;
        matched.add(name);
        try {
            const status = await run(work, name, target);
            if (status === "compiled") compiled += 1;
            else if (status === "skipped") skipped += 1;
            else executed += 1;
            console.log(target, name, status ?? "passed");
        } catch (error) {
            failed += 1;
            console.error(target, name, error.message);
        }
    }
}
for (const name of wanted) if (!matched.has(name)) throw new Error("Unknown client " + name);
console.log(executed, "executed and passed,", compiled, "compiled only,", failed, "failed,", skipped, "skipped");
if (failed || !(executed + compiled)) process.exitCode = 1;
