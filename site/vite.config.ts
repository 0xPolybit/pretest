import { defineConfig } from "vite";

export default defineConfig({
  // GitHub Pages serves the site from the repository's name.
  base: "/pretest/",
  // Gives the social preview and icon stable addresses.
  publicDir: "../assets",
  build: { target: "es2023", chunkSizeWarningLimit: 600 },
});
