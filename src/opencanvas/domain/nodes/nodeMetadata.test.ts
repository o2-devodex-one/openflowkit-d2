import { describe, expect, it } from 'vitest';
import { applyDocumentCommand } from '../commands/execute';
import type { SceneDocumentV1 } from '../document/types';
import { createShapeNode } from './shapeNode';
import {
  buildCleanBrokenPageLinksCommands,
  buildCreateAndLinkPageCommand,
  buildSetNodeNoteCommand,
  buildSetNodePageLinkCommand,
  getNodeNote,
  getNodePageLink,
  hasNodeNote,
  resolveLinkedPage,
} from './nodeMetadata';

function makeDoc(): SceneDocumentV1 {
  const page1 = {
    id: 'p1',
    name: 'Overview',
    diagramKind: 'd2',
    layers: [{ id: 'l1', name: 'Default', visible: true, locked: false }],
    nodes: [] as ReturnType<typeof createShapeNode>[],
    connectors: [],
    metadata: {},
    extensions: {},
  };
  page1.nodes.push(createShapeNode(page1, { kind: 'rectangle', id: 'n1', at: { x: 0, y: 0 }, label: 'API' }));
  return {
    format: 'openflowkit.scene',
    schemaVersion: 1,
    id: 'doc-1',
    name: 'Test',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    pages: [page1],
    metadata: {},
    extensions: {},
  };
}

describe('nodeMetadata (Markdown notes & page links)', () => {
  it('adds, updates, and deletes Markdown notes on shapes', () => {
    let doc = makeDoc();
    expect(hasNodeNote(doc.pages[0]!.nodes[0])).toBe(false);

    const setCmd = buildSetNodeNoteCommand(doc.pages[0]!, 'n1', '## API\n- Auth required');
    doc = applyDocumentCommand(doc, setCmd!).document;
    expect(hasNodeNote(doc.pages[0]!.nodes[0])).toBe(true);
    expect(getNodeNote(doc.pages[0]!.nodes[0])).toBe('## API\n- Auth required');

    const clearCmd = buildSetNodeNoteCommand(doc.pages[0]!, 'n1', '   ');
    doc = applyDocumentCommand(doc, clearCmd!).document;
    expect(hasNodeNote(doc.pages[0]!.nodes[0])).toBe(false);
    expect(doc.pages[0]!.nodes[0]!.metadata.note).toBeUndefined();
  });

  it('creates and links a new page, resolves it, removes the link, and cleans dangling links', () => {
    let doc = makeDoc();
    const createLinkCmd = buildCreateAndLinkPageCommand(doc, 'p1', 'n1', 'p2', 'API Details');
    expect(createLinkCmd).not.toBeNull();
    doc = applyDocumentCommand(doc, createLinkCmd!).document;

    expect(doc.pages).toHaveLength(2);
    expect(getNodePageLink(doc.pages[0]!.nodes[0])).toBe('p2');
    expect(resolveLinkedPage(doc, doc.pages[0]!.nodes[0])?.name).toBe('API Details');

    const cleanup = buildCleanBrokenPageLinksCommands(doc, 'p2');
    expect(cleanup).toHaveLength(1);
    doc = applyDocumentCommand(doc, cleanup[0]!).document;
    expect(getNodePageLink(doc.pages[0]!.nodes[0])).toBeNull();

    const relink = buildSetNodePageLinkCommand(doc.pages[0]!, 'n1', 'p2');
    doc = applyDocumentCommand(doc, relink!).document;
    expect(resolveLinkedPage(doc, doc.pages[0]!.nodes[0])?.id).toBe('p2');

    const unlink = buildSetNodePageLinkCommand(doc.pages[0]!, 'n1', null);
    doc = applyDocumentCommand(doc, unlink!).document;
    expect(getNodePageLink(doc.pages[0]!.nodes[0])).toBeNull();
  });
});
