import type { KeyboardEvent, RefObject } from 'react';
import type { CanvasSelection } from '../../application/selection/selection';
import type { ScenePage } from '../../domain/document/types';
import type { V2Tool } from './V2CreationToolbar';
import type { useV2Camera } from './useV2Camera';
import type { useV2ConnectorLabelEditing } from './useV2ConnectorLabelEditing';
import type { useV2EditActions } from './useV2EditActions';
import type { useV2EditorInput } from './useV2EditorInput';
import type { useV2Find } from './useV2Find';
import { typeToEditNames, type OpenEditorOptions } from './useV2LabelEditing';
import { useV2Keyboard } from './useV2Keyboard';
import { isEditableTarget } from './pointerOperations';
import type { useV2Panels } from './useV2Panels';
import type { useV2Selection } from './useV2Selection';
import { enteredGroup, type V2GestureApi } from './v2PointerGestures';

interface EditorKeyboardInput {
  readonly toolRef: RefObject<V2Tool>;
  readonly editingRef: RefObject<boolean>;
  readonly pageRef: RefObject<ScenePage | null>;
  readonly selectionRef: RefObject<CanvasSelection>;
  readonly gestureApiRef: RefObject<V2GestureApi | null>;
  readonly setTool: (tool: V2Tool) => void;
  readonly setSpacePan: (down: boolean) => void;
  readonly input: ReturnType<typeof useV2EditorInput>;
  readonly editActions: ReturnType<typeof useV2EditActions>;
  readonly camera: ReturnType<typeof useV2Camera>;
  readonly connectorLabel: ReturnType<typeof useV2ConnectorLabelEditing>;
  readonly panels: ReturnType<typeof useV2Panels>;
  readonly selectionApi: ReturnType<typeof useV2Selection>;
  readonly find: ReturnType<typeof useV2Find>;
  readonly page: ScenePage | null;
  readonly selectedConnectorIds: readonly string[];
  readonly editLocked: boolean;
  readonly undo: () => void;
  readonly redo: () => void;
  readonly openEditor: (nodeId: string, options?: OpenEditorOptions) => void;
  readonly selectNodes: (nodeIds: readonly string[]) => void;
  readonly fitAll: () => void;
  readonly toggleCode: () => void;
}

export function useV2EditorKeyboard(k: EditorKeyboardInput): (event: KeyboardEvent<HTMLElement>) => void {
  const {
    toolRef, editingRef, pageRef, selectionRef, gestureApiRef, setTool, setSpacePan, input, editActions, camera, connectorLabel,
    panels, selectionApi, find, page, selectedConnectorIds, editLocked, undo, redo, openEditor,
    selectNodes, fitAll, toggleCode,
  } = k;
  const shortcuts = useV2Keyboard({
    toolRef, editingRef,
    onToolChange: (next) => { if (next !== 'connector' || !gestureApiRef.current?.connectSelection()) setTool(next); },
    onToggleIcons: () => input.iconLibrary.toggle(),
    onToggleMore: () => input.setMoreOpen((open) => !open),
    onUndo: undo,
    onRedo: redo,
    onDelete: editActions.deleteSelection,
    onDuplicate: editActions.duplicateSelection,
    onReorder: editActions.reorderSelection, onToggleLock: editActions.toggleLock,
    onGroup: editActions.groupSelection, onUngroup: editActions.ungroupSelection,
    onWrapInSection: editActions.wrapInSection,
    onCut: editActions.cutSelection, onCopy: editActions.copySelection, onPasteKey: editActions.pasteKeyPressed,
    onCopyStyle: editActions.copyStyle, onPasteStyle: editActions.pasteStyle,
    onAlign: editActions.alignSelection, onDistribute: editActions.distributeSelection,
    onFlip: editActions.flipSelection,
    onZoomToSelection: () => camera.fitView(selectionRef.current.nodeIds.length ? selectionRef.current.nodeIds : undefined),
    onTextStyle: editActions.toggleTextStyle,
    onEditPrimary: () => {
      if (gestureApiRef.current?.placeShape(input.media.centreWorld())) return;
      const primary = selectionRef.current.primaryNodeId;
      if (editLocked) return;
      if (primary) {
        openEditor(primary);
        return;
      }
      connectorLabel.editSelected();
    },
    onTypeToEdit: (key) => {
      const { nodeIds, primaryNodeId } = selectionRef.current;
      if (nodeIds.length !== 1 || !primaryNodeId || editLocked || toolRef.current !== 'select') return false;
      if (!typeToEditNames(pageRef.current?.nodes.find((node) => node.id === primaryNodeId))) return false;
      openEditor(primaryNodeId, { initialValue: key });
      return true;
    },
    onNudge: editActions.nudgeSelection,
    onCancelGesture: () => gestureApiRef.current?.cancelGesture() ?? false,
    onClearSelection: () => {
      const group = pageRef.current ? enteredGroup(pageRef.current, selectionRef.current.nodeIds) : null;
      if (group) selectNodes([group]);
      else if (selectionRef.current.nodeIds.length > 0 || selectedConnectorIds.length > 0) selectionApi.clearAll();
      else panels.closeDocked();
    },
    onSelectAll: () => selectionApi.selectAll(page),
    onFitView: fitAll,
    onZoomStep: camera.zoomStep,
    onResetZoom: camera.resetZoom,
    onToggleTree: panels.toggleTree,
    onToggleCode: toggleCode,
    onFind: find.show,
    onSpacePan: setSpacePan,
  });
  return (event) => {
    if (event.key === '?' && !isEditableTarget(event.target)) {
      event.preventDefault();
      panels.toggleShortcuts();
    } else {
      shortcuts(event);
    }
  };
}
