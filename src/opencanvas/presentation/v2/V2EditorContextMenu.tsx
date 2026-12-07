import type { RefObject } from 'react';
import type { CanvasSelection } from '../../application/selection/selection';
import { hasIcon } from '../../application/dsl/iconCommands';
import type { DocumentCommand } from '../../domain/commands/types';
import type { SceneDocumentV1, ScenePage } from '../../domain/document/types';
import { nodeD2IconUrl } from '../../../dsl/d2/d2Catalog';
import { V2ContextMenu, type ContextMenuTarget } from './V2ContextMenu';
import type { useV2Camera } from './useV2Camera';
import type { useV2EditActions } from './useV2EditActions';
import type { useV2IconActions } from './useV2IconActions';
import type { useV2Selection } from './useV2Selection';

interface EditorContextMenuProps {
  readonly target: ContextMenuTarget | null;
  readonly document?: SceneDocumentV1 | null;
  readonly page: ScenePage;
  readonly selection: CanvasSelection;
  readonly selectionRef: RefObject<CanvasSelection>;
  readonly selectionApi: ReturnType<typeof useV2Selection>;
  readonly editLocked: boolean;
  readonly editActions: ReturnType<typeof useV2EditActions>;
  readonly iconActions: ReturnType<typeof useV2IconActions>;
  readonly camera: ReturnType<typeof useV2Camera>;
  readonly commit: (command: DocumentCommand) => void;
  readonly openEditor: (nodeId: string) => void;
  readonly editSelectedConnectorLabel: () => void;
  readonly onSelectPage: (pageId: string) => void;
  readonly close: () => void;
  readonly openElementExport: () => void;
  readonly fitAll: () => void;
  readonly showGrid: boolean;
  readonly snapToGrid: boolean;
  readonly onToggleGrid: () => void;
  readonly onToggleSnap: () => void;
}

/** The right-click menu with D2-compatible actions, icon actions, and page-link actions. */
export function V2EditorContextMenu(p: EditorContextMenuProps): React.JSX.Element {
  const { target, page, selection, selectionRef, iconActions, camera } = p;
  return (
    <V2ContextMenu target={target} document={p.document} page={page} selectionCount={selection.nodeIds.length} selectedNodeId={selection.primaryNodeId}
      readOnly={p.editLocked} actions={p.editActions} commit={p.commit}
      onEditLabel={() => {
        const primary = selectionRef.current.primaryNodeId;
        if (primary) p.openEditor(primary); else p.editSelectedConnectorLabel();
      }}
      iconCount={target ? page.nodes.filter((node) => selection.nodeIds.includes(node.id) && (hasIcon(node) || Boolean(nodeD2IconUrl(node)))).length : 0}
      onRemoveIcons={() => iconActions.removeIcons(selectionRef.current.nodeIds)}
      onSelectAll={() => p.selectionApi.selectAll(page)}
      onSelectPage={p.onSelectPage}
      onExport={p.openElementExport}
      onZoomToFit={p.fitAll}
      onZoomToSelection={() => camera.fitView(selectionRef.current.nodeIds)}
      onZoomTo100={camera.resetZoom}
      showGrid={p.showGrid} snapToGrid={p.snapToGrid}
      onToggleGrid={p.onToggleGrid}
      onToggleSnap={p.onToggleSnap}
      onClose={p.close}
    />
  );
}
