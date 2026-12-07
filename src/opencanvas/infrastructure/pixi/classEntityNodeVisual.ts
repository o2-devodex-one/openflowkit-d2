import { resolveContainerVisualStyle } from '@/theme';
import { mixHex, normalizeHex, readableTextOn } from '@/lib/colorUtils';
import { nodePaletteName } from '../../domain/nodes/nodePalette';
import { resolveNodeStroke } from '../../domain/nodes/nodeStroke';
import type { SceneNode } from '../../domain/document/types';
import {
  resolveClassEntityNodePresentation,
  type ClassEntityNodePresentation,
} from '../../domain/nodes/classEntityNodePresentation';
import { pixiHexColor } from './pixiColor';

export interface PixiClassEntityNodeVisual {
  readonly presentation: ClassEntityNodePresentation;
  readonly fill: number;
  readonly fillAlpha: number;
  readonly stroke: number;
  readonly strokeAlpha: number;
  readonly strokeWidth: number;
  readonly dash: readonly number[];
  readonly cornerRadius: number;
  readonly opacity: number;
  readonly shadow: boolean;
  readonly multiple: boolean;
  readonly text: number;
  readonly subText: number;
  readonly headerFill: number;
  readonly alternateFill: number;
}

/** Class and entity ink as hex, shared by the canvas and the SVG export so the two cannot drift. */
export interface ClassEntityNodeColors {
  readonly fill: string;
  readonly fillAlpha: number;
  readonly stroke: string;
  readonly strokeAlpha: number;
  readonly strokeWidth: number;
  readonly dash: readonly number[];
  readonly cornerRadius: number;
  readonly opacity: number;
  readonly shadow: boolean;
  readonly multiple: boolean;
  readonly hasCustomAppearance: boolean;
  readonly text: string;
  readonly subText: string;
  readonly headerFill: string;
  readonly alternateFill: string;
}

const pick = (value: string, fallback: string) => normalizeHex(value) ?? fallback;

function colorsFor(presentation: ClassEntityNodePresentation, node: SceneNode): ClassEntityNodeColors {
  const colors = resolveContainerVisualStyle(
    presentation.colorKey,
    presentation.colorMode,
    presentation.customColor,
    'slate',
    nodePaletteName(node)
  );
  const baseFill = pick(colors.bg, '#f8fafc');
  const baseStroke = pick(colors.border, '#94a3b8');
  const baseText = pick(colors.text, '#0f172a');
  const baseSubText = pick(colors.subText, '#475569');
  const baseHeaderFill = pick(colors.accentBg, '#e2e8f0');
  const baseAlternateFill = pick(colors.hoverBg, '#f1f5f9');

  const a = node.appearance;
  const strokeSpec = resolveNodeStroke(node);

  const transparentFill = a.fill === 'transparent';
  const customFill = !transparentFill && typeof a.fill === 'string' ? normalizeHex(a.fill) : null;
  const fillAlpha = transparentFill ? 0 : 1;
  const fill = transparentFill ? 'transparent' : customFill ?? baseFill;

  const transparentStroke = a.stroke === 'transparent';
  const customStroke = !transparentStroke && typeof a.stroke === 'string' ? normalizeHex(a.stroke) : null;
  const strokeAlpha = transparentStroke ? 0 : 1;
  const stroke = transparentStroke ? 'transparent' : customStroke ?? baseStroke;

  const text = customFill ? readableTextOn(customFill) : baseText;
  const subText = customFill ? mixHex(text, customFill, 0.35) : baseSubText;
  const alternateFill = customFill ? mixHex(customFill, text, 0.04) : baseAlternateFill;
  const headerFill = transparentFill
    ? 'transparent'
    : customFill
      ? mixHex(customFill, stroke === 'transparent' ? '#64748b' : stroke, 0.14)
      : baseHeaderFill;

  const strokeWidth = typeof a.strokeWidth === 'number' && Number.isFinite(a.strokeWidth) ? strokeSpec.width : 1.5;
  const dash = strokeSpec.dash;
  const cornerRadius = typeof a.cornerRadius === 'number' && Number.isFinite(a.cornerRadius)
    ? Math.min(100, Math.max(0, Math.round(a.cornerRadius)))
    : 12;
  const opacity = typeof a.opacity === 'number' && Number.isFinite(a.opacity)
    ? Math.min(1, Math.max(0, a.opacity))
    : 1;
  const shadow = a.shadow === true;
  const multiple = a.multiple === true;
  const hasCustomAppearance = Boolean(
    transparentFill || customFill || transparentStroke || customStroke
    || typeof a.strokeWidth === 'number' || dash.length > 0
    || typeof a.cornerRadius === 'number' || opacity < 1 || shadow || multiple
  );

  return {
    fill,
    fillAlpha,
    stroke,
    strokeAlpha,
    strokeWidth,
    dash,
    cornerRadius,
    opacity,
    shadow,
    multiple,
    hasCustomAppearance,
    text,
    subText,
    headerFill,
    alternateFill,
  };
}

export function classEntityNodeColors(node: SceneNode): ClassEntityNodeColors | null {
  const presentation = resolveClassEntityNodePresentation(node);
  return presentation ? colorsFor(presentation, node) : null;
}

export function projectClassEntityNodeVisual(node: SceneNode): PixiClassEntityNodeVisual | null {
  const presentation = resolveClassEntityNodePresentation(node);
  if (!presentation) return null;
  const colors = colorsFor(presentation, node);
  return {
    presentation,
    fill: colors.fillAlpha === 0 ? 0xf8fafc : pixiHexColor(colors.fill, 0xf8fafc),
    fillAlpha: colors.fillAlpha,
    stroke: colors.strokeAlpha === 0 ? 0x94a3b8 : pixiHexColor(colors.stroke, 0x94a3b8),
    strokeAlpha: colors.strokeAlpha,
    strokeWidth: colors.strokeWidth,
    dash: colors.dash,
    cornerRadius: colors.cornerRadius,
    opacity: colors.opacity,
    shadow: colors.shadow,
    multiple: colors.multiple,
    text: pixiHexColor(colors.text, 0x0f172a),
    subText: pixiHexColor(colors.subText, 0x475569),
    headerFill: colors.fillAlpha === 0 ? 0xe2e8f0 : pixiHexColor(colors.headerFill, 0xe2e8f0),
    alternateFill: pixiHexColor(colors.alternateFill, 0xf1f5f9),
  };
}
