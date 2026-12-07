import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyDocumentCommand } from '../../domain/commands/execute';
import type { DocumentCommand } from '../../domain/commands/types';
import { createEmptyV2Document, createEmptyV2Page } from './v2Document';
import { looksLikeDiagramCode, useV2CodeWorkspace } from './useV2CodeWorkspace';

const SAMPLE_D2 = 'client -> api: Request\napi -> db: Query\ndb.shape: cylinder';

function harness(pageCount = 2) {
  let document = createEmptyV2Document('d');
  for (let index = 1; index < pageCount; index += 1) {
    document = { ...document, pages: [...document.pages, createEmptyV2Page(`page-${index + 1}`)] };
  }
  const announce = vi.fn();
  const pushToast = vi.fn();
  const view = renderHook(({ index }: { index: number }) => {
    const page = document.pages[index]!;
    return useV2CodeWorkspace({
      document,
      page,
      pageRef: { current: page },
      hostRef: { current: null },
      readOnly: false,
      commit: (command: DocumentCommand) => {
        document = applyDocumentCommand(document, command).document;
        view.rerender({ index });
      },
      applySelection: () => undefined,
      fitView: () => undefined,
      openPanel: () => undefined,
      pushToast,
      announce,
    });
  }, { initialProps: { index: 0 } });
  return { view, announce, pushToast, doc: () => document };
}

describe('useV2CodeWorkspace bidirectional D2 sync', () => {
  it('startFrom compiles D2 onto the active page and keeps another page isolated', async () => {
    const { view, doc } = harness();
    await act(async () => {
      const ok = await view.result.current.startFrom(SAMPLE_D2, { openPanel: false });
      expect(ok).toBe(true);
    });
    expect(doc().pages[0]!.nodes.length).toBe(3);
    expect(doc().pages[0]!.connectors.length).toBe(2);
    view.rerender({ index: 1 });
    expect(view.result.current.draft).toBe('');
    view.rerender({ index: 0 });
    await waitFor(() => expect(view.result.current.draft).toContain('client -> api: "Request"'));
  });

  it('canvas edits automatically sync to the D2 draft', async () => {
    const { view, doc } = harness(1);
    await act(async () => {
      await view.result.current.startFrom('alpha -> beta', { openPanel: false });
    });
    expect(view.result.current.draft).toContain('alpha -> beta');
    const alpha = doc().pages[0]!.nodes.find((n) => n.metadata.d2Key === 'alpha')!;
    expect(alpha).toBeTruthy();
  });

  it('code edits debounce-compile to canvas and invalid D2 reports diagnostics without clearing canvas', async () => {
    const { view, doc } = harness(1);
    await act(async () => {
      await view.result.current.startFrom('a -> b', { openPanel: false });
    });
    const initialCount = doc().pages[0]!.nodes.length;
    expect(initialCount).toBe(2);

    act(() => { view.result.current.edit('a: { shape: circle; style.3d: true }'); });
    await waitFor(() => {
      expect(view.result.current.diagnostics.length).toBeGreaterThan(0);
    }, { timeout: 5000 });
    expect(doc().pages[0]!.nodes.length).toBe(initialCount);

    act(() => { view.result.current.edit('a -> b: hello\nb -> c'); });
    await waitFor(() => expect(doc().pages[0]!.nodes.length).toBe(3), { timeout: 5000 });
  });
});

describe('looksLikeDiagramCode', () => {
  beforeEach(() => { vi.useRealTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('recognizes D2 syntax and rejects plain prose', () => {
    expect(looksLikeDiagramCode('x -> y: calls\ny.shape: cylinder')).toBe(true);
    expect(looksLikeDiagramCode('users: {\n  shape: sql_table\n}')).toBe(true);
    expect(looksLikeDiagramCode('Just a regular sentence.')).toBe(false);
  });
});
