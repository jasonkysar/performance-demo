await Bun.build({
  entrypoints: ['./src/js/critical.js'], // Your entry file
  outdir: './public/js',                // Output directory
  target: 'browser',               // Options: 'browser', 'bun', or 'node'
  minify: true,                    // Minify code for production
  sourcemap: 'external',           // Generate external source maps
});