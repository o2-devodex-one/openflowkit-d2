import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { createTestDocument, createTestNode, createTestConnector } from '../../testing/builders/documentBuilder';
import { addThread } from '../../domain/threads/threads';
import { serializePageToD2 } from '../../../dsl/d2/serializePageToD2';
import { V2ExportMenu } from './V2ExportMenu';

vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });

const toD2 = vi.hoisted(() => ({ fail: null as Error | null }));
vi.mock('../../../dsl/d2/serializePageToD2', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../dsl/d2/serializePageToD2')>();
  return {
    ...actual,
    serializePageToD2: (...args: Parameters<typeof actual.serializePageToD2>) => {
      if (toD2.fail) throw toD2.fail;
      return actual.serializePageToD2(...args);
    },
  };
});

const exporter = vi.hoisted(() => ({ download: vi.fn() }));
vi.mock('./v2Export', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./v2Export')>();
  return {
    ...actual,
    downloadV2Export: exporter.download,
    buildV2Export: async (request: Parameters<typeof actual.buildV2Export>[0]) => request.format === 'json'
      ? actual.buildV2Export(request)
      : [{ filename: 'diagram-page-1.svg', mime: 'image/svg+xml', text: '<svg/>' }],
  };
});
const share = vi.hoisted(() => ({ fail: null as Error | null }));
vi.mock('../../../services/share/shareClient', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../services/share/shareClient')>();
  return { ...actual, createShareLink: async () => { throw share.fail; } };
});
vi.mock('../../../services/share/turnstile', () => ({ getTurnstileToken: async () => 't' }));

function d2Document() {
  const client = createTestNode('client', { content: { label: 'Client' }, metadata: { d2Key: 'client' } });
  const api = createTestNode('api', { content: { label: 'API' }, metadata: { d2Key: 'api' } });
  const edge = createTestConnector('e1', 'client', 'api', {
    labels: [{ id: 'l1', text: 'login', pathRatio: 0.5, offset: { x: 0, y: 0 }, metadata: {} }],
  });
  return createTestDocument({ nodes: [client, api], connectors: [edge] });
}

async function copyD2Action(clipboard: (text: string) => Promise<void>) {
  const writeText = vi.fn(clipboard);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  const document = d2Document();
  const onToast = vi.fn();
  render(<V2ExportMenu open anchorRef={{ current: window.document.body }} document={document} pageId={document.pages[0]!.id}
    selectedNodeIds={[]} onClose={vi.fn()} onToast={onToast} onOpenAnimation={vi.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: 'Copy as D2' }));
  await waitFor(() => expect(onToast).toHaveBeenCalled());
  return { toast: onToast.mock.calls[0]!, writeText };
}

describe('Copy as D2', () => {
  it('replaces Copy as Mermaid with Copy as D2 and writes valid D2 code to clipboard', async () => {
    toD2.fail = null;
    expect(screen.queryByRole('button', { name: 'Copy as Mermaid' })).toBeNull();
    const { toast, writeText } = await copyD2Action(() => Promise.resolve());
    expect(toast).toEqual(['Copied “Page 1” as D2', 'success']);
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0]![0]).toContain('client -> api: "login"');
  });

  it('blames the clipboard only when the clipboard refused', async () => {
    toD2.fail = null;
    const { toast } = await copyD2Action(() => Promise.reject(new DOMException('denied', 'NotAllowedError')));
    expect(toast).toEqual(['Couldn’t copy', 'danger', { description: 'This browser blocked the clipboard.' }]);
  });

  it('reports an error when serialization throws', async () => {
    toD2.fail = new Error('Serialization error');
    const { toast } = await copyD2Action(() => Promise.resolve());
    expect(toast).toEqual(['Serialization error', 'danger']);
    toD2.fail = null;
  });
});

describe('Download', () => {
  it('keeps the panel open, so the next variant is one click', async () => {
    const document = d2Document();
    const onClose = vi.fn();
    const onToast = vi.fn();
    render(<V2ExportMenu open anchorRef={{ current: window.document.body }} document={document} pageId={document.pages[0]!.id}
      selectedNodeIds={[]} onClose={onClose} onToast={onToast} onOpenAnimation={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    await waitFor(() => expect(onToast).toHaveBeenCalledWith('diagram-page-1.svg downloaded', 'success'));
    expect(exporter.download).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });
});

describe('Include comments', () => {
  const exportJson = async (tick: boolean): Promise<string> => {
    exporter.download.mockClear();
    const base = d2Document();
    const document = addThread(base, {
      pageId: base.pages[0]!.id, threadId: 't1', nodeId: null, point: { x: 0, y: 0 },
      comment: { id: 'm1', author: { kind: 'human', name: 'Ada' }, body: 'private note', createdAt: '2026-10-26T12:00:00.000Z' },
    });
    const view = render(<V2ExportMenu open anchorRef={{ current: window.document.body }} document={document} pageId={document.pages[0]!.id}
      selectedNodeIds={[]} onClose={vi.fn()} onToast={vi.fn()} onOpenAnimation={vi.fn()} />);
    expect(screen.queryByRole('checkbox', { name: 'Include comments' })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: 'JSON' }));
    const box = screen.getByRole('checkbox', { name: 'Include comments' }) as HTMLInputElement;
    expect(box.checked).toBe(false);
    expect(box.closest('.ofk-check')).not.toBeNull();
    if (tick) fireEvent.click(box);
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));
    await waitFor(() => expect(exporter.download).toHaveBeenCalledTimes(1));
    view.unmount();
    return (exporter.download.mock.calls[0]![0] as { text: string }[])[0]!.text;
  };

  it('keeps comments out of a JSON file unless the box is ticked', async () => {
    expect(await exportJson(false)).not.toContain('private note');
    expect(await exportJson(true)).toContain('private note');
  });
});

