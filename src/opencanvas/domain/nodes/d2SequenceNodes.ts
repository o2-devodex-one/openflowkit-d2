import { areStructurallyEqual } from '../commands/equality';
import type {
  BatchDocumentCommand as BatchCommand,
  DocumentCommand,
  InsertConnectorCommand,
  InsertNodeCommand,
  SetPageCommand,
} from '../commands/types';
import type { SceneConnector, SceneNode, ScenePage } from '../document/types';
import type { Point2d } from '../geometry/types';
import { nextNodeZIndex } from './shapeNode';

export interface D2SequenceActorSpec {
  readonly id?: string;
  readonly label: string;
  readonly shape: 'rectangle' | 'person' | 'cylinder' | 'queue';
}

export interface D2SequenceMessageSpec {
  readonly fromIndex: number;
  readonly toIndex: number;
  readonly label: string;
  readonly dashed: boolean;
}

export interface D2SequenceNoteSpec {
  readonly actorIndex: number;
  readonly text: string;
  readonly order: number;
}

export interface D2SequenceSpec {
  readonly title: string;
  readonly actors: readonly D2SequenceActorSpec[];
  readonly messages: readonly D2SequenceMessageSpec[];
  readonly notes: readonly D2SequenceNoteSpec[];
}

/** Create a Sequence Diagram container + starter actors & message connectors. */
export function createD2SequenceDiagramCommands(
  page: ScenePage,
  options: { readonly at: Point2d; readonly mintId: (prefix: string) => string; readonly label?: string },
): { readonly containerId: string; readonly command: BatchCommand } {
  const containerId = options.mintId('node');
  const spec: D2SequenceSpec = {
    title: options.label ?? 'Sequence Diagram',
    actors: [
      { label: 'Client', shape: 'person' },
      { label: 'API', shape: 'rectangle' },
      { label: 'Database', shape: 'cylinder' },
    ],
    messages: [
      { fromIndex: 0, toIndex: 1, label: 'Request', dashed: false },
      { fromIndex: 1, toIndex: 2, label: 'Query', dashed: false },
      { fromIndex: 2, toIndex: 1, label: 'Rows', dashed: true },
      { fromIndex: 1, toIndex: 0, label: 'Response', dashed: true },
    ],
    notes: [],
  };
  const built = buildSequenceSubgraph(page, containerId, options.at, nextNodeZIndex(page), spec, options.mintId);
  const commands: DocumentCommand[] = [
    ...built.nodes.map((node, idx): InsertNodeCommand => ({
      kind: 'insert-node',
      id: `seq-node:${node.id}`,
      label: 'Add sequence diagram',
      pageId: page.id,
      index: page.nodes.length + idx,
      node,
    })),
    ...built.connectors.map((connector): InsertConnectorCommand => ({
      kind: 'insert-connector',
      id: `seq-conn:${connector.id}`,
      label: 'Add sequence diagram',
      pageId: page.id,
      index: page.connectors.length,
      connector,
    })),
  ];
  return {
    containerId,
    command: { kind: 'batch', id: `create-seq:${containerId}`, label: 'Add sequence diagram', commands },
  };
}

export function readD2SequenceSpec(page: ScenePage, containerId: string): D2SequenceSpec | null {
  const container = page.nodes.find((n) => n.id === containerId);
  if (!container || container.content.d2Kind !== 'sequence_diagram') return null;
  const participants = page.nodes
    .filter((n) => n.parentId === containerId && n.kind === 'sequence_participant')
    .sort((a, b) => a.transform.translation.x - b.transform.translation.x);
  const indexById = new Map(participants.map((p, idx) => [p.id, idx]));
  const actors: D2SequenceActorSpec[] = participants.map((p) => ({
    id: p.id,
    label: typeof p.content.label === 'string' ? p.content.label : p.id,
    shape: p.content.seqParticipantKind === 'actor'
      ? 'person'
      : p.content.seqStereotype === 'db'
        ? 'cylinder'
        : p.content.seqStereotype === 'queue' ? 'queue' : 'rectangle',
  }));
  const messages: D2SequenceMessageSpec[] = page.connectors
    .filter((c) => c.source.nodeId && c.target.nodeId && indexById.has(c.source.nodeId) && indexById.has(c.target.nodeId))
    .sort((a, b) => (Number(a.semantics.seqMessageOrder ?? 0)) - (Number(b.semantics.seqMessageOrder ?? 0)))
    .map((c) => ({
      fromIndex: indexById.get(c.source.nodeId!)!,
      toIndex: indexById.get(c.target.nodeId!)!,
      label: c.labels[0]?.text ?? '',
      dashed: c.semantics.seqMessageKind === 'return' || c.appearance.dashPattern === 'dashed',
    }));
  const notes: D2SequenceNoteSpec[] = page.nodes
    .filter((n) => n.parentId === containerId && n.kind === 'sequence_note')
    .map((n, idx) => {
      const targetId = Array.isArray(n.content.seqNoteTargets) ? String(n.content.seqNoteTargets[0] ?? '') : String(n.content.seqNoteTarget ?? '');
      return {
        actorIndex: Math.max(0, indexById.get(targetId) ?? 0),
        text: typeof n.content.label === 'string' ? n.content.label : 'Note',
        order: typeof n.content.seqMessageOrder === 'number' ? n.content.seqMessageOrder : messages.length + idx + 1,
      };
    });
  return {
    title: typeof container.content.label === 'string' ? container.content.label : 'Sequence Diagram',
    actors,
    messages,
    notes,
  };
}

