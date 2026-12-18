import type { WorkspaceLeafLike, WorkspaceLike } from "./types.ts";

export function isInsideHoverPopover(leaf: WorkspaceLeafLike): boolean {
  try {
    return Boolean(leaf.containerEl?.closest?.(".hover-popover"));
  } catch {
    return false;
  }
}

export function isFreshEmptyLeaf(leaf: WorkspaceLeafLike): boolean {
  if (leaf.isDeferred) {
    return false;
  }
  const viewState = leaf.getViewState();
  if (viewState.type !== "empty") {
    return false;
  }
  const backCount = leaf.history?.back?.length ?? 0;
  const forwardCount = leaf.history?.forward?.length ?? 0;
  return backCount === 0 && forwardCount === 0;
}

export function shouldDetachEmptyLeaf(
  leaf: WorkspaceLeafLike,
  workspace: WorkspaceLike,
): boolean {
  if (!isFreshEmptyLeaf(leaf)) {
    return false;
  }

  const root = leaf.getRoot();
  if (root === workspace.leftSplit || root === workspace.rightSplit) {
    return false;
  }

  if (root === workspace.rootSplit) {
    let rootLeafCount = 0;
    workspace.iterateRootLeaves(() => {
      rootLeafCount += 1;
    });
    return rootLeafCount > 1;
  }

  // Popout window (e.g., opened via "Open in new window"): safe to detach the empty leaf.
  return true;
}

export function isLeafAttached(
  targetLeaf: WorkspaceLeafLike,
  workspace: WorkspaceLike,
): boolean {
  let found = false;
  workspace.iterateAllLeaves((leaf) => {
    if (leaf === targetLeaf) {
      found = true;
    }
  });
  return found;
}

export function scheduleEmptyLeafCleanup(
  leaf: WorkspaceLeafLike,
  workspace: WorkspaceLike,
  previousActiveLeaf: WorkspaceLeafLike | null,
  schedule: (fn: () => void) => void = (fn) => {
    window.setTimeout(fn, 0);
  },
): void {
  schedule(() => {
    if (!isLeafAttached(leaf, workspace)) {
      return;
    }
    if (!shouldDetachEmptyLeaf(leaf, workspace)) {
      return;
    }

    leaf.detach();

    if (
      previousActiveLeaf &&
      previousActiveLeaf !== leaf &&
      isLeafAttached(previousActiveLeaf, workspace)
    ) {
      workspace.setActiveLeaf(previousActiveLeaf, { focus: true });
    }
  });
}
