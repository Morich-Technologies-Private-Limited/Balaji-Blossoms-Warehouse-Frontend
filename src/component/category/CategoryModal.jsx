import { useEffect } from 'react';
import { X } from 'lucide-react';
import styles from './Category.module.css';

/**
 * Pop up frame used by the category screens: dimmed backdrop, title bar with close,
 * scrolling body and a footer for the buttons. Escape / backdrop click close it unless busy.
 */
const CategoryModal = ({ title, subtitle, width = 560, busy = false, onClose, footer, children }) => {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, busy]);

  return (
    <div className={styles.backdrop} onClick={() => !busy && onClose()}>
      <div
        className={styles.modal}
        style={{ width: `min(${width}px, 100%)` }}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.modalHeader}>
          <div>
            <h2 className={styles.modalTitle}>{title}</h2>
            {subtitle && <p className={styles.modalSubtitle}>{subtitle}</p>}
          </div>
          <button className={styles.closeBtn} onClick={onClose} disabled={busy} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <div className={styles.modalBody}>{children}</div>
        {footer && <div className={styles.modalFooter}>{footer}</div>}
      </div>
    </div>
  );
};

export default CategoryModal;
