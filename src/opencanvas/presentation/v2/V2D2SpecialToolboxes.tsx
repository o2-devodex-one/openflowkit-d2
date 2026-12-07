import { useState } from 'react';
import {
  IconCode,
  IconLayoutGrid,
  IconListDetails,
  IconPhoto,
  IconPlus,
  IconSchema,
  IconTable,
  IconTrash,
} from '@tabler/icons-react';
import { D2_CODE_LANGUAGES, type D2ObjectCategory } from '../../../dsl/d2/d2Catalog';
import type { DocumentCommand } from '../../domain/commands/types';
import type { SceneNode, ScenePage } from '../../domain/document/types';
import { resolveClassEntityNodePresentation } from '../../domain/nodes/classEntityNodePresentation';
import {
  buildAddD2GridCellCommand,
  buildSetD2ImageCommand,
  buildSetD2TextCommand,
  buildSetSqlTableFieldsCommand,
  buildSetUmlClassMembersCommand,
  buildUpdateD2GridCommand,
  buildUpdateD2SequenceCommand,
  gridConfigOfNode,
  readD2SequenceSpec,
  type D2GridConfig,
  type D2SequenceActorSpec,
  type D2SequenceSpec,
  type D2SqlFieldInput,
  type D2TextBlockKind,
} from '../../domain/nodes/d2SpecialNodes';
import { Button, Icon, IconButton, NumberField, Segmented } from '../design-system';
import { PanelRow, StyleButton } from './V2StyleControls';
import { mintV2Id } from './v2Document';

interface SpecialToolboxProps {
  readonly category: D2ObjectCategory;
  readonly page: ScenePage;
  readonly node: SceneNode;
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly onClose: () => void;
  readonly commit: (command: DocumentCommand) => void;
}

export function V2D2SpecialToolbox(props: SpecialToolboxProps): React.JSX.Element | null {
  const { category, page, node, open, onToggle, onClose, commit } = props;
  if (category === 'text' || category === 'markdown' || category === 'code' || category === 'latex') {
    return <D2TextCodeToolbox page={page} node={node} category={category} open={open} onToggle={onToggle} onClose={onClose} commit={commit} />;
  }
  if (category === 'image') {
    return <D2ImageToolbox page={page} node={node} open={open} onToggle={onToggle} onClose={onClose} commit={commit} />;
  }
  if (category === 'sql_table') {
    return <D2SqlTableToolbox page={page} node={node} open={open} onToggle={onToggle} onClose={onClose} commit={commit} />;
  }
  if (category === 'class') {
    return <D2UmlClassToolbox page={page} node={node} open={open} onToggle={onToggle} onClose={onClose} commit={commit} />;
  }
  if (category === 'sequence_diagram') {
    return <D2SequenceToolbox page={page} node={node} open={open} onToggle={onToggle} onClose={onClose} commit={commit} />;
  }
  if (category === 'grid') {
    return <D2GridToolbox page={page} node={node} open={open} onToggle={onToggle} onClose={onClose} commit={commit} />;
  }
  return null;
}

function D2TextCodeToolbox({
  page, node, category, open, onToggle, onClose, commit,
}: Omit<SpecialToolboxProps, 'category'> & { readonly category: D2TextBlockKind }) {
  const source = typeof node.content.d2Source === 'string'
    ? node.content.d2Source
    : (typeof node.content.label === 'string' ? node.content.label : '');
  const codeLang = typeof node.content.codeLang === 'string' ? node.content.codeLang : 'ts';
  const [draft, setDraft] = useState(source);
  const [prevId, setPrevId] = useState(node.id);
  if (prevId !== node.id) {
    setPrevId(node.id);
    setDraft(source);
  }

  return (
    <StyleButton label="Text & Code" open={open} onToggle={onToggle} onClose={onClose}
      panelClassName="ofk-style-panel--wide"
      preview={<Icon icon={IconCode} />}>
      <PanelRow label="Format">
        <Segmented<D2TextBlockKind> label="Text format" value={category}
          onChange={(kind) => {
            const cmd = buildSetD2TextCommand(page, node.id, { kind });
            if (cmd) commit(cmd);
          }}
          options={[
            { value: 'text', label: 'Text' },
            { value: 'markdown', label: 'Markdown' },
            { value: 'code', label: 'Code' },
            { value: 'latex', label: 'LaTeX' },
          ]} />
      </PanelRow>
      {category === 'code' ? (
        <PanelRow label="Language">
          <select className="ofk-d2-select" aria-label="Code language" value={codeLang}
            onChange={(e) => {
              const cmd = buildSetD2TextCommand(page, node.id, { codeLang: e.target.value });
              if (cmd) commit(cmd);
            }}>
            {D2_CODE_LANGUAGES.map((lang) => <option key={lang} value={lang}>{lang}</option>)}
          </select>
        </PanelRow>
      ) : null}
      <PanelRow label="Content">
        <textarea className="ofk-d2-textarea" aria-label="Block content" rows={5} value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => {
            const cmd = buildSetD2TextCommand(page, node.id, { source: draft });
            if (cmd) commit(cmd);
          }} />
      </PanelRow>
      <div className="ofk-d2-toolbox-actions">
        <Button variant="primary" onClick={() => {
          const cmd = buildSetD2TextCommand(page, node.id, { source: draft });
          if (cmd) commit(cmd);
        }}>Apply</Button>
      </div>
    </StyleButton>
  );
}

