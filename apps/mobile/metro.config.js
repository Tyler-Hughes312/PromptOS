const path = require("path");
const fs = require("fs");
const { getDefaultConfig } = require("expo/metro-config");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");

const useStreamdownBundle =
  process.env.EXPO_PUBLIC_STREAMDOWN_BUNDLE === "1" ||
  process.env.EXPO_PUBLIC_NATIVE_LLAMA === "1";

function resolveWorkletsDir() {
  try {
    const pkgJson = require.resolve("react-native-worklets/package.json", {
      paths: [projectRoot],
    });
    return path.join(path.dirname(pkgJson), ".worklets");
  } catch {
    return null;
  }
}

let config = getDefaultConfig(projectRoot);

config.resolver.assetExts = [...config.resolver.assetExts, "html"];

config.watchFolders = [workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];

const extraNodeModules = {
  "@promptos/shared": path.resolve(workspaceRoot, "packages/shared/dist"),
};

if (process.env.EXPO_PUBLIC_NATIVE_LLAMA !== "1") {
  extraNodeModules["llama.rn"] = path.resolve(
    projectRoot,
    "src/lib/localLlama/llama.rn.stub.ts",
  );
}

config.resolver.extraNodeModules = extraNodeModules;

if (useStreamdownBundle) {
  const { getBundleModeMetroConfig } = require("react-native-worklets/bundleMode");

  const workletsDir = resolveWorkletsDir();
  if (workletsDir && fs.existsSync(workletsDir)) {
    config.watchFolders.push(workletsDir);
  }

  const defaultResolver = config.resolver.resolveRequest;
  config = getBundleModeMetroConfig(config);
  const bundleModeResolver = config.resolver.resolveRequest;

  config.resolver.resolveRequest = (context, moduleName, platform) => {
    if (moduleName.startsWith("react-native-worklets/.worklets/")) {
      return bundleModeResolver(context, moduleName, platform);
    }
    if (defaultResolver) {
      return defaultResolver(context, moduleName, platform);
    }
    return context.resolveRequest(context, moduleName, platform);
  };
}

module.exports = config;
