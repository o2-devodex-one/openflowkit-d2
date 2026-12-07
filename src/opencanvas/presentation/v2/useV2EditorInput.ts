import { useRef, useState, type RefObject } from 'react';
import type { CanvasSelection } from '../../application/selection/selection';
import type { DocumentCommand } from '../../domain/commands/types';
import type { ScenePage } from '../../domain/document/types';
import type { PixiRendererHost } from '../../infrastructure/pixi/PixiRendererHost';
import type { ToastItem } from '../design-system';
import type { V2Tool } from './V2CreationToolbar';
import { isEditableTarget } from './pointerOperations';
import { looksLikeDiagramCode, type useV2CodeWorkspace } from './useV2CodeWorkspace';
import type { useV2EditActions } from './useV2EditActions';
import { useV2IconLibrary } from './useV2IconLibrary';
import { useV2Inserts } from './useV2Inserts';
import type { OpenEditorOptions } from './useV2LabelEditing';
import { IMAGE_URL_PATTERN, useV2MediaInsert } from './useV2MediaInsert';
import { mintV2Id } from './v2Document';
import { counted, imageFiles } from './v2EditorUtil';
import { platformKeys } from './v2Shortcuts';

interface EditorInputInput {
  readonly hostRef: RefObject<PixiRendererHost | null>;
  readonly pageRef: RefObject<ScenePage | null>;
  readonly sectionRef: RefObject<HTMLElement | null>;
  readonly readOnlyRef: RefObject<boolean>;
  readonly drawCommit: (command: DocumentCommand) => void;
  readonly applySelection: (selection: CanvasSelection) => void;
  readonly applyConnectorSelection: (connectorIds: readonly string[]) => void;
  readonly setAnnouncement: (message: string) => void;
  readonly pushToast: (toast: ToastItem) => void;
  readonly setTool: (tool: V2Tool) => void;
  readonly openEditor: (nodeId: string, options?: OpenEditorOptions) => void;
  readonly editLocked: boolean;
  readonly editActions: ReturnType<typeof useV2EditActions>;
  readonly code: ReturnType<typeof useV2CodeWorkspace>;
}

/** What comes in from outside the canvas: the icon library, images (picked, dropped, pasted), inserts, and pasted D2 code. */
export function useV2EditorInput(input: EditorInputInput) {
  const {
    hostRef, pageRef, sectionRef, readOnlyRef, drawCommit, applySelection, applyConnectorSelection, setAnnouncement,
    pushToast, setTool, openEditor, editLocked, editActions, code,
  } = input;
  const iconLibrary = useV2IconLibrary({
    hostRef, pageRef, commit: drawCommit, mintId: mintV2Id, openEditor, readOnly: editLocked,
  });

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const media = useV2MediaInsert({
    pageRef, commit: drawCommit, applySelection, applyConnectorSelection,
    announce: setAnnouncement, mintId: mintV2Id, readOnlyRef,
    onFailure: (title) => pushToast({ id: `media-${Date.now()}`, tone: 'danger', title }),
    centreWorld: () => {
      const bounds = sectionRef.current?.getBoundingClientRect();
      return hostRef.current && bounds
        ? hostRef.current.screenToWorld({ x: bounds.width / 2, y: bounds.height / 2 })
        : { x: 0, y: 0 };
    },
  });
  const inserts = useV2Inserts({
    pageRef, readOnlyRef, commit: drawCommit, applySelection, applyConnectorSelection,
    centreWorld: media.centreWorld, setTool, openEditor, announce: setAnnouncement,
  });
  const pickImageFile = () => imageInputRef.current?.click();
  const pointFromEvent = (event: { clientX: number; clientY: number }) => {
    const bounds = sectionRef.current?.getBoundingClientRect();
    return bounds && hostRef.current
      ? hostRef.current.screenToWorld({ x: event.clientX - bounds.left, y: event.clientY - bounds.top })
      : undefined;
  };
  const handleDrop = (event: React.DragEvent<HTMLElement>) => {
    const files = imageFiles(event.dataTransfer);
    if (files.length === 0) return;
    event.preventDefault();
    const at = pointFromEvent(event);
    for (const file of files) void media.insertImageFile(file, at);
  };
  const handlePaste = (event: Pick<ClipboardEvent, 'target' | 'clipboardData' | 'preventDefault'>) => {
    editActions.pasteEventArrived();
    if (isEditableTarget(event.target) || editLocked) return;
    const files = imageFiles(event.clipboardData);
    if (files.length > 0) {
      event.preventDefault();
      for (const file of files) void media.insertImageFile(file);
      return;
    }
    const text = event.clipboardData?.getData('text/plain').trim() ?? '';
    if (editActions.pasteShapes(text)) {
      event.preventDefault();
    } else if (IMAGE_URL_PATTERN.test(text)) {
      event.preventDefault();
      media.insertImageUrl(text);
    } else if (looksLikeDiagramCode(text)) {
      event.preventDefault();
      void code.startFrom(text).then(counted('created_import'));
    } else if (editActions.pasteShapes()) {
      event.preventDefault();
    } else if (text) {
      event.preventDefault();
      pushToast({ id: 'paste-text', tone: 'info', title: `Pasted text — open Diagram as code (${platformKeys('⌥C')}) to edit D2 source` });
    }
  };
  const [moreOpen, setMoreOpen] = useState(false);
  return { iconLibrary, imageInputRef, media, inserts, pickImageFile, handleDrop, handlePaste, moreOpen, setMoreOpen };
}
