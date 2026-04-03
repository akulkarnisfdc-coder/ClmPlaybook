/* eslint-disable @typescript-eslint/no-var-requires */
const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const CopyWebpackPlugin = require('copy-webpack-plugin');
const devCerts = require('office-addin-dev-certs');

module.exports = async (env, options) => {
  const dev = options.mode === 'development';

  // Fetch HTTPS certs for Office.js (required even on localhost)
  let httpsOptions = {};
  if (dev) {
    try {
      httpsOptions = await devCerts.getHttpsServerOptions();
    } catch {
      console.warn('[CLM Add-in] Dev certs not found. Run: npm run certs');
      httpsOptions = true; // fallback: self-signed (browser will warn)
    }
  }

  return {
    entry: './src/polyfills.ts',
    resolve: {
      extensions: ['.ts', '.tsx', '.js', '.jsx'],
    },
    module: {
      rules: [
        {
          test: /\.(ts|tsx|js|jsx)$/,
          exclude: /node_modules/,
          use: {
            loader: 'babel-loader',
            options: {
              presets: [
                [
                  '@babel/preset-env',
                  {
                    targets: { safari: '13', ios: '13', chrome: '109', edge: '109' },
                    useBuiltIns: 'usage',
                    corejs: 3,
                  },
                ],
                ['@babel/preset-react', { runtime: 'automatic' }],
                '@babel/preset-typescript',
              ],
            },
          },
        },
        {
          test: /\.css$/,
          use: ['style-loader', 'css-loader'],
        },
      ],
    },
    plugins: [
      new HtmlWebpackPlugin({
        filename: 'taskpane.html',
        template: './src/taskpane/taskpane.html',
      }),
      new CopyWebpackPlugin({
        patterns: [
          { from: 'assets', to: 'assets' },
          { from: 'manifest.xml', to: 'manifest.xml' },
          { from: 'src/callback.html', to: 'callback.html' },
        ],
      }),
    ],
    devServer: {
      port: 3002,
      https: httpsOptions,
      static: { directory: path.join(__dirname, 'dist') },
      headers: { 'Access-Control-Allow-Origin': '*' },
    },
    output: {
      filename: '[name].bundle.js',
      path: path.resolve(__dirname, 'dist'),
      clean: true,
    },
    devtool: dev ? 'eval-source-map' : false,
  };
};
