import { cpSync } from "node:fs";
const base = "node_modules/@live-codes/clang-wasm/";

for (const file of [
  "LICENSE.llvm.txt",
  "LICENSE.emscripten.txt",
  "LICENSE.txt",
]) {
  cpSync("node_modules/@wasm-idle/llvm-core/" + file, "dist/clang/" + file);
}

for (const entry of [
  "assets/bin",
  "assets/runtime-manifest.v1.json",
  "LICENSE",
  "THIRD-PARTY-NOTICES.md",
]) {
  cpSync(base + entry, "dist/clang/" + entry.replace("assets/", ""), {
    recursive: true,
  });
}
