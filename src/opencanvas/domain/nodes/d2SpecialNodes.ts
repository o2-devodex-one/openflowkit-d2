import { areStructurallyEqual } from '../commands/equality';
import type { SetNodeCommand } from '../commands/types';
import type { JsonObject } from '../document/json';
import type { SceneNode, ScenePage } from '../document/types';
import type { Point2d } from '../geometry/types';
import {
  CLASS_ENTITY_CONTENT_PADDING,
  CLASS_ENTITY_HEADER_HEIGHT,
  CLASS_ENTITY_ROW_HEIGHT,
} from './classEntityRows';
import { nextNodeZIndex } from './shapeNode';

export type D2TextBlockKind = 'text' | 'markdown' | 'code' | 'latex';

export interface D2SqlFieldInput {
  readonly name: string;
  readonly dataType: string;
  readonly isPrimaryKey: boolean;
  readonly isForeignKey: boolean;
  readonly isUnique: boolean;
  readonly isNullable: boolean;
}

export {
  buildAddD2GridCellCommand,
  buildUpdateD2GridCommand,
  createD2GridDiagramCommands,
  gridConfigOfNode,
  type D2GridConfig,
} from './d2GridNodes';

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
  const size = isBlock ? { width: 260, height: 120 } : { width: 180, height: 64 };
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
  const after: SceneNode = { ...before, size: afterSize, content: nextContent };
  if (areStructurallyEqual(before, after)) return null;
  return {
    kind: 'set-node',
    id: `d2-text:${nodeId}`,
    label: 'Update text block',
    pageId: page.id,
    before,
    after,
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
  const after: SceneNode = {
    ...before,
    size: nextSize,
    content: {
      ...before.content,
      ...(patch.label !== undefined ? { label: patch.label } : {}),
      sourceUrl: nextUrl,
      d2IconUrl: nextUrl,
    },
  };
  if (areStructurallyEqual(before, after)) return null;
  return {
    kind: 'set-node',
    id: `d2-image:${nodeId}`,
    label: 'Update image',
    pageId: page.id,
    before,
    after,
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
  const after: SceneNode = {
    ...before,
    size: { width: before.size.width, height: Math.max(before.size.height, minHeight) },
    content: {
      ...before.content,
      ...(label !== undefined ? { label } : {}),
      erFields: fields as unknown as JsonObject[],
    },
  };
  if (areStructurallyEqual(before, after)) return null;
  return {
    kind: 'set-node',
    id: `d2-sql:${nodeId}`,
    label: 'Edit SQL table',
    pageId: page.id,
    before,
    after,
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
  const after: SceneNode = {
    ...before,
    size: { width: before.size.width, height: Math.max(before.size.height, minHeight) },
    content: {
      ...before.content,
      ...(label !== undefined ? { label } : {}),
      classAttributes: [...attributes],
      classMethods: [...methods],
    },
  };
  if (areStructurallyEqual(before, after)) return null;
  return {
    kind: 'set-node',
    id: `d2-class:${nodeId}`,
    label: 'Edit UML class',
    pageId: page.id,
    before,
    after,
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
