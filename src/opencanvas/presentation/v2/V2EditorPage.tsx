import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { replaceSelection } from '../../application/selection/selection';
import { useDocumentSession } from '../../application/session/useDocumentSession';
import type { PixiRendererHost, PixiRendererStatus } from '../../infrastructure/pixi/PixiRendererHost';
import { createV2Repository } from '../../../services/storage/v2/v2Repository';
import { track } from '../../../services/usage/usage';
import type { LandingDirection } from '../../domain/camera/readableLanding';
import type { DocumentCommand } from '../../domain/commands/types';
import type { SceneDocumentV1 } from '../../domain/document/types';
import { SystemRoot, ToastRegion, withToast, type ToastItem } from '../design-system';
import { V2CanvasWelcome } from './V2Workspace';
import { V2EditorCanvas } from './V2EditorCanvas';
import { V2EditorChrome } from './V2EditorChrome';
import { V2EditorContextMenu } from './V2EditorContextMenu';
import { V2EditorExport } from './V2EditorExport';
import { V2EditorOverlays } from './V2EditorOverlays';
import { V2EditorSidePanels } from './V2EditorSidePanels';
import type { ContextMenuTarget } from './V2ContextMenu';
import { V2LoadCenter } from './V2LoadCenter';
import { BrandLoader } from './BrandLoader';
import { useV2Appearance } from './useV2Appearance';
import { useV2Autosave } from './useV2Autosave';
import { useV2Camera } from './useV2Camera';
import { useV2CodeWorkspace } from './useV2CodeWorkspace';
import { useV2DocumentTitle } from './useV2DocumentTitle';
import { useV2EditorLoad } from './useV2EditorLoad';
import { useV2EditorEditing } from './useV2EditorEditing';
import { useV2EditorHints } from './useV2EditorHints';
import { useV2EditorInput } from './useV2EditorInput';
import { useV2EditorKeyboard } from './useV2EditorKeyboard';
import { useV2EditorNotices } from './useV2EditorNotices';
import { useV2OpenFile } from './useV2OpenFile';
import { useV2ExportPanel } from './useV2ExportPanel';
import { useV2Find } from './useV2Find';
import { useV2History } from './useV2History';
import { useV2IconActions } from './useV2IconActions';
import { useV2ActivePage } from './useV2ActivePage';
import { useV2BodyFocusForward } from './useV2BodyFocusForward';
import { useV2PageFit } from './useV2PageFit';
import { useV2RevealCover } from './useV2RevealCover';
import { useV2StartIntent } from './useV2StartIntent';
import { useV2ToolState } from './useV2ToolState';
import { useV2VisibleSelection } from './useV2VisibleSelection';
import { useV2Pages } from './useV2Pages';
import { codeToggle } from './v2CodeToggle';
import { useV2Panels } from './useV2Panels';
import type { V2GestureApi } from './v2PointerGestures';
import { useV2Preferences } from './useV2Preferences';
import { useV2Selection } from './useV2Selection';
import { useV2TestApi } from './useV2TestApi';
import { isV2StartIntent, lastDocumentId, mintV2Id } from './v2Document';
import { imageFiles, insertsNode } from './v2EditorUtil';
import { downloadTextFile } from './v2Export';
import { landingDirectionOf } from './v2Landing';
import { scheduleV2Thumbnail } from './v2Thumbnail';
import './v2EditorPage.css';

/** A shared link opens here: the decrypted document, read-only, never stored; `onEdit` saves a local copy. */
export interface V2SharedView { readonly document: SceneDocumentV1; readonly onEdit: () => Promise<void> }

