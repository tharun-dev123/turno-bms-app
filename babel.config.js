module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      // Reanimated 4 moved the plugin to react-native-worklets.
      // This plugin MUST be the last entry.
      'react-native-worklets/plugin',
    ],
  };
};
