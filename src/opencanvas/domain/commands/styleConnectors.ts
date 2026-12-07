import type { SetConnectorCommand } from './types';
import type { ConnectorRouteKind, ScenePage } from '../document/types';
import type { JsonObject, JsonValue } from '../document/json';
import { areStructurallyEqual } from './equality';

export type ConnectorMarkerEnd =
  | 'none'
  | 'triangle'
  | 'arrow'
  | 'dot'
  | 'circle'
  | 'box'
  | 'cross'
  | 'diamond'
  | 'cf-one'
  | 'cf-one-required'
  | 'cf-many'
  | 'cf-many-required';
export type ConnectorDashStyle = 'solid' | 'dashed' | 'dotted';

export interface ConnectorStylePatch {
  readonly color?: string;
  readonly strokeWidth?: number;
  readonly strokeDash?: number;
  readonly opacity?: number;
  readonly dash?: ConnectorDashStyle;
  readonly cornerRadius?: number;
  readonly animated?: boolean;
  readonly markerStart?: ConnectorMarkerEnd;
  readonly markerEnd?: ConnectorMarkerEnd;
  readonly markerStartFilled?: boolean;
  readonly markerEndFilled?: boolean;
  readonly markerStartLabel?: string;
  readonly markerEndLabel?: string;
  /** Path shape; switching away from polyline drops manual bends. */
  readonly route?: ConnectorRouteKind;
  /** Swap source and target; markers stay on their ends, so the arrow flips. */
  readonly reverse?: boolean;
  /** Label typography and plate (connectors/labelStyle.ts). */
  readonly labelColor?: string;
  readonly labelBackground?: string;
  readonly labelFontSize?: number;
  readonly labelFontFamily?: string;
  readonly labelFontWeight?: number;
  readonly labelFontStyle?: string;
  readonly labelTextDecoration?: string;
  readonly labelTextTransform?: string;
}

const LABEL_KEYS = [
  'labelColor', 'labelBackground', 'labelFontSize', 'labelFontFamily', 'labelFontWeight',
  'labelFontStyle', 'labelTextDecoration', 'labelTextTransform',
] as const;

/** Appearance keys a style patch writes, over an existing appearance. */
export function connectorAppearanceWithPatch(base: JsonObject, patch: ConnectorStylePatch): JsonObject {
  const appearance: Record<string, JsonValue> = { ...base };
  if (patch.color !== undefined) appearance.stroke = patch.color;
  if (patch.strokeWidth !== undefined) appearance.strokeWidth = patch.strokeWidth;
  if (patch.strokeDash !== undefined) {
    appearance.strokeDash = patch.strokeDash;
    if (patch.strokeDash === 0) {
      delete appearance.dashPattern;
      delete appearance.strokeDasharray;
    } else {
      appearance.dashPattern = patch.strokeDash <= 2 ? 'dotted' : 'dashed';
    }
  }
  if (patch.opacity !== undefined) appearance.opacity = patch.opacity;
  if (patch.cornerRadius !== undefined) appearance.cornerRadius = patch.cornerRadius;
  if (patch.animated !== undefined) appearance.animated = patch.animated;
  if (patch.dash !== undefined) {
    if (patch.dash === 'solid') {
      delete appearance.dashPattern;
      delete appearance.strokeDasharray;
      appearance.strokeDash = 0;
    } else {
      appearance.dashPattern = patch.dash;
      appearance.strokeDash = patch.dash === 'dotted' ? 2 : 5;
      delete appearance.strokeDasharray;
    }
  }
  if (patch.markerStart !== undefined) appearance.markerStart = patch.markerStart;
  if (patch.markerEnd !== undefined) appearance.markerEnd = patch.markerEnd;
  if (patch.markerStartFilled !== undefined) appearance.markerStartFilled = patch.markerStartFilled;
  if (patch.markerEndFilled !== undefined) appearance.markerEndFilled = patch.markerEndFilled;
  if (patch.markerStartLabel !== undefined) appearance.markerStartLabel = patch.markerStartLabel;
  if (patch.markerEndLabel !== undefined) appearance.markerEndLabel = patch.markerEndLabel;
  for (const key of LABEL_KEYS) {
    const value = patch[key];
    if (value !== undefined) appearance[key] = value;
  }
  return appearance;
}

// One appearance patch over a single connector as one set-connector; no-op
// patches commit nothing. Shared by the v2 connector style bar.
export function buildStyleConnectorCommand(
  page: ScenePage,
  connectorId: string,
  patch: ConnectorStylePatch
): SetConnectorCommand | null {
  const before = page.connectors.find((connector) => connector.id === connectorId);
  if (!before) throw new RangeError(`Connector "${connectorId}" was not found.`);
  const appearance = connectorAppearanceWithPatch(before.appearance, patch);
  let after = patch.route !== undefined && patch.route !== before.route.kind
    ? {
        ...before, appearance, route: { kind: patch.route, ownership: 'automatic' as const },
        // A polyline keeps the bends it already has; every other kind routes itself.
        waypoints: patch.route === 'polyline' ? before.waypoints : [],
      }
    : { ...before, appearance };
  if (patch.reverse) {
    after = {
      ...after, source: after.target, target: after.source,
      waypoints: [...after.waypoints].reverse(),
      labels: after.labels.map((label) => ({ ...label, pathRatio: 1 - label.pathRatio })),
    };
  }
  if (areStructurallyEqual(after, before)) return null;
  return {
    kind: 'set-connector',
    id: `style-connector:${connectorId}`,
    label: 'Style connector',
    pageId: page.id,
    before,
    after,
  };
}
