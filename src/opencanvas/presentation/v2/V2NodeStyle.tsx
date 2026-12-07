import { useEffect, useState } from 'react';
import { IconBold, IconCube, IconItalic, IconMoodSmile, IconShadow, IconStack2, IconUnderline } from '@tabler/icons-react';

import { loadProviderShapePreview } from '@/services/shapeLibrary/providerCatalog';
import {
  D2_FILL_PATTERNS,
  D2_STYLE_BOUNDS,
  D2_TEXT_TRANSFORMS,
  d2CategoryOfNode,
  d2Supports3d,
  d2SupportsBorderRadius,
  d2SupportsDoubleBorder,
  d2SupportsFillAndStroke,
  d2SupportsMultiple,
  d2SupportsShadow,
  d2SupportsTextStyle,
  parseD2IconUrl,
  nodeD2IconUrl,
  toD2Shape,
  type D2FillPattern,
  type D2TextTransform,
} from '../../../dsl/d2/d2Catalog';
import type { SceneNode, ScenePage } from '../../domain/document/types';
import type { JsonObject } from '../../domain/document/json';
import type { DocumentCommand } from '../../domain/commands/types';
import { buildStyleNodesCommand } from '../../domain/commands/styleNodes';
import type { IconChoice } from '../../domain/nodes/iconNode';
import { hasIcon } from '../../application/dsl/iconCommands';
import { SHAPE_SECTIONS } from './v2ToolCatalog';
import { buildSetShapeCommand } from '../../domain/commands/sceneEdits';
import type { ShapeKind } from '../../domain/nodes/shapeNode';
import { resolveBasicNodePresentation } from '../../domain/nodes/basicNodePresentation';
import { resolveArchitectureNodePresentation } from '../../domain/nodes/architectureNodePresentation';
import { V2IconPicker } from './V2IconPicker';
import { resolveNodeStyle, type NodeStyle } from '../../domain/nodes/nodeStyle';
import { Icon, NumberField, Segmented } from '../design-system';
import { platformKeys } from './v2Shortcuts';
import {
  INK_PRESETS, PALETTE_KEYS, PALETTE_LABELS, paletteFillPatch, paletteKeyForFill, paletteSwatch, type PaletteMode,
} from '../../domain/nodes/nodePalette';
import { ChoiceRow, CustomColorSwatch, FontPicker, PanelRow, StyleButton, SwatchGrid, ToggleRow, useStyleDraft } from './V2StyleControls';
import { V2D2SpecialToolbox } from './V2D2SpecialToolboxes';

type NodeStyleCommon = { readonly [K in keyof NodeStyle]: NodeStyle[K] | null };

/** Per-key common value across the selection; null where they differ. */
function commonNodeStyle(nodes: readonly SceneNode[]): NodeStyleCommon {
  const styles = nodes.map((node) => resolveNodeStyle(node));
  const first = styles[0] ?? EMPTY_STYLE;
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(first) as (keyof NodeStyle)[]) {
    const value = first[key];
    const same = styles.every((style) => Array.isArray(value)
      ? JSON.stringify(style[key]) === JSON.stringify(value) : style[key] === value);
    result[key] = same ? value : null;
  }
  return result as NodeStyleCommon;
}

const EMPTY_STYLE = resolveNodeStyle({
  id: '', kind: 'process', parentId: null, layerId: '', zIndex: 0,
  transform: { translation: { x: 0, y: 0 }, rotationRadians: 0, scale: { x: 1, y: 1 } },
  size: { width: 0, height: 0 }, content: {}, appearance: {}, ports: [], metadata: {}, extensions: {},
});

interface NodeStylePanelsProps {
  readonly page: ScenePage;
  readonly nodeIds: readonly string[];
  readonly commit: (command: DocumentCommand) => void;
  readonly onPreview: (patch: JsonObject | null) => void;
  /** Sticky defaults: every committed patch is reported so new shapes inherit it. */
  readonly onCommitted: (patch: JsonObject) => void;
  readonly onRemoveIcons: () => void;
  readonly onSetIcon: (icon: IconChoice) => void;
}

type Panel = 'special' | 'shape' | 'icon' | 'fill' | 'outline' | 'text';

const CHANGE_SHAPES = SHAPE_SECTIONS.flatMap((section) => section.options)
  .map((option) => ({ ...option, id: option.id.replace('tool:', '') as ShapeKind }));

