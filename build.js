import { resolve } from "node:path";

// Keep page-specific and on-demand components in separate bundles.
await Bun.build({
  entrypoints: ["./src/js/header-dropdown.js", "./src/js/typeahead.js", "./src/js/plp-sort.js", "./src/js/cart-toast.js"],
  outdir: "./public/js",
  target: "browser",
  minify: true,
  plugins: [{
    name: "keystone-versioned-imports",
    setup(build) {
      build.onResolve({ filter: /\.js\?v=version$/ }, ({ path, resolveDir }) => ({
        path: resolve(resolveDir, path.split("?")[0]),
      }));
    },
  }],
});
