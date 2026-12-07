import { areStructurallyEqual } from '../commands/equality';
import type {
  BatchDocumentCommand as BatchCommand,
  DocumentCommand,
  InsertNodeCommand,
  SetNodeCommand,
} from '../commands/types';
import type { JsonObject } from '../document/json';
import type { SceneNode, ScenePage } from '../document/types';
import type { Point2d } from '../geometry/types';
import {
  CLASS_ENTITY_CONTENT_PADDING,
  CLASS_ENTITY_HEADER_HEIGHT,
  CLASS_ENTITY_ROW_HEIGHT,
} from './classEntityRows';
import { createShapeNode, nextNodeZIndex } from './shapeNode';

export type D2TextBlockKind = 'text' | 'markdown' | 'code' | 'latex';

export interface D2SqlFieldInput {
  readonly name: string;
  readonly dataType: string;
  readonly isPrimaryKey: boolean;
  readonly isForeignKey: boolean;
  readonly isUnique: boolean;
  readonly isNullable: boolean;
}

export interface D2GridConfig {
  readonly rows?: number;
  readonly columns?: number;
  readonly gridGap?: number;
  readonly verticalGap?: number;
  readonly horizontalGap?: number;
  readonly dominant: 'rows' | 'columns';
}

export {
  buildUpdateD2SequenceCommand,
  createD2SequenceDiagramCommands,
  readD2SequenceSpec,
  type D2SequenceActorSpec,
  type D2SequenceMessageSpec,
  type D2SequenceNoteSpec,
  type D2SequenceSpec,
} from './d2SequenceNodes';

export function createD2TextNode(
  page: ScenePage,
  options: { readonly id: string; readonly at: Point2d; readonly kind: D2TextBlockKind; readonly codeLang?: string },
): SceneNode {
  const isBlock = options.kind !== 'text';
  const defaultBody = options.kind === 'markdown'
    ? '# Heading\n- Point 1\n- Point 2'
    : options.kind === 'code'
      ? 'function hello(): string {\n  return "D2";\n}'
      : options.kind === 'latex'
        ? '\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}'
        : 'Text';
  const size = isBlock ? { width: 260, height: 120 } : { width: 160, height: 48 };
  return {
    id: options.id,
    kind: 'text',
    parentId: null,
    layerId: page.layers[0]?.id ?? 'default',
    zIndex: nextNodeZIndex(page),
    transform: { translation: { ...options.at }, rotationRadians: 0, scale: { x: 1, y: 1 } },
    size,
    content: {
      label: defaultBody,
      d2TextKind: options.kind,
      ...(isBlock ? { d2Source: defaultBody } : {}),
      ...(options.kind === 'code' ? { codeLang: options.codeLang ?? 'ts' } : {}),
    },
    appearance: {},
    ports: [],
    metadata: {},
    extensions: {},
  };
}

export function buildSetD2TextCommand(
  page: ScenePage,
  nodeId: string,
  patch: { readonly kind?: D2TextBlockKind; readonly source?: string; readonly codeLang?: string },
): SetNodeCommand | null {
  const before = page.nodes.find((n) => n.id === nodeId);
  if (!before || before.kind !== 'text') return null;
  const nextKind = patch.kind ?? (typeof before.content.d2TextKind === 'string' ? (before.content.d2TextKind as D2TextBlockKind) : 'text');
  const currentSource = typeof before.content.d2Source === 'string'
    ? before.content.d2Source
    : (typeof before.content.label === 'string' ? before.content.label : '');
  const nextSource = patch.source ?? currentSource;
  const nextLang = patch.codeLang ?? (typeof before.content.codeLang === 'string' ? before.content.codeLang : 'ts');
  const nextContent: Record<string, JsonObject[string]> = {
    ...before.content,
    label: nextSource,
    d2TextKind: nextKind,
  };
  if (nextKind === 'text') {
    delete nextContent.d2Source;
    delete nextContent.codeLang;
  } else {
    nextContent.d2Source = nextSource;
    if (nextKind === 'code') nextContent.codeLang = nextLang;
    else delete nextContent.codeLang;
  }
  const afterSize = nextKind !== 'text' && before.size.width < 200
    ? { width: 260, height: Math.max(100, before.size.height) }
    : before.size;
  return {
    kind: 'set-node',
    id: `d2-text:${nodeId}`,
    label: 'Update text block',
    pageId: page.id,
    before,
    after: { ...before, size: afterSize, content: nextContent },
  };
}