const FONT_SIZE_PRESETS = [{ value: 12, label: 'XS' }, { value: 14, label: 'S' }, { value: 18, label: 'M' }, { value: 24, label: 'L' }];
const WIDTH_PRESETS = [0, 1, 2, 4].map((value) => ({
  value,
  label: value === 0 ? '0' : <span className="ofk-width-glyph" style={{ height: value }} />,
  title: value === 0 ? 'No outline (0)' : `${value}px`,
}));
const DASH_PRESETS = [
  { value: 0, label: '—', title: 'Solid (0)' },
  { value: 2, label: '···', title: 'Dotted (2)' },
  { value: 5, label: '- -', title: 'Dashed (5)' },
];
const PATTERN_OPTIONS: readonly { value: D2FillPattern; label: string }[] = D2_FILL_PATTERNS.map((value) => ({
  value,
  label: value === 'none' ? 'None' : value[0]!.toUpperCase() + value.slice(1),
}));
const CASE_OPTIONS: readonly { value: D2TextTransform; label: string }[] = D2_TEXT_TRANSFORMS.map((value) => ({
  value,
  label: value === 'none' ? 'Normal' : value[0]!.toUpperCase() + value.slice(1),
}));

function inkOptions(): { id: string; label: string; color: string }[] {
  return INK_PRESETS.map(({ key, hex }) => ({ id: hex, label: PALETTE_LABELS[key], color: hex }));
}

