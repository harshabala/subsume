import type { MessageHandlers } from '@/shared/contract';
import {
MessageType,
WatchAlert
} from '@/shared/types';
import {
putWatchAlert,
getAllWatchAlerts,
deleteWatchAlert,
isValidWatchAlert,
} from '../storage';

export const alertHandlers = {
  [MessageType.CREATE_WATCH_ALERT]: async (req) => {
    const name = typeof req?.name === 'string' ? req.name.trim() : '';
    if (!name) {
      throw new Error('Alert name is required');
    }
    const isBook = req.type === 'book';
    const alertTypes =
      req.alertTypes && req.alertTypes.length > 0
        ? Array.from(new Set(req.alertTypes))
        : undefined;
    const alert: WatchAlert = {
      id: `alert_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name,
      type: req.type ?? 'both',
      // TMDb chips only apply to screen alerts
      genres: !isBook && req.genres?.length ? req.genres : undefined,
      platforms: !isBook && req.platforms?.length ? req.platforms : undefined,
      keyword: req.keyword?.trim() || undefined,
      authorKeyword: isBook
        ? req.authorKeyword?.trim() || undefined
        : undefined,
      alertTypes,
      createdAt: Date.now(),
      enabled: req.enabled ?? true,
      lastNotifiedMediaIds: [],
    };
    await putWatchAlert(alert);
    return alert;
  },

  [MessageType.GET_WATCH_ALERTS]: async () => {
    return getAllWatchAlerts();
  },

  [MessageType.DELETE_WATCH_ALERT]: async (req) => {
    await deleteWatchAlert(req.id);
    return { deleted: true };
  },

  [MessageType.UPDATE_WATCH_ALERT]: async (payload) => {
    const req = payload;
    if (!isValidWatchAlert(req.alert)) {
      throw new Error('Invalid watch alert payload');
    }
    await putWatchAlert(req.alert);
    return req.alert;
  },
} satisfies Partial<MessageHandlers>;
