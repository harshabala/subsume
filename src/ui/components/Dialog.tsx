import type { ComponentChildren, RefObject } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import '../styles/dialog.css';

interface DialogProps {
  /** Call `close()` on it to leave: onClose follows once it has faded. */
  dialogRef: RefObject<HTMLDialogElement>;
  labelledBy: string;
  onClose: () => void;
  className?: string;
  testId?: string;
  children: ComponentChildren;
}

/**
 * The browser's own modal: it keeps focus inside, makes the page behind inert, closes on
 * Escape, and gives focus back. Mount it to open it.
 */
export function Dialog({
  dialogRef,
  labelledBy,
  onClose,
  className = '',
  testId,
  children,
}: DialogProps) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();

    const handleClose = async () => {
      // `close` fires as the fade starts; the element has to outlive it.
      await Promise.allSettled(dialog.getAnimations().map((animation) => animation.finished));
      onCloseRef.current();
    };
    dialog.addEventListener('close', handleClose, { once: true });
    return () => dialog.removeEventListener('close', handleClose);
  }, [dialogRef]);

  return (
    <dialog
      ref={dialogRef}
      className={`dialog ${className}`.trim()}
      aria-labelledby={labelledBy}
      data-testid={testId}
      onClick={(e) => {
        // The backdrop belongs to the dialog element; its contents do not.
        if (e.target === e.currentTarget) e.currentTarget.close();
      }}
    >
      {children}
    </dialog>
  );
}
