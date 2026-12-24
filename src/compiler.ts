import { createCompiler } from "@live-codes/clang-wasm";

// The runtime omits cookies by default. Its assets live behind the same
// owner login as the app. This override is confined to the compiler worker.
const request = self.fetch.bind(self);
self.fetch = (resource, options) =>
  request(resource, {
    ...options,
    mode: "same-origin",
    credentials: "same-origin",
  });

self.onmessage = async (event: MessageEvent<string>) => {
  try {
    const compiler = await createCompiler("cpp", {
      std: "gnu++20",
      baseUrl: new URL("/clang/", location.href),
      onProgress: (amount: number) =>
        self.postMessage({
          status: "Loading compiler " + Math.round(amount * 100) + "%",
        }),
    });
    self.postMessage({ status: "Compiling and testing…" });
    const result = await compiler.run(event.data);
    self.postMessage({
      pass:
        result.exitCode === 0 &&
        result.stdout.trimEnd().endsWith("CHECKS_PASSED"),
      code: result.exitCode,
      message: [...result.errors, result.stderr]
        .join("\n")
        .trim()
        .slice(0, 3000),
    });
  } catch (error) {
    self.postMessage({ message: "Compiler unavailable. " + String(error) });
  }
};
