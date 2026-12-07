import { useEffect, useRef, type ChangeEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { createV2Repository } from '../../../services/storage/v2/v2Repository';
import { importFiles, importSummary, openedNotice } from '../../../services/storage/v2/backup';
import { track } from '../../../services/usage/usage';
import type { ToastItem } from '../design-system';
import type { HomeNotice } from './V2LegacyRoutes';
import { IMPORT_ACCEPT } from './homeLibrary';
import { mintV2Id, type V2StartIntent } from './v2Document';

/** Shared file-open logic used by both the Canvas menu item and top-right Open file button. */
export function useV2OpenFile(onToast: (toast: ToastItem) => void) {
  const navigate = useNavigate();
  const location = useLocation();
  const fileRef = useRef<HTMLInputElement>(null);

  const openFiles = async (files: readonly File[]): Promise<void> => {
    if (!files.length) return;
    const report = await importFiles(files, createV2Repository(window.indexedDB), () => mintV2Id('doc'));
    if (report.draw) {
      navigate(`/d/${mintV2Id('doc')}`, { state: { source: report.draw.source, name: report.draw.name } satisfies V2StartIntent });
      return;
    }
    if (report.count) track('created_import');
    const failed = report.problems.length > 0;
    if (report.count === 1 && !failed && report.firstId) {
      const notice = openedNotice(report);
      navigate(`/d/${report.firstId}`, notice ? { state: { openedNotice: notice } } : undefined);
      return;
    }
    if (!report.count) {
      onToast({ id: `toast-${Date.now()}`, tone: 'danger', title: 'Couldn’t open that file', description: report.problems.join('; ') });
      return;
    }
    const parts = [importSummary(report)];
    if (failed) parts.push(`Couldn’t open ${report.problems.join('; ')}.`);
    parts.push(...report.notes, ...report.losses);
    navigate('/home', { state: { notice: parts.join(' '), tone: failed || report.notes.length + report.losses.length ? 'warning' : 'success' } satisfies HomeNotice });
  };

  const opened = (location.state as { openedNotice?: ReturnType<typeof openedNotice> } | null)?.openedNotice;
  useEffect(() => {
    if (!opened) return;
    onToast({ id: `toast-${Date.now()}`, tone: 'warning', ...opened });
    navigate(location.pathname, { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opened file
  }, [opened]);

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = [...(event.currentTarget.files ?? [])];
    event.currentTarget.value = '';
    if (files.length) {
      void openFiles(files).catch((error: unknown) =>
        onToast({ id: `toast-${Date.now()}`, tone: 'danger', title: error instanceof Error ? error.message : 'Couldn’t open the file' }),
      );
    }
  };

  return {
    trigger: () => fileRef.current?.click(),
    inputProps: {
      ref: fileRef,
      type: 'file' as const,
      accept: IMPORT_ACCEPT,
      multiple: true,
      hidden: true,
      'aria-hidden': true as const,
      tabIndex: -1,
      onChange,
    },
  };
}
