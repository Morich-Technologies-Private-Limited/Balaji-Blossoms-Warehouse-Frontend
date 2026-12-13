import { useEffect, useState } from 'react';
import { Download, RefreshCw } from 'lucide-react';
import styles from './SupervisorActivity.module.css';
import { fetchSupervisorStockReport, exportSupervisorStockReport } from '../../api/supervisorReportApi';
import { fetchSupervisors } from '../../api/supervisorApi';
import { getSessionData } from '../utils/getSessionData';
import { useStores } from '../../context/StoreContext';
import { UNIT_LABEL, formatQuantity } from '../utils/units';
import { notify } from '../utils/feedback';

const qty = (value) => Number(value) || 0;

const TABS = [
  { key: 'stock', label: 'Stock Wise' },
  { key: 'supervisor', label: 'Supervisor Wise' },
];

const matches = (key, row) =>
  !key ||
  String(row.productId).includes(key) ||
  row.productName?.toLowerCase().includes(key) ||
  row.categoryName?.toLowerCase().includes(key) ||
  row.featureName?.toLowerCase().includes(key) ||
  row.supervisorName?.toLowerCase().includes(key) ||
  row.storeName?.toLowerCase().includes(key);

const QtyCell = ({ value, unit, tone }) => (
  <td className={qty(value) > 0 ? tone : styles.muted}>{formatQuantity(qty(value), unit)}</td>
);

/**
 * Supervisor Stock Report: what supervisors hold in Stock / Used / Damaged.
 * Stock wise = one line per item summed over supervisors, Supervisor wise = one line per supervisor and item.
 * Both export to Excel. Admin picks a store (or all stores); managers see their own store.
 */
