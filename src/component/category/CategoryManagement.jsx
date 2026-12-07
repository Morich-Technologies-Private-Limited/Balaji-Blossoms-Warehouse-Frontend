import { useEffect, useState } from 'react';
import { Package, Pencil, Trash2, X } from 'lucide-react';
import styles from '../supervisor/SupervisorActivity.module.css';
import { fetchCategories, addCategory, updateCategory, deleteCategory } from '../../api/categoryApi';
import { notify, confirmAction } from '../utils/feedback';

const EMPTY_FORM = { categoryId: null, categoryName: '', description: '', regenerable: false, usable: true, damageReturnToStore: false };

const FLAGS = [
  {
    key: 'regenerable',
    label: 'Reusable (regenerable)',
    help: 'Used quantity can be regenerated back into stock. Off = single time use: once used it can never go back to stock.',
  },
  {
    key: 'usable',
    label: 'Usable',
    help: 'Stock can be marked as used. Off = it can only stay in stock or be marked damaged.',
  },
  {
    key: 'damageReturnToStore',
    label: 'Damaged items return to store',
    help: 'Supervisor can request the store to take back damaged items; on manager approval they are removed from the supervisor (store stock unchanged, audit record kept).',
  },
];

/**
 * Product categories: user defined, every product belongs to exactly one.
 * The flags decide what supervisors can do with the stock of the category's products.
 */
const CategoryManagement = () => {
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const response = await fetchCategories();
      setCategories(response.data.payload || []);
    } catch (error) {
      notify.error(error.message);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const isEdit = form.categoryId !== null;

  const save = async () => {
    if (!form.categoryName.trim()) {
      notify.warning('Enter a category name');
      return;
    }
    try {
      setSaving(true);
      const response = isEdit ? await updateCategory(form) : await addCategory(form);
      notify.success(response.data.message || 'Category saved');
      setForm(EMPTY_FORM);
      await load();
    } catch (error) {
      notify.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (category) => {
    const confirmed = await confirmAction(`Delete category ${category.categoryName}?`, { title: 'Delete category', confirmText: 'Delete', danger: true });
    if (!confirmed) return;
    try {
      const response = await deleteCategory(category.categoryId);
      notify.success(response.data.message || 'Category deleted');
      if (form.categoryId === category.categoryId) setForm(EMPTY_FORM);
      await load();
    } catch (error) {
      notify.error(error.message);
    }
  };

  const yesNo = (value) => (
    <span className={`${styles.badge} ${value ? styles.ok : styles.expired}`}>{value ? 'Yes' : 'No'}</span>
  );

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.headerRow}>
          <h1 className={styles.title}>Product Categories</h1>
          <span className={styles.headerMeta}>Every product belongs to one category</span>
        </div>
      </div>

      <div className={styles.mainContent}>
        <div className={styles.card}>
          <h3 className={styles.cardTitle}>{isEdit ? `Edit ${form.categoryName || 'category'}` : 'Add Category'}</h3>
          <div className={styles.formGrid}>
            <input
              className={styles.input}
              placeholder="Category name *"
              value={form.categoryName}
              onChange={(e) => setForm({ ...form, categoryName: e.target.value })}
            />
            <input
              className={styles.input}
              placeholder="Description (optional)"
              value={form.description || ''}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div style={{ display: 'grid', gap: 10, marginTop: 14 }}>
            {FLAGS.map(flag => (
              <label key={flag.key} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  style={{ marginTop: 4 }}
                  checked={!!form[flag.key]}
                  onChange={(e) => setForm({ ...form, [flag.key]: e.target.checked })}
                />
                <span>
                  <strong>{flag.label}</strong>
                  <br />
                  <small className={styles.muted}>{flag.help}</small>
                </span>
              </label>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
            <button className={styles.primaryBtn} onClick={save} disabled={saving}>
              {saving ? 'Saving...' : isEdit ? 'Update Category' : 'Add Category'}
            </button>
            {isEdit && (
              <button className={styles.secondaryBtn} onClick={() => setForm(EMPTY_FORM)} disabled={saving}>
                <X size={14} /> Cancel edit
              </button>
            )}
          </div>
        </div>

        <div className={styles.tableCard}>
          <div className={styles.tableContainer}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Type</th>
                  <th>Usable</th>
                  <th>Damage Return</th>
                  <th>Products</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {categories.length ? categories.map(category => (
                  <tr key={category.categoryId}>
                    <td>
                      <strong>{category.categoryName}</strong>
                      {category.description && <><br /><small className={styles.muted}>{category.description}</small></>}
                    </td>
                    <td>{category.regenerable ? 'Reusable' : 'Single time use'}</td>
                    <td>{yesNo(category.usable)}</td>
                    <td>{yesNo(category.damageReturnToStore)}</td>
                    <td>{category.productCount ?? 0}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className={styles.iconBtn} onClick={() => setForm({ ...EMPTY_FORM, ...category })} title="Edit">
                          <Pencil size={15} /> Edit
                        </button>
                        <button className={styles.iconBtn} onClick={() => remove(category)} title="Delete"
                          disabled={category.productCount > 0}>
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={6} className={styles.emptyRow}>
                      <Package size={40} />
                      <p>No categories yet.</p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CategoryManagement;
