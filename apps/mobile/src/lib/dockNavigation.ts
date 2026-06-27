import type { Href, Router } from "expo-router";

export const DOCK_PATHS = ["/", "/tools", "/spend", "/agent", "/settings"] as const;
export type DockPath = (typeof DOCK_PATHS)[number];

export function isDockPath(path: string): path is DockPath {
  return (DOCK_PATHS as readonly string[]).includes(path);
}

/** Switch dock tabs without stacking routes — back always means "leave sub-flows". */
export function navigateDock(router: Router, path: DockPath, currentPath?: string) {
  if (currentPath === path) return;
  router.replace(path as Href);
}
