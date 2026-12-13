import { useState } from 'react';
import styles from './Category.module.css';
import CategoryModal from './CategoryModal';
import { addCategory, updateCategory } from '../../api/categoryApi';
import { notify } from '../utils/feedback';
import { EMPTY_CATEGORY, CATEGORY_FLAGS } from './categoryConstants';

// Pop up: add a category, or edit one when `category` has a categoryId. onSaved() after saving.
const CategoryFormModal = ({ category, onClose, onSaved }) => {
  const [form, setForm] = useState({ ...EMPTY_CATEGORY, ...category });
  const [saving, setSaving] = useState(false);
  const isEdit = form.categoryId !== null && form.categoryId !== undefined;

  const save = async (e) => {
    e?.preventDefault();
    if (!form.categoryName.trim()) {
      notify.warning('Enter a category name');
      return;
    }
    try {
      setSaving(true);
      const response = isEdit ? await updateCategory(form) : await addCategory(form);
      notify.success(response.data.message || 'Category saved');
      await onSaved?.();
    } catch (error) {
      notify.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const footer = (
    <>
      <button type="button" className={styles.btnOutline} onClick={onClose} disabled={saving}>Cancel</button>
      <button type="submit" form="category-form" className={styles.btnPrimary} disabled={saving}>
        {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Category'}
      </button>
    </>
  );

  return (
    <CategoryModal
      title={isEdit ? `Edit ${category.categoryName}` : 'New Category'}
      subtitle={isEdit ? 'Changes apply to every product in this category from now on' : 'Set what supervisors can do with products in this category'}
      busy={saving}
      onClose={onClose}
      footer={footer}
    >
      <form id="category-form" onSubmit={save}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="category-name">Category name *</label>
          <input
            id="category-name"
            className={styles.input}
            placeholder="e.g. Pots, Fertilizer, Hardware"
            value={form.categoryName}
            onChange={(e) => setForm({ ...form, categoryName: e.target.value })}
            maxLength={100}
            autoFocus
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="category-description">Description</label>
          <input
            id="category-description"
            className={styles.input}
            placeholder="Optional"
            value={form.description || ''}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>

        <div className={styles.label} style={{ marginBottom: '0.5rem' }}>Rules</div>
        <div className={styles.toggles}>
          {CATEGORY_FLAGS.map(flag => {
            const on = !!form[flag.key];
            return (
              <label key={flag.key} className={on ? styles.toggleOn : styles.toggle}>
                <input
                  type="checkbox"
                  checked={on}
                  onChange={(e) => setForm({ ...form, [flag.key]: e.target.checked })}
                />
                <span className={styles.switch} aria-hidden="true" />
                <span>
                  <div className={styles.toggleTitle}>{flag.label}</div>
                  <div className={styles.toggleHelp}>{flag.help}</div>
                </span>
              </label>
            );
          })}
        </div>
      </form>
    </CategoryModal>
  );
};

export default CategoryFormModal;
