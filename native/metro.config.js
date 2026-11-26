const { getDefaultConfig } = require("expo/metro-config");
const config = getDefaultConfig(__dirname);
// WebVTT caption files are bundled as assets and read at runtime.
config.resolver.assetExts.push("vtt");
module.exports = config;