export function createD2ImageNode(
  page: ScenePage,
  options: { readonly id: string; readonly at: Point2d; readonly url?: string; readonly label?: string },
): SceneNode {
  const url = options.url ?? 'https://icons.d2lang.com/dev/react.svg';
  return {
    id: options.id,
    kind: 'image',
    parentId: null,
    layerId: page.layers[0]?.id ?? 'default',
    zIndex: nextNodeZIndex(page),
    transform: { translation: { ...options.at }, rotationRadians: 0, scale: { x: 1, y: 1 } },
    size: { width: 128, height: 128 },
    content: {
      label: options.label ?? 'Image',
      sourceUrl: url,
      d2IconUrl: url,
    },
    appearance: {},
    ports: [],
    metadata: {},
    extensions: {},
  };
}

export function buildSetD2ImageCommand(
  page: ScenePage,
  nodeId: string,
  patch: { readonly url?: string; readonly width?: number; readonly height?: number; readonly label?: string },
): SetNodeCommand | null {
  const before = page.nodes.find((n) => n.id === nodeId);
  if (!before || before.kind !== 'image') return null;
  const nextUrl = patch.url !== undefined ? patch.url.trim() : (typeof before.content.sourceUrl === 'string' ? before.content.sourceUrl : '');
  const nextSize = {
    width: patch.width !== undefined ? Math.max(24, Math.min(1200, Math.round(patch.width))) : before.size.width,
    height: patch.height !== undefined ? Math.max(24, Math.min(1200, Math.round(patch.height))) : before.size.height,
  };
  return {
    kind: 'set-node',
    id: `d2-image:${nodeId}`,
    label: 'Update image',
    pageId: page.id,
    before,
    after: {
      ...before,
      size: nextSize,
      content: {
        ...before.content,
        ...(patch.label !== undefined ? { label: patch.label } : {}),
        sourceUrl: nextUrl,
        d2IconUrl: nextUrl,
      },
    },
  };
}

export function createD2SqlTableNode(
  page: ScenePage,
  options: { readonly id: string; readonly at: Point2d; readonly label?: string },
): SceneNode {
  const fields: D2SqlFieldInput[] = [
    { name: 'id', dataType: 'int', isPrimaryKey: true, isForeignKey: false, isUnique: false, isNullable: false },
    { name: 'name', dataType: 'varchar', isPrimaryKey: false, isForeignKey: false, isUnique: false, isNullable: false },
    { name: 'created_at', dataType: 'timestamp', isPrimaryKey: false, isForeignKey: false, isUnique: false, isNullable: true },
  ];
  const height = CLASS_ENTITY_HEADER_HEIGHT + CLASS_ENTITY_CONTENT_PADDING * 2 + Math.max(2, fields.length) * CLASS_ENTITY_ROW_HEIGHT;
  return {
    id: options.id,
    kind: 'er_entity',
    parentId: null,
    layerId: page.layers[0]?.id ?? 'default',
    zIndex: nextNodeZIndex(page),
    transform: { translation: { ...options.at }, rotationRadians: 0, scale: { x: 1, y: 1 } },
    size: { width: 248, height },
    content: {
      label: options.label ?? 'users',
      erFields: fields as unknown as JsonObject[],
    },
    appearance: {},
    ports: [],
    metadata: {},
    extensions: {},
  };
}

