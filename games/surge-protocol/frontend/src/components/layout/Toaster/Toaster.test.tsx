import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/preact';
import { dismissAllToasts, toast } from '@/stores/uiStore';
import { Toaster } from './index';

describe('Toaster', () => {
  afterEach(() => {
    dismissAllToasts();
    cleanup();
  });

  it('shows a message until it is dismissed', async () => {
    render(<Toaster />);
    toast.error('Insufficient credits');
    expect((await screen.findByRole('alert')).textContent).toContain('Insufficient credits');
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    await Promise.resolve();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
