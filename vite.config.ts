import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vite";

// Порт разработки. 8088 — как во фронтенде EDMS, чтобы оба проекта можно было
// держать запущенными одновременно, не споря за 8080.
const PORT = Number(process.env.PORT ?? 8088);
// Куда проксируется /api. Переопределяется BACKEND_URL, если бэкенд не на той
// же машине.
const BACKEND = process.env.BACKEND_URL ?? "http://localhost:8000";

export default defineConfig({
  server: {
    host: true,
    port: PORT,
    proxy: {
      "/api": {
        target: BACKEND,
        changeOrigin: true,
        // Бэкенд слушает /v1 в корне, а клиент обращается к /api/v1 —
        // префикс снимается здесь, чтобы адреса в коде оставались
        // одинаковыми и в разработке, и за обратным прокси.
        rewrite: (p) => p.replace(/^\/api/, ""),
      },
    },
  },
  plugins: [react()],
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