export function buildSetSqlTableFieldsCommand(
  page: ScenePage,
  nodeId: string,
  fields: readonly D2SqlFieldInput[],
  label?: string,
): SetNodeCommand | null {
  const before = page.nodes.find((n) => n.id === nodeId);
  if (!before || before.kind !== 'er_entity') return null;
  const minHeight = CLASS_ENTITY_HEADER_HEIGHT + CLASS_ENTITY_CONTENT_PADDING * 2 + Math.max(2, fields.length) * CLASS_ENTITY_ROW_HEIGHT;
  return {
    kind: 'set-node',
    id: `d2-sql:${nodeId}`,
    label: 'Edit SQL table',
    pageId: page.id,
    before,
    after: {
      ...before,
      size: { width: before.size.width, height: Math.max(before.size.height, minHeight) },
      content: {
        ...before.content,
        ...(label !== undefined ? { label } : {}),
        erFields: fields as unknown as JsonObject[],
      },
    },
  };
}

export function createD2UmlClassNode(
  page: ScenePage,
  options: { readonly id: string; readonly at: Point2d; readonly label?: string },
): SceneNode {
  const attributes = ['+ id: string', '- secret: string'];
  const methods = ['+ save(): bool'];
  const height = CLASS_ENTITY_HEADER_HEIGHT + CLASS_ENTITY_CONTENT_PADDING * 2 + Math.max(3, attributes.length + methods.length + 1) * CLASS_ENTITY_ROW_HEIGHT;
  return {
    id: options.id,
    kind: 'class',
    parentId: null,
    layerId: page.layers[0]?.id ?? 'default',
    zIndex: nextNodeZIndex(page),
    transform: { translation: { ...options.at }, rotationRadians: 0, scale: { x: 1, y: 1 } },
    size: { width: 248, height },
    content: {
      label: options.label ?? 'Service',
      classAttributes: attributes,
      classMethods: methods,
    },
    appearance: {},
    ports: [],
    metadata: {},
    extensions: {},
  };
}

export function buildSetUmlClassMembersCommand(
  page: ScenePage,
  nodeId: string,
  attributes: readonly string[],
  methods: readonly string[],
  label?: string,
): SetNodeCommand | null {
  const before = page.nodes.find((n) => n.id === nodeId);
  if (!before || before.kind !== 'class') return null;
  const minHeight = CLASS_ENTITY_HEADER_HEIGHT + CLASS_ENTITY_CONTENT_PADDING * 2 + Math.max(3, attributes.length + methods.length + 1) * CLASS_ENTITY_ROW_HEIGHT;
  return {
    kind: 'set-node',
    id: `d2-class:${nodeId}`,
    label: 'Edit UML class',
    pageId: page.id,
    before,
    after: {
      ...before,
      size: { width: before.size.width, height: Math.max(before.size.height, minHeight) },
      content: {
        ...before.content,
        ...(label !== undefined ? { label } : {}),
        classAttributes: [...attributes],
        classMethods: [...methods],
      },
    },
  };
}

export function createD2ContainerNode(
  page: ScenePage,
  options: { readonly id: string; readonly at: Point2d; readonly label?: string },
): SceneNode {
  return {
    id: options.id,
    kind: 'section',
    parentId: null,
    layerId: page.layers[0]?.id ?? 'default',
    zIndex: nextNodeZIndex(page),
    transform: { translation: { ...options.at }, rotationRadians: 0, scale: { x: 1, y: 1 } },
    size: { width: 380, height: 240 },
    content: {
      label: options.label ?? 'Container',
      d2Kind: 'container',
    },
    appearance: {},
    ports: [],
    metadata: {},
    extensions: {},
  };
}

