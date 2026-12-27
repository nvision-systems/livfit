module.exports = function (api) {
  api.cache(true);
  return {
    presets: ['babel-preset-expo'],
    overrides: [
      {
        // Prevent react-native-css/babel RC bug from rewriting react-native-web internals on Windows
        exclude: (fileName) =>
          typeof fileName === 'string' && /node_modules[\\/]react-native-web/.test(fileName),
        presets: ['nativewind/babel'],
      },
    ],
  };
};
