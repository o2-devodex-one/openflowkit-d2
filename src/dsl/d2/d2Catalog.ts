import type { SceneNode } from '../../opencanvas/domain/document/types';
import type { IconChoice } from '../../opencanvas/domain/nodes/iconNode';

/** The 18 geometric/diagram shapes natively supported by D2 (https://d2lang.com/tour/shapes/). */
export const D2_SHAPES = [
  'rectangle',
  'square',
  'oval',
  'circle',
  'diamond',
  'parallelogram',
  'hexagon',
  'cylinder',
  'queue',
  'package',
  'step',
  'callout',
  'stored_data',
  'person',
  'c4-person',
  'page',
  'document',
  'cloud',
] as const;

export type D2Shape = (typeof D2_SHAPES)[number];

export const D2_SHAPE_SET: ReadonlySet<string> = new Set(D2_SHAPES);

export type D2TextKind = 'text' | 'markdown' | 'code' | 'latex';

export type D2ObjectCategory =
  | 'standard-shape'
  | 'text'
  | 'markdown'
  | 'code'
  | 'latex'
  | 'image'
  | 'sql_table'
  | 'class'
  | 'sequence_diagram'
  | 'grid'
  | 'container';

export const D2_CODE_LANGUAGES = [
  'ts',
  'js',
  'go',
  'py',
  'sql',
  'json',
  'yaml',
  'bash',
  'html',
  'css',
  'rust',
  'java',
] as const;

export const D2_FILL_PATTERNS = ['none', 'dots', 'lines', 'grain'] as const;
export type D2FillPattern = (typeof D2_FILL_PATTERNS)[number];

export const D2_TEXT_TRANSFORMS = ['none', 'uppercase', 'lowercase', 'title'] as const;
export type D2TextTransform = (typeof D2_TEXT_TRANSFORMS)[number];

export const D2_CONNECTION_OPS = ['->', '<-', '<->', '--'] as const;
export type D2ConnectionOp = (typeof D2_CONNECTION_OPS)[number];

export const D2_ARROWHEAD_SHAPES = [
  'none',
  'triangle',
  'arrow',
  'diamond',
  'circle',
  'box',
  'cross',
  'cf-one',
  'cf-one-required',
  'cf-many',
  'cf-many-required',
] as const;
export type D2ArrowheadShape = (typeof D2_ARROWHEAD_SHAPES)[number];

export const D2_ARROWHEAD_SET: ReadonlySet<string> = new Set(D2_ARROWHEAD_SHAPES);

/** Arrowheads that support `style.filled: true | false` in D2. */
export const D2_FILLABLE_ARROWHEADS: ReadonlySet<D2ArrowheadShape> = new Set([
  'triangle',
  'diamond',
  'circle',
  'box',
]);

export const D2_STYLE_BOUNDS = {
  strokeWidth: { min: 0, max: 15 },
  strokeDash: { min: 0, max: 10 },
  borderRadius: { min: 0, max: 20 },
  fontSize: { min: 8, max: 100 },
  opacity: { min: 0, max: 1 },
} as const;

const CANVAS_TO_D2_SHAPE: Readonly<Record<string, D2Shape>> = {
  rectangle: 'rectangle',
  rounded: 'rectangle',
  capsule: 'oval',
  square: 'square',
  ellipse: 'oval',
  oval: 'oval',
  circle: 'circle',
  diamond: 'diamond',
  parallelogram: 'parallelogram',
  hexagon: 'hexagon',
  cylinder: 'cylinder',
  database: 'cylinder',
  queue: 'queue',
  package: 'package',
  folder: 'package',
  step: 'step',
  chevron: 'step',
  'pentagon-tag': 'step',
  callout: 'callout',
  'speech-bubble': 'callout',
  stored_data: 'stored_data',
  person: 'person',
  actor: 'person',
  'c4-person': 'c4-person',
  page: 'page',
  document: 'document',
  cloud: 'cloud',
};

const D2_TO_CANVAS_SHAPE: Readonly<Record<D2Shape, string>> = {
  rectangle: 'rectangle',
  square: 'square',
  oval: 'ellipse',
  circle: 'circle',
  diamond: 'diamond',
  parallelogram: 'parallelogram',
  hexagon: 'hexagon',
  cylinder: 'cylinder',
  queue: 'queue',
  package: 'package',
  step: 'step',
  callout: 'callout',
  stored_data: 'stored_data',
  person: 'person',
  'c4-person': 'c4-person',
  page: 'page',
  document: 'document',
  cloud: 'cloud',
};

export function toD2Shape(canvasShape: unknown): D2Shape {
  if (typeof canvasShape === 'string' && canvasShape in CANVAS_TO_D2_SHAPE) {
    return CANVAS_TO_D2_SHAPE[canvasShape]!;
  }
  return 'rectangle';
}

