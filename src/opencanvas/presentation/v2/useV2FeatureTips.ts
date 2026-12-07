import { useEffect, useState } from 'react';
import type { ScenePage } from '../../domain/document/types';
import { TIP_QUIET_MS, V2_TIPS, markTipSeen, mayShowTip, recordTipShown, type V2TipId } from './v2FeatureTips';
import type { V2WorkspaceMode } from './V2Workspace';

export interface V2FeatureTipsOptions {
  readonly page: ScenePage | null;
  readonly readOnly: boolean;
  readonly rendererReady: boolean;
  readonly selectedCount: number;
  readonly workspace: V2WorkspaceMode | null;
  readonly motionOpen: boolean;
  readonly blocked: boolean;
  readonly exported: boolean;
  readonly announce: (message: string) => void;
}

export function useV2FeatureTips(options: V2FeatureTipsOptions) {
  const { page, readOnly, rendererReady, selectedCount, workspace, motionOpen, blocked, exported, announce } = options;
  const [tip, setTip] = useState<V2TipId | null>(null);

  const offer = (id: V2TipId) => {
    if (tip || readOnly || window.innerWidth < 600 || !mayShowTip(id) || (selectedCount > 0 && id !== 'connect')
      || document.querySelector('.ofk-panel, .ofk-popover:not([data-passive]), dialog[open]')) return;
    recordTipShown(id);
    setTip(id);
    announce(`Tip: ${V2_TIPS[id].title}. ${V2_TIPS[id].text}`);
  };

  useEffect(() => {
    if (workspace === 'code') markTipSeen('code');
    if (motionOpen) markTipSeen('motion');
    if (page && page.connectors.length > 0) markTipSeen('connect');
    if (blocked || readOnly) setTip(null);
  }, [workspace, motionOpen, page, blocked, readOnly]);

  useEffect(() => {
    if (!page || readOnly || !rendererReady || blocked) return;
    const id: V2TipId | null = exported && mayShowTip('motion') ? 'motion'
      : page.nodes.length >= 3 ? 'code'
        : selectedCount === 2 && page.connectors.length === 0 ? 'connect' : null;
    if (!id || !mayShowTip(id)) return;
    const timer = window.setTimeout(() => offer(id), TIP_QUIET_MS);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- offer reads the latest state; these are the triggers
  }, [page, readOnly, selectedCount, rendererReady, blocked, exported]);

  return { tip, offer, dismiss: () => setTip(null) };
}
