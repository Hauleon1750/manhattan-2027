import { defineConfig } from "vite";

export default defineConfig({
  build: {
    rolldownOptions: {
      output: {
        // Cache the textbook and glossary independently of interactive code.
        // Space renderers keep their existing dynamic imports.
        codeSplitting: {
          groups: [
            { name: "lessons", test: /\/src\/(?:content\.ts$|lessons\/)/ },
          ],
        },
      },
    },
  },
});