function D2ImageToolbox({ page, node, open, onToggle, onClose, commit }: Omit<SpecialToolboxProps, 'category'>) {
  const currentUrl = typeof node.content.sourceUrl === 'string'
    ? node.content.sourceUrl
    : (typeof node.content.d2IconUrl === 'string' ? node.content.d2IconUrl : '');
  const currentLabel = typeof node.content.label === 'string' ? node.content.label : '';
  const [urlDraft, setUrlDraft] = useState(currentUrl);
  const [labelDraft, setLabelDraft] = useState(currentLabel);

  return (
    <StyleButton label="Image" open={open} onToggle={onToggle} onClose={onClose}
      panelClassName="ofk-style-panel--wide" preview={<Icon icon={IconPhoto} />}>
      <PanelRow label="Icon URL">
        <input type="url" className="ofk-d2-input" aria-label="Image URL" value={urlDraft}
          placeholder="https://icons.d2lang.com/..."
          onChange={(e) => setUrlDraft(e.target.value)}
          onBlur={() => {
            const cmd = buildSetD2ImageCommand(page, node.id, { url: urlDraft });
            if (cmd) commit(cmd);
          }} />
      </PanelRow>
      <PanelRow label="Label">
        <input type="text" className="ofk-d2-input" aria-label="Image label" value={labelDraft}
          onChange={(e) => setLabelDraft(e.target.value)}
          onBlur={() => {
            const cmd = buildSetD2ImageCommand(page, node.id, { label: labelDraft });
            if (cmd) commit(cmd);
          }} />
      </PanelRow>
      <PanelRow label="Width">
        <NumberField stepper="stacked" label="Image width" hideLabel value={Math.round(node.size.width)}
          min={24} max={1200} step={8} unit="px"
          onChange={() => undefined}
          onCommit={(width) => { const cmd = buildSetD2ImageCommand(page, node.id, { width }); if (cmd) commit(cmd); }} />
      </PanelRow>
      <PanelRow label="Height">
        <NumberField stepper="stacked" label="Image height" hideLabel value={Math.round(node.size.height)}
          min={24} max={1200} step={8} unit="px"
          onChange={() => undefined}
          onCommit={(height) => { const cmd = buildSetD2ImageCommand(page, node.id, { height }); if (cmd) commit(cmd); }} />
      </PanelRow>
    </StyleButton>
  );
}