export function fromD2Shape(d2Shape: string): string {
  const normalized = d2Shape.toLowerCase();
  if (normalized in D2_TO_CANVAS_SHAPE) {
    return D2_TO_CANVAS_SHAPE[normalized as D2Shape];
  }
  return 'rectangle';
}

/** Classify a SceneNode into its D2 object category for UI toolboxes and serialization. */
export function d2CategoryOfNode(node: SceneNode): D2ObjectCategory {
  if (node.kind === 'er_entity') return 'sql_table';
  if (node.kind === 'class') return 'class';
  if (node.kind === 'image') return 'image';
  if (node.kind === 'text') {
    const kind = node.content.d2TextKind;
    if (kind === 'markdown' || kind === 'code' || kind === 'latex') return kind;
    return 'text';
  }
  if (node.kind === 'section' || node.kind === 'frame' || node.kind === 'group' || node.kind === 'swimlane') {
    if (node.content.d2Kind === 'sequence_diagram') return 'sequence_diagram';
    if (node.content.d2Kind === 'grid') return 'grid';
    return 'container';
  }
  return 'standard-shape';
}

/** `style.3d` is only valid on squares, rectangles, and hexagons in D2. */
export function d2Supports3d(shape: D2Shape): boolean {
  return shape === 'rectangle' || shape === 'square' || shape === 'hexagon';
}

/** `style.double-border` is only valid on squares, rectangles, circles, ovals (and containers). */
export function d2SupportsDoubleBorder(category: D2ObjectCategory, shape?: D2Shape): boolean {
  if (category === 'container' || category === 'grid') return true;
  if (category !== 'standard-shape' || !shape) return false;
  return shape === 'rectangle' || shape === 'square' || shape === 'circle' || shape === 'oval';
}

/** `style.border-radius` works on rectangular shapes, containers, sql_table, class, image. */
export function d2SupportsBorderRadius(category: D2ObjectCategory, shape?: D2Shape): boolean {
  if (category === 'container' || category === 'grid' || category === 'sql_table' || category === 'class' || category === 'image') {
    return true;
  }
  if (category !== 'standard-shape' || !shape) return false;
  return shape === 'rectangle' || shape === 'square' || shape === 'package' || shape === 'callout';
}

export function d2SupportsMultiple(category: D2ObjectCategory): boolean {
  return category === 'standard-shape' || category === 'sql_table' || category === 'class';
}

export function d2SupportsShadow(category: D2ObjectCategory): boolean {
  return category !== 'sequence_diagram';
}

export function d2SupportsFillAndStroke(category: D2ObjectCategory): boolean {
  return category !== 'text' && category !== 'markdown' && category !== 'code' && category !== 'latex' && category !== 'image';
}

export function d2SupportsTextStyle(category: D2ObjectCategory): boolean {
  return category === 'standard-shape' || category === 'text' || category === 'container' || category === 'grid' || category === 'sequence_diagram';
}

/** Produce a valid HTTPS URL for a catalog icon so serialized D2 compiles cleanly. */
export function d2IconUrlForChoice(icon: Pick<IconChoice, 'provider' | 'shapeId'>): string {
  const provider = icon.provider === 'developer' ? 'dev' : icon.provider;
  return `https://icons.d2lang.com/${encodeURIComponent(provider)}/${encodeURIComponent(icon.shapeId)}.svg`;
}

const D2_ICON_URL_RE = /^https?:\/\/icons\.(?:d2lang|terrastruct)\.com\/([^/]+)\/([^/?#]+?)(?:\.svg)?$/i;

export function parseD2IconUrl(url: string): { provider: string; shapeId: string } | null {
  const match = D2_ICON_URL_RE.exec(url.trim());
  if (!match) return null;
  const rawProvider = decodeURIComponent(match[1]!).toLowerCase();
  const provider = rawProvider === 'dev' ? 'developer' : rawProvider;
  const shapeId = decodeURIComponent(match[2]!);
  return { provider, shapeId };
}

export function nodeD2IconUrl(node: SceneNode): string | null {
  if (typeof node.content.d2IconUrl === 'string' && node.content.d2IconUrl.trim()) {
    return node.content.d2IconUrl.trim();
  }
  if (typeof node.content.sourceUrl === 'string' && node.content.sourceUrl.trim()) {
    return node.content.sourceUrl.trim();
  }
  if (typeof node.content.archProvider === 'string' && typeof node.content.archIconShapeId === 'string') {
    return d2IconUrlForChoice({ provider: node.content.archProvider, shapeId: node.content.archIconShapeId });
  }
  if (typeof node.content.icon === 'string' && node.content.icon.includes('/')) {
    const [provider, shapeId] = node.content.icon.split('/', 2);
    if (provider && shapeId) return d2IconUrlForChoice({ provider, shapeId });
  }
  return null;
}
