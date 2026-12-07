import { useCallback, useState } from 'react';
import type { V2WorkspaceMode } from './V2Workspace';

const NARROW_PX = 1100;
const narrow = () => window.innerWidth < NARROW_PX;

export function useV2Panels() {
  const [workspace, setWorkspace] = useState<V2WorkspaceMode | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [motionOpen, setMotionOpen] = useState(false);
  const [treeOpen, setTreeOpen] = useState(false);

  const openWorkspace = useCallback((mode: V2WorkspaceMode) => {
    setWorkspace(mode);
    setShortcutsOpen(false);
    setMotionOpen(false);
    if (narrow()) setTreeOpen(false);
  }, []);
  const toggleWorkspace = useCallback((mode: V2WorkspaceMode) => {
    if (workspace === mode) setWorkspace(null); else openWorkspace(mode);
  }, [workspace, openWorkspace]);
  const closeWorkspace = useCallback(() => setWorkspace(null), []);
  const openMotion = useCallback(() => {
    setWorkspace(null);
    setShortcutsOpen(false);
    if (narrow()) setTreeOpen(false);
    setMotionOpen(true);
  }, []);
  const closeMotion = useCallback(() => setMotionOpen(false), []);
  const toggleTree = useCallback(() => {
    setTreeOpen((open) => !open);
    if (narrow()) { setWorkspace(null); setShortcutsOpen(false); setMotionOpen(false); }
  }, []);
  const closeTree = useCallback(() => setTreeOpen(false), []);
  const toggleShortcuts = useCallback(() => {
    setShortcutsOpen((open) => !open);
    setWorkspace(null);
    setMotionOpen(false);
    if (narrow()) setTreeOpen(false);
  }, []);
  const closeShortcuts = useCallback(() => setShortcutsOpen(false), []);
  const closeDocked = useCallback(() => {
    setWorkspace(null);
    setShortcutsOpen(false);
    setTreeOpen(false);
  }, []);

  return {
    workspace, shortcutsOpen, motionOpen, treeOpen,
    openWorkspace, toggleWorkspace, closeWorkspace, setWorkspace,
    openMotion, closeMotion,
    toggleTree, closeTree, toggleShortcuts, closeShortcuts, closeDocked,
  };
}
