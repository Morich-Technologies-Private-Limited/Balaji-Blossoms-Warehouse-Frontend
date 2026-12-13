import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import styles from './Category.module.css';
import CategoryModal from './CategoryModal';
import FeatureRuleToggles from './FeatureRuleToggles';
import { addCategory, updateCategory } from '../../api/categoryApi';
import { notify } from '../utils/feedback';
import { EMPTY_CATEGORY, EMPTY_FEATURE } from './categoryConstants';

/**
 * Pop up: add a category with its first features, or edit one (name and description) when `category`
 * has a categoryId. Features of an existing category are managed from its row. onSaved() after saving.
 */
const CategoryFormModal = ({ category, onClose, onSaved }) => {
  const [form, setForm] = useState({ ...EMPTY_CATEGORY, ...category });
  const [saving, setSaving] = useState(false);
  const isEdit = form.categoryId !== null && form.categoryId !== undefined;

  const setFeature = (index, feature) =>
    setForm({ ...form, features: form.features.map((f, i) => (i === index ? feature : f)) });

  const addFeatureRow = () =>
    setForm({ ...form, features: [...form.features, { ...EMPTY_FEATURE }] });

  const removeFeatureRow = (index) =>
    setForm({ ...form, features: form.features.filter((_, i) => i !== index) });

  const save = async (e) => {
    e?.preventDefault();
    if (!form.categoryName.trim()) {
      notify.warning('Enter a category name');
      return;
    }
    if (!isEdit) {
      if (!form.features.length) {
        notify.warning('Add at least one feature');
        return;
      }
      if (form.features.some(f => !f.featureName.trim())) {
        notify.warning('Enter a name for every feature');
        return;
      }
      const names = form.features.map(f => f.featureName.trim().toLowerCase());
      if (new Set(names).size !== names.length) {
        notify.warning('Feature names must be different');
        return;
      }
    }
    try {
      setSaving(true);
      const response = isEdit
        ? await updateCategory({ categoryId: form.categoryId, categoryName: form.categoryName, description: form.description })
        : await addCategory(form);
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
      subtitle={isEdit
        ? 'Name and description. Features and their rules are managed from the category row.'
        : 'A category holds one or more features. Each feature has its own rules for supervisors.'}
      width={isEdit ? undefined : 720}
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

        {!isEdit && (
          <>
            <div className={styles.featureListHead}>
              <span className={styles.label}>Features</span>
              <button type="button" className={styles.iconBtn} onClick={addFeatureRow}>
                <Plus size={15} /> Add feature
              </button>
            </div>
            <div className={styles.featureList}>
              {form.features.map((feature, index) => (
                <div key={index} className={styles.featureCard}>
                  <div className={styles.featureCardHead}>
                    <input
                      className={styles.input}
                      placeholder="Feature name, e.g. Reusable, Single use"
                      value={feature.featureName}
                      onChange={(e) => setFeature(index, { ...feature, featureName: e.target.value })}
                      maxLength={100}
                      aria-label={`Feature ${index + 1} name`}
                    />
                    <button
                      type="button"
                      className={styles.dangerBtn}
                      onClick={() => removeFeatureRow(index)}
                      disabled={form.features.length === 1}
                      title={form.features.length === 1 ? 'A category needs at least one feature' : 'Remove feature'}
                      aria-label={`Remove feature ${index + 1}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <FeatureRuleToggles value={feature} onChange={(next) => setFeature(index, next)} compact />
                </div>
              ))}
            </div>
          </>
        )}
      </form>
    </CategoryModal>
  );
};

export default CategoryFormModal;
