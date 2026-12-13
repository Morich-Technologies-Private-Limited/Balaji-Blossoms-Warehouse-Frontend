import { useState, useEffect, useMemo, useCallback } from 'react';
import { Plus, Search, Pencil, FileDown, XCircle, Trash2, ArrowUpRight, ArrowDownLeft } from 'lucide-react';
import styles from './FriendlyStore.module.css';
import {
  fetchFriendlyStores, addFriendlyStore, updateFriendlyStore, fetchFriendlyStoreLedger,
  addFriendlyStoreEntry, cancelFriendlyStoreEntry, fetchFriendlyStoreProducts, downloadFriendlyChallan,
} from '../../api/friendlyStoreApi';
import { fetchAllStores } from '../../api/fetchAllStores';
import { getSessionData } from '../utils/getSessionData';
import { UNIT_LABEL, formatQuantity, unitsFor, convertUnit, round3, isCountUnit, hasLoosePieces, packsToStock, piecesToStock, packName, PIECES_LABEL } from '../utils/units';
import { formatDate, formatDateTime } from '../utils/date';
import { notify, confirmAction } from '../utils/feedback';

/*
 * Friendly store = external store without login. Users write in / out entries by hand:
 *   OUT -> we sent products to the friendly store, IN -> we received products from it.
 * Every entry has its own challan (FS-n) and the balance is worked out from these entries only.
 * Completely separate from our inventory, transfer history and supervisor history.
 */

const SMALL_UNITS = ['GRAM', 'MILLILITER'];

