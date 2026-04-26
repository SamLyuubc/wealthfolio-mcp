import Database from "better-sqlite3";
import { homedir } from "os";
import { join } from "path";
import { existsSync } from "fs";

const DEFAULT_DB_PATHS: Record<string, string> = {
  darwin: join(
    homedir(),
    "Library/Application Support/com.teymz.wealthfolio/app.db"
  ),
  linux: join(
    homedir(),
    ".local/share/com.teymz.wealthfolio/app.db"
  ),
  win32: join(
    homedir(),
    "AppData/Roaming/com.teymz.wealthfolio/app.db"
  ),
};

export function openDatabase(customPath?: string): Database.Database {
  const dbPath =
    customPath || DEFAULT_DB_PATHS[process.platform] || DEFAULT_DB_PATHS.linux;

  if (!existsSync(dbPath)) {
    throw new Error(
      `Wealthfolio database not found at ${dbPath}. ` +
        `Set WEALTHFOLIO_DB_PATH environment variable to override.`
    );
  }

  return new Database(dbPath, { readonly: true });
}
