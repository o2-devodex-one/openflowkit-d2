import type { SceneConnector, SceneNode, ScenePage } from '../../opencanvas/domain/document/types';
import type { EntityFieldPresentation } from '../../opencanvas/domain/nodes/classEntityNodePresentation';
import { DRAWN_SHAPE_FILL } from '../../opencanvas/domain/nodes/shapeNode';
import {
  D2_FILLABLE_ARROWHEADS,
  D2_STYLE_BOUNDS,
  d2Supports3d,
  d2SupportsBorderRadius,
  d2SupportsDoubleBorder,
  d2SupportsFillAndStroke,
  d2SupportsMultiple,
  d2SupportsShadow,
  d2SupportsTextStyle,
  type D2ArrowheadShape,
  type D2ConnectionOp,
  type D2ObjectCategory,
  type D2Shape,
} from './d2Catalog';

const D2_RESERVED_KEYS = new Set([
  'shape', 'label', 'icon', 'link', 'tooltip', 'near', 'width', 'height',
  'style', 'class', 'classes', 'vars', 'direction', 'constraint',
  'source-arrowhead', 'target-arrowhead', 'layers', 'scenarios', 'steps',
  'top', 'left', 'grid-rows', 'grid-columns', 'grid-gap', 'vertical-gap',
  'horizontal-gap', 'filled', 'tall', 'suspend', 'unsuspend',
]);

export function clampInt(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function quoteD2String(value: string): string {
  const escaped = value
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, '\\n');
  return `"${escaped}"`;
}

export function formatD2Key(key: string): string {
  if (/^[A-Za-z_][A-Za-z0-9_-]*$/.test(key) && !D2_RESERVED_KEYS.has(key.toLowerCase())) {
    return key;
  }
  return quoteD2String(key);
}

export function formatPipeBlock(lang: string, body: string): string {
  const fence = body.includes('|') ? '||' : '|';
  const lines = body.replace(/\r\n?/g, '\n').split('\n');
  return `${fence}${lang}\n${lines.map((line) => `  ${line}`).join('\n')}\n${fence}`;
}

function sanitizeD2Id(raw: string, fallback: string): string {
  const slug = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const candidate = !slug || /^\d/.test(slug) ? `${fallback}_${slug || 'item'}` : slug;
  return D2_RESERVED_KEYS.has(candidate) ? `${candidate}_node` : candidate;
}

