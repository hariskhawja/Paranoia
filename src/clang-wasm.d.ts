declare module "@live-codes/clang-wasm" {
  export function createCompiler(
    language: string,
    options: {
      std: string;
      baseUrl: URL;
      onProgress: (amount: number) => void;
    },
  ): Promise<{
    run: (
      code: string,
    ) => Promise<{
      exitCode: number | null;
      errors: string[];
      stdout: string;
      stderr: string;
    }>;
  }>;
}
