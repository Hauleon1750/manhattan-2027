import { defineConfig } from "@playwright/test";
const online = process.env.SITE_URL?.replace(/\/?$/, "/");
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.mjs",
  workers: 2,
  use: {
    baseURL: online || "http://127.0.0.1:4397/",
    locale: "zh-CN",
    colorScheme: "light",
    screenshot: "only-on-failure",
  },
  webServer: online
    ? undefined
    : {
        command:
          "npm run preview -- --bypass-lock --port 4397 --strictPort --host 127.0.0.1",
        url: "http://127.0.0.1:4397/",
      },
  projects: [
    {
      name: "mini",
      grepInvert: /窄屏和横屏边界尺寸/,
      use: {
        browserName: "webkit",
        viewport: { width: 375, height: 812 },
        deviceScaleFactor: 3,
        hasTouch: true,
        isMobile: true,
      },
    },
    {
      name: "android",
      use: {
        browserName: "chromium",
        viewport: { width: 360, height: 800 },
        deviceScaleFactor: 3,
        hasTouch: true,
        isMobile: true,
      },
    },
    {
      name: "desktop",
      grepInvert: /窄屏和横屏边界尺寸/,
      use: { browserName: "chromium", viewport: { width: 1366, height: 900 } },
    },
  ],
});
