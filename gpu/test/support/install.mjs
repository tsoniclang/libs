import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));

export async function install(project) {
    const js = join(project, "node_modules/@tsonic/gpu");
    const mojo = join(project, ".pixi/envs/default/share/tsonic/gpu");
    const manifest = JSON.parse(await readFile(join(root, "tsonic.json"), "utf8"));
    if (manifest.targets.length !== 1 || manifest.targets[0] !== "js") throw new Error("Expected the JavaScript target");
    for (const directory of [js, mojo]) {
        await mkdir(dirname(directory), { recursive: true });
        await mkdir(directory);
        await cp(join(root, "src"), join(directory, "src"), { recursive: true });
    }
    for (const file of ["package.json", "tsonic.json", "LICENSE"]) await cp(join(root, file), join(js, file));
    manifest.targets = ["mojo"];
    await writeFile(join(mojo, "tsonic.json"), JSON.stringify(manifest, null, 4) + "\n");
}

if (import.meta.main) {
    if (process.argv.length !== 3) throw new Error("Usage: node test/support/install.mjs PROJECT");
    await install(resolve(process.argv[2]));
}