function D2SqlTableToolbox({ page, node, open, onToggle, onClose, commit }: Omit<SpecialToolboxProps, 'category'>) {
  const presentation = resolveClassEntityNodePresentation(node);
  const initialFields: D2SqlFieldInput[] = presentation?.kind === 'er_entity'
    ? presentation.fields.map((f) => ({
        name: f.name,
        dataType: f.dataType,
        isPrimaryKey: f.isPrimaryKey,
        isForeignKey: f.isForeignKey,
        isUnique: f.isUnique,
        isNullable: f.isNullable,
      }))
    : [];
  const [fields, setFields] = useState<D2SqlFieldInput[]>(initialFields);
  const [title, setTitle] = useState(typeof node.content.label === 'string' ? node.content.label : 'table');

  const commitFields = (nextFields: D2SqlFieldInput[], nextTitle = title) => {
    setFields(nextFields);
    const cmd = buildSetSqlTableFieldsCommand(page, node.id, nextFields, nextTitle);
    if (cmd) commit(cmd);
  };

  return (
    <StyleButton label="SQL Table" open={open} onToggle={onToggle} onClose={onClose}
      panelClassName="ofk-style-panel--wide" preview={<Icon icon={IconTable} />}>
      <PanelRow label="Table">
        <input type="text" className="ofk-d2-input" aria-label="Table name" value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => commitFields(fields, title)} />
      </PanelRow>
      <div className="ofk-d2-list">
        {fields.map((field, idx) => (
          <div key={idx} className="ofk-d2-list-row">
            <input type="text" className="ofk-d2-input" aria-label={`Column ${idx + 1} name`} value={field.name}
              placeholder="column"
              onChange={(e) => {
                const next = fields.map((f, i) => i === idx ? { ...f, name: e.target.value } : f);
                setFields(next);
              }}
              onBlur={() => commitFields(fields)} />
            <input type="text" className="ofk-d2-input ofk-d2-input--short" aria-label={`Column ${idx + 1} type`} value={field.dataType}
              placeholder="type"
              onChange={(e) => {
                const next = fields.map((f, i) => i === idx ? { ...f, dataType: e.target.value } : f);
                setFields(next);
              }}
              onBlur={() => commitFields(fields)} />
            <div className="ofk-d2-flags">
              {([
                ['isPrimaryKey', 'PK'],
                ['isForeignKey', 'FK'],
                ['isUnique', 'UNQ'],
                ['isNullable', 'NULL'],
              ] as const).map(([key, tag]) => (
                <button key={key} type="button" className="ofk-d2-flag" aria-pressed={field[key]}
                  onClick={() => {
                    const next = fields.map((f, i) => i === idx ? { ...f, [key]: !f[key] } : f);
                    commitFields(next);
                  }}>{tag}</button>
              ))}
            </div>
            <IconButton variant="quiet" label={`Delete column ${idx + 1}`} icon={<Icon icon={IconTrash} />}
              onClick={() => commitFields(fields.filter((_, i) => i !== idx))} />
          </div>
        ))}
      </div>
      <div className="ofk-d2-toolbox-actions">
        <Button variant="secondary" onClick={() => commitFields([...fields, { name: `col_${fields.length + 1}`, dataType: 'text', isPrimaryKey: false, isForeignKey: false, isUnique: false, isNullable: false }])}>
          <Icon icon={IconPlus} /> Add column
        </Button>
      </div>
    </StyleButton>
  );
}

function D2UmlClassToolbox({ page, node, open, onToggle, onClose, commit }: Omit<SpecialToolboxProps, 'category'>) {
  const presentation = resolveClassEntityNodePresentation(node);
  const toRows = (items: readonly { symbol: string; signature: string }[]) =>
    items.map((m) => `${m.symbol === '~' ? '+' : m.symbol} ${m.signature}`);
  const [attrs, setAttrs] = useState<string[]>(presentation?.kind === 'class' ? toRows(presentation.attributes) : []);
  const [methods, setMethods] = useState<string[]>(presentation?.kind === 'class' ? toRows(presentation.methods) : []);
  const [title, setTitle] = useState(typeof node.content.label === 'string' ? node.content.label : 'Class');

  const commitClass = (nextAttrs = attrs, nextMethods = methods, nextTitle = title) => {
    setAttrs(nextAttrs);
    setMethods(nextMethods);
    const cmd = buildSetUmlClassMembersCommand(page, node.id, nextAttrs, nextMethods, nextTitle);
    if (cmd) commit(cmd);
  };

  return (
    <StyleButton label="UML Class" open={open} onToggle={onToggle} onClose={onClose}
      panelClassName="ofk-style-panel--wide" preview={<Icon icon={IconListDetails} />}>
      <PanelRow label="Class">
        <input type="text" className="ofk-d2-input" aria-label="Class name" value={title}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => commitClass(attrs, methods, title)} />
      </PanelRow>
      <div className="ofk-d2-section-head">Fields</div>
      <div className="ofk-d2-list">
        {attrs.map((entry, idx) => (
          <div key={idx} className="ofk-d2-list-row">
            <input type="text" className="ofk-d2-input" aria-label={`Field ${idx + 1}`} value={entry}
              placeholder="+ field: type"
              onChange={(e) => setAttrs(attrs.map((a, i) => i === idx ? e.target.value : a))}
              onBlur={() => commitClass(attrs, methods)} />
            <IconButton variant="quiet" label={`Delete field ${idx + 1}`} icon={<Icon icon={IconTrash} />}
              onClick={() => commitClass(attrs.filter((_, i) => i !== idx), methods)} />
          </div>
        ))}
      </div>
      <Button variant="secondary" onClick={() => commitClass([...attrs, '+ field: string'], methods)}>
        <Icon icon={IconPlus} /> Add field
      </Button>
      <div className="ofk-d2-section-head">Methods</div>
      <div className="ofk-d2-list">
        {methods.map((entry, idx) => (
          <div key={idx} className="ofk-d2-list-row">
            <input type="text" className="ofk-d2-input" aria-label={`Method ${idx + 1}`} value={entry}
              placeholder="+ method(): void"
              onChange={(e) => setMethods(methods.map((m, i) => i === idx ? e.target.value : m))}
              onBlur={() => commitClass(attrs, methods)} />
            <IconButton variant="quiet" label={`Delete method ${idx + 1}`} icon={<Icon icon={IconTrash} />}
              onClick={() => commitClass(attrs, methods.filter((_, i) => i !== idx))} />
          </div>
        ))}
      </div>
      <Button variant="secondary" onClick={() => commitClass(attrs, [...methods, '+ method(): void'])}>
        <Icon icon={IconPlus} /> Add method
      </Button>
    </StyleButton>
  );
}

