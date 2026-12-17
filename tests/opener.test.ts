import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ExternalPdfOpener, isPdfFile, isPdfPath } from "../src/opener.ts";

describe("PDF detection helpers", () => {
  it("detects PDF paths case-insensitively", () => {
    assert.equal(isPdfPath("docs/paper.pdf"), true);
    assert.equal(isPdfPath("PAPER.PDF"), true);
    assert.equal(isPdfPath("  archive/scan.Pdf  "), true);
    assert.equal(isPdfPath("notes/readme.md"), false);
    assert.equal(isPdfPath("notes/pdf-notes.txt"), false);
  });

  it("detects TFile-like PDF objects", () => {
    assert.equal(isPdfFile({ path: "a.pdf", name: "a.pdf", extension: "pdf" }), true);
    assert.equal(isPdfFile({ path: "A.PDF", name: "A.PDF", extension: "PDF" }), true);
    assert.equal(isPdfFile({ path: "a.md", name: "a.md", extension: "md" }), false);
    assert.equal(isPdfFile(null), false);
    assert.equal(isPdfFile(undefined), false);
  });
});

describe("ExternalPdfOpener", () => {
  it("opens via app.openWithDefaultApp(path, true) first without touching Electron fallback", async () => {
    const openCalls: Array<{ path: string; direct?: boolean }> = [];
    let electronCalled = false;
    const notices: string[] = [];

    const opener = new ExternalPdfOpener({
      openWithDefaultApp: async (path, direct) => {
        openCalls.push({ path, direct });
      },
      getFullPath: () => "/vault/docs/spec.pdf",
      getElectronShell: () => ({
        openPath: async () => {
          electronCalled = true;
          return "";
        },
      }),
      notify: (msg) => notices.push(msg),
      shouldShowNotice: () => false,
    });

    const ok = await opener.open("docs/spec.pdf", "spec.pdf");
    assert.equal(ok, true);
    assert.deepEqual(openCalls, [{ path: "docs/spec.pdf", direct: true }]);
    assert.equal(electronCalled, false);
    assert.deepEqual(notices, []);
  });

  it("falls back to Electron shell.openPath when app.openWithDefaultApp fails", async () => {
    const shellCalls: string[] = [];
    const notices: string[] = [];

    const opener = new ExternalPdfOpener({
      openWithDefaultApp: () => {
        throw new Error("internal API changed");
      },
      getFullPath: (path) => `/Users/test/vault/${path}`,
      getElectronShell: () => ({
        openPath: async (fullPath) => {
          shellCalls.push(fullPath);
          return "";
        },
      }),
      notify: (msg) => notices.push(msg),
      shouldShowNotice: () => true,
    });

    const ok = await opener.open("papers/2026.pdf", "2026.pdf");
    assert.equal(ok, true);
    assert.deepEqual(shellCalls, ["/Users/test/vault/papers/2026.pdf"]);
    assert.deepEqual(notices, ['Opened "2026.pdf" in default app.']);
  });

  it("deduplicates rapid duplicate opens within the dedup window and allows reopening afterwards", async () => {
    let currentTime = 1000;
    let callCount = 0;

    const opener = new ExternalPdfOpener({
      openWithDefaultApp: () => {
        callCount += 1;
      },
      now: () => currentTime,
      dedupWindowMs: 300,
    });

    assert.equal(await opener.open("a.pdf"), true);
    currentTime = 1150;
    assert.equal(await opener.open("a.pdf"), true);
    assert.equal(callCount, 1);

    currentTime = 1350;
    assert.equal(await opener.open("a.pdf"), true);
    assert.equal(callCount, 2);
  });

  it("notifies and clears dedup entry when all openers fail", async () => {
    const notices: string[] = [];
    const errors: string[] = [];
    let attempts = 0;

    const opener = new ExternalPdfOpener({
      getFullPath: (path) => `/vault/${path}`,
      getElectronShell: () => ({
        openPath: async () => {
          attempts += 1;
          return "No application registered";
        },
      }),
      notify: (msg) => notices.push(msg),
      logError: (msg) => errors.push(msg),
      now: () => 5000,
    });

    assert.equal(await opener.open("broken.pdf", "broken.pdf"), false);
    assert.equal(await opener.open("broken.pdf", "broken.pdf"), false);
    assert.equal(attempts, 2);
    assert.equal(notices.length, 2);
    assert.equal(errors.length, 2);
  });
});