/** Create a Grid diagram container + initial child cells arranged according to D2 grid rules. */
export function createD2GridDiagramCommands(
  page: ScenePage,
  options: { readonly at: Point2d; readonly mintId: (prefix: string) => string; readonly label?: string },
): { readonly containerId: string; readonly command: BatchCommand } {
  const containerId = options.mintId('node');
  const grid: D2GridConfig = { rows: 2, columns: 2, gridGap: 16, dominant: 'rows' };
  const padX = 24;
  const padTop = 52;
  const padBottom = 24;
  const cellW = 140;
  const cellH = 68;
  const gap = grid.gridGap ?? 16;
  const containerSize = {
    width: padX * 2 + cellW * 2 + gap,
    height: padTop + padBottom + cellH * 2 + gap,
  };
  const container: SceneNode = {
    id: containerId,
    kind: 'section',
    parentId: null,
    layerId: page.layers[0]?.id ?? 'default',
    zIndex: nextNodeZIndex(page),
    transform: { translation: { ...options.at }, rotationRadians: 0, scale: { x: 1, y: 1 } },
    size: containerSize,
    content: {
      label: options.label ?? 'Grid',
      d2Kind: 'grid',
      d2Grid: grid as unknown as JsonObject,
    },
    appearance: {},
    ports: [],
    metadata: {},
    extensions: {},
  };

  const cmds: InsertNodeCommand[] = [
    { kind: 'insert-node', id: `grid:${containerId}`, label: 'Add grid diagram', pageId: page.id, index: page.nodes.length, node: container },
  ];
  const cellNames = ['Cell 1', 'Cell 2', 'Cell 3', 'Cell 4'];
  cellNames.forEach((name, idx) => {
    const row = Math.floor(idx / 2);
    const col = idx % 2;
    const cellId = options.mintId('node');
    const cellBase = createShapeNode(page, {
      kind: 'rectangle',
      id: cellId,
      at: { x: padX + col * (cellW + gap), y: padTop + row * (cellH + gap) },
      size: { width: cellW, height: cellH },
      label: name,
    });
    const cell: SceneNode = { ...cellBase, parentId: containerId, zIndex: container.zIndex + 1 + idx };
    cmds.push({ kind: 'insert-node', id: `grid-cell:${cellId}`, label: 'Add grid cell', pageId: page.id, index: page.nodes.length + 1 + idx, node: cell });
  });

  return {
    containerId,
    command: { kind: 'batch', id: `create-grid:${containerId}`, label: 'Add grid diagram', commands: cmds },
  };
}

export function gridConfigOfNode(node: SceneNode): D2GridConfig {
  const raw = (node.content.d2Grid ?? {}) as JsonObject;
  return {
    ...(typeof raw.rows === 'number' ? { rows: raw.rows } : {}),
    ...(typeof raw.columns === 'number' ? { columns: raw.columns } : {}),
    ...(typeof raw.gridGap === 'number' ? { gridGap: raw.gridGap } : {}),
    ...(typeof raw.verticalGap === 'number' ? { verticalGap: raw.verticalGap } : {}),
    ...(typeof raw.horizontalGap === 'number' ? { horizontalGap: raw.horizontalGap } : {}),
    dominant: raw.dominant === 'columns' ? 'columns' : 'rows',
  };
}

function layoutGridNodes(
  container: SceneNode,
  children: readonly SceneNode[],
  grid: D2GridConfig,
): { readonly container: SceneNode; readonly children: readonly SceneNode[] } {
  const count = Math.max(1, children.length);
  const cols = grid.columns && grid.columns > 0
    ? grid.columns
    : grid.rows && grid.rows > 0
      ? Math.max(1, Math.ceil(count / grid.rows))
      : Math.max(1, Math.ceil(Math.sqrt(count)));
  const rows = grid.rows && grid.rows > 0
    ? grid.rows
    : Math.max(1, Math.ceil(count / cols));

  const hGap = grid.horizontalGap ?? grid.gridGap ?? 16;
  const vGap = grid.verticalGap ?? grid.gridGap ?? 16;
  const padX = 24;
  const padTop = 52;
  const padBottom = 24;
  const cellW = children.reduce((max, c) => Math.max(max, c.size.width), 140);
  const cellH = children.reduce((max, c) => Math.max(max, c.size.height), 68);

  const positioned = children.map((child, idx) => {
    const col = grid.dominant === 'columns' ? Math.floor(idx / rows) : idx % cols;
    const row = grid.dominant === 'columns' ? idx % rows : Math.floor(idx / cols);
    return {
      ...child,
      transform: {
        ...child.transform,
        translation: { x: padX + col * (cellW + hGap), y: padTop + row * (cellH + vGap) },
      },
    };
  });

  const maxCol = positioned.reduce((m, _, idx) => Math.max(m, grid.dominant === 'columns' ? Math.floor(idx / rows) : idx % cols), 0) + 1;
  const maxRow = positioned.reduce((m, _, idx) => Math.max(m, grid.dominant === 'columns' ? idx % rows : Math.floor(idx / cols)), 0) + 1;

  return {
    container: {
      ...container,
      size: {
        width: Math.max(240, padX * 2 + maxCol * cellW + Math.max(0, maxCol - 1) * hGap),
        height: Math.max(160, padTop + padBottom + maxRow * cellH + Math.max(0, maxRow - 1) * vGap),
      },
      content: { ...container.content, d2Grid: grid as unknown as JsonObject },
    },
    children: positioned,
  };
}

