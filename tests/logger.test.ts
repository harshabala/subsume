import { beforeEach, describe, expect, it, vi } from 'vitest';
import { clearDiagnosticLogs, getDiagnosticLogs } from '@/shared/diagnosticLog';
import { logger } from '@/shared/logger';

describe('logger', () => {
  beforeEach(clearDiagnosticLogs);

  const messages = async () => (await getDiagnosticLogs()).map(({ message }) => message);

  it('keeps every line when several arrive at once', async () => {
    logger.warn('first');
    logger.error('second');
    await vi.waitFor(async () => expect(await messages()).toEqual(expect.arrayContaining(['first', 'second'])));
  });

  it('does not throw when the disk is full', async () => {
    chrome.storage.local.set = vi.fn().mockRejectedValue(new Error('quota'));
    expect(() => logger.error('too much')).not.toThrow();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

  it('cuts long details short', async () => {
    logger.error('Bad answer:', 'x'.repeat(5000));
    await vi.waitFor(async () => expect(await getDiagnosticLogs()).toHaveLength(1));
    expect((await getDiagnosticLogs())[0].detail!.length).toBeLessThan(260);
  });
});
