const path = require('path');

module.exports = function (api) {
  api.cache(true);
  const projectRoot = __dirname;
  const appRoot = path.resolve(projectRoot, 'app');

  return {
    presets: ['babel-preset-expo'],
    plugins: [
      function inlineExpoRouterEnv({ types: t }) {
        return {
          visitor: {
            MemberExpression(p, state) {
              if (p.matchesPattern('process.env.EXPO_PROJECT_ROOT')) {
                p.replaceWith(t.stringLiteral(projectRoot));
              } else if (
                p.matchesPattern('process.env.EXPO_ROUTER_IMPORT_MODE')
              ) {
                p.replaceWith(t.stringLiteral('sync'));
              } else if (
                p.matchesPattern('process.env.EXPO_ROUTER_ABS_APP_ROOT')
              ) {
                p.replaceWith(t.stringLiteral(appRoot));
              } else if (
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
