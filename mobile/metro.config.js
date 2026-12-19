// Metro resolves @trek/shared from the monorepo's built package and the web
// client's pure modules (the message reducer, the stream parser, the change
// models) straight from ../client/src, so both apps run the same code. A bare
// import from either folder resolves as if it were made from this app, so the
// web client's React hoisted at the repo root never wins over the app's own,
// and the web's `lucide-react` icons come from `lucide-react-native`, which
// exports the same names. A few web modules that the imported ones reach are the
// web's own plumbing (its settings store, its axios client, the routing relay, the
// IndexedDB route cache); src/web-shims/redirects.json sends each of them, by its
// resolved path under client/src, to the app's own version.
const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const appRoot = __dirname;
const sharedRoot = path.resolve(appRoot, '../shared');
const clientSrc = path.resolve(appRoot, '../client/src');
const fromApp = path.join(appRoot, 'index.ts');

const config = getDefaultConfig(appRoot);
config.watchFolders = [sharedRoot, clientSrc];
config.resolver.nodeModulesPaths = [path.join(appRoot, 'node_modules')];
config.resolver.extraNodeModules = { '@trek/shared': sharedRoot };

const shimDir = path.join(appRoot, 'src/web-shims');
const SHIMS = require('./src/web-shims/redirects.json');

const outside = (file) => file.startsWith(sharedRoot + path.sep) || file.startsWith(clientSrc + path.sep);
const bare = (name) => !name.startsWith('.') && !path.isAbsolute(name);

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'lucide-react') return context.resolveRequest(context, 'lucide-react-native', platform);
  if (moduleName.startsWith('@trek/web/')) {
    return context.resolveRequest(context, path.join(clientSrc, moduleName.slice('@trek/web/'.length)), platform);
  }
  if (moduleName.startsWith('.') && context.originModulePath.startsWith(clientSrc + path.sep)) {
    const target = path.relative(clientSrc, path.resolve(path.dirname(context.originModulePath), moduleName));
    if (Object.hasOwn(SHIMS, target)) return { type: 'sourceFile', filePath: path.join(shimDir, SHIMS[target]) };
  }
  if (bare(moduleName) && outside(context.originModulePath)) {
    return context.resolveRequest({ ...context, originModulePath: fromApp }, moduleName, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