function D2SequenceToolbox({ page, node, open, onToggle, onClose, commit }: Omit<SpecialToolboxProps, 'category'>) {
  const initialSpec = readD2SequenceSpec(page, node.id) ?? { title: 'Sequence', actors: [], messages: [], notes: [] };
  const [spec, setSpec] = useState<D2SequenceSpec>(initialSpec);

  const commitSpec = (next: D2SequenceSpec) => {
    setSpec(next);
    const cmd = buildUpdateD2SequenceCommand(page, node.id, next, mintV2Id);
    if (cmd) commit(cmd);
  };

  return (
    <StyleButton label="Sequence" open={open} onToggle={onToggle} onClose={onClose}
      panelClassName="ofk-style-panel--wide" preview={<Icon icon={IconSchema} />}>
      <PanelRow label="Title">
        <input type="text" className="ofk-d2-input" aria-label="Sequence title" value={spec.title}
          onChange={(e) => setSpec({ ...spec, title: e.target.value })}
          onBlur={() => commitSpec(spec)} />
      </PanelRow>
      <div className="ofk-d2-section-head">Actors</div>
      <div className="ofk-d2-list">
        {spec.actors.map((actor, idx) => (
          <div key={idx} className="ofk-d2-list-row">
            <input type="text" className="ofk-d2-input" aria-label={`Actor ${idx + 1} name`} value={actor.label}
              onChange={(e) => setSpec({ ...spec, actors: spec.actors.map((a, i) => i === idx ? { ...a, label: e.target.value } : a) })}
              onBlur={() => commitSpec(spec)} />
            <select className="ofk-d2-select" aria-label={`Actor ${idx + 1} shape`} value={actor.shape}
              onChange={(e) => commitSpec({ ...spec, actors: spec.actors.map((a, i) => i === idx ? { ...a, shape: e.target.value as D2SequenceActorSpec['shape'] } : a) })}>
              <option value="rectangle">Box</option>
              <option value="person">Person</option>
              <option value="cylinder">Database</option>
              <option value="queue">Queue</option>
            </select>
            {spec.actors.length > 1 ? (
              <IconButton variant="quiet" label={`Remove actor ${idx + 1}`} icon={<Icon icon={IconTrash} />}
                onClick={() => commitSpec({
                  ...spec,
                  actors: spec.actors.filter((_, i) => i !== idx),
                  messages: spec.messages.filter((m) => m.fromIndex !== idx && m.toIndex !== idx)
                    .map((m) => ({
                      ...m,
                      fromIndex: m.fromIndex > idx ? m.fromIndex - 1 : m.fromIndex,
                      toIndex: m.toIndex > idx ? m.toIndex - 1 : m.toIndex,
                    })),
                })} />
            ) : null}
          </div>
        ))}
      </div>
      <Button variant="secondary" onClick={() => commitSpec({ ...spec, actors: [...spec.actors, { label: `Actor ${spec.actors.length + 1}`, shape: 'rectangle' }] })}>
        <Icon icon={IconPlus} /> Add actor
      </Button>
      <div className="ofk-d2-section-head">Messages</div>
      <div className="ofk-d2-list">
        {spec.messages.map((msg, idx) => (
          <div key={idx} className="ofk-d2-list-row">
            <select className="ofk-d2-select" aria-label={`Message ${idx + 1} from`} value={msg.fromIndex}
              onChange={(e) => commitSpec({ ...spec, messages: spec.messages.map((m, i) => i === idx ? { ...m, fromIndex: Number(e.target.value) } : m) })}>
              {spec.actors.map((a, ai) => <option key={ai} value={ai}>{a.label}</option>)}
            </select>
            <select className="ofk-d2-select" aria-label={`Message ${idx + 1} to`} value={msg.toIndex}
              onChange={(e) => commitSpec({ ...spec, messages: spec.messages.map((m, i) => i === idx ? { ...m, toIndex: Number(e.target.value) } : m) })}>
              {spec.actors.map((a, ai) => <option key={ai} value={ai}>{a.label}</option>)}
            </select>
            <input type="text" className="ofk-d2-input" aria-label={`Message ${idx + 1} label`} value={msg.label}
              onChange={(e) => setSpec({ ...spec, messages: spec.messages.map((m, i) => i === idx ? { ...m, label: e.target.value } : m) })}
              onBlur={() => commitSpec(spec)} />
            <button type="button" className="ofk-d2-flag" aria-pressed={msg.dashed}
              onClick={() => commitSpec({ ...spec, messages: spec.messages.map((m, i) => i === idx ? { ...m, dashed: !m.dashed } : m) })}>
              Dashed
            </button>
            <IconButton variant="quiet" label={`Delete message ${idx + 1}`} icon={<Icon icon={IconTrash} />}
              onClick={() => commitSpec({ ...spec, messages: spec.messages.filter((_, i) => i !== idx) })} />
          </div>
        ))}
      </div>
      {spec.actors.length >= 2 ? (
        <Button variant="secondary" onClick={() => commitSpec({ ...spec, messages: [...spec.messages, { fromIndex: 0, toIndex: 1, label: 'call()', dashed: false }] })}>
          <Icon icon={IconPlus} /> Add message
        </Button>
      ) : null}
    </StyleButton>
  );
}

