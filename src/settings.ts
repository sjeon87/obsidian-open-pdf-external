import { App, PluginSettingTab, Setting } from "obsidian";
import type OpenPdfExternalPlugin from "./main.ts";

export interface OpenPdfExternalSettings {
  enabled: boolean;
  closeEmptyLeaf: boolean;
  showNotice: boolean;
}

export const DEFAULT_SETTINGS: OpenPdfExternalSettings = {
  enabled: true,
  closeEmptyLeaf: true,
  showNotice: false,
};

export class OpenPdfExternalSettingTab extends PluginSettingTab {
  private readonly plugin: OpenPdfExternalPlugin;

  constructor(app: App, plugin: OpenPdfExternalPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl)
      .setName("Open PDF files in default app")
      .setDesc(
        "Automatically open PDF files with your operating system's default PDF viewer instead of Obsidian's built-in viewer.",
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.enabled)
          .onChange(async (value) => {
            this.plugin.settings.enabled = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("Close empty tabs created for PDFs")
      .setDesc(
        "Automatically close empty tabs or popout windows created when opening a PDF in a new tab or window (e.g., Cmd/Ctrl+Click).",
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.closeEmptyLeaf)
          .onChange(async (value) => {
            this.plugin.settings.closeEmptyLeaf = value;
            await this.plugin.saveSettings();
          }),
      );

    new Setting(containerEl)
      .setName("Show notification")
      .setDesc("Show a brief notice whenever a PDF is opened in the system default app.")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.showNotice)
          .onChange(async (value) => {
            this.plugin.settings.showNotice = value;
            await this.plugin.saveSettings();
          }),
      );
  }
}