describe('Share', () => {
  const renderShare = (document: ReturnType<typeof createTestDocument>, extra: { canShare?: boolean } = {}) => {
    const onToast = vi.fn();
    render(<V2ExportMenu open section="share" anchorRef={{ current: window.document.body }} document={document} pageId={document.pages[0]!.id}
      {...extra} selectedNodeIds={[]} onClose={vi.fn()} onToast={onToast} onOpenAnimation={vi.fn()} />);
    return onToast;
  };

  it('offers both kinds of link and nothing from Export', () => {
    renderShare(d2Document(), { canShare: true });
    expect(screen.getAllByRole('radio').map((radio) => radio.closest('label')!.textContent))
      .toEqual([expect.stringMatching(/^View-only link/), expect.stringMatching(/^Editable copy/)]);
    expect(screen.getByRole('button', { name: 'Copy view-only link' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Download' })).toBeNull();
  });

  it('says why a link is unavailable instead of hiding it, and picks the one that works', () => {
    renderShare(d2Document());
    const [viewOnly, editable] = screen.getAllByRole('radio') as HTMLInputElement[];
    expect(viewOnly!.disabled).toBe(true);
    expect(viewOnly!.closest('label')!.textContent).toMatch(/Not set up on this site/);
    expect(editable!.checked).toBe(true);
    expect(screen.getByRole('button', { name: 'Copy editable link' })).toBeTruthy();
  });

  it('with neither a share service nor shapes, it hands over the file', () => {
    renderShare(createTestDocument({ nodes: [] }));
    expect(screen.getAllByRole('radio').every((radio) => (radio as HTMLInputElement).disabled)).toBe(true);
    expect(screen.getAllByRole('radio')[1]!.closest('label')!.textContent).toMatch(/Add shapes on this page first/);
    expect(screen.getByRole('button', { name: 'Download file' })).toBeTruthy();
  });

  it('copies an editable link that carries the diagram’s D2 code, uploading nothing', async () => {
    const writeText = vi.fn((_text: string) => Promise.resolve());
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    const doc = d2Document();
    const expectedD2 = serializePageToD2(doc.pages[0]!);
    const onToast = renderShare(doc, { canShare: true });
    fireEvent.click(screen.getAllByRole('radio')[1]!);
    fireEvent.click(screen.getByRole('button', { name: 'Copy editable link' }));
    await waitFor(() => expect(onToast).toHaveBeenCalled());
    expect(onToast.mock.calls[0]!.slice(0, 2)).toEqual(['Editable link copied', 'success']);
    const url = new URL(writeText.mock.calls[0]![0]);
    const payload = new URLSearchParams(url.hash.split('?')[1]).get('d');
    expect(url.hash.startsWith('#/from/dsl?d=')).toBe(true);
    const { decodeDslPayload } = await import('../../../services/discovery/dslLink');
    expect(await decodeDslPayload(payload)).toBe(expectedD2);
  });

  it('a share service that is down is not blamed on the connection, and the file is offered', async () => {
    const { ShareError } = await import('../../../services/share/shareClient');
    share.fail = new ShareError('unreachable', 'The share service isn’t reachable right now.');
    const onToast = renderShare(createTestDocument({ nodes: [] }), { canShare: true });
    fireEvent.click(screen.getByRole('button', { name: 'Copy view-only link' }));
    await waitFor(() => expect(onToast).toHaveBeenCalled());
    const [title, tone, extra] = onToast.mock.calls[0]!;
    expect([title, tone]).toEqual(['The share service isn’t reachable right now.', 'danger']);
    expect(extra.action.label).toBe('Download file');
  });
});

describe('Export', () => {
  it('an empty page turns Animate off with Download and Copy as D2 disabled', () => {
    const empty = createTestDocument({ nodes: [] });
    const { unmount } = render(<V2ExportMenu open anchorRef={{ current: window.document.body }} document={empty} pageId={empty.pages[0]!.id}
      selectedNodeIds={[]} onClose={vi.fn()} onToast={vi.fn()} onOpenAnimation={vi.fn()} />);
    expect((screen.getByRole('button', { name: 'Download' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Animate this page…' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: 'Copy as D2' }) as HTMLButtonElement).disabled).toBe(true);
    unmount();
    const drawn = d2Document();
    render(<V2ExportMenu open anchorRef={{ current: window.document.body }} document={drawn} pageId={drawn.pages[0]!.id}
      selectedNodeIds={[]} onClose={vi.fn()} onToast={vi.fn()} onOpenAnimation={vi.fn()} />);
    expect((screen.getByRole('button', { name: 'Animate this page…' }) as HTMLButtonElement).disabled).toBe(false);
    expect((screen.getByRole('button', { name: 'Copy as D2' }) as HTMLButtonElement).disabled).toBe(false);
  });
});
