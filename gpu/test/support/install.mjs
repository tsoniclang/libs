import { existsSync, globSync } from "node:fs";
import { cp, mkdir, readFile, writeFile, symlink } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));

async function environment(project) {
    const command = process.env.GPU_MOJO ?? process.env.TSONIC_MOJO;
    if (!command) return;
    const lib = resolve(dirname(command), "../lib");
    const directories = [join(lib, "mojo"), ...globSync(join(lib, "python*/site-packages/modular/lib/mojo"))];
    const directory = directories.find(path => existsSync(join(path, "std.mojoc")) && existsSync(join(path, "max.mojoc")));
    if (!directory) throw new Error("The selected Mojo installation must provide MAX and std");
    const env = join(project, ".pixi/envs/default");
    for (const path of ["bin", "conda-meta", "lib/mojo"]) await mkdir(join(env, path), { recursive: true });
    if (!existsSync(join(env, "bin/mojo"))) await symlink(resolve(command), join(env, "bin/mojo"));
    for (const name of ["std.mojoc", "max.mojoc"]) {
        const dest = join(env, "lib/mojo", name);
        if (!existsSync(dest)) await symlink(join(directory, name), dest);
    }
    const { version } = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
    const info = { name: "gpu", version, depends: ["max-core ==26.8.0", "mojo-compiler ==1.3.0"] };
    await writeFile(join(env, "conda-meta", "gpu-" + version + "-0.json"), JSON.stringify(info), { flag: "wx" });
}

export async function install(project, targets = ["js", "mojo"]) {
    const js = join(project, "node_modules/@tsonic/gpu");
    const mojo = join(project, ".pixi/envs/default/share/tsonic/gpu");
    const manifest = JSON.parse(await readFile(join(root, "tsonic.json"), "utf8"));
    if (manifest.targets.length !== 1 || manifest.targets[0] !== "js") throw new Error("Expected the JavaScript target");
    for (const directory of targets.map(target => target === "js" ? js : mojo)) {
        await mkdir(dirname(directory), { recursive: true });
        await mkdir(directory);
        await cp(join(root, "src"), join(directory, "src"), { recursive: true });
    }
    if (targets.includes("js")) {
        for (const file of ["package.json", "tsonic.json", "LICENSE"]) await cp(join(root, file), join(js, file));
    }
    if (!targets.includes("mojo")) return;
    await environment(project);
    manifest.targets = ["mojo"];
    await writeFile(join(mojo, "tsonic.json"), JSON.stringify(manifest, null, 4) + "\n");
}

if (import.meta.main) {
    if (process.argv.length !== 3) throw new Error("Usage: node test/support/install.mjs PROJECT");
    await install(resolve(process.argv[2]));
}