export function buildUpdateD2SequenceCommand(
  page: ScenePage,
  containerId: string,
  spec: D2SequenceSpec,
  mintId: (prefix: string) => string,
): SetPageCommand | null {
  const container = page.nodes.find((n) => n.id === containerId);
  if (!container || container.content.d2Kind !== 'sequence_diagram') return null;
  const currentSpec = readD2SequenceSpec(page, containerId);
  if (currentSpec && areStructurallyEqual(currentSpec, spec)) return null;
  const childIds = new Set(page.nodes.filter((n) => n.parentId === containerId).map((n) => n.id));
  const built = buildSequenceSubgraph(page, containerId, container.transform.translation, container.zIndex, spec, mintId);
  const keptNodes = page.nodes.filter((n) => n.id !== containerId && !childIds.has(n.id));
  const keptConnectors = page.connectors.filter(
    (c) => !(c.source.nodeId && childIds.has(c.source.nodeId)) && !(c.target.nodeId && childIds.has(c.target.nodeId)),
  );
  const after: ScenePage = {
    ...page,
    nodes: [...keptNodes, ...built.nodes],
    connectors: [...keptConnectors, ...built.connectors],
  };
  if (areStructurallyEqual(page, after)) return null;
  return {
    kind: 'set-page',
    id: `d2-seq:${containerId}`,
    label: 'Update sequence diagram',
    pageId: page.id,
    before: page,
    after,
  };
}

function buildSequenceSubgraph(
  page: ScenePage,
  containerId: string,
  at: Point2d,
  baseZ: number,
  spec: D2SequenceSpec,
  mintId: (prefix: string) => string,
): { readonly nodes: readonly SceneNode[]; readonly connectors: readonly SceneConnector[] } {
  const layerId = page.layers[0]?.id ?? 'default';
  const actors = spec.actors.length > 0 ? spec.actors : [{ label: 'Actor 1', shape: 'rectangle' as const }];
  const laneGap = 180;
  const actorW = 132;
  const rowCount = Math.max(2, spec.messages.length + spec.notes.length);
  const actorHeight = 140 + rowCount * 52;
  const containerSize = {
    width: Math.max(360, 64 + (actors.length - 1) * laneGap + actorW),
    height: Math.max(280, actorHeight + 80),
  };

  const container: SceneNode = {
    id: containerId,
    kind: 'section',
    parentId: null,
    layerId,
    zIndex: baseZ,
    transform: { translation: { ...at }, rotationRadians: 0, scale: { x: 1, y: 1 } },
    size: containerSize,
    content: { label: spec.title, d2Kind: 'sequence_diagram' },
    appearance: {},
    ports: [],
    metadata: {},
    extensions: {},
  };

  const participantNodes: SceneNode[] = actors.map((actor, idx) => {
    const id = actor.id ?? mintId('node');
    const seqStereotype = actor.shape === 'cylinder' ? 'db' : actor.shape === 'queue' ? 'queue' : undefined;
    return {
      id,
      kind: 'sequence_participant',
      parentId: containerId,
      layerId,
      zIndex: baseZ + 1 + idx,
      transform: { translation: { x: 32 + idx * laneGap, y: 54 }, rotationRadians: 0, scale: { x: 1, y: 1 } },
      size: { width: actorW, height: actorHeight },
      content: {
        label: actor.label || `Actor ${idx + 1}`,
        seqParticipantKind: actor.shape === 'person' ? 'actor' : 'participant',
        ...(seqStereotype ? { seqStereotype } : {}),
      },
      appearance: {},
      ports: [],
      metadata: {},
      extensions: {},
    };
  });

  const noteNodes: SceneNode[] = spec.notes.map((note, idx) => {
    const actor = participantNodes[Math.min(participantNodes.length - 1, Math.max(0, note.actorIndex))]!;
    return {
      id: mintId('node'),
      kind: 'sequence_note',
      parentId: containerId,
      layerId,
      zIndex: baseZ + 1 + participantNodes.length + idx,
      transform: {
        translation: { x: actor.transform.translation.x - 14, y: 120 + note.order * 52 },
        rotationRadians: 0,
        scale: { x: 1, y: 1 },
      },
      size: { width: 160, height: 42 },
      content: {
        label: note.text,
        seqNoteTarget: actor.id,
        seqNoteTargets: [actor.id],
        seqNotePosition: 'over',
        seqMessageOrder: note.order,
      },
      appearance: {},
      ports: [],
      metadata: {},
      extensions: {},
    };
  });

  const connectors: SceneConnector[] = spec.messages
    .filter((m) => participantNodes[m.fromIndex] && participantNodes[m.toIndex])
    .map((m, idx) => ({
      id: mintId('connector'),
      source: { nodeId: participantNodes[m.fromIndex]!.id, portId: null, anchor: null, point: null },
      target: { nodeId: participantNodes[m.toIndex]!.id, portId: null, anchor: null, point: null },
      route: { kind: 'orthogonal', ownership: 'automatic' },
      waypoints: [],
      labels: m.label.trim()
        ? [{ id: mintId('label'), text: m.label.trim(), pathRatio: 0.5, offset: { x: 0, y: 0 }, metadata: {} }]
        : [],
      appearance: {
        markerStart: 'none',
        markerEnd: 'triangle',
        ...(m.dashed ? { strokeDash: 3, dashPattern: 'dashed' } : {}),
      },
      semantics: {
        d2Op: '->',
        seqMessageOrder: idx + 1,
        seqMessageKind: m.dashed ? 'return' : 'sync',
      },
      metadata: {},
      extensions: {},
    }));

  return { nodes: [container, ...participantNodes, ...noteNodes], connectors };
}
