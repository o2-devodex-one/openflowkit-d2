import type { JsonObject } from '../../opencanvas/domain/document/json';
import type { SceneConnector, SceneNode, ScenePage } from '../../opencanvas/domain/document/types';
import { createShapeNode, defaultShapeSize, DRAWN_SHAPE_FILL, type ShapeKind } from '../../opencanvas/domain/nodes/shapeNode';
import type { D2CompiledLayout } from '../../services/d2/d2Engine';
import type { DslDiagnostic } from '../ast';
import { parseD2Ast, type ParsedEdge, type ParsedNode } from './d2AstMapper';
import {
  D2_FILLABLE_ARROWHEADS,
  D2_SHAPE_SET,
  D2_STYLE_BOUNDS,
  fromD2Shape,
  parseD2IconUrl,
  type D2ArrowheadShape,
} from './d2Catalog';

function buildNodeAppearance(style: Record<string, string | number | boolean>, isTextOrCode: boolean): JsonObject {
  const out: Record<string, JsonObject[string]> = isTextOrCode
    ? {}
    : { fill: DRAWN_SHAPE_FILL, stroke: '#555952', strokeWidth: 1.5 };

  if (typeof style.fill === 'string') out.fill = style.fill;
  if (typeof style['fill-pattern'] === 'string') out.fillPattern = style['fill-pattern'];
  if (typeof style.stroke === 'string') out.stroke = style.stroke;
  if (typeof style['stroke-width'] === 'number') {
    out.strokeWidth = Math.min(D2_STYLE_BOUNDS.strokeWidth.max, Math.max(D2_STYLE_BOUNDS.strokeWidth.min, Math.round(style['stroke-width'])));
  }
  if (typeof style['stroke-dash'] === 'number') {
    const dash = Math.min(D2_STYLE_BOUNDS.strokeDash.max, Math.max(D2_STYLE_BOUNDS.strokeDash.min, Math.round(style['stroke-dash'])));
    out.strokeDash = dash;
    out.strokeStyle = dash === 0 ? 'solid' : dash <= 2 ? 'dotted' : 'dashed';
  }
  if (typeof style['border-radius'] === 'number') {
    out.cornerRadius = Math.min(D2_STYLE_BOUNDS.borderRadius.max, Math.max(D2_STYLE_BOUNDS.borderRadius.min, Math.round(style['border-radius'])));
  }
  if (typeof style.opacity === 'number') out.opacity = Math.min(1, Math.max(0, style.opacity));
  if (style.shadow === true) out.shadow = true;
  if (style['3d'] === true) out.is3d = true;
  if (style.multiple === true) out.multiple = true;
  if (style['double-border'] === true) out.doubleBorder = true;
  if (style.font === 'mono') out.fontFamily = 'mono';
  if (typeof style['font-size'] === 'number') {
    out.fontSize = Math.min(D2_STYLE_BOUNDS.fontSize.max, Math.max(D2_STYLE_BOUNDS.fontSize.min, Math.round(style['font-size'])));
  }
  if (typeof style['font-color'] === 'string') out.textColor = style['font-color'];
  if (style.bold === true) out.fontWeight = 700;
  if (style.italic === true) out.fontStyle = 'italic';
  if (style.underline === true) out.textDecoration = 'underline';
  if (typeof style['text-transform'] === 'string') out.textTransform = style['text-transform'];
  return out;
}

