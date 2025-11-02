const path = require('path');
const webpack = require('webpack');

module.exports = {
  mode: 'production',
  entry: path.resolve(__dirname, 'src/gramjs-global.mjs'),
  output: {
    path: path.resolve(__dirname, 'public'),
    filename: 'gramjs.bundle.js',
  },
  target: 'web',
  resolve: {
    extensions: ['.mjs', '.js', '.json'],
    alias: {
      'socks': false,
      'node-localstorage': false,
      'graceful-fs': false,
    },
    fallback: {
      fs: false,
      vm: require.resolve('vm-browserify'),
      constants: require.resolve('constants-browserify'),
      os: require.resolve('os-browserify/browser'),
      net: false,
      buffer: require.resolve('buffer/'),
      stream: require.resolve('stream-browserify'),
      crypto: require.resolve('crypto-browserify'),
      assert: require.resolve('assert/'),
      util: require.resolve('util/'),
      path: require.resolve('path-browserify'),
      zlib: require.resolve('browserify-zlib'),
      events: require.resolve('events/'),
      process: require.resolve('process/browser'),
    },
  },
  plugins: [
    new webpack.ProvidePlugin({
      process: 'process/browser',
      Buffer: ['buffer', 'Buffer']
    })
  ],
};
