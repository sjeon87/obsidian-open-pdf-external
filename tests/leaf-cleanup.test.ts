import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ViewState, WorkspaceItem } from "obsidian";
import {
  isFreshEmptyLeaf,
  isInsideHoverPopover,
  scheduleEmptyLeafCleanup,
  shouldDetachEmptyLeaf,
} from "../src/leaf-cleanup.ts";
import type { WorkspaceLeafLike, WorkspaceLike } from "../src/types.ts";

interface MockLeaf extends WorkspaceLeafLike {
  detached: boolean;
  viewState: ViewState;
  root: WorkspaceItem;
}

function createMockLeaf(options: {
  type?: string;
  root: WorkspaceItem;
  backCount?: number;
  forwardCount?: number;
  isDeferred?: boolean;
  inHoverPopover?: boolean;
}): MockLeaf {
  const leaf: MockLeaf = {
    detached: false,
    viewState: { type: options.type ?? "empty" },
    root: options.root,
    isDeferred: options.isDeferred ?? false,
    history: {
      back: new Array(options.backCount ?? 0),
      forward: new Array(options.forwardCount ?? 0),
    },
    containerEl: {
      closest: (selector: string) =>
        options.inHoverPopover && selector === ".hover-popover"
          ? ({} as Element)
          : null,
    },
    getViewState: () => leaf.viewState,
    getRoot: () => leaf.root,
    detach: () => {
      leaf.detached = true;
    },
  };
  return leaf;
}

function createMockWorkspace(rootLeaves: MockLeaf[], extraLeaves: MockLeaf[] = []) {
  const rootSplit = { id: "root" } as unknown as WorkspaceItem;
  const leftSplit = { id: "left" } as unknown as WorkspaceItem;
  const rightSplit = { id: "right" } as unknown as WorkspaceItem;
  const activated: WorkspaceLeafLike[] = [];

  const workspace: WorkspaceLike = {
    layoutReady: true,
    rootSplit,
    leftSplit,
    rightSplit,
    iterateRootLeaves: (cb) => {
      for (const leaf of rootLeaves) {
        if (!leaf.detached) {
          cb(leaf);
        }
      }
    },
    iterateAllLeaves: (cb) => {
      for (const leaf of [...rootLeaves, ...extraLeaves]) {
        if (!leaf.detached) {
          cb(leaf);
        }
      }
    },
    setActiveLeaf: (leaf) => {
      activated.push(leaf);
    },
  };

  return { workspace, rootSplit, leftSplit, rightSplit, activated };
}

describe("leaf-cleanup", () => {
  it("detects hover popover leaves", () => {
    const root = {} as WorkspaceItem;
    const hoverLeaf = createMockLeaf({ root, inHoverPopover: true });
    const normalLeaf = createMockLeaf({ root, inHoverPopover: false });

    assert.equal(isInsideHoverPopover(hoverLeaf), true);
    assert.equal(isInsideHoverPopover(normalLeaf), false);
  });

  it("identifies fresh empty leaves accurately", () => {
    const root = {} as WorkspaceItem;
    assert.equal(isFreshEmptyLeaf(createMockLeaf({ root, type: "empty" })), true);
    assert.equal(isFreshEmptyLeaf(createMockLeaf({ root, type: "markdown" })), false);
    assert.equal(isFreshEmptyLeaf(createMockLeaf({ root, type: "empty", isDeferred: true })), false);
    assert.equal(isFreshEmptyLeaf(createMockLeaf({ root, type: "empty", backCount: 1 })), false);
    assert.equal(isFreshEmptyLeaf(createMockLeaf({ root, type: "empty", forwardCount: 1 })), false);
  });

  it("detaches fresh empty root leaf only when other root leaves exist", () => {
    const rootLeaves: MockLeaf[] = [];
    const { workspace, rootSplit, leftSplit } = createMockWorkspace(rootLeaves);

    const soleEmpty = createMockLeaf({ root: rootSplit, type: "empty" });
    rootLeaves.push(soleEmpty);
    assert.equal(shouldDetachEmptyLeaf(soleEmpty, workspace), false);

    const existingMarkdown = createMockLeaf({ root: rootSplit, type: "markdown" });
    rootLeaves.push(existingMarkdown);
    assert.equal(shouldDetachEmptyLeaf(soleEmpty, workspace), true);
    assert.equal(shouldDetachEmptyLeaf(existingMarkdown, workspace), false);

    const sidebarEmpty = createMockLeaf({ root: leftSplit, type: "empty" });
    assert.equal(shouldDetachEmptyLeaf(sidebarEmpty, workspace), false);
  });

  it("allows detaching a sole empty leaf inside a popout window", () => {
    const { workspace } = createMockWorkspace([]);
    const popoutRoot = { id: "popout" } as unknown as WorkspaceItem;
    const popoutEmpty = createMockLeaf({ root: popoutRoot, type: "empty" });

    assert.equal(shouldDetachEmptyLeaf(popoutEmpty, workspace), true);
  });

  it("cleans up empty leaf asynchronously and restores focus to previous active leaf", () => {
    const rootLeaves: MockLeaf[] = [];
    const { workspace, rootSplit, activated } = createMockWorkspace(rootLeaves);

    const noteLeaf = createMockLeaf({ root: rootSplit, type: "markdown" });
    const newTabEmptyLeaf = createMockLeaf({ root: rootSplit, type: "empty" });
    rootLeaves.push(noteLeaf, newTabEmptyLeaf);

    const queued: Array<() => void> = [];
    scheduleEmptyLeafCleanup(newTabEmptyLeaf, workspace, noteLeaf, (fn) => queued.push(fn));

    assert.equal(newTabEmptyLeaf.detached, false);
    assert.equal(queued.length, 1);

    queued[0]();
    assert.equal(newTabEmptyLeaf.detached, true);
    assert.deepEqual(activated, [noteLeaf]);
  });

  it("skips detach if leaf stopped being empty before scheduled callback ran", () => {
    const rootLeaves: MockLeaf[] = [];
    const { workspace, rootSplit } = createMockWorkspace(rootLeaves);

    const noteLeaf = createMockLeaf({ root: rootSplit, type: "markdown" });
    const reusedLeaf = createMockLeaf({ root: rootSplit, type: "empty" });
    rootLeaves.push(noteLeaf, reusedLeaf);

    const queued: Array<() => void> = [];
    scheduleEmptyLeafCleanup(reusedLeaf, workspace, noteLeaf, (fn) => queued.push(fn));

    // Another view loaded into the leaf before timeout ran.
    reusedLeaf.viewState = { type: "markdown" };
    queued[0]();

    assert.equal(reusedLeaf.detached, false);
  });
});
