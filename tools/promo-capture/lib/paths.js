import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * @param {string} configPath Absolute path to config file
 * @param {string} maybeRelative Path from config author (relative to config dir unless absolute)
 */
export function resolveFromConfig(configPath, maybeRelative) {
  if (!maybeRelative) return undefined;
  if (path.isAbsolute(maybeRelative)) return maybeRelative;
  return path.resolve(path.dirname(configPath), maybeRelative);
}

export function pathToFileURL(filePath) {
  const normalized = path.resolve(filePath).replace(/\\/g, "/");
  return normalized.startsWith("/") ? `file://${normalized}` : `file:///${normalized}`;
}