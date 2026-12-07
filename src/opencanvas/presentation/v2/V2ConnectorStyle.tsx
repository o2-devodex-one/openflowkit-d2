import { useState } from 'react';
import { IconArrowsRightLeft, IconBold, IconItalic, IconUnderline } from '@tabler/icons-react';
import {
  D2_ARROWHEAD_SHAPES,
  D2_FILLABLE_ARROWHEADS,
  D2_STYLE_BOUNDS,
  D2_TEXT_TRANSFORMS,
  type D2ArrowheadShape,
  type D2TextTransform,
} from '../../../dsl/d2/d2Catalog';
import type { SceneConnector, ScenePage } from '../../domain/document/types';
import type { DocumentCommand } from '../../domain/commands/types';
import { resolveConnectorPresentation } from '../../domain/connectors/presentation';
import type { ConnectorMarkerGlyph } from '../../domain/connectors/types';
import {
  buildStyleConnectorCommand,
  type ConnectorMarkerEnd,
  type ConnectorStylePatch,
} from '../../domain/commands/styleConnectors';
import { Button, Icon, NumberField, Segmented } from '../design-system';
import { INK_PRESETS, PALETTE_LABELS } from '../../domain/nodes/nodePalette';
import { ChoiceRow, CustomColorSwatch, FontPicker, PanelRow, StyleButton, SwatchGrid, ToggleRow } from './V2StyleControls';

interface V2ConnectorStyleProps {
  readonly page: ScenePage;
  readonly connectorId: string;
  readonly commit: (command: DocumentCommand) => void;
  /** Sticky defaults for the next connector. */
  readonly onCommitted: (patch: ConnectorStylePatch) => void;
}

type Panel = 'line' | 'ends' | 'label';

const ARROWHEAD_LABELS: Readonly<Record<D2ArrowheadShape, string>> = {
  none: 'None',
  triangle: 'Triangle',
  arrow: 'Arrow',
  diamond: 'Diamond',
  circle: 'Circle',
  box: 'Box',
  cross: 'Cross',
  'cf-one': 'Crow’s foot · One',
  'cf-one-required': 'Crow’s foot · One required',
  'cf-many': 'Crow’s foot · Many',
  'cf-many-required': 'Crow’s foot · Many required',
};

const WIDTH_PRESETS = [1, 2, 3, 4].map((value) => ({
  value, label: <span className="ofk-width-glyph" style={{ height: value }} />, title: `${value}px`,
}));
const DASH_PRESETS = [
  { value: 0, label: '—', title: 'Solid (0)' },
  { value: 2, label: '···', title: 'Dotted (2)' },
  { value: 5, label: '- -', title: 'Dashed (5)' },
];
const CASE_OPTIONS: readonly { value: D2TextTransform; label: string }[] = D2_TEXT_TRANSFORMS.map((value) => ({
  value,
  label: value === 'none' ? 'Normal' : value[0]!.toUpperCase() + value.slice(1),
}));

const INK = [
  { id: '#ffffff', label: 'White', color: '#ffffff', border: '#cbd5e1' },
  { id: '#64748b', label: 'Mid gray', color: '#64748b' },
  ...INK_PRESETS.map(({ key, hex }) => ({ id: hex, label: PALETTE_LABELS[key], color: hex })),
];

function arrowheadShape(
  connector: SceneConnector,
  side: 'start' | 'end',
  glyphs: readonly ConnectorMarkerGlyph[],
): D2ArrowheadShape {
  const raw = side === 'start' ? connector.appearance.markerStart : connector.appearance.markerEnd;
  if (typeof raw === 'string') {
    if (raw === 'dot') return 'circle';
    if ((D2_ARROWHEAD_SHAPES as readonly string[]).includes(raw)) return raw as D2ArrowheadShape;
  }
  if (glyphs.length === 0) return 'none';
  if (glyphs.includes('triangle-filled') || glyphs.includes('triangle-open')) return 'triangle';
  if (glyphs.includes('arrow')) return 'arrow';
  if (glyphs.includes('diamond-filled') || glyphs.includes('diamond-open')) return 'diamond';
  if (glyphs.includes('box-filled') || glyphs.includes('box-open')) return 'box';
  if (glyphs.includes('cross')) return 'cross';
  if (glyphs.includes('crow-foot')) return glyphs.includes('bar') ? 'cf-many-required' : 'cf-many';
  if (glyphs.includes('bar')) return glyphs.includes('circle') ? 'cf-one' : 'cf-one-required';
  if (glyphs.includes('circle') || glyphs.includes('circle-filled')) return 'circle';
  return 'none';
}

function arrowheadFilled(connector: SceneConnector, side: 'start' | 'end', glyphs: readonly ConnectorMarkerGlyph[]): boolean {
  const raw = side === 'start' ? connector.appearance.markerStartFilled : connector.appearance.markerEndFilled;
  if (typeof raw === 'boolean') return raw;
  return glyphs.some((g) => g.endsWith('-filled')) || glyphs.includes('triangle-filled');
}

