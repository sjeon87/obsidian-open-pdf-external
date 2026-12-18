import { App, PluginSettingTab, Setting, type SettingDefinitionItem } from "obsidian";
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

  getSettingDefinitions(): SettingDefinitionItem<keyof OpenPdfExternalSettings>[] {
    return [
      {
        name: "Open PDF files in default app",
        desc: "Automatically open PDF files with your operating system's default PDF viewer instead of Obsidian's built-in viewer.",
        control: {
          type: "toggle",
          key: "enabled",
          defaultValue: DEFAULT_SETTINGS.enabled,
        },
      },
      {
        name: "Close empty tabs created for PDFs",
        desc: "Automatically close empty tabs or popout windows created when opening a PDF in a new tab or window (e.g., Cmd/Ctrl+Click).",
        control: {
          type: "toggle",
          key: "closeEmptyLeaf",
          defaultValue: DEFAULT_SETTINGS.closeEmptyLeaf,
        },
      },
      {
        name: "Show notification",
        desc: "Show a brief notice whenever a PDF is opened in the system default app.",
        control: {
          type: "toggle",
          key: "showNotice",
          defaultValue: DEFAULT_SETTINGS.showNotice,
        },
      },
    ];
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
