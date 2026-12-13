import { useEffect, useState } from 'react';
import { Package, Pencil, Plus, Search, Tags, Trash2, ListChecks } from 'lucide-react';
import styles from './Category.module.css';
import { fetchCategories, deleteCategory } from '../../api/categoryApi';
import { notify, confirmAction } from '../utils/feedback';
import CategoryFormModal from './CategoryFormModal';
import { EMPTY_CATEGORY } from './categoryConstants';
import CategoryProductAssign from './CategoryProductAssign';

/**
 * Product categories: user defined, every product belongs to exactly one.
 * The rules decide what supervisors can do with the stock of the category's products.
 * New / edit category and assigning products open as pop ups.
 */
const CategoryManagement = () => {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState(null); // category being added / edited (pop up)
  const [assign, setAssign] = useState(null);   // { filter, target } when the assign pop up is open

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
  const totalProducts = categories.reduce((sum, c) => sum + (c.productCount || 0), 0);
  const reusableCount = categories.filter(c => c.regenerable).length;

  const rules = (c) => (
    <div className={styles.chips}>
      <span className={c.regenerable ? styles.chipGreen : styles.chipAmber}>
        {c.regenerable ? 'Reusable' : 'Single time use'}
      </span>
      <span className={c.usable ? styles.chipBlue : styles.chipGray}>
        {c.usable ? 'Usable' : 'Not usable'}
      </span>
      <span className={c.damageReturnToStore ? styles.chipBlue : styles.chipGray}>
        {c.damageReturnToStore ? 'Damage return' : 'No damage return'}
      </span>
    </div>
  );

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Product Categories</h1>
          <p className={styles.subtitle}>Every product belongs to one category. Its rules decide what supervisors can do with the stock.</p>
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
            <div className={styles.statLabel}>Reusable / Single use</div>
            <div className={styles.statValue}>{reusableCount} / {categories.length - reusableCount}</div>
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
                  <th>Rules</th>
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
                    <td>{rules(c)}</td>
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
