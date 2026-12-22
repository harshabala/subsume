import { useEffect, useState } from 'preact/hooks';
import type { Experience, WorkMedium } from '@/shared/catalogTypes';
import { sendMessage } from '@/shared/messages';
import { statusLabel } from '@/shared/statusLabels';
import { MessageType } from '@/shared/types';
import { formatDate } from '../lib/formatDate';

interface ExperienceHistoryProps {
  workId: string;
  medium: WorkMedium;
  /** Change it to load again after a new pass begins. */
  refreshKey?: number;
}

const UNIT: Record<NonNullable<Experience['progress']>['unit'], string> = {
  percent: 'percent',
  page: 'page',
  chapter: 'chapter',
  episode: 'episode',
};

function progressText({ progress }: Experience): string | null {
  if (!progress || typeof progress.value !== 'number') return null;
  if (progress.unit === 'percent') return `${Math.round(progress.value)}%`;
  const of = progress.total ? ` of ${progress.total}` : '';
  return `${UNIT[progress.unit]} ${progress.value}${of}`;
}

/** Each time through a title, once there has been more than one. */
export function ExperienceHistory({ workId, medium, refreshKey = 0 }: ExperienceHistoryProps) {
  const [experiences, setExperiences] = useState<Experience[]>([]);

  useEffect(() => {
    let current = true;
    sendMessage<{ workId: string }, Experience[]>(MessageType.GET_EXPERIENCES, { workId })
      .then((res) => {
        if (current && Array.isArray(res.data)) setExperiences(res.data);
      })
      .catch((err) => console.error('[Subsume] Failed to load experiences', err));
    return () => {
      current = false;
    };
  }, [workId, refreshKey]);

  if (experiences.length <= 1) return null;
  return (
    <ul className="detail-list" data-testid="experience-history" aria-label="Times through">
      {experiences.map((exp) => {
        const date = exp.completedAt ?? exp.abandonedAt ?? exp.startedAt ?? exp.createdAt;
        return (
          <li key={exp.id} className="facts" data-status={exp.status}>
            {[
              statusLabel(exp.status, medium),
              formatDate(date),
              typeof exp.rating === 'number' && `${exp.rating} / 10`,
              progressText(exp),
            ]
              .filter(Boolean)
              .join(', ')}
          </li>
        );
      })}
    </ul>
  );
}
