import type { ReactNode } from 'react';
import type { ToastItem } from '../design-system';
import { V2CodePanel } from './V2CodePanel';
import type { useV2CodeWorkspace } from './useV2CodeWorkspace';
import type { useV2Panels } from './useV2Panels';
import { V2WorkspaceRail } from './V2Workspace';

interface SidePanelsProps {
  readonly panels: ReturnType<typeof useV2Panels>;
  readonly code: ReturnType<typeof useV2CodeWorkspace>;
  /** Diagram as code on the rail (codeToggle). */
  readonly toggleCode: () => void;
  readonly filename?: string;
  readonly onToast?: (toast: ToastItem) => void;
  readonly children?: ReactNode;
}

/** The right workspace rail and the Diagram as code panel. */
export function V2EditorSidePanels(p: SidePanelsProps): React.JSX.Element {
  const { panels, code } = p;
  return (
    <>
      <V2WorkspaceRail
        mode={panels.workspace}
        onShortcuts={panels.toggleShortcuts}
        onChange={(mode) => {
          if (mode === 'code') p.toggleCode();
          else panels.toggleWorkspace(mode);
        }}
      />
      {p.children}
      {panels.workspace === 'code' ? (
        <V2CodePanel
          code={code.draft}
          autoFocus={code.panelFocus}
          selectAll={code.panelSelect}
          onCodeChange={code.edit}
          diagnostics={code.diagnostics}
          syncing={code.generating}
          {...(p.filename ? { filename: p.filename } : {})}
          {...(p.onToast ? { onToast: p.onToast } : {})}
          onClose={() => { code.cancel(); panels.closeWorkspace(); }}
        />
      ) : null}
    </>
  );
}
