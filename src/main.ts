import { around } from "monkey-around";
import {
  Notice,
  Plugin,
  TFile,
  Workspace,
  WorkspaceLeaf,
  parseLinktext,
  type OpenViewState,
  type PaneType,
  type ViewState,
} from "obsidian";
import { PdfInterceptController } from "./interceptors.ts";
import { ExternalPdfOpener, getFullPathFromAdapter, isPdfFile } from "./opener.ts";
import {
  DEFAULT_SETTINGS,
  OpenPdfExternalSettingTab,
  type OpenPdfExternalSettings,
} from "./settings.ts";
import type {
  AppWithInternalOpen,
  FileSystemAdapterLike,
  ObsidianWorkspace,
  ObsidianWorkspaceLeaf,
} from "./types.ts";

export default class OpenPdfExternalPlugin extends Plugin {
  settings: OpenPdfExternalSettings = { ...DEFAULT_SETTINGS };
  private opener!: ExternalPdfOpener;
  private controller!: PdfInterceptController;

  async onload(): Promise<void> {
    await this.loadSettings();

    const internalApp = this.app as AppWithInternalOpen;

    this.opener = new ExternalPdfOpener({
      openWithDefaultApp:
        typeof internalApp.openWithDefaultApp === "function"
          ? (path, direct) => internalApp.openWithDefaultApp!(path, direct)
          : undefined,
      getFullPath: (path) =>
        getFullPathFromAdapter(this.app.vault.adapter as FileSystemAdapterLike, path),
      notify: (message) => {
        new Notice(message);
      },
      logError: (message, error) => {
        console.error(`[open-pdf-external] ${message}`, error);
      },
      shouldShowNotice: () => this.settings.showNotice,
    });

    this.controller = new PdfInterceptController({
      getSettings: () => this.settings,
      getWorkspace: () => this.app.workspace as unknown as ObsidianWorkspace,
      parseLinktext,
      resolveLinkDest: (path, sourcePath) =>
        this.app.metadataCache.getFirstLinkpathDest(path, sourcePath),
      getFileByPath: (path) => {
        const abstractFile = this.app.vault.getAbstractFileByPath(path);
        return abstractFile instanceof TFile ? abstractFile : null;
      },
      openExternal: (filePath, fileName) => this.opener.open(filePath, fileName),
    });

    this.registerInterceptors();
    this.registerCommands();
    this.registerContextMenu();
    this.addSettingTab(new OpenPdfExternalSettingTab(this.app, this));
  }

  async loadSettings(): Promise<void> {
    const saved = (await this.loadData()) as Partial<OpenPdfExternalSettings> | null;
    this.settings = Object.assign({}, DEFAULT_SETTINGS, saved);
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  private registerInterceptors(): void {
    const plugin = this;

    // 1. Intercept link clicks before Obsidian even allocates a new tab/window.
    this.register(
      around(Workspace.prototype, {
        openLinkText(next) {
          return function (
            this: Workspace,
            linktext: string,
            sourcePath: string,
            newLeaf?: PaneType | boolean,
            openViewState?: OpenViewState,
          ): Promise<void> {
            if (this !== plugin.app.workspace) {
              return next.call(this, linktext, sourcePath, newLeaf, openViewState);
            }
            return plugin.controller.handleOpenLinkText(linktext, sourcePath, () =>
              next.call(this, linktext, sourcePath, newLeaf, openViewState),
            );
          };
        },
      }),
    );

    // 2. Intercept File Explorer, Quick Switcher, Search, Bookmarks, URI, and direct openFile calls.
    // 3. Intercept direct setViewState({ type: "pdf" }) transitions as a fallback safety net.
    this.register(
      around(WorkspaceLeaf.prototype, {
        openFile(next) {
          return function (
            this: WorkspaceLeaf,
            file: TFile,
            openState?: OpenViewState,
          ): Promise<void> {
            return plugin.controller.handleOpenFile(
              this as unknown as ObsidianWorkspaceLeaf,
              file,
              () => next.call(this, file, openState),
            );
          };
        },
        setViewState(next) {
          return function (
            this: WorkspaceLeaf,
            viewState: ViewState,
            eState?: unknown,
          ): Promise<void> {
            return plugin.controller.handleSetViewState(
              this as unknown as ObsidianWorkspaceLeaf,
              viewState,
              () => next.call(this, viewState, eState),
            );
          };
        },
      }),
    );
  }

  private registerCommands(): void {
    this.addCommand({
      id: "toggle-open-pdf-external",
      name: "Toggle opening PDFs in default app",
      callback: async () => {
        this.settings.enabled = !this.settings.enabled;
        await this.saveSettings();
        new Notice(
          this.settings.enabled
            ? "PDFs will now open in the system default app."
            : "PDFs will now open in Obsidian's built-in viewer.",
        );
      },
    });

    this.addCommand({
      id: "open-active-pdf-in-default-app",
      name: "Open active PDF in default app",
      checkCallback: (checking) => {
        const activeFile = this.app.workspace.getActiveFile();
        if (!isPdfFile(activeFile)) {
          return false;
        }
        if (!checking) {
          void this.opener.open(activeFile.path, activeFile.name);
        }
        return true;
      },
    });
  }

  private registerContextMenu(): void {
    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        if (!this.settings.enabled || !(file instanceof TFile) || !isPdfFile(file)) {
          return;
        }

        menu.addItem((item) => {
          item
            .setTitle("Open PDF in Obsidian")
            .setIcon("file-text")
            .onClick(async () => {
              await this.controller.runWithBypass(file.path, async () => {
                const leaf = this.app.workspace.getLeaf(false);
                await leaf.openFile(file);
              });
            });
        });
      }),
    );
  }
}
