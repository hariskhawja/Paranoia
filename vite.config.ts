import { defineConfig } from "vite";

export default defineConfig({
  worker: { format: "es" },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes("node_modules/@codemirror") ||
            id.includes("node_modules/@lezer")
          )
            return "editor";
        },
      },
    },
  },
});
