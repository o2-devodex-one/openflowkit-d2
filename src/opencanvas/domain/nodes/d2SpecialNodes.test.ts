import { describe, expect, it } from 'vitest';
import { applyDocumentCommand } from '../commands/execute';
import type { SceneDocumentV1, ScenePage } from '../document/types';
import {
  buildAddD2GridCellCommand,
  buildSetD2ImageCommand,
  buildSetD2TextCommand,
  buildSetSqlTableFieldsCommand,
  buildSetUmlClassMembersCommand,
  buildUpdateD2GridCommand,
  buildUpdateD2SequenceCommand,
  createD2ContainerNode,
  createD2GridDiagramCommands,
  createD2ImageNode,
  createD2SequenceDiagramCommands,
  createD2SqlTableNode,
  createD2TextNode,
  createD2UmlClassNode,
  readD2SequenceSpec,
} from './d2SpecialNodes';

function makeDoc(): SceneDocumentV1 {
  const page: ScenePage = {
    id: 'p1',
    name: 'Page 1',
    diagramKind: 'd2',
    layers: [{ id: 'l1', name: 'Default', visible: true, locked: false }],
    nodes: [],
    connectors: [],
    metadata: {},
    extensions: {},
  };
  return {
    format: 'openflowkit.scene',
    schemaVersion: 1,
    id: 'doc-1',
    name: 'Test',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    pages: [page],
    metadata: {},
    extensions: {},
  };
}

function makeMint() {
  let n = 0;
  return (prefix: string) => `${prefix}_${++n}`;
}

