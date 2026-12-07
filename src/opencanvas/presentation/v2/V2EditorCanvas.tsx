import type { ComponentProps, MutableRefObject, RefObject } from 'react';
import type { CanvasSelection } from '../../application/selection/selection';
import type { DocumentCommand } from '../../domain/commands/types';
import type { SceneDocumentV1, ScenePage } from '../../domain/document/types';
import type { PixiRendererHost, PixiRendererStatus } from '../../infrastructure/pixi/PixiRendererHost';
import { V2CanvasHost } from './V2CanvasHost';
import type { V2Tool } from './V2CreationToolbar';
import type { useV2Camera } from './useV2Camera';
import type { useV2CodeWorkspace } from './useV2CodeWorkspace';
import type { useV2ConnectorLabelEditing } from './useV2ConnectorLabelEditing';
import type { useV2IconActions } from './useV2IconActions';
import type { useV2LabelEditing } from './useV2LabelEditing';
import type { V2ToolConfig } from './v2ToolCatalog';
import type { V2GestureApi } from './v2PointerGestures';
import { mintV2Id } from './v2Document';

type HostProps = ComponentProps<typeof V2CanvasHost>;

interface EditorCanvasProps {
  readonly document?: SceneDocumentV1 | null;
  readonly page: ScenePage;
  readonly hostRef: RefObject<PixiRendererHost | null>;
  readonly sectionRef: RefObject<HTMLElement | null>;
  readonly pageRef: RefObject<ScenePage | null>;
  readonly selectionRef: RefObject<CanvasSelection>;
  readonly selectedConnectorIdsRef: RefObject<readonly string[]>;
  readonly toolRef: RefObject<V2Tool>;
  readonly spacePanRef: RefObject<boolean>;
  readonly toolConfigRef: RefObject<V2ToolConfig>;
  readonly readOnlyRef: RefObject<boolean>;
  readonly gestureApiRef: MutableRefObject<V2GestureApi | null>;
  readonly tool: V2Tool;
  readonly camera: ReturnType<typeof useV2Camera>;
  readonly code: ReturnType<typeof useV2CodeWorkspace>;
  readonly labelEditing: ReturnType<typeof useV2LabelEditing>;
  readonly connectorLabel: ReturnType<typeof useV2ConnectorLabelEditing>;
  readonly iconActions: ReturnType<typeof useV2IconActions>;
  readonly selection: CanvasSelection;
  readonly selectedConnectorId: string | null;
  readonly selectedConnectorIds: readonly string[];
  readonly editLocked: boolean;
  readonly canvasColor: string;
  readonly showGrid: boolean;
  readonly snapToGrid: boolean;
  readonly drawCommit: HostProps['commit'];
  readonly applySelection: HostProps['applySelection'];
  readonly applyConnectorSelection: HostProps['applyConnectorSelection'];
  readonly openEditor: HostProps['openEditor'];
  readonly setTool: (tool: V2Tool) => void;
  readonly setContextMenu: HostProps['onContextMenu'];
  readonly setRendererStatus: (status: PixiRendererStatus) => void;
  readonly onSelectPage: (pageId: string) => void;
  readonly extendConnectorCommand?: (command: DocumentCommand, fromNodeId: string, toNodeId: string) => DocumentCommand;
}

export function V2EditorCanvas(p: EditorCanvasProps): React.JSX.Element {
  const { code, labelEditing, connectorLabel, iconActions, selectionRef } = p;
  return (
    <V2CanvasHost
      document={p.document}
      page={p.page} hostRef={p.hostRef} camera={p.camera.camera} cameraRef={p.camera.cameraRef} pageRef={p.pageRef}
      selectionRef={selectionRef} selectedConnectorIdsRef={p.selectedConnectorIdsRef} toolRef={p.toolRef} tool={p.tool} spacePanRef={p.spacePanRef}
      toolConfigRef={p.toolConfigRef}
      onRemoveIcons={() => iconActions.removeIcons(selectionRef.current.nodeIds)}
      onSetIcon={(icon) => iconActions.setIcons(selectionRef.current.nodeIds, icon)}
      onOpenCode={code.openNew}
      onSelectPage={p.onSelectPage}
      readOnlyRef={p.readOnlyRef} gestureApiRef={p.gestureApiRef}
      selection={p.selection} selectedConnectorId={p.selectedConnectorId} selectedConnectorIds={p.selectedConnectorIds}
      editing={labelEditing.editing}
      commit={p.drawCommit}
      applySelection={p.applySelection} applyConnectorSelection={p.applyConnectorSelection}
      updateCamera={p.camera.updateCamera} openEditor={p.openEditor} openConnectorEditor={connectorLabel.open} onToolChange={p.setTool} mintId={mintV2Id}
      extendConnectorCommand={p.extendConnectorCommand}
      onCommitLabel={labelEditing.commitLabel} onCancelEdit={labelEditing.cancelEdit}
      connectorEditing={connectorLabel.editing}
      onCommitConnectorLabel={connectorLabel.commit} onCancelConnectorEdit={connectorLabel.cancel}
      onStatusChange={p.setRendererStatus}
      sectionRef={p.sectionRef}
      showGrid={p.showGrid} snapToGrid={p.snapToGrid}
      backgroundColor={Number.parseInt(p.canvasColor.slice(1), 16)}
      readOnly={p.editLocked}
      onContextMenu={p.setContextMenu}
    />
  );
}
