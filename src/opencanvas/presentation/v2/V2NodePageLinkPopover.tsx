import { useState } from 'react';
import { IconArrowUpRight, IconFilePlus, IconLink, IconLinkOff } from '@tabler/icons-react';
import type { DocumentCommand } from '../../domain/commands/types';
import type { SceneDocumentV1, SceneNode, ScenePage } from '../../domain/document/types';
import {
  buildCreateAndLinkPageCommand,
  buildSetNodePageLinkCommand,
  resolveLinkedPage,
} from '../../domain/nodes/nodeMetadata';
import { Button, Icon } from '../design-system';
import { mintV2Id } from './v2Document';
import { StyleButton } from './V2StyleControls';

interface V2NodePageLinkPopoverProps {
  readonly document: SceneDocumentV1;
  readonly page: ScenePage;
  readonly node: SceneNode;
  readonly commit: (command: DocumentCommand) => void;
  readonly onSelectPage: (pageId: string) => void;
}

export function V2NodePageLinkPopover({
  document, page, node, commit, onSelectPage,
}: V2NodePageLinkPopoverProps): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const linkedPage = resolveLinkedPage(document, node);
  const otherPages = document.pages.filter((p) => p.id !== page.id);
  const shapeLabel = typeof node.content.label === 'string' && node.content.label.trim() ? node.content.label.trim() : 'Linked page';

  const createAndLink = () => {
    const newPageId = mintV2Id('page');
    const newPageName = `${shapeLabel} (${document.pages.length + 1})`;
    const cmd = buildCreateAndLinkPageCommand(document, page.id, node.id, newPageId, newPageName);
    if (cmd) commit(cmd);
  };

  const removeLink = () => {
    const cmd = buildSetNodePageLinkCommand(page, node.id, null);
    if (cmd) commit(cmd);
  };

  const goToLinkedPage = () => {
    if (!linkedPage) return;
    setOpen(false);
    onSelectPage(linkedPage.id);
  };

  return (
    <StyleButton
      label={linkedPage ? `Page link: ${linkedPage.name}` : 'Page link'}
      panelTitle="Page link"
      open={open}
      onToggle={() => setOpen((v) => !v)}
      onClose={() => setOpen(false)}
      preview={<span className="ofk-d2-badge-icon" data-active={Boolean(linkedPage) || undefined}><Icon icon={IconLink} /></span>}>
      {linkedPage ? (
        <div className="ofk-d2-pagelink">
          <p className="ofk-caption">Linked to <strong>{linkedPage.name}</strong></p>
          <div className="ofk-d2-toolbox-actions">
            <Button variant="primary" onClick={goToLinkedPage}>
              <Icon icon={IconArrowUpRight} /> Go to Page
            </Button>
            <Button variant="quiet" onClick={removeLink}>
              <Icon icon={IconLinkOff} /> Remove link
            </Button>
          </div>
        </div>
      ) : (
        <div className="ofk-d2-pagelink">
          <p className="ofk-caption">No page linked to this shape yet.</p>
          <Button variant="primary" onClick={createAndLink}>
            <Icon icon={IconFilePlus} /> Create &amp; link page
          </Button>
          {otherPages.length > 0 ? (
            <label className="ofk-d2-pagelink-existing">
              <span className="ofk-caption">Or link existing page:</span>
              <select className="ofk-d2-select" aria-label="Link existing page" defaultValue=""
                onChange={(e) => {
                  if (!e.target.value) return;
                  const cmd = buildSetNodePageLinkCommand(page, node.id, e.target.value);
                  if (cmd) commit(cmd);
                }}>
                <option value="">Choose a page…</option>
                {otherPages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
          ) : null}
        </div>
      )}
    </StyleButton>
  );
}