function buildConnectorAppearance(edge: ParsedEdge): JsonObject {
  const out: Record<string, JsonObject[string]> = {};
  const s = edge.style;
  if (typeof s.stroke === 'string') out.stroke = s.stroke;
  if (typeof s['stroke-width'] === 'number') {
    out.strokeWidth = Math.min(D2_STYLE_BOUNDS.strokeWidth.max, Math.max(1, Math.round(s['stroke-width'])));
  }
  if (typeof s['stroke-dash'] === 'number') {
    const dash = Math.min(D2_STYLE_BOUNDS.strokeDash.max, Math.max(0, Math.round(s['stroke-dash'])));
    out.strokeDash = dash;
    if (dash > 0) out.dashPattern = dash <= 2 ? 'dotted' : 'dashed';
  }
  if (typeof s.opacity === 'number') out.opacity = Math.min(1, Math.max(0, s.opacity));
  if (typeof s['border-radius'] === 'number') {
    out.cornerRadius = Math.min(D2_STYLE_BOUNDS.borderRadius.max, Math.max(0, Math.round(s['border-radius'])));
  }
  if (s.animated === true) out.animated = true;
  if (s.font === 'mono') out.labelFontFamily = 'mono';
  if (typeof s['font-size'] === 'number') {
    out.labelFontSize = Math.min(D2_STYLE_BOUNDS.fontSize.max, Math.max(D2_STYLE_BOUNDS.fontSize.min, Math.round(s['font-size'])));
  }
  if (typeof s['font-color'] === 'string') out.labelColor = s['font-color'];
  if (s.bold === true) out.labelFontWeight = 700;
  if (s.italic === true) out.labelFontStyle = 'italic';
  if (s.underline === true) out.labelTextDecoration = 'underline';
  if (typeof s['text-transform'] === 'string') out.labelTextTransform = s['text-transform'];

  const defStart: D2ArrowheadShape = edge.op === '<-' || edge.op === '<->' ? 'triangle' : 'none';
  const defEnd: D2ArrowheadShape = edge.op === '->' || edge.op === '<->' ? 'triangle' : 'none';
  const startShape = edge.sourceArrowhead?.shape ?? defStart;
  const endShape = edge.targetArrowhead?.shape ?? defEnd;
  out.markerStart = startShape;
  out.markerEnd = endShape;
  if (edge.sourceArrowhead?.filled !== undefined && D2_FILLABLE_ARROWHEADS.has(startShape)) {
    out.markerStartFilled = edge.sourceArrowhead.filled;
  }
  if (edge.targetArrowhead?.filled !== undefined && D2_FILLABLE_ARROWHEADS.has(endShape)) {
    out.markerEndFilled = edge.targetArrowhead.filled;
  }
  if (edge.sourceArrowhead?.label) out.markerStartLabel = edge.sourceArrowhead.label;
  if (edge.targetArrowhead?.label) out.markerEndLabel = edge.targetArrowhead.label;
  return out;
}

function preserveMetadata(existing: SceneNode | undefined, d2Key: string): JsonObject {
  const meta: Record<string, JsonObject[string]> = existing ? { ...existing.metadata } : {};
  meta.d2Key = d2Key;
  return meta;
}

function splitClassMember(rawKey: string, rawType: string): { isMethod: boolean; formatted: string } {
  const hasVis = ['+', '-', '#'].includes(rawKey[0] ?? '');
  const vis = hasVis ? rawKey[0]! : '';
  const body = hasVis ? rawKey.slice(1).trim() : rawKey.trim();
  const isMethod = body.includes('(');
  const sig = rawType ? `${body}: ${rawType}` : body;
  const formatted = vis ? `${vis} ${sig}` : sig;
  return { isMethod, formatted };
}

