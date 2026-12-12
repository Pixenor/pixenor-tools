import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  optimizeDeps: { exclude: ["@imgly/background-removal", "@jsquash/avif", "onnxruntime-web", "@huggingface/transformers"] },
  worker: { format: "es" },
});
