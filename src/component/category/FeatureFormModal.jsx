import { useState } from 'react';
import styles from './Category.module.css';
import CategoryModal from './CategoryModal';
import FeatureRuleToggles from './FeatureRuleToggles';
import { addFeature, updateFeature } from '../../api/categoryApi';
import { notify } from '../utils/feedback';
import { EMPTY_FEATURE } from './categoryConstants';

// Pop up: add a feature to `category`, or edit `feature` when given. onSaved() after saving.
const FeatureFormModal = ({ category, feature, onClose, onSaved }) => {
  const [form, setForm] = useState({ ...EMPTY_FEATURE, ...feature, categoryId: category.categoryId });
  const [saving, setSaving] = useState(false);
  const isEdit = form.featureId !== null && form.featureId !== undefined;

  const save = async (e) => {
    e?.preventDefault();
    if (!form.featureName.trim()) {
      notify.warning('Enter a feature name');
      return;
    }
    try {
      setSaving(true);
      const response = isEdit ? await updateFeature(form) : await addFeature(form);
      notify.success(response.data.message || 'Feature saved');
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
      <button type="submit" form="feature-form" className={styles.btnPrimary} disabled={saving}>
        {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Feature'}
      </button>
    </>
  );

  return (
    <CategoryModal
      title={isEdit ? `Edit ${category.categoryName} / ${feature.featureName}` : `New Feature in ${category.categoryName}`}
      subtitle={isEdit ? 'Changes apply to every product of this feature from now on' : 'Set what supervisors can do with products of this feature'}
      busy={saving}
      onClose={onClose}
      footer={footer}
    >
      <form id="feature-form" onSubmit={save}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="feature-name">Feature name *</label>
          <input
            id="feature-name"
            className={styles.input}
            placeholder="e.g. Reusable, Single use, Display only"
            value={form.featureName}
            onChange={(e) => setForm({ ...form, featureName: e.target.value })}
            maxLength={100}
            autoFocus
          />
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="feature-description">Description</label>
          <input
            id="feature-description"
            className={styles.input}
            placeholder="Optional"
            value={form.description || ''}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
        </div>

        <div className={styles.label} style={{ marginBottom: '0.5rem' }}>Rules</div>
        <FeatureRuleToggles value={form} onChange={setForm} />
      </form>
    </CategoryModal>
  );
};

export default FeatureFormModal;
