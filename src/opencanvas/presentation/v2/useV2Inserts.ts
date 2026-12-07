// Inserts from the toolbar's D2 Objects & Text/Code flyouts: each commits one undo step,
// selects what it made and announces it.
import type { RefObject } from 'react';
import { replaceSelection, type CanvasSelection } from '../../application/selection/selection';
import type { DocumentCommand } from '../../domain/commands/types';
import type { SceneNode, ScenePage } from '../../domain/document/types';
import type { Point2d } from '../../domain/geometry/types';
import {
  createD2ContainerNode,
  createD2GridDiagramCommands,
  createD2ImageNode,
  createD2SequenceDiagramCommands,
  createD2SqlTableNode,
  createD2TextNode,
  createD2UmlClassNode,
  type D2TextBlockKind,
} from '../../domain/nodes/d2SpecialNodes';
import { adoptOnInsert } from '../../domain/transforms/containment';
import type { V2Tool } from './V2CreationToolbar';
import { mintV2Id } from './v2Document';
import type { V2MoreItem } from './v2ToolCatalog';

interface V2InsertsOptions {
  readonly pageRef: RefObject<ScenePage | null>;
  readonly readOnlyRef: RefObject<boolean>;
  readonly commit: (command: DocumentCommand) => void;
  readonly applySelection: (selection: CanvasSelection) => void;
  readonly applyConnectorSelection: (ids: readonly string[]) => void;
  readonly centreWorld: () => Point2d;
  readonly setTool: (tool: V2Tool) => void;
  readonly openEditor: (nodeId: string) => void;
  readonly announce: (message: string) => void;
}

export function useV2Inserts(options: V2InsertsOptions) {
  const {
    pageRef, readOnlyRef, commit, applySelection, applyConnectorSelection,
    centreWorld, setTool, openEditor, announce,
  } = options;
  const writablePage = () => (readOnlyRef.current ? null : pageRef.current);
  const centredAt = (size: { width: number; height: number }) => {
    const centre = centreWorld();
    return { x: centre.x - size.width / 2, y: centre.y - size.height / 2 };
  };
  const insertAndSelect = (page: ScenePage, node: SceneNode, label: string, message: string) => {
    const placed = node.parentId === null ? adoptOnInsert(page, node) : node;
    const insert: DocumentCommand = { kind: 'insert-node', id: `create-node:${node.id}`, label, pageId: page.id, index: page.nodes.length, node: placed };
    commit(insert);
    applyConnectorSelection([]);
    applySelection(replaceSelection([node.id]));
    setTool('select');
    announce(message);
  };

  const insertTextKind = (kind: D2TextBlockKind) => {
    const page = writablePage();
    if (!page) return;
    const id = mintV2Id('node');
    const node = createD2TextNode(page, { id, at: centredAt(kind === 'text' ? { width: 160, height: 48 } : { width: 260, height: 120 }), kind });
    insertAndSelect(page, node, `Add ${kind}`, `${kind} block added.`);
    if (kind === 'text') openEditor(id);
  };

  const insertSqlTable = () => {
    const page = writablePage();
    if (!page) return;
    const node = createD2SqlTableNode(page, { id: mintV2Id('node'), at: centredAt({ width: 248, height: 134 }) });
    insertAndSelect(page, node, 'Add SQL table', 'SQL Table added.');
  };

  const insertUmlClass = () => {
    const page = writablePage();
    if (!page) return;
    const node = createD2UmlClassNode(page, { id: mintV2Id('node'), at: centredAt({ width: 248, height: 152 }) });
    insertAndSelect(page, node, 'Add UML class', 'UML Class added.');
  };

  const insertSequence = () => {
    const page = writablePage();
    if (!page) return;
    const created = createD2SequenceDiagramCommands(page, { at: centredAt({ width: 556, height: 380 }), mintId: mintV2Id });
    commit(created.command);
    applyConnectorSelection([]);
    applySelection(replaceSelection([created.containerId]));
    setTool('select');
    announce('Sequence diagram added.');
  };

  const insertGrid = () => {
    const page = writablePage();
    if (!page) return;
    const created = createD2GridDiagramCommands(page, { at: centredAt({ width: 344, height: 228 }), mintId: mintV2Id });
    commit(created.command);
    applyConnectorSelection([]);
    applySelection(replaceSelection([created.containerId]));
    setTool('select');
    announce('Grid diagram added.');
  };

  const insertContainer = () => {
    const page = writablePage();
    if (!page) return;
    const node = createD2ContainerNode(page, { id: mintV2Id('node'), at: centredAt({ width: 380, height: 240 }) });
    insertAndSelect(page, node, 'Add container', 'Container added.');
  };

  const insertImage = () => {
    const page = writablePage();
    if (!page) return;
    const node = createD2ImageNode(page, { id: mintV2Id('node'), at: centredAt({ width: 128, height: 128 }) });
    insertAndSelect(page, node, 'Add D2 image', 'Image added.');
  };

  const pickMore = (item: V2MoreItem) => {
    if (item === 'd2:sql_table') insertSqlTable();
    else if (item === 'd2:class') insertUmlClass();
    else if (item === 'd2:sequence') insertSequence();
    else if (item === 'd2:grid') insertGrid();
    else if (item === 'd2:container') insertContainer();
    else if (item === 'd2:image') insertImage();
    else if (item.startsWith('text:')) insertTextKind(item.slice(5) as D2TextBlockKind);
  };

  return {
    insertTextKind,
    insertSqlTable,
    insertUmlClass,
    insertSequence,
    insertGrid,
    insertContainer,
    insertImage,
    pickMore,
  };
}