export function uniqueKeyInScope(preferred: string | undefined, fallbackRaw: string, used: Set<string>): string {
  const base = preferred && /^[A-Za-z_][A-Za-z0-9_-]*$/.test(preferred) && !D2_RESERVED_KEYS.has(preferred.toLowerCase())
    ? preferred
    : sanitizeD2Id(fallbackRaw, 'shape');
  let candidate = base;
  for (let i = 2; used.has(candidate.toLowerCase()); i++) {
    candidate = `${base}_${i}`;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

function isDefaultShapeColor(fill: unknown): boolean {
  if (typeof fill !== 'string') return true;
  const lower = fill.trim().toLowerCase();
  return !lower || lower === DRAWN_SHAPE_FILL;
}

function isValidD2Color(value: unknown): value is string {
  return typeof value === 'string' && (value === 'transparent' || /^#[0-9a-f]{3,8}$/i.test(value) || /^[a-z]+$/i.test(value));
}

export function collectNodeStyleLines(node: SceneNode, category: D2ObjectCategory, d2Shape: D2Shape): string[] {
  const a = node.appearance;
  const lines: string[] = [];

  if (d2SupportsFillAndStroke(category)) {
    if (isValidD2Color(a.fill) && !isDefaultShapeColor(a.fill)) {
      lines.push(`fill: ${a.fill}`);
    }
    if (typeof a.fillPattern === 'string' && a.fillPattern !== 'none' && ['dots', 'lines', 'grain'].includes(a.fillPattern)) {
      lines.push(`fill-pattern: ${a.fillPattern}`);
    }
    if (isValidD2Color(a.stroke) && !(a.stroke.toLowerCase() === '#555952' && (a.strokeWidth === undefined || a.strokeWidth === 1.5))) {
      lines.push(`stroke: ${a.stroke}`);
    }
    if (typeof a.strokeWidth === 'number' && Number.isFinite(a.strokeWidth) && a.strokeWidth !== 1.5) {
      lines.push(`stroke-width: ${clampInt(a.strokeWidth, D2_STYLE_BOUNDS.strokeWidth.min, D2_STYLE_BOUNDS.strokeWidth.max)}`);
    }
    const dash = typeof a.strokeDash === 'number' && Number.isFinite(a.strokeDash)
      ? clampInt(a.strokeDash, D2_STYLE_BOUNDS.strokeDash.min, D2_STYLE_BOUNDS.strokeDash.max)
      : a.strokeStyle === 'dashed' ? 5 : a.strokeStyle === 'dotted' ? 2 : 0;
    if (dash > 0) lines.push(`stroke-dash: ${dash}`);
    if (typeof a.cornerRadius === 'number' && Number.isFinite(a.cornerRadius) && a.cornerRadius > 0 && d2SupportsBorderRadius(category, d2Shape)) {
      lines.push(`border-radius: ${clampInt(a.cornerRadius, D2_STYLE_BOUNDS.borderRadius.min, D2_STYLE_BOUNDS.borderRadius.max)}`);
    }
    if (a.shadow === true && d2SupportsShadow(category)) lines.push('shadow: true');
    if (a.is3d === true && category === 'standard-shape' && d2Supports3d(d2Shape)) lines.push('3d: true');
    if (a.multiple === true && d2SupportsMultiple(category)) lines.push('multiple: true');
    if (a.doubleBorder === true && d2SupportsDoubleBorder(category, d2Shape)) lines.push('double-border: true');
  } else if (category === 'image') {
    if (typeof a.cornerRadius === 'number' && Number.isFinite(a.cornerRadius) && a.cornerRadius > 0) {
      lines.push(`border-radius: ${clampInt(a.cornerRadius, D2_STYLE_BOUNDS.borderRadius.min, D2_STYLE_BOUNDS.borderRadius.max)}`);
    }
    if (a.shadow === true) lines.push('shadow: true');
  }

  if (typeof a.opacity === 'number' && Number.isFinite(a.opacity) && a.opacity < 1) {
    lines.push(`opacity: ${Math.max(0, Math.min(1, Number(a.opacity.toFixed(2))))}`);
  }

  if (d2SupportsTextStyle(category)) {
    if (a.fontFamily === 'mono') lines.push('font: mono');
    if (typeof a.fontSize === 'number' && Number.isFinite(a.fontSize)) {
      lines.push(`font-size: ${clampInt(a.fontSize, D2_STYLE_BOUNDS.fontSize.min, D2_STYLE_BOUNDS.fontSize.max)}`);
    }
    if (isValidD2Color(a.textColor) && a.textColor !== 'auto') lines.push(`font-color: ${a.textColor}`);
    if (a.fontWeight === 700 || a.fontWeight === 'bold') lines.push('bold: true');
    if (a.fontStyle === 'italic') lines.push('italic: true');
    if (a.textDecoration === 'underline') lines.push('underline: true');
    if (typeof a.textTransform === 'string' && ['uppercase', 'lowercase', 'title'].includes(a.textTransform)) {
      lines.push(`text-transform: ${a.textTransform}`);
    }
  }

  return lines;
}

export function sqlConstraintText(field: EntityFieldPresentation): string {
  const tags: string[] = [];
  if (field.isPrimaryKey) tags.push('primary_key');
  if (field.isForeignKey) tags.push('foreign_key');
  if (field.isUnique) tags.push('unique');
  if (field.isNullable) tags.push('null');
  if (tags.length === 0) return '';
  if (tags.length === 1) return ` {constraint: ${tags[0]}}`;
  return ` {constraint: [${tags.join('; ')}]}`;
}

export function escapeClassMemberKey(symbol: string, signature: string): string {
  const prefix = symbol === '#' ? '\\#' : symbol === '+' ? '+' : symbol === '-' ? '-' : '';
  const body = signature.trim();
  const [rawHead] = body.split(':', 2);
  const head = (rawHead ?? body).trim();
  return `${prefix}${head}`;
}

export function classMemberType(signature: string): string {
  const colonIdx = signature.indexOf(':');
  return colonIdx === -1 ? '' : signature.slice(colonIdx + 1).trim();
}

export function emitBlock(header: string, bodyLines: readonly string[], indent: string): string[] {
  if (bodyLines.length === 0) return [`${indent}${header}`];
  return [`${indent}${header} {`, ...bodyLines.map((line) => `${indent}  ${line}`), `${indent}}`];
}

export function formatNodeComments(
  node: SceneNode,
  indent: string,
  pages?: readonly ScenePage[],
): string[] {
  const out: string[] = [];
  const rawNote = typeof node.metadata.note === 'string' ? node.metadata.note : '';
  if (rawNote.trim().length > 0) {
    const safeLines = rawNote.replace(/\r\n?/g, '\n').replace(/"""/g, '\\"\\"\\"').split('\n');
    out.push(`${indent}"""`);
    for (const line of safeLines) {
      out.push(line.length > 0 ? `${indent}${line}` : '');
    }
    out.push(`${indent}"""`);
  }
  const rawLink = typeof node.metadata.pageLink === 'string' ? node.metadata.pageLink.trim() : '';
  if (rawLink.length > 0) {
    const linked = pages?.find((p) => p.id === rawLink);
    const label = (linked?.name || rawLink).replace(/[\r\n]+/g, ' ').trim();
    if (label) out.push(`${indent}# Page link: ${label}`);
  }
  return out;
}

export function appendStyleBlock(bodyLines: string[], styleLines: readonly string[]): void {
  if (styleLines.length === 0) return;
  if (styleLines.length === 1) {
    bodyLines.push(`style.${styleLines[0]}`);
    return;
  }
  bodyLines.push('style: {', ...styleLines.map((line) => `  ${line}`), '}');
}

export function serializeSequenceBlock(
  container: SceneNode,
  key: string,
  allNodes: readonly SceneNode[],
  allConnectors: readonly SceneConnector[],
  indent: string,
  pages?: readonly ScenePage[],
): string[] {
  const label = typeof container.content.label === 'string' ? container.content.label.trim() : '';
  const children = allNodes.filter((n) => n.parentId === container.id);
  const participants = children
    .filter((n) => n.kind === 'sequence_participant')
    .sort((a, b) => a.transform.translation.x - b.transform.translation.x);
  const notes = children.filter((n) => n.kind === 'sequence_note');
  const participantIds = new Set(participants.map((p) => p.id));
  const usedKeys = new Set<string>();
  const actorKeyById = new Map<string, string>();
  const bodyLines: string[] = ['shape: sequence_diagram'];

  for (const p of participants) {
    bodyLines.push(...formatNodeComments(p, '', pages));
    const pLabel = typeof p.content.label === 'string' && p.content.label.trim() ? p.content.label.trim() : p.id;
    const pKey = uniqueKeyInScope(typeof p.metadata.d2Key === 'string' ? p.metadata.d2Key : undefined, pLabel, usedKeys);
    actorKeyById.set(p.id, pKey);
    const pShape = p.content.seqParticipantKind === 'actor'
      ? 'person'
      : p.content.seqStereotype === 'db' ? 'cylinder' : p.content.seqStereotype === 'queue' ? 'queue' : 'rectangle';
    const pBody: string[] = [];
    if (pShape !== 'rectangle') pBody.push(`shape: ${pShape}`);
    appendStyleBlock(pBody, collectNodeStyleLines(p, 'standard-shape', pShape));
    const head = pLabel !== pKey ? `${formatD2Key(pKey)}: ${quoteD2String(pLabel)}` : formatD2Key(pKey);
    bodyLines.push(...emitBlock(head, pBody, ''));
  }

  const messages = allConnectors
    .filter((c) => c.source.nodeId && c.target.nodeId && participantIds.has(c.source.nodeId) && participantIds.has(c.target.nodeId))
    .map((c, idx) => ({
      kind: 'msg' as const,
      order: typeof c.semantics.seqMessageOrder === 'number' ? c.semantics.seqMessageOrder : idx + 1,
      connector: c,
    }));
  const noteItems = notes.map((n, idx) => ({
    kind: 'note' as const,
    order: typeof n.content.seqMessageOrder === 'number' ? n.content.seqMessageOrder : messages.length + idx + 1,
    node: n,
  }));
  const timeline = [...messages, ...noteItems].sort((a, b) => a.order - b.order);

  for (const entry of timeline) {
    if (entry.kind === 'note') {
      const targetId = Array.isArray(entry.node.content.seqNoteTargets)
        ? String(entry.node.content.seqNoteTargets[0] ?? '')
        : typeof entry.node.content.seqNoteTarget === 'string' ? entry.node.content.seqNoteTarget : '';
      const actorKey = actorKeyById.get(targetId) ?? [...actorKeyById.values()][0];
      const text = typeof entry.node.content.label === 'string' ? entry.node.content.label.trim() : 'Note';
      if (actorKey && text) bodyLines.push(`${formatD2Key(actorKey)}.${quoteD2String(text)}`);
      continue;
    }
    const c = entry.connector;
    const fromKey = actorKeyById.get(c.source.nodeId!);
    const toKey = actorKeyById.get(c.target.nodeId!);
    if (!fromKey || !toKey) continue;
    const msgLabel = c.labels[0]?.text.trim();
    const dashed = c.semantics.seqMessageKind === 'return' || c.appearance.dashPattern === 'dashed' || c.appearance.dashPattern === 'dotted';
    const line = `${formatD2Key(fromKey)} -> ${formatD2Key(toKey)}${msgLabel ? `: ${quoteD2String(msgLabel)}` : ''}`;
    bodyLines.push(...emitBlock(line, dashed ? ['style.stroke-dash: 3'] : [], ''));
  }

  const header = label && label !== key ? `${formatD2Key(key)}: ${quoteD2String(label)}` : formatD2Key(key);
  return emitBlock(header, bodyLines, indent);
}

export function serializeConnectorStyle(connector: SceneConnector, op: D2ConnectionOp): string[] {
  const lines: string[] = [];
  const a = connector.appearance;
  if (isValidD2Color(a.stroke) && a.stroke.toLowerCase() !== '#64748b') lines.push(`stroke: ${a.stroke}`);
  if (typeof a.strokeWidth === 'number' && Number.isFinite(a.strokeWidth) && a.strokeWidth !== 1.75) {
    lines.push(`stroke-width: ${clampInt(a.strokeWidth, 1, D2_STYLE_BOUNDS.strokeWidth.max)}`);
  }
  const dash = typeof a.strokeDash === 'number' && Number.isFinite(a.strokeDash)
    ? clampInt(a.strokeDash, D2_STYLE_BOUNDS.strokeDash.min, D2_STYLE_BOUNDS.strokeDash.max)
    : a.dashPattern === 'dashed' ? 5 : a.dashPattern === 'dotted' ? 2 : 0;
  if (dash > 0) lines.push(`stroke-dash: ${dash}`);
  if (typeof a.opacity === 'number' && Number.isFinite(a.opacity) && a.opacity < 1) {
    lines.push(`opacity: ${Math.max(0, Math.min(1, Number(a.opacity.toFixed(2))))}`);
  }
  if (typeof a.cornerRadius === 'number' && Number.isFinite(a.cornerRadius) && a.cornerRadius !== 8) {
    lines.push(`border-radius: ${clampInt(a.cornerRadius, D2_STYLE_BOUNDS.borderRadius.min, D2_STYLE_BOUNDS.borderRadius.max)}`);
  }
  if (a.animated === true) lines.push('animated: true');
  if (a.labelFontFamily === 'mono') lines.push('font: mono');
  if (typeof a.labelFontSize === 'number' && Number.isFinite(a.labelFontSize) && a.labelFontSize !== 12) {
    lines.push(`font-size: ${clampInt(a.labelFontSize, D2_STYLE_BOUNDS.fontSize.min, D2_STYLE_BOUNDS.fontSize.max)}`);
  }
  if (isValidD2Color(a.labelColor) && a.labelColor !== 'auto') lines.push(`font-color: ${a.labelColor}`);
  if (a.labelFontWeight === 700 || a.labelFontWeight === 'bold') lines.push('bold: true');
  if (a.labelFontStyle === 'italic') lines.push('italic: true');
  if (a.labelTextDecoration === 'underline') lines.push('underline: true');
  if (typeof a.labelTextTransform === 'string' && ['uppercase', 'lowercase', 'title'].includes(a.labelTextTransform)) {
    lines.push(`text-transform: ${a.labelTextTransform}`);
  }

  const blockLines: string[] = [];
  appendStyleBlock(blockLines, lines);

  const defaultSource: D2ArrowheadShape = op === '<-' || op === '<->' ? 'triangle' : 'none';
  const defaultTarget: D2ArrowheadShape = op === '->' || op === '<->' ? 'triangle' : 'none';
  const emitHead = (side: 'source-arrowhead' | 'target-arrowhead', shapeVal: unknown, filledVal: unknown, labelVal: unknown, defShape: D2ArrowheadShape) => {
    const shape = typeof shapeVal === 'string' ? mapMarkerToD2Arrowhead(shapeVal, defShape) : defShape;
    const filled = typeof filledVal === 'boolean' ? filledVal : undefined;
    const headLabel = typeof labelVal === 'string' && labelVal.trim() ? labelVal.trim() : '';
    const sub: string[] = [];
    if (shape !== defShape) sub.push(`shape: ${shape}`);
    if (filled !== undefined && D2_FILLABLE_ARROWHEADS.has(shape)) sub.push(`style.filled: ${filled}`);
    if (sub.length === 0 && !headLabel) return;
    const header = headLabel ? `${side}: ${quoteD2String(headLabel)}` : side;
    blockLines.push(...emitBlock(header, sub, ''));
  };

  emitHead('source-arrowhead', a.markerStart, a.markerStartFilled, a.markerStartLabel, defaultSource);
  emitHead('target-arrowhead', a.markerEnd, a.markerEndFilled, a.markerEndLabel, defaultTarget);
  return blockLines;
}

function mapMarkerToD2Arrowhead(value: string, fallback: D2ArrowheadShape): D2ArrowheadShape {
  const lower = value.toLowerCase();
  if (lower === 'dot') return 'circle';
  if (lower === 'none' || lower === 'triangle' || lower === 'arrow' || lower === 'diamond' || lower === 'circle'
    || lower === 'box' || lower === 'cross' || lower === 'cf-one' || lower === 'cf-one-required'
    || lower === 'cf-many' || lower === 'cf-many-required') {
    return lower as D2ArrowheadShape;
  }
  return fallback;
}

export function connectorD2Op(connector: SceneConnector): D2ConnectionOp {
  const explicit = connector.semantics.d2Op;
  if (explicit === '->' || explicit === '<-' || explicit === '<->' || explicit === '--') return explicit;
  const hasStart = typeof connector.appearance.markerStart === 'string' && connector.appearance.markerStart !== 'none';
  const hasEnd = connector.appearance.markerEnd === undefined
    ? true
    : typeof connector.appearance.markerEnd === 'string' && connector.appearance.markerEnd !== 'none';
  if (hasStart && hasEnd) return '<->';
  if (hasStart && !hasEnd) return '<-';
  if (!hasStart && !hasEnd) return '--';
  return '->';
}