describe('d2SpecialNodes', () => {
  it('creates and updates text, markdown, code, latex and image nodes', () => {
    let doc = makeDoc();
    const mdNode = createD2TextNode(doc.pages[0]!, { id: 'n1', at: { x: 0, y: 0 }, kind: 'markdown' });
    expect(mdNode.content.d2TextKind).toBe('markdown');
    doc = applyDocumentCommand(doc, { kind: 'insert-node', id: 'i1', label: 'add', pageId: 'p1', index: 0, node: mdNode }).document;
    const cmd = buildSetD2TextCommand(doc.pages[0]!, 'n1', { kind: 'code', codeLang: 'go', source: 'fmt.Println("hi")' });
    expect(cmd).not.toBeNull();
    doc = applyDocumentCommand(doc, cmd!).document;
    expect(doc.pages[0]!.nodes[0]!.content.d2TextKind).toBe('code');
    expect(doc.pages[0]!.nodes[0]!.content.codeLang).toBe('go');

    const img = createD2ImageNode(doc.pages[0]!, { id: 'n2', at: { x: 100, y: 0 } });
    doc = applyDocumentCommand(doc, { kind: 'insert-node', id: 'i2', label: 'add img', pageId: 'p1', index: 1, node: img }).document;
    const imgCmd = buildSetD2ImageCommand(doc.pages[0]!, 'n2', { url: 'https://icons.d2lang.com/aws/s3.svg', width: 96, height: 96 });
    doc = applyDocumentCommand(doc, imgCmd!).document;
    expect(doc.pages[0]!.nodes[1]!.content.sourceUrl).toBe('https://icons.d2lang.com/aws/s3.svg');
    expect(doc.pages[0]!.nodes[1]!.size).toEqual({ width: 96, height: 96 });
  });

  it('creates and updates SQL tables and UML classes', () => {
    let doc = makeDoc();
    const sql = createD2SqlTableNode(doc.pages[0]!, { id: 't1', at: { x: 0, y: 0 } });
    const uml = createD2UmlClassNode(doc.pages[0]!, { id: 'c1', at: { x: 300, y: 0 } });
    const container = createD2ContainerNode(doc.pages[0]!, { id: 'g1', at: { x: 600, y: 0 } });
    expect(container.content.d2Kind).toBe('container');

    doc = applyDocumentCommand(doc, { kind: 'insert-node', id: 'i1', label: 'add', pageId: 'p1', index: 0, node: sql }).document;
    doc = applyDocumentCommand(doc, { kind: 'insert-node', id: 'i2', label: 'add', pageId: 'p1', index: 1, node: uml }).document;

    const sqlCmd = buildSetSqlTableFieldsCommand(doc.pages[0]!, 't1', [
      { name: 'id', dataType: 'uuid', isPrimaryKey: true, isForeignKey: false, isUnique: true, isNullable: false },
    ]);
    doc = applyDocumentCommand(doc, sqlCmd!).document;
    expect((doc.pages[0]!.nodes[0]!.content.erFields as unknown[]).length).toBe(1);

    const umlCmd = buildSetUmlClassMembersCommand(doc.pages[0]!, 'c1', ['# id: string'], ['+ run(): void']);
    doc = applyDocumentCommand(doc, umlCmd!).document;
    expect(doc.pages[0]!.nodes[1]!.content.classAttributes).toEqual(['# id: string']);
    expect(doc.pages[0]!.nodes[1]!.content.classMethods).toEqual(['+ run(): void']);
  });

  it('creates and updates sequence and grid diagrams cleanly', () => {
    const mint = makeMint();
    let doc = makeDoc();
    const seq = createD2SequenceDiagramCommands(doc.pages[0]!, { at: { x: 0, y: 0 }, mintId: mint });
    doc = applyDocumentCommand(doc, seq.command).document;
    const spec = readD2SequenceSpec(doc.pages[0]!, seq.containerId);
    expect(spec?.actors.length).toBe(3);
    expect(spec?.messages.length).toBe(4);

    const updateSeq = buildUpdateD2SequenceCommand(doc.pages[0]!, seq.containerId, {
      ...spec!,
      actors: [...spec!.actors, { label: 'Cache', shape: 'cylinder' }],
    }, mint);
    doc = applyDocumentCommand(doc, updateSeq!).document;
    expect(readD2SequenceSpec(doc.pages[0]!, seq.containerId)?.actors.length).toBe(4);

    const grid = createD2GridDiagramCommands(doc.pages[0]!, { at: { x: 0, y: 400 }, mintId: mint });
    doc = applyDocumentCommand(doc, grid.command).document;
    const addCell = buildAddD2GridCellCommand(doc.pages[0]!, grid.containerId, mint);
    doc = applyDocumentCommand(doc, addCell!).document;
    const children = doc.pages[0]!.nodes.filter((n) => n.parentId === grid.containerId);
    expect(children.length).toBe(5);
    const updateGrid = buildUpdateD2GridCommand(doc.pages[0]!, grid.containerId, { columns: 3, gridGap: 20, dominant: 'columns' });
    doc = applyDocumentCommand(doc, updateGrid!).document;
    expect((doc.pages[0]!.nodes.find((n) => n.id === grid.containerId)?.content.d2Grid as { columns?: number }).columns).toBe(3);

    const gridToOneRow = buildUpdateD2GridCommand(doc.pages[0]!, grid.containerId, { rows: 1, gridGap: 16, dominant: 'rows' });
    expect(gridToOneRow).not.toBeNull();
    doc = applyDocumentCommand(doc, gridToOneRow!).document;
    const oneRowChildren = doc.pages[0]!.nodes.filter((n) => n.parentId === grid.containerId);
    expect(new Set(oneRowChildren.map((c) => c.transform.translation.y)).size).toBe(1);

    const beforeHeight = doc.pages[0]!.nodes.find((n) => n.id === grid.containerId)!.size.height;
    const gridToFourRows = buildUpdateD2GridCommand(doc.pages[0]!, grid.containerId, { rows: 4, gridGap: 16, dominant: 'rows' });
    expect(gridToFourRows).not.toBeNull();
    doc = applyDocumentCommand(doc, gridToFourRows!).document;
    const afterHeight = doc.pages[0]!.nodes.find((n) => n.id === grid.containerId)!.size.height;
    expect(afterHeight).toBeGreaterThan(beforeHeight);
  });

  it('returns null instead of emitting no-op set-node or set-page commands when fields are unchanged', () => {
    const mint = makeMint();
    let doc = makeDoc();
    const text = createD2TextNode(doc.pages[0]!, { id: 'txt1', at: { x: 0, y: 0 }, kind: 'markdown' });
    const img = createD2ImageNode(doc.pages[0]!, { id: 'img1', at: { x: 0, y: 0 } });
    const sql = createD2SqlTableNode(doc.pages[0]!, { id: 'sql1', at: { x: 0, y: 0 } });
    const uml = createD2UmlClassNode(doc.pages[0]!, { id: 'uml1', at: { x: 0, y: 0 } });
    for (const [idx, node] of [text, img, sql, uml].entries()) {
      doc = applyDocumentCommand(doc, { kind: 'insert-node', id: `ins:${node.id}`, label: 'add', pageId: 'p1', index: idx, node }).document;
    }
    const seq = createD2SequenceDiagramCommands(doc.pages[0]!, { at: { x: 0, y: 400 }, mintId: mint });
    doc = applyDocumentCommand(doc, seq.command).document;

    expect(buildSetD2TextCommand(doc.pages[0]!, 'txt1', { source: text.content.d2Source as string })).toBeNull();
    expect(buildSetD2ImageCommand(doc.pages[0]!, 'img1', { label: 'Image', url: img.content.sourceUrl as string })).toBeNull();
    expect(buildSetSqlTableFieldsCommand(doc.pages[0]!, 'sql1', sql.content.erFields as unknown as Parameters<typeof buildSetSqlTableFieldsCommand>[2], 'users')).toBeNull();
    expect(buildSetUmlClassMembersCommand(doc.pages[0]!, 'uml1', uml.content.classAttributes as string[], uml.content.classMethods as string[], 'Service')).toBeNull();
    const spec = readD2SequenceSpec(doc.pages[0]!, seq.containerId)!;
    expect(buildUpdateD2SequenceCommand(doc.pages[0]!, seq.containerId, spec, mint)).toBeNull();
  });
});
