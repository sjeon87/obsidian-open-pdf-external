import type { ElectronShellLike, FileSystemAdapterLike, TFileLike } from "./types.ts";

export interface ExternalOpenerDeps {
  openWithDefaultApp?: (path: string, direct?: boolean) => Promise<void> | void;
  getFullPath?: (path: string) => string | null;
  getElectronShell?: () => ElectronShellLike | null;
  notify?: (message: string) => void;
  logError?: (message: string, error: unknown) => void;
  shouldShowNotice?: () => boolean;
  now?: () => number;
  dedupWindowMs?: number;
}

export function isPdfPath(path: string): boolean {
  return /\.pdf$/i.test(path.trim());
}

export function isPdfFile(file: unknown): file is TFileLike {
  if (!file || typeof file !== "object") {
    return false;
  }
  const candidate = file as Partial<TFileLike>;
  return (
    typeof candidate.path === "string" &&
    typeof candidate.extension === "string" &&
    candidate.extension.toLowerCase() === "pdf"
  );
}

interface WindowWithRequire extends Window {
  require?: (id: string) => unknown;
}

function isElectronShell(value: unknown): value is ElectronShellLike {
  return (
    typeof value === "object" &&
    value !== null &&
    "openPath" in value &&
    typeof value.openPath === "function"
  );
}

export function getElectronShellFromRuntime(): ElectronShellLike | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const runtimeWindow: WindowWithRequire = window;
    if (typeof runtimeWindow.require !== "function") {
      return null;
    }
    const electron: unknown = runtimeWindow.require("electron");
    if (typeof electron !== "object" || electron === null || !("shell" in electron)) {
      return null;
    }
    return isElectronShell(electron.shell) ? electron.shell : null;
  } catch {
    return null;
  }
}

export function getFullPathFromAdapter(
  adapter: FileSystemAdapterLike,
  normalizedPath: string,
): string | null {
  if (typeof adapter.getFullPath !== "function") {
    return null;
  }
  try {
    return adapter.getFullPath(normalizedPath);
  } catch {
    return null;
  }
}

export class ExternalPdfOpener {
  private readonly deps: ExternalOpenerDeps;
  private readonly lastOpenedAt = new Map<string, number>();
  private readonly dedupWindowMs: number;

  constructor(deps: ExternalOpenerDeps) {
    this.deps = deps;
    this.dedupWindowMs = deps.dedupWindowMs ?? 300;
  }

  async open(filePath: string, fileName?: string): Promise<boolean> {
    const now = (this.deps.now ?? Date.now)();
    const lastOpened = this.lastOpenedAt.get(filePath);
    if (lastOpened !== undefined && now - lastOpened < this.dedupWindowMs) {
      return true;
    }

    this.lastOpenedAt.set(filePath, now);
    this.pruneHistory(now);

    let primaryError: unknown = null;

    if (typeof this.deps.openWithDefaultApp === "function") {
      try {
        await this.deps.openWithDefaultApp(filePath, true);
        this.notifySuccess(fileName ?? filePath);
        return true;
      } catch (error) {
        primaryError = error;
      }
    }

    const fullPath = this.deps.getFullPath?.(filePath) ?? null;
    const shell = (this.deps.getElectronShell ?? getElectronShellFromRuntime)();

    if (fullPath && shell) {
      try {
        const errorMessage = await shell.openPath(fullPath);
        if (!errorMessage) {
          this.notifySuccess(fileName ?? filePath);
          return true;
        }
        primaryError = new Error(errorMessage);
      } catch (error) {
        primaryError = error;
      }
    }

    // Allow immediate retry if opening failed.
    this.lastOpenedAt.delete(filePath);
    const displayName = fileName ?? filePath;
    const err = primaryError ?? new Error("No external file opener is available in this environment.");
    this.deps.logError?.(`Failed to open PDF "${filePath}" with default app:`, err);
    this.deps.notify?.(`Failed to open "${displayName}" in default app.`);
    return false;
  }

  private notifySuccess(displayName: string): void {
    if (this.deps.shouldShowNotice?.()) {
      this.deps.notify?.(`Opened "${displayName}" in default app.`);
    }
  }

  private pruneHistory(now: number): void {
    if (this.lastOpenedAt.size <= 32) {
      return;
    }
    const cutoff = now - this.dedupWindowMs * 4;
    for (const [key, timestamp] of this.lastOpenedAt.entries()) {
      if (timestamp < cutoff) {
        this.lastOpenedAt.delete(key);
      }
    }
  }
}
