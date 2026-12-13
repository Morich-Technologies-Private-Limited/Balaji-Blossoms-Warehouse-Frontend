import { useEffect, useState } from 'react';
import { Package, Search } from 'lucide-react';
import styles from './Category.module.css';
import CategoryModal from './CategoryModal';
import { fetchProductsWithCategory, assignCategoryToProducts } from '../../api/categoryApi';
import { notify, confirmAction } from '../utils/feedback';
import FeatureOptions from './FeatureOptions';
import { findFeature } from './categoryConstants';

const NO_CATEGORY = 'none';

/**
 * Pop up: tick several products (or select all shown) and move them to one category.
 * initialFilter: category id (string) to show first, e.g. when opened from a category row.
 * onChanged() after a move so the category list can refresh its product counts.
 */
const CategoryProductAssign = ({ categories, initialFilter = '', initialTarget = '', onChanged, onClose }) => {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState(initialFilter); // '' = all, 'none' = without category, else id
  const [selected, setSelected] = useState(() => new Set());
  const [targetFeatureId, setTargetFeatureId] = useState(() => {
    const features = categories.find(c => String(c.categoryId) === initialTarget)?.features || [];
    return features.length === 1 ? String(features[0].featureId) : '';
  });
  const [saving, setSaving] = useState(false);

  const load = () =>
    fetchProductsWithCategory()
      .then(response => setProducts(response.data.payload || []))
      .catch(error => notify.error(error.message))
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
  }, []);

  const key = search.trim().toLowerCase();
  const visible = products.filter(p =>
    (!filterCategory ||
      (filterCategory === NO_CATEGORY ? !p.categoryId : String(p.categoryId) === filterCategory)) &&
    (!key || String(p.productId).includes(key) || p.productName?.toLowerCase().includes(key) ||
      p.categoryName?.toLowerCase().includes(key) || p.featureName?.toLowerCase().includes(key))
  );

  const allVisibleSelected = visible.length > 0 && visible.every(p => selected.has(p.productId));

  const toggle = (productId) => {
    const next = new Set(selected);
    if (next.has(productId)) next.delete(productId);
    else next.add(productId);
    setSelected(next);
  };

  const toggleAllVisible = () => {
    const next = new Set(selected);
    visible.forEach(p => (allVisibleSelected ? next.delete(p.productId) : next.add(p.productId)));
    setSelected(next);
  };

  const { category: target, feature: targetFeature } = findFeature(categories, targetFeatureId);

  const assign = async () => {
    if (!selected.size || !target) return;
    const confirmed = await confirmAction(
      `Move ${selected.size} product${selected.size === 1 ? '' : 's'} to ${target.categoryName} / ${targetFeature.featureName}? ` +
      'Their supervisor stock follows the new feature rules from now on.',
      { title: 'Assign category', confirmText: 'Assign' }
    );
    if (!confirmed) return;
    try {
      setSaving(true);
      const response = await assignCategoryToProducts(target.categoryId, targetFeature.featureId, [...selected]);
      notify.success(response.data.message || 'Category assigned');
      setSelected(new Set());
      await Promise.all([load(), onChanged?.()]);
    } catch (error) {
      notify.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const footer = (
    <>
      <span className={styles.selectedCount}>
        {selected.size} selected
        {selected.size > 0 && (
          <button className={styles.countLink} style={{ fontSize: '0.85rem', marginLeft: 10, fontWeight: 600 }}
            onClick={() => setSelected(new Set())} disabled={saving}>
            Clear
          </button>
        )}
      </span>
      <select
        className={styles.input}
        style={{ width: 'auto', minWidth: 300 }}
        value={targetFeatureId}
        onChange={(e) => setTargetFeatureId(e.target.value)}
        aria-label="Category feature to move the selected products to"
      >
        <option value="">Move to category / feature...</option>
        <FeatureOptions categories={categories} />
      </select>
      <button className={styles.btnOutline} onClick={onClose} disabled={saving}>Close</button>
      <button className={styles.btnPrimary} onClick={assign} disabled={saving || !selected.size || !target}>
        {saving ? 'Assigning...' : `Assign${selected.size ? ` ${selected.size}` : ''}`}
      </button>
    </>
  );

  return (
    <CategoryModal
      title="Assign Products to Category"
      subtitle="Tick the products, choose a category feature at the bottom and click Assign"
      width={1000}
      busy={saving}
      onClose={onClose}
      footer={footer}
    >
      <div className={styles.assignBar}>
        <div className={styles.search}>
          <Search size={18} color="#64748b" />
          <input
            placeholder="Search product code, name, category or feature"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoFocus
          />
        </div>
        <select
          className={styles.input}
          style={{ flex: '0 1 240px' }}
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          aria-label="Show products of"
        >
          <option value="">All categories</option>
          <option value={NO_CATEGORY}>Without category</option>
          {categories.map(c => (
            <option key={c.categoryId} value={String(c.categoryId)}>{c.categoryName}</option>
          ))}
        </select>
      </div>

      <div className={styles.productList}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th style={{ width: 48 }}>
                <input
                  type="checkbox"
                  checked={allVisibleSelected}
                  onChange={toggleAllVisible}
                  disabled={!visible.length}
                  title="Select all shown"
                  aria-label="Select all shown products"
                />
              </th>
              <th>Item Code</th>
              <th>Item Name</th>
              <th>Unit Type</th>
              <th>Current Category / Feature</th>
            </tr>
          </thead>
          <tbody>
            {visible.length ? visible.map(p => (
              <tr
                key={p.productId}
                onClick={() => toggle(p.productId)}
                className={selected.has(p.productId) ? styles.selectedRow : undefined}
                style={{ cursor: 'pointer' }}
              >
                <td>
                  <input
                    type="checkbox"
                    checked={selected.has(p.productId)}
                    onChange={() => toggle(p.productId)}
                    onClick={(e) => e.stopPropagation()}
                    aria-label={`Select ${p.productName}`}
                  />
                </td>
                <td>{p.productId}</td>
                <td>{p.productName}</td>
                <td className={styles.muted}>{p.category || '-'}</td>
                <td>{p.categoryName
                  ? <span className={styles.chipBlue}>{p.categoryName}{p.featureName ? ` / ${p.featureName}` : ''}</span>
                  : <span className={styles.muted}>None</span>}</td>
              </tr>
            )) : (
              <tr>
                <td colSpan={5} className={styles.empty}>
                  <Package size={36} />
                  <p>{loading ? 'Loading products...' : 'No products found.'}</p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className={styles.muted} style={{ marginTop: 8 }}>
        Showing {visible.length} of {products.length} products
      </div>
    </CategoryModal>
  );
};

export default CategoryProductAssign;