/** Parse D2 text into a ScenePage while preserving existing node IDs, positions, notes, and page links. */
export function parseD2ToPage(
  d2Text: string,
  existingPage: ScenePage,
  compiledLayout?: D2CompiledLayout,
  mintId: (prefix: string) => string = createIdCounter(),
): { readonly page: ScenePage; readonly diagnostics: readonly DslDiagnostic[] } {
  const { nodes: parsedNodes, edges, rootOrder, problems } = parseD2Ast(d2Text);
  const layerId = existingPage.layers[0]?.id ?? 'default';

  const existingByKeyPath = new Map<string, SceneNode>();
  const existingParentPath = (node: SceneNode): string => {
    const byId = new Map(existingPage.nodes.map((n) => [n.id, n]));
    const parts: string[] = [];
    let cur: SceneNode | undefined = node;
    while (cur) {
      const k = typeof cur.metadata.d2Key === 'string' ? cur.metadata.d2Key : cur.id;
      parts.unshift(k);
      cur = cur.parentId ? byId.get(cur.parentId) : undefined;
    }
    return parts.join('.');
  };
  for (const node of existingPage.nodes) {
    existingByKeyPath.set(existingParentPath(node), node);
  }

  const idByPath = new Map<string, string>();
  const builtNodes: SceneNode[] = [];
  let autoIndex = 0;

  const fallbackPos = (index: number) => ({
    x: 80 + (index % 4) * 240,
    y: 80 + Math.floor(index / 4) * 160,
  });

  const isContainerNode = (p: ParsedNode): boolean =>
    p.shape === 'sequence_diagram' || Boolean(p.grid) || (p.childOrder.length > 0 && p.shape !== 'sql_table' && p.shape !== 'class');

  const orderedPaths = [...parsedNodes.keys()];
  for (const path of orderedPaths) {
    const existing = existingByKeyPath.get(path);
    idByPath.set(path, existing?.id ?? mintId('node'));
  }

  for (const path of orderedPaths) {
    const p = parsedNodes.get(path)!;
    const existing = existingByKeyPath.get(path);
    const id = idByPath.get(path)!;
    const parentId = p.parentPath ? (idByPath.get(p.parentPath) ?? null) : null;
    const parentParsed = p.parentPath ? parsedNodes.get(p.parentPath) : undefined;
    const layoutHit = compiledLayout?.shapes[path];
    const defaultAt = existing?.transform.translation ?? (layoutHit ? { x: layoutHit.x, y: layoutHit.y } : fallbackPos(autoIndex++));

    if (parentParsed?.shape === 'sequence_diagram') {
      const actorIndex = parentParsed.childOrder.indexOf(path);
      const seqHeight = Math.max(260, 120 + edges.filter((e) => e.scopePath === parentParsed.path).length * 52);
      const pos = layoutHit
        ? { x: layoutHit.x, y: layoutHit.y }
        : existing?.transform.translation ?? { x: 80 + actorIndex * 180, y: 60 };
      const size = layoutHit
        ? { width: Math.max(110, layoutHit.width), height: Math.max(seqHeight, layoutHit.height) }
        : existing?.size ?? { width: 132, height: seqHeight };
      const seqStereotype = p.shape === 'cylinder' ? 'db' : p.shape === 'queue' ? 'queue' : undefined;
      builtNodes.push({
        id, kind: 'sequence_participant', parentId, layerId, zIndex: builtNodes.length,
        transform: { translation: pos, rotationRadians: 0, scale: { x: 1, y: 1 } },
        size,
        content: {
          label: p.label ?? p.key,
          seqParticipantKind: p.shape === 'person' ? 'actor' : 'participant',
          ...(seqStereotype ? { seqStereotype } : {}),
        },
        appearance: buildNodeAppearance(p.style, false),
        ports: existing?.ports ?? [],
        metadata: preserveMetadata(existing, p.key),
        extensions: existing?.extensions ?? {},
      });
      continue;
    }

    if (p.shape === 'sequence_diagram') {
      const actorCount = Math.max(1, p.childOrder.length);
      const msgCount = edges.filter((e) => e.scopePath === p.path).length;
      const size = layoutHit
        ? { width: Math.max(320, layoutHit.width), height: Math.max(280, layoutHit.height) }
        : existing?.size ?? { width: Math.max(380, actorCount * 180 + 80), height: Math.max(300, 180 + msgCount * 52) };
      builtNodes.push({
        id, kind: 'section', parentId, layerId, zIndex: builtNodes.length,
        transform: { translation: defaultAt, rotationRadians: 0, scale: { x: 1, y: 1 } },
        size,
        content: { label: p.label ?? p.key, d2Kind: 'sequence_diagram' },
        appearance: buildNodeAppearance(p.style, false),
        ports: existing?.ports ?? [],
        metadata: preserveMetadata(existing, p.key),
        extensions: existing?.extensions ?? {},
      });
      for (const note of p.sequenceNotes) {
        const actorId = idByPath.get(note.actorPath);
        if (!actorId) continue;
        builtNodes.push({
          id: mintId('node'), kind: 'sequence_note', parentId: id, layerId, zIndex: builtNodes.length,
          transform: { translation: { x: 40, y: 100 + note.order * 48 }, rotationRadians: 0, scale: { x: 1, y: 1 } },
          size: { width: 160, height: 42 },
          content: { label: note.text, seqNoteTarget: actorId, seqNoteTargets: [actorId], seqNotePosition: 'over', seqMessageOrder: note.order },
          appearance: {}, ports: [], metadata: { d2Key: `note_${note.order}` }, extensions: {},
        });
      }
      continue;
    }

    if (p.blockSource !== undefined) {
      const lang = (p.blockLang ?? 'md').toLowerCase();
      const d2TextKind = lang === 'md' || lang === 'markdown' ? 'markdown' : lang === 'tex' || lang === 'latex' ? 'latex' : 'code';
      const size = layoutHit ? { width: Math.max(180, layoutHit.width), height: Math.max(80, layoutHit.height) } : existing?.size ?? { width: 240, height: 120 };
      builtNodes.push({
        id, kind: 'text', parentId, layerId, zIndex: builtNodes.length,
        transform: { translation: defaultAt, rotationRadians: 0, scale: { x: 1, y: 1 } },
        size,
        content: { label: p.blockSource, d2Source: p.blockSource, d2TextKind, ...(d2TextKind === 'code' ? { codeLang: lang } : {}) },
        appearance: buildNodeAppearance(p.style, true),
        ports: existing?.ports ?? [],
        metadata: preserveMetadata(existing, p.key),
        extensions: existing?.extensions ?? {},
      });
      continue;
    }

    if (p.shape === 'text') {
      const size = layoutHit ? { width: Math.max(80, layoutHit.width), height: Math.max(36, layoutHit.height) } : existing?.size ?? { width: 160, height: 48 };
      builtNodes.push({
        id, kind: 'text', parentId, layerId, zIndex: builtNodes.length,
        transform: { translation: defaultAt, rotationRadians: 0, scale: { x: 1, y: 1 } },
        size,
        content: { label: p.label ?? p.key, d2TextKind: 'text' },
        appearance: buildNodeAppearance(p.style, true),
        ports: existing?.ports ?? [],
        metadata: preserveMetadata(existing, p.key),
        extensions: existing?.extensions ?? {},
      });
      continue;
    }

    if (p.shape === 'image') {
      const parsedIcon = p.icon ? parseD2IconUrl(p.icon) : null;
      const size = {
        width: p.width ?? layoutHit?.width ?? existing?.size.width ?? 128,
        height: p.height ?? layoutHit?.height ?? existing?.size.height ?? 128,
      };
      builtNodes.push({
        id, kind: 'image', parentId, layerId, zIndex: builtNodes.length,
        transform: { translation: defaultAt, rotationRadians: 0, scale: { x: 1, y: 1 } },
        size,
        content: {
          label: p.hasExplicitLabel ? (p.label ?? '') : p.key,
          sourceUrl: p.icon ?? '',
          d2IconUrl: p.icon ?? '',
          ...(parsedIcon ? { archProvider: parsedIcon.provider, archIconShapeId: parsedIcon.shapeId } : {}),
        },
        appearance: buildNodeAppearance(p.style, true),
        ports: existing?.ports ?? [],
        metadata: preserveMetadata(existing, p.key),
        extensions: existing?.extensions ?? {},
      });
      continue;
    }

    if (p.shape === 'sql_table') {
      const fields = p.rows.map((r) => ({
        name: r.name,
        dataType: r.type,
        isPrimaryKey: r.constraints.some((c) => ['primary_key', 'pk'].includes(c.toLowerCase())),
        isForeignKey: r.constraints.some((c) => ['foreign_key', 'fk'].includes(c.toLowerCase())),
        isUnique: r.constraints.some((c) => ['unique', 'unq'].includes(c.toLowerCase())),
        isNotNull: r.constraints.some((c) => ['not_null', 'nn'].includes(c.toLowerCase())),
        isNullable: r.constraints.some((c) => c.toLowerCase() === 'null'),
      }));
      const height = Math.max(120, 64 + fields.length * 18);
      const size = layoutHit ? { width: Math.max(220, layoutHit.width), height: Math.max(height, layoutHit.height) } : existing?.size ?? { width: 240, height };
      builtNodes.push({
        id, kind: 'er_entity', parentId, layerId, zIndex: builtNodes.length,
        transform: { translation: defaultAt, rotationRadians: 0, scale: { x: 1, y: 1 } },
        size,
        content: { label: p.label ?? p.key, erFields: fields },
        appearance: buildNodeAppearance(p.style, false),
        ports: existing?.ports ?? [],
        metadata: preserveMetadata(existing, p.key),
        extensions: existing?.extensions ?? {},
      });
      continue;
    }

    if (p.shape === 'class') {
      const attrs: string[] = [];
      const methods: string[] = [];
      for (const m of p.classMembers) {
        const split = splitClassMember(m.key, m.type);
        if (split.isMethod) methods.push(split.formatted);
        else attrs.push(split.formatted);
      }
      const height = Math.max(140, 76 + (attrs.length + methods.length) * 18);
      const size = layoutHit ? { width: Math.max(220, layoutHit.width), height: Math.max(height, layoutHit.height) } : existing?.size ?? { width: 240, height };
      builtNodes.push({
        id, kind: 'class', parentId, layerId, zIndex: builtNodes.length,
        transform: { translation: defaultAt, rotationRadians: 0, scale: { x: 1, y: 1 } },
        size,
        content: { label: p.label ?? p.key, classAttributes: attrs, classMethods: methods },
        appearance: buildNodeAppearance(p.style, false),
        ports: existing?.ports ?? [],
        metadata: preserveMetadata(existing, p.key),
        extensions: existing?.extensions ?? {},
      });
      continue;
    }

    if (isContainerNode(p)) {
      const isGrid = Boolean(p.grid);
      const size = layoutHit
        ? { width: Math.max(240, layoutHit.width), height: Math.max(180, layoutHit.height) }
        : existing?.size ?? { width: 420, height: 280 };
      builtNodes.push({
        id, kind: 'section', parentId, layerId, zIndex: builtNodes.length,
        transform: { translation: defaultAt, rotationRadians: 0, scale: { x: 1, y: 1 } },
        size,
        content: {
          label: p.label ?? p.key,
          ...(isGrid ? { d2Kind: 'grid', d2Grid: p.grid as unknown as JsonObject } : { d2Kind: 'container' }),
        },
        appearance: buildNodeAppearance(p.style, false),
        ports: existing?.ports ?? [],
        metadata: preserveMetadata(existing, p.key),
        extensions: existing?.extensions ?? {},
      });
      continue;
    }

    const d2Shape = p.shape && D2_SHAPE_SET.has(p.shape) ? p.shape : 'rectangle';
    const canvasShape = fromD2Shape(d2Shape) as ShapeKind;
    const defaultSize = defaultShapeSize(canvasShape);
    const size = {
      width: p.width ?? layoutHit?.width ?? existing?.size.width ?? defaultSize.width,
      height: p.height ?? layoutHit?.height ?? existing?.size.height ?? defaultSize.height,
    };
    const parsedIcon = p.icon ? parseD2IconUrl(p.icon) : null;
    const baseNode = createShapeNode(existingPage, {
      kind: canvasShape, id, at: defaultAt, size,
      label: p.hasExplicitLabel ? (p.label ?? '') : p.key,
      appearance: buildNodeAppearance(p.style, false),
    });
    builtNodes.push({
      ...baseNode,
      parentId,
      zIndex: builtNodes.length,
      content: {
        ...baseNode.content,
        ...(p.icon ? {
          d2IconUrl: p.icon,
          ...(parsedIcon ? { icon: `${parsedIcon.provider}/${parsedIcon.shapeId}`, archProvider: parsedIcon.provider, archIconShapeId: parsedIcon.shapeId } : {}),
        } : {}),
      },
      ports: existing?.ports ?? [],
      metadata: preserveMetadata(existing, p.key),
      extensions: existing?.extensions ?? {},
    });
  }

  void rootOrder;

  const builtConnectors: SceneConnector[] = [];
  for (const edge of edges) {
    const srcId = idByPath.get(edge.from);
    const dstId = idByPath.get(edge.to);
    if (!srcId || !dstId) continue;
    const existingConn = existingPage.connectors.find(
      (c) => c.source.nodeId === srcId && c.target.nodeId === dstId && (c.labels[0]?.text ?? '') === (edge.label ?? ''),
    );
    const isSeqEdge = edge.scopePath ? parsedNodes.get(edge.scopePath)?.shape === 'sequence_diagram' : false;
    builtConnectors.push({
      id: existingConn?.id ?? mintId('connector'),
      source: { nodeId: srcId, portId: null, anchor: null, point: null },
      target: { nodeId: dstId, portId: null, anchor: null, point: null },
      route: existingConn?.route ?? { kind: 'orthogonal', ownership: 'automatic' },
      waypoints: existingConn?.waypoints ?? [],
      labels: edge.label
        ? [{ id: existingConn?.labels[0]?.id ?? mintId('label'), text: edge.label, pathRatio: 0.5, offset: { x: 0, y: 0 }, metadata: {} }]
        : [],
      appearance: buildConnectorAppearance(edge),
      semantics: {
        d2Op: edge.op,
        ...(isSeqEdge ? {
          seqMessageOrder: edge.order,
          seqMessageKind: typeof edge.style['stroke-dash'] === 'number' && edge.style['stroke-dash'] > 0 ? 'return' : 'sync',
        } : {}),
      },
      metadata: existingConn?.metadata ?? {},
      extensions: existingConn?.extensions ?? {},
    });
  }

  return {
    page: { ...existingPage, diagramKind: 'd2', nodes: builtNodes, connectors: builtConnectors },
    diagnostics: problems,
  };
}

function createIdCounter(): (prefix: string) => string {
  let n = 0;
  return (prefix: string) => `${prefix}_d2_${++n}`;
}
