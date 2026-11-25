import { useState } from 'react';
import { createPortal } from 'react-dom';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from './Button.jsx';
import { Input } from './Input.jsx';
import { Dialog } from './Dialog.jsx';

function Example() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open settings</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Settings">
        <Input label="Name" />
        <Button onClick={() => setOpen(false)}>Save</Button>
      </Dialog>
    </>
  );
}
describe('accessible primitives', () => {
  it('supports keyboard button activation and disabled controls', async () => {
    const click = vi.fn();
    const user = userEvent.setup();
    render(
      <>
        <Button onClick={click}>Continue</Button>
        <Button disabled onClick={click}>
          Disabled
        </Button>
      </>,
    );
    await user.tab();
    await user.keyboard('{Enter}');
    expect(click).toHaveBeenCalledTimes(1);
    await user.click(screen.getByText('Disabled'));
    expect(click).toHaveBeenCalledTimes(1);
  });
  it('associates labels and validation text', () => {
    render(<Input label="Email" error="Enter an email" />);
    const input = screen.getByLabelText('Email');
    expect(input).toHaveAccessibleDescription('Enter an email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });
  it('traps focus, supports cancel/Escape semantics and restores trigger focus', async () => {
    const user = userEvent.setup();
    render(<Example />);
    const trigger = screen.getByRole('button', { name: 'Open settings' });
    await user.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Settings' });
    const close = screen.getByRole('button', { name: 'Close dialog' });
    expect(close).toHaveFocus();
    await user.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
    await user.tab();
    expect(close).toHaveFocus();
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(dialog).not.toHaveAttribute('open');
    expect(trigger).toHaveFocus();
  });
});

it('cancelling a portaled inner dialog preserves the underlying pending action', () => {
  const outerClose = vi.fn(),
    innerClose = vi.fn();
  render(
    <Dialog open title="Pending action" onClose={outerClose}>
      <Input label="Reason" defaultValue="Keep this reason" />
      {createPortal(
        <Dialog open title="Recent authentication" onClose={innerClose}>
          <Input label="Password" />
        </Dialog>,
        document.body,
      )}
    </Dialog>,
  );
  fireEvent(
    screen.getByRole('dialog', { name: 'Recent authentication' }),
    new Event('cancel', { cancelable: true, bubbles: true }),
  );
  expect(innerClose).toHaveBeenCalledOnce();
  expect(outerClose).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Reason')).toHaveValue('Keep this reason');
});