const todayIso = () => {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

const EMPTY_STORE = { storeName: '', contactPerson: '', contactNo: '', emailId: '', addressLine1: '', addressLine2: '', gstNo: '', remark: '', storeId: '' };

const emptyEntry = () => ({
  entryType: 'OUT', entryDate: todayIso(), personName: '', personContact: '',
  driverName: '', driverContact: '', vehicleNumber: '', remark: '',
});

const packingLabel = (p) => `${p.packingSize} ${UNIT_LABEL[p.packingUnit] || p.packingUnit}`;

// count units of size 1 (NOS) can only be entered one way
const singleInputType = (line) => isCountUnit(line.packingUnit) && !hasLoosePieces(line.packingUnit, line.packingSize);

// quantity in the packing unit, or null when nothing valid is entered
const lineQuantity = (line) => {
  if (line.value === '' || Number(line.value) <= 0) return null;
  let quantity;
  if (line.type === 'bags') quantity = packsToStock(line.value, line.packingUnit, line.packingSize);
  else if (isCountUnit(line.packingUnit)) quantity = piecesToStock(line.value, line.packingSize);
  else quantity = convertUnit(line.value, line.unit, line.packingUnit);
  return round3(quantity);
};

const balanceText = (quantity, bags, unit) => {
  const q = Number(quantity) || 0;
  if (q === 0) return 'Settled';
  return `${formatQuantity(Math.abs(q), unit)}${isCountUnit(unit) ? '' : ` (${round3(Math.abs(bags))} ${packName(unit).toLowerCase()})`}`;
};

const FriendlyStore = () => {
  const { user } = getSessionData();
  const isAdmin = user?.userRole === 'ADMIN';

  const [stores, setStores] = useState([]);
  const [ourStores, setOurStores] = useState([]);
  const [storeFilter, setStoreFilter] = useState('');
  const [storeSearch, setStoreSearch] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [ledger, setLedger] = useState(null);
  const [activeTab, setActiveTab] = useState('entry');

  const [products, setProducts] = useState([]);
  const [productSearch, setProductSearch] = useState('');
  const [entry, setEntry] = useState(emptyEntry);
  const [lines, setLines] = useState([]);
  const [saving, setSaving] = useState(false);

  const [logSearch, setLogSearch] = useState('');
  const [logType, setLogType] = useState('');

  const [storeForm, setStoreForm] = useState(null); // null = closed, else form values (friendlyStoreId set when editing)

  /* ================= LOADING ================= */

  const loadStores = useCallback(async () => {
    try {
      const response = await fetchFriendlyStores(isAdmin ? storeFilter : undefined);
      setStores(response.data.payload || []);
    } catch (error) {
      notify.error(error.message);
    }
  }, [isAdmin, storeFilter]);

  const loadLedger = useCallback(async (friendlyStoreId) => {
    if (!friendlyStoreId) return;
    try {
      const response = await fetchFriendlyStoreLedger(friendlyStoreId);
      setLedger(response.data.payload);
    } catch (error) {
      notify.error(error.message);
    }
  }, []);

  useEffect(() => { loadStores(); }, [loadStores]);

  useEffect(() => {
    fetchFriendlyStoreProducts()
      .then(response => setProducts(response.data.payload || []))
      .catch(error => notify.error(error.message));
    if (isAdmin) {
      fetchAllStores().then(response => setOurStores(response?.data?.payload || []));
    }
  }, [isAdmin]);

  useEffect(() => {
    setLedger(null);
    setLines([]);
    setEntry(emptyEntry());
    if (selectedId) loadLedger(selectedId);
  }, [selectedId, loadLedger]);

  /* ================= FRIENDLY STORE FORM ================= */

  const openAddStore = () => setStoreForm({ ...EMPTY_STORE, storeId: storeFilter || '' });

  const openEditStore = () => {
    const s = ledger?.friendlyStore;
    if (!s) return;
    setStoreForm({
      friendlyStoreId: s.friendlyStoreId, storeName: s.storeName || '', contactPerson: s.contactPerson || '',
      contactNo: s.contactNo || '', emailId: s.emailId || '', addressLine1: s.addressLine1 || '',
      addressLine2: s.addressLine2 || '', gstNo: s.gstNo || '', remark: s.remark || '', status: s.status, storeId: s.storeId,
    });
  };

  const saveStore = async (e) => {
    e.preventDefault();
    if (!storeForm.storeName.trim()) return notify.warning('Friendly store name is required');
    if (isAdmin && !storeForm.friendlyStoreId && !storeForm.storeId) return notify.warning('Select our store that deals with this friendly store');
    try {
      const payload = { ...storeForm, storeId: storeForm.storeId ? Number(storeForm.storeId) : null };
      const response = storeForm.friendlyStoreId ? await updateFriendlyStore(payload) : await addFriendlyStore(payload);
      notify.success(response.data.message);
      setStoreForm(null);
      await loadStores();
      const saved = response.data.payload;
      if (saved?.friendlyStoreId === selectedId) loadLedger(selectedId);
      else if (saved?.friendlyStoreId) setSelectedId(saved.friendlyStoreId);
    } catch (error) {
      notify.error(error.message);
    }
  };

  /* ================= NEW ENTRY ================= */

  const productMatches = useMemo(() => {
    const key = productSearch.trim().toLowerCase();
    if (!key) return [];
    const taken = new Set(lines.map(l => l.packingId));
    return products
      .filter(p => !taken.has(p.packingId) && (p.productName?.toLowerCase().includes(key) || String(p.productId) === key))
      .slice(0, 12);
  }, [productSearch, products, lines]);

  const addLine = (p) => {
    setLines(prev => [...prev, {
      ...p,
      type: singleInputType(p) ? 'quantity' : 'bags',
      value: '',
      unit: p.packingUnit,
    }]);
    setProductSearch('');
  };

  const updateLine = (packingId, field, value) => {
    setLines(prev => prev.map(line => {
      if (line.packingId !== packingId) return line;
      const next = { ...line, [field]: value };
      if (field === 'type') { next.value = ''; next.unit = line.packingUnit; }
      if (field === 'unit' && SMALL_UNITS.includes(value) && String(next.value).includes('.')) next.value = '';
      return next;
    }));
  };

  const handleValueChange = (line, value) => {
    const wholeOnly = line.type === 'quantity' && SMALL_UNITS.includes(line.unit);
    const pattern = wholeOnly ? /^\d*$/ : /^\d*\.?\d{0,3}$/;
    if (value === '' || pattern.test(value)) updateLine(line.packingId, 'value', value);
  };

  const removeLine = (packingId) => setLines(prev => prev.filter(l => l.packingId !== packingId));

  // current balance of a packing with the selected friendly store
  const balanceByPacking = useMemo(() => {
    const map = {};
    (ledger?.balances || []).forEach(b => { map[b.packingId] = b; });
    return map;
  }, [ledger]);

  const saveEntry = async () => {
    if (!lines.length) return notify.warning('Add at least one product');
    const invalid = lines.find(line => lineQuantity(line) === null);
    if (invalid) return notify.warning(`Enter a quantity for ${invalid.productName} (${packingLabel(invalid)})`);
    if (!entry.entryDate) return notify.warning('Select the entry date');

    const isOut = entry.entryType === 'OUT';
    const storeName = ledger?.friendlyStore?.storeName;
    const confirmed = await confirmAction(
      `${isOut ? 'Send' : 'Receive'} ${lines.length} product(s) ${isOut ? 'to' : 'from'} ${storeName}? Our store inventory is not changed.`,
      { title: isOut ? 'Save Out Entry' : 'Save In Entry', confirmText: 'Save' }
    );
    if (!confirmed) return;

    try {
      setSaving(true);
      const response = await addFriendlyStoreEntry({
        ...entry,
        friendlyStoreId: selectedId,
        items: lines.map(line => ({ packingId: line.packingId, quantity: lineQuantity(line) })),
      });
      const saved = response.data.payload;
      notify.success(response.data.message);
      setLines([]);
      setEntry(emptyEntry());
      await Promise.all([loadLedger(selectedId), loadStores()]);
      const print = await confirmAction(`Download challan ${saved.challanNo} now?`, { title: 'Challan', confirmText: 'Download', cancelText: 'Later' });
      if (print) downloadChallan(saved);
    } catch (error) {
      notify.error(error.message);
    } finally {
      setSaving(false);
    }
  };

  /* ================= LOG ACTIONS ================= */

  const downloadChallan = async (e) => {
    try {
      await downloadFriendlyChallan(e.entryId, e.challanNo);
    } catch (error) {
      notify.error(error.message);
    }
  };

  const cancelEntry = async (e) => {
    const reason = window.prompt(`Reason for cancelling ${e.challanNo}:`);
    if (reason === null) return;
    if (!reason.trim()) return notify.warning('Enter the reason for cancelling');
    try {
      const response = await cancelFriendlyStoreEntry(e.entryId, reason.trim());
      notify.success(response.data.message);
      await Promise.all([loadLedger(selectedId), loadStores()]);
    } catch (error) {
      notify.error(error.message);
    }
  };

  /* ================= DERIVED ================= */

  const visibleStores = stores.filter(s => {
    const key = storeSearch.trim().toLowerCase();
    return !key || s.storeName?.toLowerCase().includes(key) || s.contactPerson?.toLowerCase().includes(key) || s.contactNo?.includes(key);
  });

  const visibleEntries = (ledger?.entries || []).filter(e => {
    if (logType && e.entryType !== logType) return false;
    const key = logSearch.trim().toLowerCase();
    if (!key) return true;
    return e.challanNo?.toLowerCase().includes(key)
      || e.personName?.toLowerCase().includes(key)
      || e.remark?.toLowerCase().includes(key)
      || e.items.some(i => i.productName?.toLowerCase().includes(key));
  });

  const friendly = ledger?.friendlyStore;
  const pendingCount = (ledger?.balances || []).filter(b => b.balanceQuantity !== 0).length;

  /* ================= RENDER ================= */

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.headerRow}>
          <h1 className={styles.title}>Friendly Stores</h1>
          <button className={styles.headerBtn} onClick={openAddStore}><Plus size={16} /> Add Friendly Store</button>
        </div>
      </div>

      <div className={styles.mainContent}>
        <div className={styles.banner}>
          Friendly stores are outside stores without login. In / out entries here are kept separately and do not change your store inventory, transfer history or supervisor history.
        </div>

        <div className={styles.layout}>
          {/* ============ FRIENDLY STORE LIST ============ */}
          <div className={`${styles.card} ${styles.storeList}`}>
            {isAdmin && (
              <div className={styles.toolbar}>
                <select className={styles.input} value={storeFilter} onChange={(e) => { setStoreFilter(e.target.value); setSelectedId(null); }}>
                  <option value="">All our stores</option>
                  {ourStores.map(s => <option key={s.storeId} value={s.storeId}>{s.storeName}</option>)}
                </select>
              </div>
            )}
            <div className={styles.toolbar}>
              <Search size={16} />
              <input className={styles.input} placeholder="Search friendly store" value={storeSearch} onChange={(e) => setStoreSearch(e.target.value)} />
            </div>
            <div className={styles.storeItems}>
              {visibleStores.length === 0 && <p className={styles.empty}>No friendly stores yet. Use "Add Friendly Store".</p>}
              {visibleStores.map(s => (
                <button key={s.friendlyStoreId}
                  className={`${styles.storeItem} ${s.friendlyStoreId === selectedId ? styles.storeItemActive : ''}`}
                  onClick={() => setSelectedId(s.friendlyStoreId)}>
                  <span className={styles.storeItemName}>
                    {s.storeName}
                    {s.status !== 'ACTIVE' && <span className={`${styles.badge} ${styles.badgeMuted}`}>Inactive</span>}
                  </span>
                  <small>{s.contactPerson || '-'}{s.contactNo ? ` · ${s.contactNo}` : ''}</small>
                  <small>{s.entryCount} entries{s.lastEntryDate ? ` · last ${formatDate(s.lastEntryDate)}` : ''}{isAdmin ? ` · ${s.ownerStoreName}` : ''}</small>
                </button>
              ))}
            </div>
          </div>

          {/* ============ SELECTED FRIENDLY STORE ============ */}
          <div className={styles.detail}>
            {!selectedId && <div className={`${styles.card} ${styles.placeholder}`}>Select a friendly store to write entries and see its balance.</div>}

            {selectedId && friendly && (
              <>
                <div className={`${styles.card} ${styles.summary}`}>
                  <div>
                    <h2 className={styles.storeTitle}>{friendly.storeName}</h2>
                    <div className={styles.muted}>
                      {[friendly.contactPerson, friendly.contactNo, friendly.emailId].filter(Boolean).join(' · ') || 'No contact details'}
                    </div>
                    <div className={styles.muted}>{[friendly.addressLine1, friendly.addressLine2].filter(Boolean).join(', ')}</div>
                    {friendly.gstNo && <div className={styles.muted}>GST: {friendly.gstNo}</div>}
                    {isAdmin && <div className={styles.muted}>Our store: {friendly.ownerStoreName}</div>}
                  </div>
                  <div className={styles.summaryRight}>
                    <div className={styles.stat}><strong>{friendly.entryCount}</strong><span>Entries</span></div>
                    <div className={styles.stat}><strong>{pendingCount}</strong><span>Open balances</span></div>
                    <button className={styles.secondaryBtn} onClick={openEditStore}><Pencil size={14} /> Edit</button>
                  </div>
                </div>

                <div className={styles.card}>
                  <div className={styles.tabs}>
                    <button className={`${styles.tab} ${activeTab === 'entry' ? styles.activeTab : ''}`} onClick={() => setActiveTab('entry')}>New Entry</button>
                    <button className={`${styles.tab} ${activeTab === 'balance' ? styles.activeTab : ''}`} onClick={() => setActiveTab('balance')}>Balance</button>
                    <button className={`${styles.tab} ${activeTab === 'log' ? styles.activeTab : ''}`} onClick={() => setActiveTab('log')}>Entry Log ({ledger.entries.length})</button>
                  </div>

                  {/* ---------- NEW ENTRY ---------- */}
                  {activeTab === 'entry' && (
                    friendly.status !== 'ACTIVE' ? (
                      <p className={styles.empty}>This friendly store is inactive. Edit it and set it to Active to write entries.</p>
                    ) : (
                      <div className={styles.formBody}>
                        <div className={styles.typeToggle}>
                          <button className={`${styles.typeBtn} ${entry.entryType === 'OUT' ? styles.typeOut : ''}`}
                            onClick={() => setEntry(prev => ({ ...prev, entryType: 'OUT' }))}>
                            <ArrowUpRight size={16} /> Out Entry - send to {friendly.storeName}
                          </button>
                          <button className={`${styles.typeBtn} ${entry.entryType === 'IN' ? styles.typeIn : ''}`}
                            onClick={() => setEntry(prev => ({ ...prev, entryType: 'IN' }))}>
                            <ArrowDownLeft size={16} /> In Entry - receive from {friendly.storeName}
                          </button>
                        </div>

                        <div className={styles.grid}>
                          <label className={styles.field}><span className={styles.label}>Entry Date</span>
                            <input type="date" className={styles.input} max={todayIso()} value={entry.entryDate}
                              onChange={(e) => setEntry(prev => ({ ...prev, entryDate: e.target.value }))} />
                          </label>
                          <label className={styles.field}><span className={styles.label}>{entry.entryType === 'OUT' ? 'Received by (their person)' : 'Handed over by (their person)'}</span>
                            <input className={styles.input} value={entry.personName} placeholder={friendly.contactPerson || ''}
                              onChange={(e) => setEntry(prev => ({ ...prev, personName: e.target.value }))} />
                          </label>
                          <label className={styles.field}><span className={styles.label}>Person Contact</span>
                            <input className={styles.input} value={entry.personContact} placeholder={friendly.contactNo || ''}
                              onChange={(e) => setEntry(prev => ({ ...prev, personContact: e.target.value }))} />
                          </label>
                          <label className={styles.field}><span className={styles.label}>Driver Name</span>
                            <input className={styles.input} value={entry.driverName}
                              onChange={(e) => setEntry(prev => ({ ...prev, driverName: e.target.value }))} />
                          </label>
                          <label className={styles.field}><span className={styles.label}>Driver Contact</span>
                            <input className={styles.input} value={entry.driverContact}
                              onChange={(e) => setEntry(prev => ({ ...prev, driverContact: e.target.value }))} />
                          </label>
                          <label className={styles.field}><span className={styles.label}>Vehicle No</span>
                            <input className={styles.input} value={entry.vehicleNumber}
                              onChange={(e) => setEntry(prev => ({ ...prev, vehicleNumber: e.target.value }))} />
                          </label>
                        </div>

                        <div className={styles.productPicker}>
                          <Search size={16} />
                          <input className={styles.input} placeholder="Search product to add (name or item code)" value={productSearch}
                            onChange={(e) => setProductSearch(e.target.value)} />
                          {productMatches.length > 0 && (
                            <div className={styles.matchList}>
                              {productMatches.map(p => (
                                <button key={p.packingId} className={styles.matchItem} onClick={() => addLine(p)}>
                                  <span>{p.productName}</span>
                                  <small>{packingLabel(p)} · #{p.productId}</small>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className={styles.tableContainer}>
                          <table className={styles.table}>
                            <thead>
                              <tr>
                                <th>Item</th>
                                <th>Packing</th>
                                <th>Enter As</th>
                                <th>Quantity</th>
                                <th>Current Balance</th>
                                <th></th>
                              </tr>
                            </thead>
                            <tbody>
                              {lines.length === 0 && (
                                <tr><td colSpan={6} className={styles.emptyRow}>Search and add the products of this entry.</td></tr>
                              )}
                              {lines.map(line => {
                                const quantity = lineQuantity(line);
                                const loose = hasLoosePieces(line.packingUnit, line.packingSize);
                                const balance = balanceByPacking[line.packingId];
                                return (
                                  <tr key={line.packingId}>
                                    <td>{line.productName}<small className={styles.subText}>#{line.productId}</small></td>
                                    <td>{packingLabel(line)}</td>
                                    <td>
                                      <select className={styles.input} value={line.type} onChange={(e) => updateLine(line.packingId, 'type', e.target.value)}>
                                        {!singleInputType(line) && <option value="bags">{isCountUnit(line.packingUnit) ? packName(line.packingUnit) : 'Bags/Bottles'}</option>}
                                        <option value="quantity">{loose ? `Direct Quantity (${PIECES_LABEL.toLowerCase()})` : 'Direct Quantity'}</option>
                                      </select>
                                    </td>
                                    <td>
                                      <div className={styles.qtyCell}>
                                        <input className={styles.input} value={line.value} placeholder="0"
                                          onChange={(e) => handleValueChange(line, e.target.value)} />
                                        {line.type === 'bags' ? (
                                          <span>{packName(line.packingUnit).toLowerCase()}</span>
                                        ) : (
                                          <select className={`${styles.input} ${styles.unitSelect}`} value={line.unit}
                                            onChange={(e) => updateLine(line.packingId, 'unit', e.target.value)}>
                                            {unitsFor(null, line.packingUnit).map(unit => (
                                              <option key={unit} value={unit}>{loose ? PIECES_LABEL : UNIT_LABEL[unit]}</option>
                                            ))}
                                          </select>
                                        )}
                                      </div>
                                      {quantity !== null && <small className={styles.subText}>= {formatQuantity(quantity, line.packingUnit)}</small>}
                                    </td>
                                    <td>
                                      {balance ? (
                                        <span className={balance.balanceQuantity > 0 ? styles.positive : balance.balanceQuantity < 0 ? styles.negative : styles.muted}>
                                          {balanceText(balance.balanceQuantity, balance.balanceBags, balance.packingUnit)}
                                        </span>
                                      ) : <span className={styles.muted}>-</span>}
                                    </td>
                                    <td>
                                      <button className={styles.iconBtn} title="Remove" onClick={() => removeLine(line.packingId)}><Trash2 size={16} /></button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>

                        <div className={styles.footer}>
                          <input className={styles.input} placeholder="Remark (optional)" value={entry.remark}
                            onChange={(e) => setEntry(prev => ({ ...prev, remark: e.target.value }))} />
                          <button className={styles.primaryBtn} onClick={saveEntry} disabled={saving || !lines.length}>
                            {saving ? 'Saving...' : entry.entryType === 'OUT' ? 'Save Out Entry' : 'Save In Entry'}
                          </button>
                        </div>
                      </div>
                    )
                  )}

                  {/* ---------- BALANCE ---------- */}
                  {activeTab === 'balance' && (
                    <>
                      <div className={styles.legend}>
                        <span className={styles.positive}>Green</span> = our goods with {friendly.storeName} (to get back) ·
                        <span className={styles.negative}> Red</span> = their goods with us (to give back)
                      </div>
                      <div className={styles.tableContainer}>
                        <table className={styles.table}>
                          <thead>
                            <tr>
                              <th>Item</th>
                              <th>Packing</th>
                              <th>Sent (Out)</th>
                              <th>Received (In)</th>
                              <th>Balance</th>
                              <th>Status</th>
                              <th>Last Entry</th>
                            </tr>
                          </thead>
                          <tbody>
                            {ledger.balances.length === 0 && (
                              <tr><td colSpan={7} className={styles.emptyRow}>No entries yet.</td></tr>
                            )}
                            {ledger.balances.map(b => (
                              <tr key={b.packingId}>
                                <td>{b.productName}<small className={styles.subText}>#{b.productId}</small></td>
                                <td>{packingLabel(b)}</td>
                                <td>{formatQuantity(b.sentQuantity, b.packingUnit)}{!isCountUnit(b.packingUnit) && <small className={styles.subText}>{round3(b.sentBags)} {packName(b.packingUnit).toLowerCase()}</small>}</td>
                                <td>{formatQuantity(b.receivedQuantity, b.packingUnit)}{!isCountUnit(b.packingUnit) && <small className={styles.subText}>{round3(b.receivedBags)} {packName(b.packingUnit).toLowerCase()}</small>}</td>
                                <td className={b.balanceQuantity > 0 ? styles.positive : b.balanceQuantity < 0 ? styles.negative : styles.muted}>
                                  {balanceText(b.balanceQuantity, b.balanceBags, b.packingUnit)}
                                </td>
                                <td>
                                  {b.balanceQuantity > 0 && <span className={`${styles.badge} ${styles.badgeOut}`}>To get back</span>}
                                  {b.balanceQuantity < 0 && <span className={`${styles.badge} ${styles.badgeIn}`}>To give back</span>}
                                  {b.balanceQuantity === 0 && <span className={`${styles.badge} ${styles.badgeMuted}`}>Settled</span>}
                                </td>
                                <td>{formatDate(b.lastEntryDate)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}

                  {/* ---------- ENTRY LOG ---------- */}
                  {activeTab === 'log' && (
                    <>
                      <div className={styles.toolbar}>
                        <Search size={16} />
                        <input className={styles.input} placeholder="Search challan, product, person, remark" value={logSearch}
                          onChange={(e) => setLogSearch(e.target.value)} />
                        <select className={`${styles.input} ${styles.smallSelect}`} value={logType} onChange={(e) => setLogType(e.target.value)}>
                          <option value="">In + Out</option>
                          <option value="OUT">Out (sent)</option>
                          <option value="IN">In (received)</option>
                        </select>
                      </div>
                      <div className={styles.tableContainer}>
                        <table className={styles.table}>
                          <thead>
                            <tr>
                              <th>Challan</th>
                              <th>Date</th>
                              <th>Type</th>
                              <th>Products</th>
                              <th>Person / Transport</th>
                              <th>Created By</th>
                              <th>Status</th>
                              <th>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {visibleEntries.length === 0 && (
                              <tr><td colSpan={8} className={styles.emptyRow}>No entries found.</td></tr>
                            )}
                            {visibleEntries.map(e => {
                              const cancelled = e.status === 'CANCELLED';
                              return (
                                <tr key={e.entryId} className={cancelled ? styles.cancelledRow : ''}>
                                  <td><strong>{e.challanNo}</strong></td>
                                  <td>{formatDate(e.entryDate)}</td>
                                  <td>
                                    {e.entryType === 'OUT'
                                      ? <span className={`${styles.badge} ${styles.badgeOut}`}>Out · Sent</span>
                                      : <span className={`${styles.badge} ${styles.badgeIn}`}>In · Received</span>}
                                  </td>
                                  <td className={styles.itemsCell}>
                                    {e.items.map(i => (
                                      <div key={i.packingId}>
                                        {i.productName} ({packingLabel(i)}): <strong>{formatQuantity(i.quantity, i.packingUnit)}</strong>
                                        {!isCountUnit(i.packingUnit) && ` · ${round3(i.bags)} ${packName(i.packingUnit).toLowerCase()}`}
                                        {i.balanceAfter !== null && i.balanceAfter !== undefined && (
                                          <small className={styles.subText}>balance after: {i.balanceAfter > 0 ? '+' : ''}{formatQuantity(i.balanceAfter, i.packingUnit)}</small>
                                        )}
                                      </div>
                                    ))}
                                    {e.remark && <small className={styles.subText}>Remark: {e.remark}</small>}
                                  </td>
                                  <td>
                                    {e.personName || '-'}{e.personContact ? ` · ${e.personContact}` : ''}
                                    {(e.driverName || e.vehicleNumber) && (
                                      <small className={styles.subText}>{[e.driverName, e.driverContact, e.vehicleNumber].filter(Boolean).join(' · ')}</small>
                                    )}
                                  </td>
                                  <td>{e.createdByName || e.createdBy}<small className={styles.subText}>{formatDateTime(e.createdAt)}</small></td>
                                  <td>
                                    {cancelled
                                      ? <span className={`${styles.badge} ${styles.badgeCancelled}`} title={e.cancelReason}>Cancelled</span>
                                      : <span className={`${styles.badge} ${styles.badgeMuted}`}>Active</span>}
                                    {cancelled && e.cancelReason && <small className={styles.subText}>{e.cancelReason}</small>}
                                  </td>
                                  <td>
                                    <div className={styles.actions}>
                                      <button className={styles.iconBtn} title="Download challan" onClick={() => downloadChallan(e)}><FileDown size={16} /></button>
                                      {isAdmin && !cancelled && (
                                        <button className={`${styles.iconBtn} ${styles.dangerIcon}`} title="Cancel entry" onClick={() => cancelEntry(e)}><XCircle size={16} /></button>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ============ ADD / EDIT FRIENDLY STORE ============ */}
      {storeForm && (
        <div className={styles.modalOverlay} onClick={() => setStoreForm(null)}>
          <form className={styles.modal} onClick={(e) => e.stopPropagation()} onSubmit={saveStore}>
            <h3 className={styles.modalTitle}>{storeForm.friendlyStoreId ? 'Edit Friendly Store' : 'Add Friendly Store'}</h3>
            <div className={styles.grid}>
              {isAdmin && !storeForm.friendlyStoreId && (
                <label className={`${styles.field} ${styles.fullWidth}`}><span className={styles.label}>Our Store *</span>
                  <select className={styles.input} value={storeForm.storeId} onChange={(e) => setStoreForm(prev => ({ ...prev, storeId: e.target.value }))}>
                    <option value="">Select store</option>
                    {ourStores.map(s => <option key={s.storeId} value={s.storeId}>{s.storeName}</option>)}
                  </select>
                </label>
              )}
              {[
                ['storeName', 'Friendly Store Name *'],
                ['contactPerson', 'Contact Person'],
                ['contactNo', 'Contact No'],
                ['emailId', 'Email'],
                ['addressLine1', 'Address Line 1'],
                ['addressLine2', 'Address Line 2'],
                ['gstNo', 'GST No'],
                ['remark', 'Remark'],
              ].map(([field, label]) => (
                <label key={field} className={styles.field}><span className={styles.label}>{label}</span>
                  <input className={styles.input} value={storeForm[field]} maxLength={field === 'storeName' ? 150 : 255}
                    onChange={(e) => setStoreForm(prev => ({ ...prev, [field]: e.target.value }))} />
                </label>
              ))}
              {storeForm.friendlyStoreId && (
                <label className={styles.field}><span className={styles.label}>Status</span>
                  <select className={styles.input} value={storeForm.status} onChange={(e) => setStoreForm(prev => ({ ...prev, status: e.target.value }))}>
                    <option value="ACTIVE">Active</option>
                    <option value="NOT_ACTIVE">Inactive</option>
                  </select>
                </label>
              )}
            </div>
            <div className={styles.modalActions}>
              <button type="button" className={styles.secondaryBtn} onClick={() => setStoreForm(null)}>Cancel</button>
              <button type="submit" className={styles.primaryBtn}>Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default FriendlyStore;
