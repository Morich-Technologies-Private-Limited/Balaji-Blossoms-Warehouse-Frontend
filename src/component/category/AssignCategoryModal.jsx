import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import styles from '../supervisor/SupervisorActivity.module.css';
import { fetchCategories, assignCategoryToProducts } from '../../api/categoryApi';
import { notify } from '../utils/feedback';
import FeatureOptions from './FeatureOptions';
import { findFeature } from './categoryConstants';

/**
 * Pop up: choose a category feature and move the given products to it.
 * products: [{ productId, productName, categoryName?, featureName? }]. onDone(category, feature) after a successful move.
 */
const AssignCategoryModal = ({ products, onClose, onDone }) => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [featureId, setFeatureId] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    fetchCategories()
      .then(response => alive && setCategories(response.data.payload || []))
      .catch(error => notify.error(error.message))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && !saving && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, saving]);

  const { category, feature } = findFeature(categories, featureId);

  const apply = async () => {
    if (!category) {
      notify.warning('Choose a category feature');
      return;
    }
    try {
      setSaving(true);
      const response = await assignCategoryToProducts(category.categoryId, feature.featureId, products.map(p => p.productId));
      notify.success(response.data.message || 'Category assigned');
      onDone?.(category, feature);
    } catch (error) {
      notify.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={() => !saving && onClose()}
      style={{
        position: 'fixed', inset: 0, zIndex: 1050, background: 'rgba(15, 23, 42, 0.45)',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="assign-category-title"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#fff', borderRadius: 12, width: 'min(520px, 100%)', maxHeight: '90vh',
          display: 'flex', flexDirection: 'column', boxShadow: '0 20px 50px rgba(0,0,0,0.25)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid #e5e7eb' }}>
          <h3 id="assign-category-title" style={{ margin: 0, fontSize: '1.15rem' }}>
            Assign Category ({products.length} product{products.length === 1 ? '' : 's'})
          </h3>
          <button className={styles.iconBtn} onClick={onClose} disabled={saving} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: '16px 20px', overflowY: 'auto' }}>
          <label htmlFor="assign-category-select" style={{ fontWeight: 600, display: 'block', marginBottom: 6 }}>Category / Feature</label>
          <select
            id="assign-category-select"
            className={styles.input}
            style={{ width: '100%' }}
            value={featureId}
            onChange={(e) => setFeatureId(e.target.value)}
            disabled={loading || saving}
            autoFocus
          >
            <option value="">{loading ? 'Loading categories...' : 'Choose a category feature'}</option>
            <FeatureOptions categories={categories} />
          </select>
          {(feature?.description || category?.description) && <small className={styles.muted}>{feature?.description || category.description}</small>}

          <div style={{ fontWeight: 600, margin: '16px 0 6px' }}>Selected products</div>
          <div style={{ border: '1px solid #e5e7eb', borderRadius: 8, maxHeight: 220, overflowY: 'auto' }}>
            {products.map(p => (
              <div key={p.productId} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '6px 10px', borderBottom: '1px solid #f1f5f9' }}>
                <span>#{p.productId} {p.productName}</span>
                <span className={styles.muted}>{p.categoryName ? `${p.categoryName}${p.featureName ? ` / ${p.featureName}` : ''}` : 'No category'}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, padding: '14px 20px', borderTop: '1px solid #e5e7eb' }}>
          <button className={styles.secondaryBtn} onClick={onClose} disabled={saving}>Cancel</button>
          <button className={styles.primaryBtn} onClick={apply} disabled={saving || !category}>
            {saving ? 'Applying...' : 'Apply'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default AssignCategoryModal;
