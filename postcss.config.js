const path = require('node:path');

const topMediaQueries = {
  '(min-width: 768px)': 'desktop',
  '(min-width: 992px)': 'desktop',
  '(min-width: 1200px)': 'desktop',
};

module.exports = {
  plugins: {
    autoprefixer: {},
    'postcss-extract-media-query': {
      output: {
        path: path.join(__dirname, 'public/css/media'),
      },
      queries: topMediaQueries,
      extractAll: false,
    },
    cssnano: {
      preset: 'default',
    },
  },
};
