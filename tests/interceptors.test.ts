import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ViewState, WorkspaceItem } from "obsidian";
import { PdfInterceptController } from "../src/interceptors.ts";
import type { TFileLike, WorkspaceLeafLike, WorkspaceLike } from "../src/types.ts";

function parseLinktextMock(linktext: string): { path: string; subpath: string } {
  const hashIndex = linktext.indexOf("#");
  if (hashIndex === -1) {
    return { path: linktext, subpath: "" };
  }
  return {
    path: linktext.slice(0, hashIndex),
    subpath: linktext.slice(hashIndex),
  };
}

function createHarness(initial?: {
  enabled?: boolean;
  closeEmptyLeaf?: boolean;
  layoutReady?: boolean;
}) {
  const settings = {
    enabled: initial?.enabled ?? true,
    closeEmptyLeaf: initial?.closeEmptyLeaf ?? true,
  };

  const files = new Map<string, TFileLike>([
    ["papers/guide.pdf", { path: "papers/guide.pdf", name: "guide.pdf", extension: "pdf" }],
    ["papers/other.pdf", { path: "papers/other.pdf", name: "other.pdf", extension: "pdf" }],
    ["notes/index.md", { path: "notes/index.md", name: "index.md", extension: "md" }],
  ]);

  const rootSplit = { id: "root" } as unknown as WorkspaceItem;
  const leftSplit = { id: "left" } as unknown as WorkspaceItem;
  const rightSplit = { id: "right" } as unknown as WorkspaceItem;

  const leaves: Array<WorkspaceLeafLike & { detached: boolean; viewState: ViewState }> = [];
  let mostRecentLeaf: WorkspaceLeafLike | null = null;
  const activatedLeaves: WorkspaceLeafLike[] = [];

  const workspace: WorkspaceLike = {
    layoutReady: initial?.layoutReady ?? true,
    rootSplit,
    leftSplit,
    rightSplit,
    getMostRecentLeaf: () => mostRecentLeaf,
    iterateRootLeaves: (cb) => {
      for (const leaf of leaves) {
        if (!leaf.detached && leaf.getRoot() === rootSplit) {
          cb(leaf);
        }
      }
    },
    iterateAllLeaves: (cb) => {
      for (const leaf of leaves) {
        if (!leaf.detached) {
          cb(leaf);
        }
      }
    },
    setActiveLeaf: (leaf) => {
      activatedLeaves.push(leaf);
    },
  };

  function addLeaf(options: {
    type: string;
    file?: string;
    root?: WorkspaceItem;
    inHoverPopover?: boolean;
  }) {
    const root = options.root ?? rootSplit;
    const leaf = {
      detached: false,
      viewState: {
        type: options.type,
        state: options.file ? { file: options.file } : undefined,
      } as ViewState,
      history: { back: [], forward: [] },
      isDeferred: false,
      containerEl: {
        closest: (selector: string) =>
          options.inHoverPopover && selector === ".hover-popover" ? ({} as Element) : null,
      },
      getViewState: () => leaf.viewState,
      getRoot: () => root,
      detach: () => {
        leaf.detached = true;
      },
    };
    leaves.push(leaf);
    return leaf;
  }

  const openedExternally: string[] = [];
  const scheduledCleanups: Array<() => void> = [];

  const controller = new PdfInterceptController({
    getSettings: () => settings,
    getWorkspace: () => workspace,
    parseLinktext: parseLinktextMock,
    resolveLinkDest: (path) => files.get(path) ?? null,
    getFileByPath: (path) => files.get(path) ?? null,
    openExternal: async (filePath) => {
      openedExternally.push(filePath);
      return true;
    },
    scheduleCleanup: (fn) => scheduledCleanups.push(fn),
  });

  return {
    settings,
    files,
    workspace,
    rootSplit,
    addLeaf,
    setMostRecentLeaf: (leaf: WorkspaceLeafLike | null) => {
      mostRecentLeaf = leaf;
    },
    openedExternally,
    scheduledCleanups,
    activatedLeaves,
    controller,
  };
}

describe("PdfInterceptController.handleOpenLinkText", () => {
  it("intercepts PDF links with or without subpaths before creating tabs", async () => {
    const h = createHarness();
    let nextCalled = 0;

    await h.controller.handleOpenLinkText("papers/guide.pdf#page=12", "notes/index.md", async () => {
      nextCalled += 1;
    });

    assert.deepEqual(h.openedExternally, ["papers/guide.pdf"]);
    assert.equal(nextCalled, 0);
  });

  it("passes through non-PDF links and same-file anchor links", async () => {
    const h = createHarness();
    let nextCalled = 0;

    await h.controller.handleOpenLinkText("notes/index.md", "notes/index.md", async () => {
      nextCalled += 1;
    });
    await h.controller.handleOpenLinkText("#section-1", "papers/guide.pdf", async () => {
      nextCalled += 1;
    });

    assert.deepEqual(h.openedExternally, []);
    assert.equal(nextCalled, 2);
  });

  it("passes through when disabled or bypassed", async () => {
    const h = createHarness();
    let nextCalled = 0;

    h.settings.enabled = false;
    await h.controller.handleOpenLinkText("papers/guide.pdf", "", async () => {
      nextCalled += 1;
    });

    h.settings.enabled = true;
    await h.controller.runWithBypass("papers/guide.pdf", async () => {
      await h.controller.handleOpenLinkText("papers/guide.pdf", "", async () => {
        nextCalled += 1;
      });
    });

    assert.deepEqual(h.openedExternally, []);
    assert.equal(nextCalled, 2);

    // After bypass finishes, interception resumes.
    await h.controller.handleOpenLinkText("papers/guide.pdf", "", async () => {
      nextCalled += 1;
    });
    assert.deepEqual(h.openedExternally, ["papers/guide.pdf"]);
    assert.equal(nextCalled, 2);
  });
});