export function V2NodeStylePanels({ page, nodeIds, commit, onPreview, onCommitted, onRemoveIcons, onSetIcon }: NodeStylePanelsProps): React.JSX.Element | null {
  const [open, setOpen] = useState<Panel | null>(null);
  const nodes = page.nodes.filter((node) => nodeIds.includes(node.id));
  const { draft, preview, apply, clear } = useStyleDraft<JsonObject>(onPreview, (patch) => {
    const command = buildStyleNodesCommand(page, nodeIds, patch);
    if (command) commit(command);
    onCommitted(patch);
  });
  const common = commonNodeStyle(nodes);
  const [mode, setMode] = useState<PaletteMode>(() => paletteKeyForFill(common.fill)?.mode ?? 'pastel');
  if (!nodes.length) return null;

  const view = (key: keyof NodeStyle) => (draft && key in draft ? draft[key] : common[key]);
  const categories = nodes.map(d2CategoryOfNode);
  const d2Shapes = nodes.map((node) => toD2Shape(resolveBasicNodePresentation(node)?.shape));

  const singleNode = nodes.length === 1 ? nodes[0]! : null;
  const singleCategory = singleNode ? categories[0]! : null;

  const canChangeShape = categories.every((cat) => cat === 'standard-shape');
  const commonD2Shape = d2Shapes.every((s) => s === d2Shapes[0]) ? d2Shapes[0]! : undefined;
  const selectedShapeOption = commonD2Shape
    ? CHANGE_SHAPES.find((option) => toD2Shape(option.id) === commonD2Shape)
    : undefined;

  const canPickIcon = categories.every((cat) => cat === 'standard-shape' || cat === 'container');
  const currentArchIcon = singleNode ? resolveArchitectureNodePresentation(singleNode)?.icon : undefined;
  const parsedUrlIcon = singleNode ? parseD2IconUrl(nodeD2IconUrl(singleNode) ?? '') : null;
  const selectedIcon = currentArchIcon?.kind === 'provider'
    ? currentArchIcon
    : parsedUrlIcon
      ? { packId: parsedUrlIcon.provider, shapeId: parsedUrlIcon.shapeId }
      : null;

  const supportsFillAndStroke = categories.every(d2SupportsFillAndStroke);
  const supportsBorderRadius = categories.every((cat, i) => d2SupportsBorderRadius(cat, d2Shapes[i]));
  const supportsShadow = categories.every(d2SupportsShadow);
  const supports3d = categories.every((cat, i) => cat === 'standard-shape' && d2Supports3d(d2Shapes[i]!));
  const supportsMultiple = categories.every(d2SupportsMultiple);
  const supportsDoubleBorder = categories.every((cat, i) => d2SupportsDoubleBorder(cat, d2Shapes[i]));
  const supportsTextStyle = categories.every(d2SupportsTextStyle);

  const toggle = (panel: Panel) => { clear(); setOpen((current) => (current === panel ? null : panel)); };
  const close = () => { clear(); setOpen(null); };

  const opacity = view('opacity') as number | null;
  const fill = view('fill') as string | null;
  const stroke = view('stroke') as string | null;
  const strokeDash = view('strokeDash') as number | null;
  const textColor = view('textColor') as string | null;
  const paletteHit = paletteKeyForFill(fill);
  const fillOptions = [
    { id: 'transparent', label: 'No fill', color: 'transparent' },
    ...PALETTE_KEYS.map((key) => {
      const swatch = paletteSwatch(key, mode);
      return { id: key, label: PALETTE_LABELS[key], color: swatch.fill, border: swatch.stroke };
    }),
  ];
  const fontWeight = view('fontWeight') as number | null;
  const fontStyle = view('fontStyle') as string | null;
  const decoration = view('textDecoration') as string | null;
  const textColorIsAuto = nodes.every((node) => node.appearance.textColor === undefined || node.appearance.textColor === 'auto');

  const commitShape = (next: ShapeKind) => {
    const command = buildSetShapeCommand(page, nodeIds, next);
    if (command) commit(command);
    close();
  };

  const applyDash = (value: number) => {
    const clamped = Math.max(D2_STYLE_BOUNDS.strokeDash.min, Math.min(D2_STYLE_BOUNDS.strokeDash.max, Math.round(value)));
    apply({ strokeDash: clamped, strokeStyle: clamped === 0 ? 'solid' : clamped <= 2 ? 'dotted' : 'dashed' });
  };

  return (
    <>
      {singleNode && singleCategory ? (
        <V2D2SpecialToolbox
          category={singleCategory}
          page={page}
          node={singleNode}
          open={open === 'special'}
          onToggle={() => toggle('special')}
          onClose={close}
          commit={commit}
        />
      ) : null}

      {canChangeShape ? (
        <StyleButton label="Shape" open={open === 'shape'} onToggle={() => toggle('shape')} onClose={close}
          preview={<Icon icon={(selectedShapeOption ?? CHANGE_SHAPES[0]!).icon} />}>
          <ChoiceRow<ShapeKind> label="D2 Shape" value={selectedShapeOption?.id ?? null} onChange={commitShape} layout="grid"
            options={CHANGE_SHAPES.map((option) => ({ value: option.id, title: option.label, label: <Icon icon={option.icon} /> }))} />
        </StyleButton>
      ) : null}

      {canPickIcon ? (
        <StyleButton label="Icon" open={open === 'icon'} onToggle={() => toggle('icon')} onClose={close} panelClassName="ofk-style-panel--icons"
          preview={selectedIcon ? <IconSwatch packId={selectedIcon.packId} shapeId={selectedIcon.shapeId} /> : <Icon icon={IconMoodSmile} />}>
          <V2IconPicker selected={selectedIcon} onClose={close}
            {...(nodes.some((n) => hasIcon(n) || Boolean(nodeD2IconUrl(n))) ? { onRemove: () => { onRemoveIcons(); close(); } } : {})}
            onPick={(icon) => { onSetIcon(icon); close(); }} />
        </StyleButton>
      ) : null}

      {supportsFillAndStroke ? (
        <StyleButton label="Fill" open={open === 'fill'} onToggle={() => toggle('fill')} onClose={close}
          preview={<span className="ofk-style-swatch" data-mixed={fill === null || undefined} data-transparent={fill === 'transparent' || undefined}
            style={fill && fill !== 'transparent' ? { background: fill, borderColor: stroke ?? fill } : undefined} />}>
          <PanelRow label="Style">
            <Segmented<PaletteMode> label="Palette mode" value={mode} onChange={setMode}
              options={[{ value: 'pastel', label: 'Pastel' }, { value: 'solid', label: 'Solid' }]} />
          </PanelRow>
          <PanelRow label="Color">
            <SwatchGrid label="Fill colour" options={fillOptions}
              selected={fill === 'transparent' ? 'transparent' : paletteHit?.mode === mode ? paletteHit.key : null}
              onPick={(id) => apply(paletteFillPatch(id as Parameters<typeof paletteFillPatch>[0], mode))}
              trailing={<CustomColorSwatch value={fill} onChange={(hex) => preview({ fill: hex })} onCommit={(hex) => apply({ fill: hex })} />} />
          </PanelRow>
          <PanelRow label="Pattern">
            <Segmented<D2FillPattern | ''> label="Fill pattern"
              value={(view('fillPattern') as D2FillPattern | null) ?? ''}
              onChange={(value) => { if (value) apply({ fillPattern: value }); }}
              options={PATTERN_OPTIONS} />
          </PanelRow>
          {supportsBorderRadius ? (
            <PanelRow label="Corners">
              <NumberField stepper="stacked" label="Border radius" hideLabel value={view('cornerRadius') as number | null}
                min={D2_STYLE_BOUNDS.borderRadius.min} max={D2_STYLE_BOUNDS.borderRadius.max} step={1} unit="px"
                onChange={(value) => preview({ cornerRadius: value })} onCommit={(value) => apply({ cornerRadius: value })} />
            </PanelRow>
          ) : null}
          <PanelRow label="Opacity">
            <NumberField stepper="stacked" label="Opacity" hideLabel value={opacity === null ? null : Math.round(opacity * 100)}
              min={0} max={100} step={10} unit="%"
              onChange={(value) => preview({ opacity: value / 100 })} onCommit={(value) => apply({ opacity: value / 100 })} />
          </PanelRow>
          {supportsShadow || supports3d || supportsMultiple ? (
            <PanelRow label="Effects">
              <ToggleRow label="Effects"
                onToggle={(id) => {
                  if (id === 'shadow') apply({ shadow: view('shadow') !== true });
                  else if (id === 'is3d') apply({ is3d: view('is3d') !== true });
                  else apply({ multiple: view('multiple') !== true });
                }}
                options={[
                  ...(supportsShadow ? [{ id: 'shadow', label: 'Shadow', icon: <Icon icon={IconShadow} />, on: view('shadow') === true }] : []),
                  ...(supports3d ? [{ id: 'is3d', label: '3D', icon: <Icon icon={IconCube} />, on: view('is3d') === true }] : []),
                  ...(supportsMultiple ? [{ id: 'multiple', label: 'Multiple', icon: <Icon icon={IconStack2} />, on: view('multiple') === true }] : []),
                ]} />
            </PanelRow>
          ) : null}
        </StyleButton>
      ) : (
        <StyleButton label="Style" open={open === 'fill'} onToggle={() => toggle('fill')} onClose={close}
          preview={<span className="ofk-style-text">{opacity === null ? '—' : `${Math.round(opacity * 100)}%`}</span>}>
          <PanelRow label="Opacity">
            <NumberField stepper="stacked" label="Opacity" hideLabel value={opacity === null ? null : Math.round(opacity * 100)}
              min={0} max={100} step={10} unit="%"
              onChange={(value) => preview({ opacity: value / 100 })} onCommit={(value) => apply({ opacity: value / 100 })} />
          </PanelRow>
          {supportsBorderRadius ? (
            <PanelRow label="Corners">
              <NumberField stepper="stacked" label="Border radius" hideLabel value={view('cornerRadius') as number | null}
                min={D2_STYLE_BOUNDS.borderRadius.min} max={D2_STYLE_BOUNDS.borderRadius.max} step={1} unit="px"
                onChange={(value) => preview({ cornerRadius: value })} onCommit={(value) => apply({ cornerRadius: value })} />
            </PanelRow>
          ) : null}
          {supportsShadow ? (
            <PanelRow label="Shadow">
              <Segmented<'on' | 'off' | ''> label="Shadow" value={view('shadow') === null ? '' : view('shadow') === true ? 'on' : 'off'}
                onChange={(value) => apply({ shadow: value === 'on' })}
                options={[{ value: 'off', label: 'None' }, { value: 'on', label: 'Soft' }]} />
            </PanelRow>
          ) : null}
        </StyleButton>
      )}

      {supportsFillAndStroke ? (
        <StyleButton label="Outline" open={open === 'outline'} onToggle={() => toggle('outline')} onClose={close}
          preview={<span className="ofk-style-swatch ofk-style-swatch--ring" data-mixed={stroke === null || undefined}
            data-transparent={(stroke === 'transparent' || view('strokeWidth') === 0) || undefined}
            style={stroke && stroke !== 'transparent' ? { borderColor: stroke } : undefined} />}>
          <PanelRow label="Color">
            <SwatchGrid label="Outline colour"
              options={[{ id: 'transparent', label: 'No outline', color: 'transparent' },
                { id: '#ffffff', label: 'White', color: '#ffffff', border: '#cbd5e1' }, ...inkOptions()]}
              selected={stroke} onPick={(id) => apply({ stroke: id })}
              trailing={<CustomColorSwatch value={stroke} onChange={(hex) => preview({ stroke: hex })} onCommit={(hex) => apply({ stroke: hex })} />} />
          </PanelRow>
          <PanelRow label="Width">
            <ChoiceRow label="Width preset" value={view('strokeWidth') as number | null} options={WIDTH_PRESETS}
              onChange={(value) => apply({ strokeWidth: Math.round(value) })} />
            <NumberField stepper="stacked" label="Outline width" hideLabel value={view('strokeWidth') as number | null}
              min={D2_STYLE_BOUNDS.strokeWidth.min} max={D2_STYLE_BOUNDS.strokeWidth.max} step={1} unit="px"
              onChange={(value) => preview({ strokeWidth: Math.round(value) })} onCommit={(value) => apply({ strokeWidth: Math.round(value) })} />
          </PanelRow>
          <PanelRow label="Dash">
            <ChoiceRow label="Dash preset" value={strokeDash} options={DASH_PRESETS} onChange={applyDash} />
            <NumberField stepper="stacked" label="Stroke dash" hideLabel value={strokeDash}
              min={D2_STYLE_BOUNDS.strokeDash.min} max={D2_STYLE_BOUNDS.strokeDash.max} step={1}
              onChange={(value) => preview({ strokeDash: Math.round(value) })} onCommit={applyDash} />
          </PanelRow>
          {supportsDoubleBorder ? (
            <PanelRow label="Border">
              <Segmented<'on' | 'off' | ''> label="Double border"
                value={view('doubleBorder') === null ? '' : view('doubleBorder') === true ? 'on' : 'off'}
                onChange={(value) => apply({ doubleBorder: value === 'on' })}
                options={[{ value: 'off', label: 'Single' }, { value: 'on', label: 'Double' }]} />
            </PanelRow>
          ) : null}
        </StyleButton>
      ) : null}

      {supportsTextStyle ? (
        <StyleButton label="Text" open={open === 'text'} onToggle={() => toggle('text')} onClose={close} panelClassName="ofk-style-panel--wide"
          preview={<span className="ofk-style-glyph" style={{ textDecorationColor: textColor ?? undefined }}>A</span>}>
          <PanelRow label="Color">
            <SwatchGrid label="Text colour" options={[{ id: 'auto', label: 'Auto', color: 'currentColor' },
              { id: '#ffffff', label: 'White', color: '#ffffff', border: '#cbd5e1' },
              { id: '#64748b', label: 'Mid gray', color: '#64748b' }, ...inkOptions()]}
              selected={textColorIsAuto ? 'auto' : textColor} onPick={(id) => apply({ textColor: id })}
              trailing={<CustomColorSwatch value={textColor} onChange={(hex) => preview({ textColor: hex })} onCommit={(hex) => apply({ textColor: hex })} />} />
          </PanelRow>
          <PanelRow label="Font">
            <FontPicker value={view('fontFamily') as NodeStyle['fontFamily'] | null}
              onChange={(fontFamily) => apply({ fontFamily })} />
          </PanelRow>
          <PanelRow label="Size">
            <ChoiceRow label="Size preset" value={view('fontSize') as number | null} options={FONT_SIZE_PRESETS}
              onChange={(value) => apply({ fontSize: value })} />
            <NumberField stepper="stacked" label="Font size" hideLabel value={view('fontSize') as number | null}
              min={D2_STYLE_BOUNDS.fontSize.min} max={D2_STYLE_BOUNDS.fontSize.max} step={1} unit="px"
              onChange={(value) => preview({ fontSize: Math.round(value) })} onCommit={(value) => apply({ fontSize: Math.round(value) })} />
          </PanelRow>
          <PanelRow label="Style">
            <ToggleRow label="Text style" onToggle={(id) => {
              if (id === 'bold') apply({ fontWeight: fontWeight === 700 ? 400 : 700 });
              else if (id === 'italic') apply({ fontStyle: fontStyle === 'italic' ? 'normal' : 'italic' });
              else apply({ textDecoration: decoration === 'underline' ? 'none' : 'underline' });
            }} options={[
              { id: 'bold', label: 'Bold', icon: <Icon icon={IconBold} />, on: fontWeight === 700, shortcut: platformKeys('⌘B') },
              { id: 'italic', label: 'Italic', icon: <Icon icon={IconItalic} />, on: fontStyle === 'italic', shortcut: platformKeys('⌘I') },
              { id: 'underline', label: 'Underline', icon: <Icon icon={IconUnderline} />, on: decoration === 'underline', shortcut: platformKeys('⌘U') },
            ]} />
          </PanelRow>
          <PanelRow label="Case">
            <Segmented<D2TextTransform | ''> label="Text transform"
              value={(view('textTransform') as D2TextTransform | null) ?? ''}
              onChange={(value) => { if (value) apply({ textTransform: value }); }}
              options={CASE_OPTIONS} />
          </PanelRow>
        </StyleButton>
      ) : null}
    </>
  );
}

function IconSwatch({ packId, shapeId }: { readonly packId: string; readonly shapeId: string }): React.JSX.Element {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void loadProviderShapePreview(packId, shapeId).then((preview) => { if (alive) setUrl(preview?.previewUrl ?? null); });
    return () => { alive = false; };
  }, [packId, shapeId]);
  return url ? <img className="ofk-style-icon-swatch" src={url} alt="" /> : <Icon icon={IconMoodSmile} />;
}
