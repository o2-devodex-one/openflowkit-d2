import type { useV2CodeWorkspace } from './useV2CodeWorkspace';
import type { useV2Panels } from './useV2Panels';

/** Diagram as code on the rail and ⌥C: closes the panel, or opens it for the current page's D2 code. */
export function codeToggle(input: {
  readonly panels: Pick<ReturnType<typeof useV2Panels>, 'workspace' | 'closeWorkspace'>;
  readonly code: Pick<ReturnType<typeof useV2CodeWorkspace>, 'openNew'>;
}): () => void {
  const { panels, code } = input;
  return () => {
    if (panels.workspace === 'code') { panels.closeWorkspace(); return; }
    code.openNew();
  };
}
