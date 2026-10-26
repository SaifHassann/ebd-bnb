import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { IconButton } from './IconButton.jsx';
const focusableSelector =
  'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';
export function Dialog({ open, onClose, title, children, className = '' }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!open) return;
    const previous = document.activeElement;
    dialog.showModal();
    dialog.querySelector(focusableSelector)?.focus();
    return () => {
      dialog.close();
      previous?.focus();
    };
  }, [open]);
  function trapFocus(event) {
    if (event.key !== 'Tab') return;
    const elements = [...ref.current.querySelectorAll(focusableSelector)];
    const first = elements[0];
    const last = elements.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={`dialog ${className}`}
      onKeyDown={trapFocus}
      onCancel={(event) => {
        event.preventDefault();
        // Cancelling an inner dialog must preserve the underlying action.
        event.stopPropagation();
        onClose();
      }}
    >
      <header className="dialog-header">
        <h2 id={titleId}>{title}</h2>
        <IconButton label="Close dialog" onClick={onClose}>
          <X size={20} aria-hidden="true" />
        </IconButton>
      </header>
      <div className="dialog-body">{children}</div>
    </dialog>
  );
}