describe("PdfInterceptController.handleOpenFile", () => {
  it("intercepts PDF open on an existing markdown leaf without detaching it", async () => {
    const h = createHarness();
    const noteLeaf = h.addLeaf({ type: "markdown", file: "notes/index.md" });
    h.setMostRecentLeaf(noteLeaf);

    let nextCalled = 0;
    await h.controller.handleOpenFile(noteLeaf, h.files.get("papers/guide.pdf"), async () => {
      nextCalled += 1;
    });

    assert.deepEqual(h.openedExternally, ["papers/guide.pdf"]);
    assert.equal(nextCalled, 0);
    assert.equal(h.scheduledCleanups.length, 0);
    assert.equal(noteLeaf.detached, false);
  });

  it("intercepts PDF open on a newly spawned empty leaf and schedules cleanup", async () => {
    const h = createHarness();
    const noteLeaf = h.addLeaf({ type: "markdown", file: "notes/index.md" });
    const emptyLeaf = h.addLeaf({ type: "empty" });
    h.setMostRecentLeaf(noteLeaf);

    let nextCalled = 0;
    await h.controller.handleOpenFile(emptyLeaf, h.files.get("papers/guide.pdf"), async () => {
      nextCalled += 1;
    });

    assert.deepEqual(h.openedExternally, ["papers/guide.pdf"]);
    assert.equal(nextCalled, 0);
    assert.equal(h.scheduledCleanups.length, 1);

    h.scheduledCleanups[0]();
    assert.equal(emptyLeaf.detached, true);
    assert.deepEqual(h.activatedLeaves, [noteLeaf]);
  });

  it("respects closeEmptyLeaf = false", async () => {
    const h = createHarness({ closeEmptyLeaf: false });
    h.addLeaf({ type: "markdown", file: "notes/index.md" });
    const emptyLeaf = h.addLeaf({ type: "empty" });

    await h.controller.handleOpenFile(emptyLeaf, h.files.get("papers/guide.pdf"), async () => {});

    assert.deepEqual(h.openedExternally, ["papers/guide.pdf"]);
    assert.equal(h.scheduledCleanups.length, 0);
    assert.equal(emptyLeaf.detached, false);
  });

  it("does not intercept PDF previews inside hover popovers", async () => {
    const h = createHarness();
    const hoverLeaf = h.addLeaf({ type: "empty", inHoverPopover: true });

    let nextCalled = 0;
    await h.controller.handleOpenFile(hoverLeaf, h.files.get("papers/guide.pdf"), async () => {
      nextCalled += 1;
    });

    assert.deepEqual(h.openedExternally, []);
    assert.equal(nextCalled, 1);
  });

  it("releases bypass cleanly even if bypassed operation throws", async () => {
    const h = createHarness();
    const leaf = h.addLeaf({ type: "markdown" });

    await assert.rejects(
      h.controller.runWithBypass("papers/guide.pdf", async () => {
        throw new Error("boom");
      }),
      /boom/,
    );

    assert.equal(h.controller.isBypassed("papers/guide.pdf"), false);
    await h.controller.handleOpenFile(leaf, h.files.get("papers/guide.pdf"), async () => {});
    assert.deepEqual(h.openedExternally, ["papers/guide.pdf"]);
  });
});

describe("PdfInterceptController.handleSetViewState", () => {
  it("ignores PDF view state restoration while workspace layout is not ready", async () => {
    const h = createHarness({ layoutReady: false });
    const leaf = h.addLeaf({ type: "empty" });

    let nextCalled = 0;
    await h.controller.handleSetViewState(
      leaf,
      { type: "pdf", state: { file: "papers/guide.pdf" } },
      async () => {
        nextCalled += 1;
      },
    );

    assert.deepEqual(h.openedExternally, []);
    assert.equal(nextCalled, 1);
  });

  it("intercepts direct transitions into pdf view once layout is ready", async () => {
    const h = createHarness({ layoutReady: true });
    const noteLeaf = h.addLeaf({ type: "markdown", file: "notes/index.md" });

    let nextCalled = 0;
    await h.controller.handleSetViewState(
      noteLeaf,
      { type: "pdf", state: { file: "papers/guide.pdf" } },
      async () => {
        nextCalled += 1;
      },
    );

    assert.deepEqual(h.openedExternally, ["papers/guide.pdf"]);
    assert.equal(nextCalled, 0);
  });

  it("allows state updates on a leaf already displaying the same PDF, but intercepts switching to a different PDF", async () => {
    const h = createHarness({ layoutReady: true });
    const pdfLeaf = h.addLeaf({ type: "pdf", file: "papers/guide.pdf" });

    let nextCalled = 0;
    await h.controller.handleSetViewState(
      pdfLeaf,
      { type: "pdf", state: { file: "papers/guide.pdf" }, active: true },
      async () => {
        nextCalled += 1;
      },
    );
    assert.deepEqual(h.openedExternally, []);
    assert.equal(nextCalled, 1);

    await h.controller.handleSetViewState(
      pdfLeaf,
      { type: "pdf", state: { file: "papers/other.pdf" }, active: true },
      async () => {
        nextCalled += 1;
      },
    );
    assert.deepEqual(h.openedExternally, ["papers/other.pdf"]);
    assert.equal(nextCalled, 1);
  });
});
