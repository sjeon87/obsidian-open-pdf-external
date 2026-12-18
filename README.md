# Open PDF in Default App (Obsidian Plugin)

**English** | [한국어](README.ko.md)

<a href="https://www.buymeacoffee.com/lungo" target="_blank"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy Me A Coffee" height="41" width="174"></a>

A desktop-only Obsidian plugin that always opens PDF files in your operating system's default PDF application (such as macOS Preview, PDF Expert, or Adobe Acrobat) instead of Obsidian's built-in PDF viewer.

👉 **[Install from Obsidian Community Plugins](https://community.obsidian.md/plugins/open-pdf-external)**

## Features

- **Intercepts all open paths**: Opens PDFs directly in your OS default app whether triggered from File Explorer, Quick Switcher, wikilinks/markdown links (`[[doc.pdf]]`, `[[doc.pdf#page=3]]`, `[paper](doc.pdf)`), Search, Bookmarks, Backlinks, or `obsidian://` URIs.
- **Zero-flicker interception**: Intercepts PDF opens before Obsidian's built-in PDF viewer loads, leaving your currently open note untouched.
- **Automatic empty tab cleanup**: Automatically closes empty tabs or popout windows created when opening a PDF in a new tab/window (e.g., `Cmd/Ctrl + Click`) and restores focus to your previous tab.
- **Safe with embeds & hover previews**: Markdown embeds (`![[doc.pdf]]`) and hover preview popovers continue working normally without unexpectedly launching external apps.
- **Escape hatch & quick toggle**:
  - Right-click any PDF file and choose **Open PDF in Obsidian** to open it once in Obsidian's built-in viewer.
  - Run `Toggle opening PDFs in default app` from the Command Palette to turn interception on or off at any time.

## Installation

### From Obsidian Community Plugins (Recommended)

1. Open **Settings → Community plugins** in Obsidian and click **Browse**.
2. Search for **Open PDF in Default App** (or open [the plugin directory page](https://community.obsidian.md/plugins/open-pdf-external)).
3. Click **Install**, then **Enable**.

### Via BRAT

1. Install and enable the [BRAT](https://github.com/TfTHacker/obsidian42-brat) plugin in Obsidian.
2. Open BRAT settings → **Add Beta plugin**.
3. Enter `sjeon87/obsidian-open-pdf-external` and click **Add Plugin**.
4. Enable **Open PDF in Default App** in **Settings → Community plugins**.

### Manual Installation

1. Download `main.js` and `manifest.json` from the [latest release](https://github.com/sjeon87/obsidian-open-pdf-external/releases/latest).
2. Copy both files into `<YOUR_VAULT>/.obsidian/plugins/open-pdf-external/`.
3. Reload Obsidian and enable **Open PDF in Default App** in **Settings → Community plugins**.

## Development & Build

```bash
npm install
npm run build
npm test
```

## License

[MIT](LICENSE)
