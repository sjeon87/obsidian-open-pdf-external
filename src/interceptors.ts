import type { ViewState } from "obsidian";
import {
  isInsideHoverPopover,
  scheduleEmptyLeafCleanup,
  shouldDetachEmptyLeaf,
} from "./leaf-cleanup.ts";
import { isPdfFile, isPdfPath } from "./opener.ts";
import type { TFileLike, WorkspaceLeafLike, WorkspaceLike } from "./types.ts";

export interface PdfInterceptSettingsView {
  enabled: boolean;
  closeEmptyLeaf: boolean;
}

export interface PdfInterceptControllerDeps {
  getSettings: () => PdfInterceptSettingsView;
  getWorkspace: () => WorkspaceLike;
  parseLinktext: (linktext: string) => { path: string; subpath: string };
  resolveLinkDest: (path: string, sourcePath: string) => TFileLike | null;
  getFileByPath: (path: string) => TFileLike | null;
  openExternal: (filePath: string, fileName?: string) => Promise<boolean>;
  scheduleCleanup?: (fn: () => void) => void;
}

export class PdfInterceptController {
  private readonly deps: PdfInterceptControllerDeps;
  private readonly bypassCounts = new Map<string, number>();

  constructor(deps: PdfInterceptControllerDeps) {
    this.deps = deps;
  }

  isBypassed(filePath: string): boolean {
    return (this.bypassCounts.get(filePath) ?? 0) > 0;
  }

  async runWithBypass<T>(filePath: string, fn: () => Promise<T>): Promise<T> {
    const current = this.bypassCounts.get(filePath) ?? 0;
    this.bypassCounts.set(filePath, current + 1);
    try {
      return await fn();
    } finally {
      const updated = (this.bypassCounts.get(filePath) ?? 1) - 1;
      if (updated <= 0) {
        this.bypassCounts.delete(filePath);
      } else {
        this.bypassCounts.set(filePath, updated);
      }
    }
  }

  async handleOpenLinkText(
    linktext: string,
    sourcePath: string,
    next: () => Promise<void>,
  ): Promise<void> {
    if (!this.deps.getSettings().enabled) {
      return next();
    }

    const { path } = this.deps.parseLinktext(linktext);
    if (!path) {
      return next();
    }

    const destFile = this.deps.resolveLinkDest(path, sourcePath);
    if (!isPdfFile(destFile) || this.isBypassed(destFile.path)) {
      return next();
    }

    await this.deps.openExternal(destFile.path, destFile.name);
  }

  async handleOpenFile(
    leaf: WorkspaceLeafLike,
    file: unknown,
    next: () => Promise<void>,
  ): Promise<void> {
    const settings = this.deps.getSettings();
    if (!settings.enabled || !isPdfFile(file) || this.isBypassed(file.path)) {
      return next();
    }

    if (isInsideHoverPopover(leaf)) {
      return next();
    }

    await this.interceptLeafAndOpen(leaf, file, settings.closeEmptyLeaf);
  }

  async handleSetViewState(
    leaf: WorkspaceLeafLike,
    viewState: ViewState,
    next: () => Promise<void>,
  ): Promise<void> {
    const settings = this.deps.getSettings();
    if (!settings.enabled) {
      return next();
    }

    const workspace = this.deps.getWorkspace();
    if (!workspace.layoutReady) {
      return next();
    }

    if (viewState?.type !== "pdf") {
      return next();
    }

    const stateFile =
      viewState.state && typeof viewState.state.file === "string"
        ? viewState.state.file
        : null;
    if (!stateFile || !isPdfPath(stateFile) || this.isBypassed(stateFile)) {
      return next();
    }

    if (isInsideHoverPopover(leaf)) {
      return next();
    }

    // If this leaf already displays the same PDF (e.g., opened via bypass or deferred hydration),
    // do not hijack state updates on that existing PDF tab.
    const currentViewState = leaf.getViewState();
    const currentFile =
      currentViewState?.state && typeof currentViewState.state.file === "string"
        ? currentViewState.state.file
        : null;
    if (currentViewState?.type === "pdf" && currentFile === stateFile) {
      return next();
    }

    const file = this.deps.getFileByPath(stateFile);
    if (!isPdfFile(file)) {
      return next();
    }

    await this.interceptLeafAndOpen(leaf, file, settings.closeEmptyLeaf);
  }

  private async interceptLeafAndOpen(
    leaf: WorkspaceLeafLike,
    file: TFileLike,
    closeEmptyLeaf: boolean,
  ): Promise<void> {
    const workspace = this.deps.getWorkspace();
    const shouldCleanup = closeEmptyLeaf && shouldDetachEmptyLeaf(leaf, workspace);
    const recentLeaf = workspace.getMostRecentLeaf?.() ?? null;
    const previousActiveLeaf = recentLeaf && recentLeaf !== leaf ? recentLeaf : null;

    await this.deps.openExternal(file.path, file.name);

    if (shouldCleanup) {
      scheduleEmptyLeafCleanup(leaf, workspace, previousActiveLeaf, this.deps.scheduleCleanup);
    }
  }
}
