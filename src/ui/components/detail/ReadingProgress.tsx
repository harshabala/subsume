import { useEffect, useState } from 'preact/hooks';
import { sendMessage } from '@/shared/messages';
import { MessageType } from '@/shared/types';
import { usePendingSave } from '../../hooks/usePendingSave';

interface Progress {
  page: number | undefined;
  total: number | undefined;
}

interface ReadingProgressProps {
  workId: string;
  pageCount: number | undefined;
}

const parsePage = (text: string) => (text === '' ? undefined : Math.max(0, parseInt(text, 10) || 0));

/** "Page 112 of 340". */
export function ReadingProgress({ workId, pageCount }: ReadingProgressProps) {
  const [progress, setProgress] = useState<Progress>({ page: undefined, total: pageCount });

  useEffect(() => {
    let current = true;
    // With no changes in it, this message only reads.
    sendMessage<
      { workId: string },
      { experience?: { progress?: { value?: number; total?: number } } | null }
    >(MessageType.UPDATE_EXPERIENCE, { workId })
      .then(({ data }) => {
        const saved = data?.experience?.progress;
        if (current && saved) setProgress({ page: saved.value, total: saved.total ?? pageCount });
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [workId, pageCount]);

  const { schedule, flush } = usePendingSave(({ page, total }: Progress) => {
    if (page === undefined) return;
    sendMessage(MessageType.UPDATE_EXPERIENCE, {
      workId,
      progress: { unit: 'page' as const, value: page, ...(total ? { total } : {}) },
    }).catch((err) => console.error('[Subsume] Failed to save reading progress', err));
  }, 400);

  const change = (edit: Partial<Progress>) => {
    const next = { ...progress, ...edit };
    setProgress(next);
    schedule(next);
  };

  return (
    <div className="field" data-testid="reading-progress">
      <span>Page</span>
      <span className="reading-progress">
        <input
          type="number"
          min={0}
          inputMode="numeric"
          aria-label="Current page"
          value={progress.page ?? ''}
          onInput={(e) => change({ page: parsePage(e.currentTarget.value) })}
          onBlur={flush}
        />
        of
        <input
          type="number"
          min={0}
          inputMode="numeric"
          aria-label="Total pages"
          value={progress.total ?? ''}
          onInput={(e) => change({ total: parsePage(e.currentTarget.value) })}
          onBlur={flush}
        />
      </span>
    </div>
  );
}
