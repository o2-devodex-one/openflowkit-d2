import { useState } from 'react';
import type { ScenePage } from '../../domain/document/types';
import type { ContextMenuTarget } from './V2ContextMenu';
import type { useV2CodeWorkspace } from './useV2CodeWorkspace';
import { useV2FeatureTips } from './useV2FeatureTips';
import { useV2FeedbackPrompts } from './useV2FeedbackPrompts';
import type { useV2Panels } from './useV2Panels';
import type { V2TipId } from './v2FeatureTips';

interface EditorHintsInput {
  readonly shared: boolean;
  readonly loadReadOnly: boolean;
  readonly page: ScenePage | null;
  readonly editLocked: boolean;
  readonly rendererReady: boolean;
  readonly selectedCount: number;
  readonly panels: ReturnType<typeof useV2Panels>;
  readonly code: ReturnType<typeof useV2CodeWorkspace>;
  readonly exportOpen: boolean;
  readonly contextMenu: ContextMenuTarget | null;
  readonly typing: boolean;
  readonly setAnnouncement: (message: string) => void;
}

export function useV2EditorHints(i: EditorHintsInput) {
  const { panels, code } = i;
  const [exported, setExported] = useState(false);
  const transient = panels.motionOpen || panels.shortcutsOpen || i.exportOpen || i.contextMenu !== null || i.typing;
  const feedback = useV2FeedbackPrompts({ enabled: !i.shared && !i.loadReadOnly && window.self === window.top, blocked: transient });
  const tips = useV2FeatureTips({
    page: i.page, readOnly: i.editLocked, rendererReady: i.rendererReady, selectedCount: i.selectedCount,
    workspace: panels.workspace, motionOpen: panels.motionOpen,
    blocked: transient || panels.workspace !== null || panels.treeOpen || feedback.prompt !== null,
    exported,
    announce: i.setAnnouncement,
  });
  const runTip = (tip: V2TipId) => {
    tips.dismiss();
    if (tip === 'code') code.openNew();
    if (tip === 'motion') panels.openMotion();
  };
  return { setExported, transient, feedback, tips, runTip };
}
