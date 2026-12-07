import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import type { DslDiagnostic } from '../../../dsl/ast';
import { parseD2ToPage } from '../../../dsl/d2/parseD2ToPage';
import { serializePageToD2 } from '../../../dsl/d2/serializePageToD2';
import { compileD2 } from '../../../services/d2/d2Engine';
import { replaceSelection, type CanvasSelection } from '../../application/selection/selection';
import { areStructurallyEqual } from '../../domain/commands/equality';
import type { DocumentCommand } from '../../domain/commands/types';
import type { SceneDocumentV1, ScenePage } from '../../domain/document/types';
import type { PixiRendererHost } from '../../infrastructure/pixi/PixiRendererHost';
import type { ToastItem } from '../design-system';
import { mintV2Id } from './v2Document';

interface V2CodeWorkspaceOptions {
  readonly document: SceneDocumentV1 | null;
  readonly page: ScenePage | null;
  readonly pageRef: RefObject<ScenePage | null>;
  readonly hostRef: RefObject<PixiRendererHost | null>;
  readonly readOnly: boolean;
  readonly commit: (command: DocumentCommand) => void;
  readonly applySelection: (selection: CanvasSelection) => void;
  readonly fitView: (ids?: readonly string[]) => void;
  readonly openPanel: () => void;
  readonly pushToast: (toast: ToastItem) => void;
  readonly announce: (message: string) => void;
  readonly focusCanvas?: () => void;
  readonly forgetHistory?: () => void;
}

const PHONE_PX = 768;
const SYNC_DEBOUNCE_MS = 280;

/** Heuristic for clipboard paste: checks if plain text looks like D2 diagram code. */
export function looksLikeDiagramCode(text: string): boolean {
  const lines = text.split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
  if (lines.length === 0) return false;
  return lines.some((line) =>
    /(?:<->|->|<-|--)/.test(line)
    || /\b(?:shape|style|icon|sql_table|sequence_diagram|grid-rows|grid-columns|direction)\s*:/.test(line)
    || /\|(?:md|latex|[A-Za-z]+)\b/.test(line)
    || /^[A-Za-z0-9_."-]+\s*:\s*\{/.test(line),
  );
}

function pageToDraft(page: ScenePage | null, pages?: readonly ScenePage[]): string {
  if (!page || (page.nodes.length === 0 && page.connectors.length === 0)) return '';
  return serializePageToD2(page, pages ? { pages } : undefined);
}

export function useV2CodeWorkspace(options: V2CodeWorkspaceOptions) {
  const {
    document, page, pageRef, readOnly,
    commit, applySelection, fitView, openPanel, pushToast, announce, focusCanvas, forgetHistory,
  } = options;
  const pages = document?.pages;

  const [draft, setDraft] = useState(() => pageToDraft(page, pages));
  const [generating, setGenerating] = useState(false);
  const [panelFocus, setPanelFocus] = useState(true);
  const [panelSelect, setPanelSelect] = useState(false);
  const [diagnostics, setDiagnostics] = useState<readonly DslDiagnostic[]>([]);

  const lastCommittedPageRef = useRef<ScenePage | null>(null);
  const timerRef = useRef<number | null>(null);
  const syncSeqRef = useRef(0);

  // Canvas -> D2 code: serialize whenever the canvas changes externally (drag, edit, undo/redo, page switch).
  useEffect(() => {
    if (!page) return;
    if (lastCommittedPageRef.current === page) {
      lastCommittedPageRef.current = null;
      return;
    }
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    syncSeqRef.current += 1;
    const nextText = pageToDraft(page, pages);
    setDraft(nextText);
    setDiagnostics([]);
  }, [page, pages]);

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);

  const applyD2ToCanvas = useCallback(async (
    text: string,
    opts?: { readonly isStart?: boolean; readonly fitOnDraw?: boolean },
  ): Promise<boolean> => {
    const currentPage = pageRef.current;
    if (!currentPage || readOnly) return false;
    const seq = ++syncSeqRef.current;

    if (!text.trim()) {
      setDiagnostics([]);
      if (currentPage.nodes.length === 0 && currentPage.connectors.length === 0) return false;
      const emptyPage: ScenePage = { ...currentPage, nodes: [], connectors: [] };
      lastCommittedPageRef.current = emptyPage;
      commit({
        kind: 'set-page',
        id: 'd2-sync',
        label: 'Clear D2 diagram',
        pageId: currentPage.id,
        before: currentPage,
        after: emptyPage,
      });
      return true;
    }

    setGenerating(true);
    try {
      const compiled = await compileD2(text);
      if (syncSeqRef.current !== seq) return false;
      if (!compiled.ok) {
        setDiagnostics(compiled.diagnostics);
        return false;
      }

      const activeNow = pageRef.current;
      if (!activeNow || activeNow.id !== currentPage.id) return false;

      const parsed = parseD2ToPage(text, activeNow, compiled.layout, mintV2Id);
      setDiagnostics(parsed.diagnostics);
      if (!areStructurallyEqual(activeNow, parsed.page)) {
        lastCommittedPageRef.current = parsed.page;
        commit({
          kind: 'set-page',
          id: opts?.isStart ? 'd2-import' : 'd2-sync',
          label: opts?.isStart ? 'Import D2 diagram' : 'Edit D2 code',
          pageId: activeNow.id,
          before: activeNow,
          after: parsed.page,
        });
        if ((opts?.fitOnDraw || activeNow.nodes.length === 0) && parsed.page.nodes.length > 0) {
          fitView(parsed.page.nodes.map((node) => node.id));
        }
      }
      if (opts?.isStart) {
        announce(`${parsed.page.nodes.length} nodes loaded from D2.`);
      }
      return true;
    } catch (error) {
      if (syncSeqRef.current === seq) {
        pushToast({ id: `d2-${Date.now()}`, tone: 'danger', title: error instanceof Error ? error.message : 'Couldn’t compile D2 diagram' });
      }
      return false;
    } finally {
      if (syncSeqRef.current === seq) setGenerating(false);
    }
  }, [pageRef, readOnly, commit, fitView, announce, pushToast]);

  const edit = useCallback((nextText: string) => {
    setDraft(nextText);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      void applyD2ToCanvas(nextText);
    }, SYNC_DEBOUNCE_MS);
  }, [applyD2ToCanvas]);

  const openNew = useCallback(() => {
    setPanelFocus(true);
    setPanelSelect(false);
    openPanel();
  }, [openPanel]);

  const startFrom = useCallback((d2Text: string, { openPanel: showPanel = true, baseline = false }: { openPanel?: boolean; baseline?: boolean } = {}): Promise<boolean> => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setDraft(d2Text);
    if (showPanel) {
      focusCanvas?.();
      if (window.innerWidth >= PHONE_PX) {
        setPanelFocus(false);
        openPanel();
      }
    }
    return applyD2ToCanvas(d2Text, { isStart: true, fitOnDraw: true }).then((committed) => {
      if (baseline && committed) {
        forgetHistory?.();
        applySelection(replaceSelection([]));
      }
      return committed;
    });
  }, [openPanel, applyD2ToCanvas, focusCanvas, forgetHistory, applySelection]);

  const writeNew = useCallback((update: (current: string) => string) => {
    const next = update(draft);
    edit(next);
  }, [draft, edit]);

  const cancel = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    syncSeqRef.current += 1;
    setGenerating(false);
  }, []);

  return {
    frameId: null as string | null,
    draft,
    setDraft,
    edit,
    writeNew,
    generating,
    diagnostics,
    panelFocus,
    panelSelect,
    openNew,
    startFrom,
    cancel,
  };
}
