import { defineConfig, loadEnv } from "vite";
import vue from "@vitejs/plugin-vue";
import path from "path";

//middleware URL and Basic auth for local dev, from .env.development.local (not committed); they have no VITE_ prefix,
//so they stay in the dev server and are never bundled into the browser code
const middleware = loadEnv("development", process.cwd(), "MIDDLEWARE_");
const RATES_PATH = "/ccup/api/claims.supportDocIntegration/getNtPrices";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [vue()],
  base: "/ccup/",
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "jsdom",
  },
  server: {
    proxy: {
      //listed before /ccup/api/ because the first matching entry is used
      [RATES_PATH]: {
        target: middleware.MIDDLEWARE_RATES_URL,
        changeOrigin: true,
        rewrite: (url) => url.replace(RATES_PATH, ""),
        auth: `${middleware.MIDDLEWARE_USERNAME}:${middleware.MIDDLEWARE_PASSWORD}`,
      },
      "/ccup/api/": {
        target: "https://ccup-web-be8465-test.apps.silver.devops.gov.bc.ca/",
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
