import { useEffect } from 'react';
import type { useDocumentSession } from '../../application/session/useDocumentSession';
import type { SceneDocumentV1 } from '../../domain/document/types';
import type { createV2Repository } from '../../../services/storage/v2/v2Repository';
import type { ToastItem } from '../design-system';
import { useV2DocumentLoad } from './useV2DocumentLoad';
import { mayCreateDocument, rememberLastDocument, type V2StartIntent } from './v2Document';
import { downloadRawRecords } from './v2Export';

interface EditorLoadInput {
  readonly id: string | undefined;
  readonly lastOpen: string | null;
  readonly fixed: SceneDocumentV1 | undefined;
  readonly startIntent: V2StartIntent | null;
  readonly session: ReturnType<typeof useDocumentSession>;
  readonly repository: ReturnType<typeof createV2Repository>;
  readonly pushToast: (toast: ToastItem) => void;
}

/** Opens the document (stored, new, or shared) and remembers it as the one `/` lands on. */
export function useV2EditorLoad({ id, lastOpen, fixed, startIntent, session, repository, pushToast }: EditorLoadInput) {
  const load = useV2DocumentLoad({
    documentId: id,
    createIfMissing: !id || startIntent !== null || mayCreateDocument(id, lastOpen),
    repository,
    fixed,
    openDocument: session.openDocument,
    onRecovered: () => pushToast({ id: 'recovered', tone: 'warning', title: 'Recovered from the last good backup',
      ...(id ? { action: { label: 'Download the damaged copy', onClick: () => downloadRawRecords(id, 'damaged-copy') } } : {}) }),
  });
  useEffect(() => { if (id && load.phase === 'ready') rememberLastDocument(id); }, [id, load.phase]);
  return load;
}
