import type { MutableRefObject } from 'react';
import type { useDocumentSession } from '../../application/session/useDocumentSession';
import type { DocumentCommand } from '../../domain/commands/types';
import type { PixiRendererStatus } from '../../infrastructure/pixi/PixiRendererHost';
import type { ToastItem } from '../design-system';
import { V2Chrome } from './V2Chrome';
import type { V2Tool } from './V2CreationToolbar';
import type { useV2Camera } from './useV2Camera';
import type { useV2EditorInput } from './useV2EditorInput';
import type { useV2ExportPanel } from './useV2ExportPanel';
import type { useV2Pages } from './useV2Pages';
import type { useV2Panels } from './useV2Panels';
import type { useV2Preferences } from './useV2Preferences';
import type { V2GestureApi } from './v2PointerGestures';
import type { V2ToolConfig } from './v2ToolCatalog';

interface EditorChromeProps {
  readonly session: ReturnType<typeof useDocumentSession>;
  readonly pageId: string;
  readonly pages: ReturnType<typeof useV2Pages>;
  readonly preferences: ReturnType<typeof useV2Preferences>['preferences'];
  readonly updatePreferences: ReturnType<typeof useV2Preferences>['updatePreferences'];
  readonly canvasDefaultColor: string;
  readonly saveStatus: React.ComponentProps<typeof V2Chrome>['saveStatus'];
  readonly retrySave: () => void;
  readonly reload: () => void;
  readonly docReadOnly: boolean;
  readonly rendererStatus: PixiRendererStatus;
  readonly tool: V2Tool;
  readonly toolConfig: V2ToolConfig;
  readonly camera: ReturnType<typeof useV2Camera>;
  readonly panels: ReturnType<typeof useV2Panels>;
  readonly undo: () => void;
  readonly redo: () => void;
  readonly pushToast: (toast: ToastItem) => void;
  readonly shared: { readonly onEdit: () => Promise<void> } | undefined;
  readonly exportPanel: ReturnType<typeof useV2ExportPanel>;
  readonly onOpenFile: () => void;
  readonly commit: (command: DocumentCommand) => void;
  readonly setTool: (tool: V2Tool) => void;
  readonly pickShape: React.ComponentProps<typeof V2Chrome>['onPickShape'];
  readonly pickConnector: React.ComponentProps<typeof V2Chrome>['onPickConnector'];
  readonly gestureApiRef: MutableRefObject<V2GestureApi | null>;
  readonly input: ReturnType<typeof useV2EditorInput>;
  readonly fitAll: () => void;
}

/** The editor's chrome (bars, toolbars): what each control does, bound to this editor's state. */
export function V2EditorChrome(p: EditorChromeProps): React.JSX.Element {
  const { session, preferences, panels, camera, input, exportPanel, shared } = p;
  return (
    <V2Chrome
      preferences={preferences} canvasDefaultColor={p.canvasDefaultColor}
      onPreferencesChange={p.updatePreferences}
      document={session.document!}
      pages={p.pages}
      pageId={p.pageId}
      saveStatus={p.saveStatus}
      canUndo={session.canUndo} canRedo={session.canRedo}
      readOnly={p.docReadOnly} canvasUnavailable={p.rendererStatus === 'unavailable'}
      tool={p.tool} zoomPercent={camera.zoom} treeOpen={panels.treeOpen}
      onUndo={p.undo} onRedo={p.redo}
      onRetrySave={p.retrySave} onReload={p.reload} onToast={p.pushToast}
      onRename={(name) => {
        const before = session.document!.name;
        if (name === before) return;
        p.commit({
          kind: 'set-document-name',
          id: `rename-document:${session.document!.id}`,
          label: 'Rename document',
          before,
          after: name,
        });
      }}
      {...(shared ? { onEditShared: shared.onEdit } : {})}
      onOpenExport={(anchor) => exportPanel.openExport(anchor, 'page')}
      onOpenFile={p.onOpenFile}
      {...(shared ? {} : { onOpenShare: (anchor: HTMLElement | null) => exportPanel.openExport(anchor, 'page', 'menu-share') })}
      onDismissExport={() => exportPanel.setExportOpen(false)}
      onToolChange={p.setTool}
      toolConfig={p.toolConfig}
      onPickShape={p.pickShape}
      onPlaceShape={(shape, square) => p.gestureApiRef.current?.placeShape(input.media.centreWorld(), shape, square)}
      onPickConnector={p.pickConnector}
      iconsOpen={input.iconLibrary.open} onIconsOpenChange={input.iconLibrary.setOpen} onInsertIcon={input.iconLibrary.insertIcon}
      moreOpen={input.moreOpen} onMoreOpenChange={input.setMoreOpen} onPickMore={input.inserts.pickMore}
      onZoomIn={() => camera.zoomStep(1.2)}
      onZoomOut={() => camera.zoomStep(1 / 1.2)}
      onZoomTo={camera.zoomTo}
      onFitView={p.fitAll}
      onToggleTree={panels.toggleTree}
    />
  );
}
