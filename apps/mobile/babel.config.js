const path = require('path');

module.exports = function (api) {
  api.cache(true);
  const appRoot = path.resolve(__dirname, 'app');

  return {
    presets: ['babel-preset-expo'],
    plugins: [
      function inlineExpoRouterAppRoot({ types: t }) {
        return {
          visitor: {
            MemberExpression(p, state) {
              if (
                p.matchesPattern('process.env.EXPO_ROUTER_APP_ROOT') &&
                state.filename
              ) {
                const rel = path
                  .relative(path.dirname(state.filename), appRoot)
                  .replace(/\\/g, '/');
                p.replaceWith(
                  t.stringLiteral(rel.startsWith('.') ? rel : `./${rel}`)
                );
              }
            },
          },
        };
      },
    ],
  };
};