export function V2EditorPage({ shared }: { readonly shared?: V2SharedView } = {}): React.JSX.Element {
  const routeId = useParams().id;
  const id = shared ? undefined : routeId;
  const fitKey = id ?? (shared ? `shared:${shared.document.id}` : undefined);
  const [lastOpen] = useState(lastDocumentId);
  const { preferences, updatePreferences } = useV2Preferences();
  const panels = useV2Panels();
  const appearance = useV2Appearance(preferences.theme);
  const canvasDefaultColor = appearance === 'dark' ? '#191b19' : '#f7f7f5';
  const canvasColor = preferences.canvasColor ?? canvasDefaultColor;
  const repository = useMemo(
    () => createV2Repository(typeof window === 'undefined' ? null : window.indexedDB),
    [],
  );
  const hostRef = useRef<PixiRendererHost | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const pasteRef = useRef<(event: ClipboardEvent) => void>(() => undefined);
  const gestureApiRef = useRef<V2GestureApi | null>(null);
  const focusCanvas = useCallback(() => sectionRef.current?.focus(), []);
  useV2BodyFocusForward(sectionRef, pasteRef);
  const { tool, setTool, toolConfig, spacePan, setSpacePan, toolRef, toolConfigRef, spacePanRef, pickShape, pickConnector } = useV2ToolState(gestureApiRef);
  const [contextMenu, setContextMenu] = useState<ContextMenuTarget | null>(null);
  const exportPanel = useV2ExportPanel(contextMenu, Boolean(shared));
  const { exportOpen } = exportPanel;
  const [toasts, setToasts] = useState<readonly ToastItem[]>([]);
  const [announcement, setAnnouncement] = useState('');
  const [rendererStatus, setRendererStatus] = useState<PixiRendererStatus>('initializing');
  const rendererReady = rendererStatus === 'ready';

  const pushToast = useCallback((toast: ToastItem) => {
    setToasts((current) => withToast(current, toast));
  }, []);
  const openFile = useV2OpenFile(pushToast);
  const dismissToast = useCallback((toastId: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== toastId));
  }, []);
  useV2EditorNotices(pushToast);

  const camera = useV2Camera(hostRef);
  const reloadRef = useRef<() => void>(() => undefined);
  const session = useDocumentSession(useMemo(() => ({
    onStaleRevision: () => {
      camera.resetFit();
      setAnnouncement('Another tab changed this document. Reloading.');
      reloadRef.current();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []));
  const selectionApi = useV2Selection();
  const {
    selection, selectionRef, selectedConnectorId, selectedConnectorIds, selectedConnectorIdsRef,
    applySelection, applyConnectorSelection,
  } = selectionApi;
  const selectNodes = useCallback((nodeIds: readonly string[]) => {
    applyConnectorSelection([]);
    applySelection(replaceSelection(nodeIds));
  }, [applyConnectorSelection, applySelection]);
  const { activePageId: _activePageId, setActivePageId, documentId, page, pageRef } = useV2ActivePage(session);
  useEffect(() => { setActivePageId(null); }, [documentId, setActivePageId]);

  const location = useLocation();
  const startIntent = isV2StartIntent(location.state) ? location.state : null;
  const load = useV2EditorLoad({ id, lastOpen, fixed: shared?.document, startIntent, session, repository, pushToast });
  const docReadOnly = load.readOnly;
  const documentRef = useRef(session.document);
  useEffect(() => { documentRef.current = session.document; }, [session.document]);
  const writable = useCallback(() => !docReadOnly, [docReadOnly]);
  const commit = useCallback((command: DocumentCommand) => {
    if (!docReadOnly) session.commit(command);
  }, [docReadOnly, session]);
  const drawCommit = useCallback((command: DocumentCommand) => {
    if (!docReadOnly && insertsNode(command) && documentRef.current?.pages.every((candidate) => candidate.nodes.length === 0)) {
      track('created_draw');
    }
    commit(command);
  }, [docReadOnly, commit]);

  const { openWorkspace } = panels;
  const landingDirection = (): LandingDirection => landingDirectionOf(pageRef.current);
  const code = useV2CodeWorkspace({
    document: session.document,
    page,
    pageRef,
    hostRef,
    readOnly: docReadOnly,
    commit,
    applySelection,
    fitView: (ids) => { camera.landReadable(landingDirection(), ids); },
    openPanel: useCallback(() => openWorkspace('code'), [openWorkspace]),
    pushToast,
    announce: setAnnouncement,
    focusCanvas,
    forgetHistory: session.forgetHistory,
  });
  const toggleCode = codeToggle({ panels, code });
  const fitAll = () => camera.fitView();
  useV2DocumentTitle(session.document?.name);

  useEffect(() => {
    reloadRef.current = load.reload;
  }, [load.reload]);
  const readOnlyRef = useRef(docReadOnly);
  useEffect(() => { readOnlyRef.current = docReadOnly; }, [docReadOnly]);

  const { undo, redo } = useV2History({ session, page, setActivePageId });
  const { labelEditing, openEditor, connectorLabel, editActions } = useV2EditorEditing({
    session, page, pageRef, hostRef, camera, selectionRef, selectedConnectorId, selectedConnectorIds,
    applySelection, applyConnectorSelection, selectNodes, commit, writable, editLocked: docReadOnly,
    focusCanvas, setAnnouncement, pushToast,
  });
  useV2VisibleSelection(page, selection, applySelection);
  useV2StartIntent({
    startIntent, pathname: location.pathname, shared, load, page, session, code, commit, openWorkspace, pushToast,
  });

  const { status: saveStatus, retry: retrySave } = useV2Autosave({
    repository,
    documentId: id ?? null,
    document: session.document,
    revision: session.revision,
    baseRevision: load.baseRevision,
    onConflict: () => setAnnouncement('Another tab saved first. Reload to continue.'),
    onSaved: (saved) => { if (id) scheduleV2Thumbnail(repository, id, saved); },
  });

  useV2TestApi({
    hostRef, selectionRef, toolRef, selectedConnectorIds,
    document: session.document, revision: session.revision, saveStatus,
  });

  const cover = useV2RevealCover({
    load, page, rendererStatus, startIntent, generating: code.generating,
  });

  const pages = useV2Pages({
    document: session.document, pageId: page?.id ?? null, readOnly: docReadOnly,
    commit, onSelect: setActivePageId, mintId: mintV2Id,
    announce: setAnnouncement, toast: pushToast, undo: () => session.undo(), contentRevision: session.currentContentRevision,
  });
  useV2PageFit({ camera, panels, session, page, pageRef, fitKey, rendererStatus });

  const iconActions = useV2IconActions({
    pageRef, readOnly: docReadOnly, commit, announce: setAnnouncement,
  });

  const input = useV2EditorInput({
    hostRef, pageRef, sectionRef, readOnlyRef, drawCommit, applySelection, applyConnectorSelection,
    setAnnouncement, pushToast, setTool, openEditor, editLocked: docReadOnly, editActions, code,
  });
  pasteRef.current = input.handlePaste;
  const find = useV2Find({
    page, selectionRef, selectedConnectorIdsRef, cameraRef: camera.cameraRef,
    applySelection, applyConnectorSelection,
    glideToNodes: camera.glideToNodes, animateTo: camera.animateTo, focusCanvas,
  });
  const handleKeyDown = useV2EditorKeyboard({
    toolRef, editingRef: labelEditing.editingRef, pageRef, selectionRef, gestureApiRef, setTool, setSpacePan,
    input, editActions, camera, connectorLabel, panels, selectionApi, find, page, selectedConnectorIds,
    editLocked: docReadOnly, undo, redo, openEditor, selectNodes, fitAll, toggleCode,
  });

  const { setExported, transient, feedback, tips, runTip } = useV2EditorHints({
    shared: Boolean(shared), loadReadOnly: load.readOnly, page, editLocked: docReadOnly,
    rendererReady, selectedCount: selection.nodeIds.length, panels, code, exportOpen, contextMenu,
    typing: labelEditing.editing !== null || connectorLabel.editing !== null, setAnnouncement,
  });

  return (
    <SystemRoot appearance={appearance} density={preferences.density}>
      <div className="ofk-v2" data-testid="v2-editor" data-tool={spacePan ? 'hand' : tool}
        style={{ backgroundColor: canvasColor }}
        data-workspace-open={panels.workspace !== null || panels.shortcutsOpen || panels.motionOpen}
        data-left-open={panels.treeOpen}
        onKeyDown={handleKeyDown}
        onKeyUp={(event) => { if (event.key === ' ') setSpacePan(false); }}
        onDragOver={(event) => { if (imageFiles(event.dataTransfer).length > 0) event.preventDefault(); }}
        onDrop={input.handleDrop}
        onPaste={input.handlePaste}>
        <input {...openFile.inputProps} />
        <input ref={input.imageInputRef} type="file" hidden
          accept="image/png,image/jpeg,image/svg+xml,image/webp,image/gif"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void input.media.insertImageFile(file);
            event.target.value = '';
          }} />
        {load.phase === 'loading' || !page ? (
          <V2LoadCenter
            phase={load.phase}
            documentId={id}
            corruptIssues={load.corruptIssues}
            loadError={load.loadError}
            onRetry={load.reload}
            onDownloadDiagnostic={() => downloadTextFile(
              `${id ?? 'document'}-diagnostic.json`,
              JSON.stringify(load.corruptIssues, null, 2),
              'application/json',
            )}
          />
        ) : (
          <>
            <V2EditorChrome
              session={session} pageId={page.id} pages={pages} preferences={preferences} updatePreferences={updatePreferences}
              canvasDefaultColor={canvasDefaultColor} saveStatus={saveStatus} retrySave={retrySave} reload={load.reload}
              docReadOnly={docReadOnly} rendererStatus={rendererStatus} tool={tool} toolConfig={toolConfig}
              camera={camera} panels={panels} undo={undo} redo={redo} pushToast={pushToast}
              shared={shared} exportPanel={exportPanel} onOpenFile={openFile.trigger} commit={commit} setTool={setTool}
              pickShape={pickShape} pickConnector={pickConnector} gestureApiRef={gestureApiRef} input={input} fitAll={fitAll}
            />
            <V2EditorCanvas
              document={session.document}
              page={page} hostRef={hostRef} sectionRef={sectionRef} pageRef={pageRef} selectionRef={selectionRef}
              selectedConnectorIdsRef={selectedConnectorIdsRef} toolRef={toolRef} spacePanRef={spacePanRef} toolConfigRef={toolConfigRef}
              readOnlyRef={readOnlyRef} gestureApiRef={gestureApiRef} tool={tool}
              camera={camera} code={code} labelEditing={labelEditing} connectorLabel={connectorLabel} iconActions={iconActions}
              selection={selection} selectedConnectorId={selectedConnectorId} selectedConnectorIds={selectedConnectorIds}
              editLocked={docReadOnly} canvasColor={canvasColor} showGrid={preferences.showGrid} snapToGrid={preferences.snapToGrid}
              drawCommit={drawCommit} applySelection={applySelection} applyConnectorSelection={applyConnectorSelection}
              openEditor={openEditor} setTool={setTool} setContextMenu={setContextMenu} setRendererStatus={setRendererStatus}
              onSelectPage={setActivePageId}
            />
            <V2EditorContextMenu
              target={contextMenu} document={session.document} page={page} selection={selection}
              selectionRef={selectionRef} selectionApi={selectionApi} editLocked={docReadOnly}
              editActions={editActions} iconActions={iconActions} camera={camera} commit={commit}
              openEditor={openEditor} editSelectedConnectorLabel={connectorLabel.editSelected}
              onSelectPage={setActivePageId}
              close={() => { setContextMenu(null); focusCanvas(); }}
              openElementExport={exportPanel.openElementExport} fitAll={fitAll}
              showGrid={preferences.showGrid} snapToGrid={preferences.snapToGrid}
              onToggleGrid={() => updatePreferences({ showGrid: !preferences.showGrid })}
              onToggleSnap={() => updatePreferences({ snapToGrid: !preferences.snapToGrid })}
            />
            <V2EditorExport exportPanel={exportPanel} session={session} page={page} selectedNodeIds={selection.nodeIds}
              selectedConnectorIds={selectedConnectorIds} shared={Boolean(shared)} onExported={() => setExported(true)}
              onOpenAnimation={panels.openMotion} onOpenFile={openFile.trigger} pushToast={pushToast} focusCanvas={focusCanvas}
            />
            <V2EditorSidePanels panels={panels} code={code} toggleCode={toggleCode} filename={session.document?.name ?? 'diagram'} onToast={pushToast}>
              {page.nodes.length === 0 && page.connectors.length === 0 && !docReadOnly && rendererReady && tool === 'select'
                ? <V2CanvasWelcome onOpen={openWorkspace}
                  blankDocument={session.document?.pages.every((candidate) => candidate.nodes.length === 0 && candidate.connectors.length === 0) ?? true} /> : null}
            </V2EditorSidePanels>
            <V2EditorOverlays
              panels={panels} find={find} tips={tips} runTip={runTip} feedback={feedback} transient={transient} code={code}
              session={session} page={page} selection={selection} selectedConnectorIds={selectedConnectorIds}
              editLocked={docReadOnly} commit={commit} applySelection={applySelection}
              applyConnectorSelection={applyConnectorSelection} selectNodes={selectNodes} openEditor={openEditor}
              setContextMenu={setContextMenu} camera={camera} pushToast={pushToast} focusCanvas={focusCanvas}
            />
            <ToastRegion items={toasts} onDismiss={dismissToast} />
            <p className="sr-only" aria-live="polite">{announcement || `Revision ${session.revision}.`}</p>
            {cover !== 'gone' ? <BrandLoader screen cover leaving={cover === 'leaving'} ground={canvasColor} label="Opening the diagram" /> : null}
          </>
        )}
      </div>
    </SystemRoot>
  );
}