function D2GridToolbox({ page, node, open, onToggle, onClose, commit }: Omit<SpecialToolboxProps, 'category'>) {
  const grid = gridConfigOfNode(node);

  const update = (patch: Partial<D2GridConfig>) => {
    const cmd = buildUpdateD2GridCommand(page, node.id, { ...grid, ...patch });
    if (cmd) commit(cmd);
  };

  return (
    <StyleButton label="Grid" open={open} onToggle={onToggle} onClose={onClose}
      panelClassName="ofk-style-panel--wide" preview={<Icon icon={IconLayoutGrid} />}>
      <PanelRow label="Rows">
        <NumberField stepper="stacked" label="Grid rows" hideLabel value={grid.rows ?? null}
          min={1} max={12} step={1}
          onChange={() => undefined} onCommit={(rows) => update({ rows })} />
      </PanelRow>
      <PanelRow label="Columns">
        <NumberField stepper="stacked" label="Grid columns" hideLabel value={grid.columns ?? null}
          min={1} max={12} step={1}
          onChange={() => undefined} onCommit={(columns) => update({ columns })} />
      </PanelRow>
      <PanelRow label="Fill order">
        <Segmented<'rows' | 'columns'> label="Dominant direction" value={grid.dominant}
          onChange={(dominant) => update({ dominant })}
          options={[{ value: 'rows', label: 'Rows first' }, { value: 'columns', label: 'Columns first' }]} />
      </PanelRow>
      <PanelRow label="Grid gap">
        <NumberField stepper="stacked" label="Grid gap" hideLabel value={grid.gridGap ?? 16}
          min={0} max={100} step={4} unit="px"
          onChange={() => undefined} onCommit={(gridGap) => update({ gridGap })} />
      </PanelRow>
      <PanelRow label="H / V gap">
        <NumberField stepper="stacked" label="Horizontal gap" hideLabel value={grid.horizontalGap ?? grid.gridGap ?? 16}
          min={0} max={100} step={4} unit="px"
          onChange={() => undefined} onCommit={(horizontalGap) => update({ horizontalGap })} />
        <NumberField stepper="stacked" label="Vertical gap" hideLabel value={grid.verticalGap ?? grid.gridGap ?? 16}
          min={0} max={100} step={4} unit="px"
          onChange={() => undefined} onCommit={(verticalGap) => update({ verticalGap })} />
      </PanelRow>
      <div className="ofk-d2-toolbox-actions">
        <Button variant="secondary" onClick={() => {
          const cmd = buildAddD2GridCellCommand(page, node.id, mintV2Id);
          if (cmd) commit(cmd);
        }}><Icon icon={IconPlus} /> Add cell</Button>
      </div>
    </StyleButton>
  );
}
