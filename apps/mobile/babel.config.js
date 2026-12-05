const path = require('path');

module.exports = function (api) {
  api.cache(true);
  if (!process.env.EXPO_ROUTER_APP_ROOT) {
    try {
      const ctxDir = path.dirname(require.resolve('expo-router/_ctx.android.js'));
      process.env.EXPO_ROUTER_APP_ROOT = path.relative(
        ctxDir,
        path.resolve(__dirname, 'app')
      );
    } catch {
      process.env.EXPO_ROUTER_APP_ROOT = '../../app';
    }
  }
  return {
    presets: ['babel-preset-expo'],
  };
};