const SupervisorStockReport = () => {
  const { role } = getSessionData();
  const isAdmin = role === 'ADMIN';
  const { stores } = useStores();

  const [tab, setTab] = useState('stock');
  const [storeId, setStoreId] = useState('');          // admin only, '' = all stores
  const [supervisorId, setSupervisorId] = useState(''); // supervisor wise filter
  const [search, setSearch] = useState('');
  const [reloadCount, setReloadCount] = useState(0);
  const [exporting, setExporting] = useState(false);

  // results are remembered with the request they answer, so "loading" needs no extra state
  const requestKey = `${tab}|${storeId}|${tab === 'supervisor' ? supervisorId : ''}|${reloadCount}`;
  const [result, setResult] = useState({ key: null, rows: [] });
  const loading = result.key !== requestKey;

  const supervisorStore = isAdmin ? storeId : 'own';
  const [supervisorList, setSupervisorList] = useState({ store: null, list: [] });
  const supervisors = supervisorList.store === supervisorStore ? supervisorList.list : [];

  useEffect(() => {
    let alive = true;
    const [kind, , supervisor] = requestKey.split('|');
    fetchSupervisorStockReport(kind, storeId, kind === 'supervisor' ? supervisor : '')
      .then(rows => alive && setResult({ key: requestKey, rows }))
      .catch(error => {
        if (!alive) return;
        notify.error(error.message);
        setResult({ key: requestKey, rows: [] });
      });
    return () => { alive = false; };
  }, [requestKey, storeId]);

  // supervisor filter options: the chosen store's supervisors (admin needs a store first)
  useEffect(() => {
    if (!supervisorStore) return;
    let alive = true;
    fetchSupervisors(isAdmin ? supervisorStore : undefined)
      .then(response => alive && setSupervisorList({ store: supervisorStore, list: response.data.payload || [] }))
      .catch(error => console.error('Failed to load supervisors', error));
    return () => { alive = false; };
  }, [supervisorStore, isAdmin]);

  const changeStore = (value) => {
    setStoreId(value);
    setSupervisorId('');
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const exported = await exportSupervisorStockReport(tab, storeId, tab === 'supervisor' ? supervisorId : '');
      if (exported) notify.success('Report exported');
      else notify.error('Nothing to export');
    } catch (error) {
      notify.error(error.message);
    } finally {
      setExporting(false);
    }
  };

  const key = search.trim().toLowerCase();
  const rows = loading ? [] : result.rows.filter(row => matches(key, row));
  const storeLabel = isAdmin
    ? (stores.find(s => String(s.storeId) === String(storeId))?.storeName || 'All stores')
    : 'Your store';
  const supervisorCount = new Set(result.rows.map(r => r.supervisorId).filter(Boolean)).size;

  const emptyRow = (colSpan) => (
    <tr>
      <td colSpan={colSpan} className={styles.muted} style={{ textAlign: 'center', padding: '2rem' }}>
        {loading ? 'Loading...' : key ? 'No matching rows.' : 'No supervisor stock found.'}
      </td>
    </tr>
  );

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.headerRow}>
          <h1 className={styles.title}>Supervisor Stock Report</h1>
          {isAdmin && (
            <select className={styles.storeSelect} value={storeId} onChange={(e) => changeStore(e.target.value)}>
              <option value="">All stores</option>
              {stores.map(store => (
                <option key={store.storeId} value={store.storeId}>{store.storeName}</option>
              ))}
            </select>
          )}
        </div>
        <div className={styles.headerMeta}>
          {storeLabel} · {loading ? '…' : `${result.rows.length} line${result.rows.length === 1 ? '' : 's'}`}
          {tab === 'supervisor' && !loading && ` · ${supervisorCount} supervisor${supervisorCount === 1 ? '' : 's'}`}
        </div>
      </div>

      <div className={styles.mainContent}>
        <div className={styles.card}>
          <div className={styles.selectorRow} style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              className={styles.input}
              style={{ flex: '2 1 220px' }}
              placeholder="Search item, category, supervisor or store"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {tab === 'supervisor' && (
              <select
                className={styles.input}
                style={{ flex: '1 1 200px' }}
                value={supervisorId}
                onChange={(e) => setSupervisorId(e.target.value)}
                disabled={!supervisorStore}
                title={supervisorStore ? '' : 'Select a store to filter by supervisor'}
              >
                <option value="">{supervisorStore ? 'All supervisors' : 'All supervisors (select a store to filter)'}</option>
                {supervisors.map(s => (
                  <option key={s.supervisorId} value={s.supervisorId}>{s.name} - {s.phoneNumber}</option>
                ))}
              </select>
            )}
            <button className={styles.secondaryBtn} onClick={() => setReloadCount(c => c + 1)} disabled={loading}>
              <RefreshCw size={16} /> Refresh
            </button>
            <button className={styles.primaryBtn} onClick={handleExport} disabled={exporting || loading || !result.rows.length}>
              <Download size={16} /> {exporting ? 'Exporting...' : 'Export Excel'}
            </button>
          </div>
        </div>

        <div className={styles.tableCard}>
          <div className={styles.tabs}>
            {TABS.map(t => (
              <button
                key={t.key}
                className={`${styles.tab} ${tab === t.key ? styles.activeTab : ''}`}
                onClick={() => setTab(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className={styles.tableContainer}>
            {tab === 'stock' ? (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Item Code</th>
                    <th>Item Name</th>
                    <th>Category</th>
                    <th>Packing</th>
                    <th>Supervisors</th>
                    <th>Stock</th>
                    <th>Used</th>
                    <th>Damaged</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length ? rows.map(row => (
                    <tr key={row.packingId}>
                      <td>{row.productId}</td>
                      <td>{row.productName}</td>
                      <td>{row.categoryName || '-'}{row.featureName ? ` / ${row.featureName}` : ''}{row.regenerable ? ' (Reusable)' : ''}</td>
                      <td>{row.packingSize} {UNIT_LABEL[row.packingUnit]}</td>
                      <td>{row.supervisorCount}</td>
                      <QtyCell value={row.stockQuantity} unit={row.packingUnit} tone={styles.positive} />
                      <QtyCell value={row.usedQuantity} unit={row.packingUnit} tone={styles.negative} />
                      <QtyCell value={row.damagedQuantity} unit={row.packingUnit} tone={styles.negative} />
                      <td><strong>{formatQuantity(qty(row.totalQuantity), row.packingUnit)}</strong></td>
                    </tr>
                  )) : emptyRow(9)}
                </tbody>
              </table>
            ) : (
              <table className={styles.table}>
                <thead>
                  <tr>
                    {isAdmin && !storeId && <th>Store</th>}
                    <th>Supervisor</th>
                    <th>Item Code</th>
                    <th>Item Name</th>
                    <th>Category</th>
                    <th>Packing</th>
                    <th>Stock</th>
                    <th>Used</th>
                    <th>Damaged</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length ? rows.map(row => (
                    <tr key={`${row.supervisorId}-${row.storeId}-${row.packingId}`}>
                      {isAdmin && !storeId && <td>{row.storeName}</td>}
                      <td>{row.supervisorName}</td>
                      <td>{row.productId}</td>
                      <td>{row.productName}</td>
                      <td>{row.categoryName || '-'}{row.featureName ? ` / ${row.featureName}` : ''}{row.regenerable ? ' (Reusable)' : ''}</td>
                      <td>{row.packingSize} {UNIT_LABEL[row.packingUnit]}</td>
                      <QtyCell value={row.stockQuantity} unit={row.packingUnit} tone={styles.positive} />
                      <QtyCell value={row.usedQuantity} unit={row.packingUnit} tone={styles.negative} />
                      <QtyCell value={row.damagedQuantity} unit={row.packingUnit} tone={styles.negative} />
                      <td><strong>{formatQuantity(qty(row.totalQuantity), row.packingUnit)}</strong></td>
                    </tr>
                  )) : emptyRow(isAdmin && !storeId ? 10 : 9)}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default SupervisorStockReport;
