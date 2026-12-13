import { useEffect, useState } from 'react';
import { Package, Pencil, Plus, Search, Tags, Trash2, ListChecks } from 'lucide-react';
import styles from './Category.module.css';
import { fetchCategories, deleteCategory, deleteFeature } from '../../api/categoryApi';
import { notify, confirmAction } from '../utils/feedback';
import CategoryFormModal from './CategoryFormModal';
import FeatureFormModal from './FeatureFormModal';
import { EMPTY_CATEGORY } from './categoryConstants';
import CategoryProductAssign from './CategoryProductAssign';

/**
 * Product categories: user defined, every product belongs to exactly one category and one feature in it.
 * A category holds several features; each feature's rules decide what supervisors can do with its products' stock.
 * New / edit category and assigning products open as pop ups.
 */
const CategoryManagement = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null); // category being added / edited (pop up)
  const [assign, setAssign] = useState(null);   // { filter, target } when the assign pop up is open
  const [editingFeature, setEditingFeature] = useState(null); // { category, feature|null } when the feature pop up is open

  const load = () =>
    fetchCategories()
      .then(response => setCategories(response.data.payload || []))
      .catch(error => notify.error(error.message))
      .finally(() => setLoading(false));

  useEffect(() => {
    load();
  }, []);

  const remove = async (category) => {
    const confirmed = await confirmAction(`Delete category ${category.categoryName}?`, { title: 'Delete category', confirmText: 'Delete', danger: true });
    if (!confirmed) return;
    try {
      const response = await deleteCategory(category.categoryId);
      notify.success(response.data.message || 'Category deleted');
      await load();
    } catch (error) {
      notify.error(error.message);
    }
  };

  const key = search.trim().toLowerCase();
  const visible = categories.filter(c =>
    !key || c.categoryName?.toLowerCase().includes(key) || c.description?.toLowerCase().includes(key)
  );
  const removeFeature = async (category, feature) => {
    const confirmed = await confirmAction(`Delete feature ${feature.featureName} from ${category.categoryName}?`,
      { title: 'Delete feature', confirmText: 'Delete', danger: true });
    if (!confirmed) return;
    try {
      const response = await deleteFeature(feature.featureId);
      notify.success(response.data.message || 'Feature deleted');
      await load();
    } catch (error) {
      notify.error(error.message);
    }
  };

  const totalProducts = categories.reduce((sum, c) => sum + (c.productCount || 0), 0);
  const allFeatures = categories.flatMap(c => c.features || []);
  const reusableCount = allFeatures.filter(f => f.regenerable).length;

  const rules = (f) => (
    <div className={styles.chips}>
      <span className={f.regenerable ? styles.chipGreen : styles.chipAmber}>
        {f.regenerable ? 'Reusable' : 'Single time use'}
      </span>
      <span className={f.usable ? styles.chipBlue : styles.chipGray}>
        {f.usable ? 'Usable' : 'Not usable'}
      </span>
      <span className={f.damageReturnToStore ? styles.chipBlue : styles.chipGray}>
        {f.damageReturnToStore ? 'Damage return' : 'No damage return'}
      </span>
    </div>
  );

  const features = (c) => {
    const list = c.features || [];
    return (
      <div className={styles.featureRows}>
        {list.map(f => (
          <div key={f.featureId} className={styles.featureRow}>
            <span className={styles.featureName} title={f.description || undefined}>{f.featureName}</span>
            {rules(f)}
            <span className={styles.featureCount}>
              {f.productCount ?? 0} product{f.productCount === 1 ? '' : 's'}
            </span>
            <span className={styles.featureActions}>
              <button className={styles.smallBtn} onClick={() => setEditingFeature({ category: c, feature: f })}
                title={`Edit ${f.featureName}`} aria-label={`Edit feature ${f.featureName}`}>
                <Pencil size={13} />
              </button>
              <button
                className={styles.smallDangerBtn}
                onClick={() => removeFeature(c, f)}
                disabled={f.productCount > 0 || list.length === 1}
                title={f.productCount > 0 ? 'Move its products to another feature first'
                  : list.length === 1 ? 'A category needs at least one feature' : `Delete ${f.featureName}`}
                aria-label={`Delete feature ${f.featureName}`}
              >
                <Trash2 size={13} />
              </button>
            </span>
          </div>
        ))}
        <div>
          <button className={styles.smallBtn} onClick={() => setEditingFeature({ category: c, feature: null })}>
            <Plus size={13} /> Add feature
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Product Categories</h1>
          <p className={styles.subtitle}>Every product belongs to one feature of a category. The feature's rules decide what supervisors can do with the stock.</p>
        </div>
        <div className={styles.headerActions}>
          <button className={styles.btnGhost} onClick={() => setAssign({ filter: '', target: '' })}>
            <ListChecks size={18} /> Assign Products to Category
          </button>
          <button className={styles.btnLight} onClick={() => setEditing(EMPTY_CATEGORY)}>
            <Plus size={18} /> New Category
          </button>
        </div>
      </div>

      <div className={styles.content}>
        <div className={styles.stats}>
          <div className={styles.stat}>
            <div className={styles.statLabel}>Categories</div>
            <div className={styles.statValue}>{categories.length}</div>
          </div>
          <div className={styles.stat}>
            <div className={styles.statLabel}>Products categorised</div>
            <div className={styles.statValue}>{totalProducts}</div>
          </div>
          <div className={styles.stat}>
            <div className={styles.statLabel}>Features</div>
            <div className={styles.statValue}>{allFeatures.length}</div>
          </div>
          <div className={styles.stat}>
            <div className={styles.statLabel}>Reusable / Single use features</div>
            <div className={styles.statValue}>{reusableCount} / {allFeatures.length - reusableCount}</div>
          </div>
        </div>

        <div className={styles.card}>
          <div className={styles.toolbar}>
            <div className={styles.search}>
              <Search size={18} color="#64748b" />
              <input placeholder="Search categories" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Features &amp; Rules</th>
                  <th className={styles.center}>Products</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.length ? visible.map(c => (
                  <tr key={c.categoryId}>
                    <td>
                      <div className={styles.categoryName}>{c.categoryName}</div>
                      {c.description && <div className={styles.muted}>{c.description}</div>}
                    </td>
                    <td style={{ minWidth: 420 }}>{features(c)}</td>
                    <td className={styles.center}>
                      <button
                        className={styles.countLink}
                        title={`Show products of ${c.categoryName}`}
                        onClick={() => setAssign({ filter: String(c.categoryId), target: '' })}
                      >
                        {c.productCount ?? 0}
                      </button>
                    </td>
                    <td>
                      <div className={styles.rowActions}>
                        <button
                          className={styles.iconBtn}
                          onClick={() => setAssign({ filter: '', target: String(c.categoryId) })}
                          title={`Move products into ${c.categoryName}`}
                        >
                          <Tags size={15} /> Add products
                        </button>
                        <button className={styles.iconBtn} onClick={() => setEditing(c)} title="Edit">
                          <Pencil size={15} /> Edit
                        </button>
                        <button
                          className={styles.dangerBtn}
                          onClick={() => remove(c)}
                          disabled={c.productCount > 0}
                          title={c.productCount > 0 ? 'Move its products to another category first' : 'Delete'}
                          aria-label={`Delete ${c.categoryName}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={4} className={styles.empty}>
                      <Package size={40} />
                      <p>{loading ? 'Loading categories...' : key ? 'No matching categories.' : 'No categories yet.'}</p>
                      {!loading && !key && (
                        <button className={styles.btnPrimary} onClick={() => setEditing(EMPTY_CATEGORY)}>
                          <Plus size={18} /> Create the first category
                        </button>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {editing && (
        <CategoryFormModal
          category={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null);
            await load();
          }}
        />
      )}

      {editingFeature && (
        <FeatureFormModal
          category={editingFeature.category}
          feature={editingFeature.feature}
          onClose={() => setEditingFeature(null)}
          onSaved={async () => {
            setEditingFeature(null);
            await load();
          }}
        />
      )}

      {assign && (
        <CategoryProductAssign
          categories={categories}
          initialFilter={assign.filter}
          initialTarget={assign.target}
          onChanged={load}
          onClose={() => setAssign(null)}
        />
      )}
    </div>
  );
};

export default CategoryManagement;
