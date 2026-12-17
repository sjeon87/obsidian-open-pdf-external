import type { App, DataAdapter, ViewState, Workspace, WorkspaceItem, WorkspaceLeaf } from "obsidian";

export interface TFileLike {
  path: string;
  name: string;
  extension: string;
}

export interface FileSystemAdapterLike extends DataAdapter {
  getFullPath?: (normalizedPath: string) => string;
}

export interface AppWithInternalOpen extends App {
  openWithDefaultApp?: (path: string, direct?: boolean) => Promise<void> | void;
}

export interface LeafHistoryLike {
  back?: unknown[];
  forward?: unknown[];
}

export interface WorkspaceLeafLike {
  containerEl?: {
    closest?: (selector: string) => Element | null;
  } | null;
  history?: LeafHistoryLike;
  isDeferred?: boolean;
  getViewState(): ViewState;
  getRoot(): WorkspaceItem;
  detach(): void;
}

export interface WorkspaceLike {
  layoutReady: boolean;
  rootSplit: WorkspaceItem;
  leftSplit: WorkspaceItem;
  rightSplit: WorkspaceItem;
  getMostRecentLeaf?: (root?: WorkspaceItem) => WorkspaceLeafLike | null;
  iterateRootLeaves(callback: (leaf: WorkspaceLeafLike) => unknown): void;
  iterateAllLeaves(callback: (leaf: WorkspaceLeafLike) => unknown): void;
  setActiveLeaf(leaf: WorkspaceLeafLike, params?: { focus?: boolean }): void;
}

export interface ElectronShellLike {
  openPath(fullPath: string): Promise<string>;
}

export type ObsidianWorkspace = Workspace & WorkspaceLike;
export type ObsidianWorkspaceLeaf = WorkspaceLeaf & WorkspaceLeafLike;