export function buildUpdateD2GridCommand(
  page: ScenePage,
  containerId: string,
  grid: D2GridConfig,
): DocumentCommand | null {
  const container = page.nodes.find((n) => n.id === containerId);
  if (!container || container.content.d2Kind !== 'grid') return null;
  const children = page.nodes.filter((n) => n.parentId === containerId).sort((a, b) => a.zIndex - b.zIndex);
  const laid = layoutGridNodes(container, children, grid);
  const commands: SetNodeCommand[] = [];
  if (!areStructurallyEqual(container, laid.container)) {
    commands.push({ kind: 'set-node', id: `grid-cfg:${containerId}`, label: 'Update grid layout', pageId: page.id, before: container, after: laid.container });
  }
  children.forEach((before, idx) => {
    const after = laid.children[idx]!;
    if (!areStructurallyEqual(before, after)) {
      commands.push({ kind: 'set-node', id: `grid-pos:${before.id}`, label: 'Update grid layout', pageId: page.id, before, after });
    }
  });
  return commands.length > 0 ? { kind: 'batch', id: `grid-update:${containerId}`, label: 'Update grid layout', commands } : null;
}

export function buildAddD2GridCellCommand(
  page: ScenePage,
  containerId: string,
  mintId: (prefix: string) => string,
): DocumentCommand | null {
  const container = page.nodes.find((n) => n.id === containerId);
  if (!container || container.content.d2Kind !== 'grid') return null;
  const existing = page.nodes.filter((n) => n.parentId === containerId).sort((a, b) => a.zIndex - b.zIndex);
  const cellId = mintId('node');
  const newCellBase = createShapeNode(page, {
    kind: 'rectangle',
    id: cellId,
    at: { x: 24, y: 52 },
    size: { width: 140, height: 68 },
    label: `Cell ${existing.length + 1}`,
  });
  const newCell: SceneNode = { ...newCellBase, parentId: containerId, zIndex: nextNodeZIndex(page) };
  const laid = layoutGridNodes(container, [...existing, newCell], gridConfigOfNode(container));
  const commands: DocumentCommand[] = [];
  if (!areStructurallyEqual(container, laid.container)) {
    commands.push({ kind: 'set-node', id: `grid-grow:${containerId}`, label: 'Add grid cell', pageId: page.id, before: container, after: laid.container });
  }
  existing.forEach((before, idx) => {
    const after = laid.children[idx]!;
    if (!areStructurallyEqual(before, after)) {
      commands.push({ kind: 'set-node', id: `grid-relayout:${before.id}`, label: 'Add grid cell', pageId: page.id, before, after });
    }
  });
  commands.push({ kind: 'insert-node', id: `grid-add:${cellId}`, label: 'Add grid cell', pageId: page.id, index: page.nodes.length, node: laid.children[laid.children.length - 1]! });
  return { kind: 'batch', id: `grid-add-cell:${containerId}`, label: 'Add grid cell', commands };
}
