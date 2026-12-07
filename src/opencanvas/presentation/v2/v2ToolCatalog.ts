import {
  IconArrowLeft,
  IconArrowRight,
  IconArrowsHorizontal,
  IconBox,
  IconCode,
  IconHandStop,
  IconLayoutGrid,
  IconListDetails,
  IconMarkdown,
  IconMathFunction,
  IconMinus,
  IconPhoto,
  IconPointer,
  IconSchema,
  IconTable,
  IconTypography,
} from '@tabler/icons-react';
import type { D2ConnectionOp, D2TextKind } from '../../../dsl/d2/d2Catalog';
import type { ConnectorRouteKind } from '../../domain/document/types';
import type { LibraryShape, ShapeKind } from '../../domain/nodes/shapeNode';
import type { IconComponent } from '../design-system/Icon';
import { pathIcon, shapeIcon } from './shapeIcon';

// The rail's data: every tool, shape, connector, and D2 object maps directly to valid D2 syntax.

export type V2Tool =
  | 'select'
  | 'hand'
  | 'rectangle'
  | 'ellipse'
  /** A rectangle drawn 1:1 -> D2 `shape: square`. */
  | 'square'
  | 'shape'
  | 'connector'
  | 'text';

export type V2ConnectorTool = 'forward' | 'bidirectional' | 'line' | 'backward';

export interface V2ToolConfig {
  /** Last shape picked in the shapes flyout; the `shape` tool draws it. */
  readonly shape: ShapeKind;
  /** Last connector picked in the connector flyout; the `connector` tool draws it. */
  readonly connector: V2ConnectorTool;
}

export const DEFAULT_TOOL_CONFIG: V2ToolConfig = { shape: 'diamond', connector: 'forward' };

export type TablerIcon = IconComponent;

export interface ToolOption<T extends string> {
  readonly id: T;
  readonly label: string;
  readonly icon: TablerIcon;
  readonly shortcut?: string;
}

export interface ToolSection<T extends string> {
  readonly title: string;
  readonly options: readonly ToolOption<T>[];
}

/**
 * The 15 non-basic D2 shapes (alongside Square, Rectangle, and Oval = all 18 official D2 shapes).
 */
const PICKER_SHAPES: readonly (readonly [LibraryShape, string])[] = [
  ['circle', 'Circle'],
  ['diamond', 'Diamond'],
  ['parallelogram', 'Parallelogram'],
  ['hexagon', 'Hexagon'],
  ['cylinder', 'Cylinder'],
  ['queue', 'Queue'],
  ['package', 'Package'],
  ['step', 'Step'],
  ['callout', 'Callout'],
  ['stored_data', 'Stored data'],
  ['person', 'Person'],
  ['c4-person', 'C4 Person'],
  ['page', 'Page'],
  ['document', 'Document'],
  ['cloud', 'Cloud'],
];

export const SHAPE_OPTIONS: readonly ToolOption<ShapeKind>[] = PICKER_SHAPES.map(([id, label]) => ({
  id,
  label,
  icon: shapeIcon(id),
}));

export const CONNECTOR_OPTIONS: readonly ToolOption<V2ConnectorTool>[] = [
  { id: 'forward', label: 'Arrow (->)', icon: IconArrowRight },
  { id: 'bidirectional', label: 'Bidirectional (<->)', icon: IconArrowsHorizontal },
  { id: 'line', label: 'Line (--)', icon: IconMinus },
  { id: 'backward', label: 'Reverse (<-)', icon: IconArrowLeft },
];

export const CONNECTOR_D2_SPEC: Readonly<
  Record<V2ConnectorTool, { readonly op: D2ConnectionOp; readonly markerStart: string; readonly markerEnd: string }>
> = {
  forward: { op: '->', markerStart: 'none', markerEnd: 'triangle' },
  bidirectional: { op: '<->', markerStart: 'triangle', markerEnd: 'triangle' },
  line: { op: '--', markerStart: 'none', markerEnd: 'none' },
  backward: { op: '<-', markerStart: 'triangle', markerEnd: 'none' },
};

export const CONNECTOR_ROUTE: Readonly<Record<V2ConnectorTool, ConnectorRouteKind>> = {
  forward: 'orthogonal',
  bidirectional: 'orthogonal',
  line: 'orthogonal',
  backward: 'orthogonal',
};

/** Pointer flyout: Select and Hand. */
export const POINTER_OPTIONS: readonly ToolOption<V2Tool>[] = [
  { id: 'select', label: 'Select', icon: IconPointer, shortcut: 'V' },
  { id: 'hand', label: 'Hand', icon: IconHandStop, shortcut: 'H' },
];

/** A 1:1 box in the outline stroke of its siblings. */
const SquareIcon = pathIcon('M4.75 4.75h14.5v14.5H4.75z');

type V2ShapePick = ShapeKind | 'tool:square' | 'tool:rectangle' | 'tool:ellipse';
export const SHAPE_SECTIONS: readonly ToolSection<V2ShapePick>[] = [
  {
    title: 'Basic',
    options: [
      { id: 'tool:square', label: 'Square', icon: SquareIcon },
      { id: 'tool:rectangle', label: 'Rectangle', icon: shapeIcon('rectangle'), shortcut: 'R' },
      { id: 'tool:ellipse', label: 'Oval', icon: shapeIcon('ellipse'), shortcut: 'O' },
    ],
  },
  { title: 'D2 shapes', options: SHAPE_OPTIONS },
];

export const TEXT_CODE_OPTIONS: readonly ToolOption<D2TextKind>[] = [
  { id: 'text', label: 'Plain text', icon: IconTypography, shortcut: 'T' },
  { id: 'markdown', label: 'Markdown', icon: IconMarkdown },
  { id: 'code', label: 'Code block', icon: IconCode },
  { id: 'latex', label: 'LaTeX', icon: IconMathFunction },
];

export type V2MoreItem =
  | 'd2:sql_table'
  | 'd2:class'
  | 'd2:sequence'
  | 'd2:grid'
  | 'd2:container'
  | 'd2:image'
  | `text:${D2TextKind}`;

export const INSERT_SECTIONS: readonly ToolSection<V2MoreItem>[] = [
  {
    title: 'D2 Objects',
    options: [
      { id: 'd2:sql_table', label: 'SQL Table', icon: IconTable },
      { id: 'd2:class', label: 'UML Class', icon: IconListDetails },
      { id: 'd2:sequence', label: 'Sequence Diagram', icon: IconSchema },
      { id: 'd2:grid', label: 'Grid Diagram', icon: IconLayoutGrid },
      { id: 'd2:container', label: 'Container', icon: IconBox },
    ],
  },
  {
    title: 'Icons & Images',
    options: [
      { id: 'd2:image', label: 'Image (URL)', icon: IconPhoto },
    ],
  },
  {
    title: 'Text & Code',
    options: TEXT_CODE_OPTIONS.map((option) => ({ ...option, id: `text:${option.id}` as const })),
  },
];
