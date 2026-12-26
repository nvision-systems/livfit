module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    overrides: [
      {
        // Prevent react-native-css/babel RC bug from rewriting react-native-web internals on Windows
        exclude: /node_modules[\\/]react-native-web/,
        presets: ['nativewind/babel'],
      },
    ],
  };
};