function strokeDashValue(connector: SceneConnector, dash: readonly number[]): number {
  if (typeof connector.appearance.strokeDash === 'number' && Number.isFinite(connector.appearance.strokeDash)) {
    return Math.round(connector.appearance.strokeDash);
  }
  if (dash.length === 0) return 0;
  return dash[0]! <= 2 ? 2 : 5;
}

export function V2ConnectorStyle({ page, connectorId, commit, onCommitted }: V2ConnectorStyleProps): React.JSX.Element | null {
  const [open, setOpen] = useState<Panel | null>(null);
  const connector = page.connectors.find((candidate) => candidate.id === connectorId);
  if (!connector) return null;
  const presentation = resolveConnectorPresentation(connector);
  const label = presentation.label;
  const currentDash = strokeDashValue(connector, presentation.stroke.dash);
  const startShape = arrowheadShape(connector, 'start', presentation.sourceMarkers);
  const endShape = arrowheadShape(connector, 'end', presentation.targetMarkers);
  const startFilled = arrowheadFilled(connector, 'start', presentation.sourceMarkers);
  const endFilled = arrowheadFilled(connector, 'end', presentation.targetMarkers);
  const startLabel = typeof connector.appearance.markerStartLabel === 'string' ? connector.appearance.markerStartLabel : '';
  const endLabel = typeof connector.appearance.markerEndLabel === 'string' ? connector.appearance.markerEndLabel : '';

  function apply(patch: ConnectorStylePatch): void {
    const command = buildStyleConnectorCommand(page, connectorId, patch);
    if (command) commit(command);
    const { reverse: _reverse, route: _route, ...sticky } = patch;
    if (Object.keys(sticky).length) onCommitted(sticky);
  }
  const toggle = (panel: Panel) => setOpen((current) => (current === panel ? null : panel));
  const close = () => setOpen(null);

  return (
    <>
      <StyleButton label="Line" open={open === 'line'} onToggle={() => toggle('line')} onClose={close}
        preview={<span className="ofk-style-line" style={{
          borderTopColor: presentation.stroke.color,
          borderTopWidth: Math.min(4, Math.max(1, presentation.stroke.width)),
          borderTopStyle: currentDash === 0 ? 'solid' : currentDash <= 2 ? 'dotted' : 'dashed',
        }} />}>
        <PanelRow label="Color">
          <SwatchGrid label="Line colour" options={INK} selected={presentation.stroke.color.toLowerCase()}
            onPick={(id) => apply({ color: id })}
            trailing={<CustomColorSwatch value={presentation.stroke.color} onChange={() => undefined} onCommit={(hex) => apply({ color: hex })} />} />
        </PanelRow>
        <PanelRow label="Width">
          <ChoiceRow label="Width preset" value={Math.round(presentation.stroke.width)} options={WIDTH_PRESETS}
            onChange={(value) => apply({ strokeWidth: Math.round(value) })} />
          <NumberField stepper="stacked" label="Line width" hideLabel value={Math.round(presentation.stroke.width)}
            min={D2_STYLE_BOUNDS.strokeWidth.min} max={D2_STYLE_BOUNDS.strokeWidth.max} step={1} unit="px"
            onChange={() => undefined} onCommit={(value) => apply({ strokeWidth: Math.round(value) })} />
        </PanelRow>
        <PanelRow label="Dash">
          <ChoiceRow label="Dash preset" value={currentDash} options={DASH_PRESETS}
            onChange={(value) => apply({ strokeDash: value })} />
          <NumberField stepper="stacked" label="Stroke dash" hideLabel value={currentDash}
            min={D2_STYLE_BOUNDS.strokeDash.min} max={D2_STYLE_BOUNDS.strokeDash.max} step={1}
            onChange={() => undefined} onCommit={(value) => apply({ strokeDash: Math.round(value) })} />
        </PanelRow>
        <PanelRow label="Opacity">
          <NumberField stepper="stacked" label="Opacity" hideLabel value={Math.round(presentation.stroke.opacity * 100)}
            min={0} max={100} step={10} unit="%"
            onChange={() => undefined} onCommit={(value) => apply({ opacity: value / 100 })} />
        </PanelRow>
        <PanelRow label="Corners">
          <NumberField stepper="stacked" label="Border radius" hideLabel value={presentation.cornerRadius}
            min={D2_STYLE_BOUNDS.borderRadius.min} max={D2_STYLE_BOUNDS.borderRadius.max} step={2} unit="px"
            onChange={() => undefined} onCommit={(value) => apply({ cornerRadius: Math.round(value) })} />
        </PanelRow>
        <PanelRow label="Animated">
          <Segmented<'on' | 'off'> label="Animated" value={presentation.stroke.animated ? 'on' : 'off'}
            onChange={(value) => apply({ animated: value === 'on' })}
            options={[{ value: 'off', label: 'Off' }, { value: 'on', label: 'Animated' }]} />
        </PanelRow>
      </StyleButton>

      <StyleButton label="Ends" open={open === 'ends'} onToggle={() => toggle('ends')} onClose={close}
        preview={<span className="ofk-style-text">{startShape === 'none' ? '—' : '←'}{endShape === 'none' ? '—' : '→'}</span>}>
        <PanelRow label="Source">
          <select className="ofk-d2-select" aria-label="Source arrowhead" value={startShape}
            onChange={(event) => apply({ markerStart: event.currentTarget.value as ConnectorMarkerEnd })}>
            {D2_ARROWHEAD_SHAPES.map((shape) => (
              <option key={shape} value={shape}>{ARROWHEAD_LABELS[shape]}</option>
            ))}
          </select>
        </PanelRow>
        {D2_FILLABLE_ARROWHEADS.has(startShape) ? (
          <PanelRow label="Source fill">
            <Segmented<'filled' | 'open'> label="Source arrowhead filled" value={startFilled ? 'filled' : 'open'}
              onChange={(value) => apply({ markerStartFilled: value === 'filled' })}
              options={[{ value: 'filled', label: 'Filled' }, { value: 'open', label: 'Outline' }]} />
          </PanelRow>
        ) : null}
        {startShape !== 'none' ? (
          <PanelRow label="Source label">
            <input type="text" className="ofk-d2-input" aria-label="Source arrowhead label" placeholder="e.g. 1"
              value={startLabel} onChange={(event) => apply({ markerStartLabel: event.currentTarget.value })} />
          </PanelRow>
        ) : null}

        <PanelRow label="Target">
          <select className="ofk-d2-select" aria-label="Target arrowhead" value={endShape}
            onChange={(event) => apply({ markerEnd: event.currentTarget.value as ConnectorMarkerEnd })}>
            {D2_ARROWHEAD_SHAPES.map((shape) => (
              <option key={shape} value={shape}>{ARROWHEAD_LABELS[shape]}</option>
            ))}
          </select>
        </PanelRow>
        {D2_FILLABLE_ARROWHEADS.has(endShape) ? (
          <PanelRow label="Target fill">
            <Segmented<'filled' | 'open'> label="Target arrowhead filled" value={endFilled ? 'filled' : 'open'}
              onChange={(value) => apply({ markerEndFilled: value === 'filled' })}
              options={[{ value: 'filled', label: 'Filled' }, { value: 'open', label: 'Outline' }]} />
          </PanelRow>
        ) : null}
        {endShape !== 'none' ? (
          <PanelRow label="Target label">
            <input type="text" className="ofk-d2-input" aria-label="Target arrowhead label" placeholder="e.g. *"
              value={endLabel} onChange={(event) => apply({ markerEndLabel: event.currentTarget.value })} />
          </PanelRow>
        ) : null}

        <PanelRow>
          <Button variant="secondary" onClick={() => apply({ reverse: true })}>
            <Icon icon={IconArrowsRightLeft} /> Reverse direction
          </Button>
        </PanelRow>
      </StyleButton>

      <StyleButton label="Label" open={open === 'label'} onToggle={() => toggle('label')} onClose={close}
        preview={<span className="ofk-style-glyph" style={{ textDecorationColor: label.textColor }}>A</span>}>
        <PanelRow label="Color">
          <SwatchGrid label="Label colour" options={INK} selected={label.textColor} onPick={(id) => apply({ labelColor: id })}
            trailing={<CustomColorSwatch value={label.textColor} onChange={() => undefined} onCommit={(hex) => apply({ labelColor: hex })} />} />
        </PanelRow>
        <PanelRow label="Font">
          <FontPicker label="Label font" value={label.fontFamily} onChange={(labelFontFamily) => apply({ labelFontFamily })} />
        </PanelRow>
        <PanelRow label="Size">
          <NumberField stepper="stacked" label="Label size" hideLabel value={label.fontSize}
            min={D2_STYLE_BOUNDS.fontSize.min} max={D2_STYLE_BOUNDS.fontSize.max} step={1} unit="px"
            onChange={() => undefined} onCommit={(value) => apply({ labelFontSize: Math.round(value) })} />
        </PanelRow>
        <PanelRow label="Style">
          <ToggleRow label="Label style" onToggle={(id) => {
            if (id === 'bold') apply({ labelFontWeight: label.fontWeight === 700 ? 400 : 700 });
            else if (id === 'italic') apply({ labelFontStyle: label.fontStyle === 'italic' ? 'normal' : 'italic' });
            else apply({ labelTextDecoration: label.textDecoration === 'underline' ? 'none' : 'underline' });
          }} options={[
            { id: 'bold', label: 'Bold', icon: <Icon icon={IconBold} />, on: label.fontWeight === 700 },
            { id: 'italic', label: 'Italic', icon: <Icon icon={IconItalic} />, on: label.fontStyle === 'italic' },
            { id: 'underline', label: 'Underline', icon: <Icon icon={IconUnderline} />, on: label.textDecoration === 'underline' },
          ]} />
        </PanelRow>
        <PanelRow label="Case">
          <Segmented<D2TextTransform> label="Label case"
            value={typeof connector.appearance.labelTextTransform === 'string'
              ? connector.appearance.labelTextTransform as D2TextTransform
              : 'none'}
            onChange={(value) => apply({ labelTextTransform: value })}
            options={CASE_OPTIONS} />
        </PanelRow>
      </StyleButton>
    </>
  );
}
