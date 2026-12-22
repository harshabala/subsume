import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/preact';
import { dispatchTrustedClick } from '@/content/closedShadow';
import { Pill } from '@/content/Pill';
import { MessageType } from '@/shared/types';

const heat = { title: 'Heat', year: 1995 };
const kept = { mediaId: 'wiki_Q1', title: 'Heat', status: 'to-watch' };
let sent: string[];

function answer(replies: Partial<Record<MessageType, unknown>>) {
  sent = [];
  vi.mocked(chrome.runtime.sendMessage).mockImplementation(((message: { type: MessageType }, done: (r: unknown) => void) => {
    sent.push(message.type);
    const data = replies[message.type];
    done(data instanceof Error ? { success: false, error: data.message } : { success: true, data: data ?? null });
  }) as never);
}
const button = () => screen.getAllByRole('button')[0];

describe('the button on a web page', () => {
  beforeEach(() => answer({}));
  afterEach(cleanup);

  it('looks at this device only until it is pressed', async () => {
    render(<Pill title={heat} onBusy={() => {}} />);
    await waitFor(() => expect(sent).toEqual([MessageType.CHECK_TITLE]));
    expect(button()).toHaveAccessibleName('Add Heat to Subsume');
  });

  it('ignores a press the page made up', () => {
    render(<Pill title={heat} onBusy={() => {}} />);
    button().click();
    expect(sent).not.toContain(MessageType.KEEP_FROM_PAGE);
  });

  it('adds, and takes it back', async () => {
    answer({ [MessageType.KEEP_FROM_PAGE]: { ...kept, isNew: true }, [MessageType.UNDO_KEEP]: { done: true } });
    render(<Pill title={heat} onBusy={() => {}} />);
    dispatchTrustedClick(button());
    const undo = await screen.findByRole('button', { name: 'Undo' });
    dispatchTrustedClick(undo);
    await waitFor(() => expect(button()).toHaveAccessibleName('Add Heat to Subsume'));
    expect(sent).toContain(MessageType.UNDO_KEEP);
  });

  it('says what they gave it, and opens it', async () => {
    answer({ [MessageType.CHECK_TITLE]: { ...kept, status: 'watched', rating: 9 } });
    render(<Pill title={heat} onBusy={() => {}} />);
    await waitFor(() => expect(button()).toHaveAccessibleName('Heat: You gave it 9'));
    dispatchTrustedClick(button());
    expect(sent).toContain(MessageType.OPEN_TITLE);
  });

  it.each([
    [null, 'Heat: Could not find it'],
    [new Error('offline'), 'Heat: Try again'],
  ])('is plain about it when it does not work', async (reply, name) => {
    answer({ [MessageType.KEEP_FROM_PAGE]: reply });
    render(<Pill title={heat} onBusy={() => {}} />);
    dispatchTrustedClick(button());
    await waitFor(() => expect(button()).toHaveAccessibleName(name));
  });
});
