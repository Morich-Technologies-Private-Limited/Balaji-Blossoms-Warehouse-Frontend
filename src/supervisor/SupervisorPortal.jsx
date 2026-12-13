import { useState, useEffect } from 'react';
import { Package, ClipboardList, Undo2, X, RefreshCw, AlertTriangle, Send, Download, PlusCircle } from 'lucide-react';
import styles from './SupervisorPortal.module.css';
import {
  fetchMyProfile,
  fetchMyInventory,
  logMyUsage,
  fetchMyUsage,
  fetchMyTransferHistory,
  returnToStore,
  fetchManagers,
  fetchStores,
  fetchSupervisors,
  transferToSupervisor,
  fetchOtherSupervisorInventory,
  fetchFromSupervisor,
  regenerateStock,
  markDamaged,
  requestDamageReturn,
  fetchMyDamageReturns,
  fetchMyReturnRequests,
  fetchClaimProducts,
  claimStock,
  fetchMyMovements,
} from './supervisorPortalApi';
import { UNIT_LABEL, unitsFor, formatQuantity, convertUnit, round3, isCountUnit, hasLoosePieces, stockToPacks, piecesToStock, packName, PIECES_LABEL } from '../component/utils/units';
import { formatDate } from '../component/utils/date';
import { notify, confirmAction } from '../component/utils/feedback';
import { MovementTable, DamageReturnTable, ReturnRequestTable } from './SupervisorHistoryTables';

const HISTORY_TABS = [
  { key: 'movements', label: 'Stock History' },
  { key: 'usage', label: 'Usage' },
  { key: 'returnRequests', label: 'Return Requests' },
  { key: 'damage', label: 'Damage Returns' },
  { key: 'returns', label: 'Returned to Store' },
];

// Extra "unit" in the quantity dropdown: count of bags / bottles (x packing size)
const PACK = 'PACK';
// Extra "unit" for count units: loose pieces (/ packing size), e.g. 20 pens of a 25 packet = 0.8 PACKET
const PIECES = 'PIECES';
const SMALL_UNITS = ['GRAM', 'MILLILITER'];
const packLabel = (packingUnit) => (['LITER', 'MILLILITER'].includes(packingUnit) ? 'Bottles' : 'Bags');

const SOURCE_LABEL = { STOCK: 'Stock', USED: 'Used', DAMAGED: 'Damaged', PARTIAL: 'Partial (stock + used)' };

const MODES = {
  use: { title: 'Log Usage', sources: ['STOCK'], button: 'Log Usage' },
  regenerate: { title: 'Regenerate (Used → Stock)', sources: ['USED'], button: 'Regenerate' },
  damage: { title: 'Mark Damaged', sources: ['STOCK', 'USED', 'PARTIAL'], button: 'Mark Damaged' },
  return: { title: 'Return to Store', sources: ['STOCK', 'USED', 'DAMAGED', 'PARTIAL'], button: 'Return' },
  transfer: { title: 'Transfer to Supervisor', sources: ['STOCK', 'USED', 'PARTIAL'], button: 'Transfer' },
  fetch: { title: 'Fetch from Supervisor', sources: ['STOCK', 'USED', 'PARTIAL'], button: 'Fetch' },
};

const qty = (value) => Number(value) || 0;
const freeDamaged = (item) => Math.max(qty(item.damagedQuantity) - qty(item.pendingDamageReturnQuantity), 0);

/**
 * Which columns a quantity may come from for an action, and why not when it can't.
 * Anything handed to a store / supervisor lands in their free stock, so used items of a
 * single time use category can only be damaged.
 */
const sourceState = (item, mode, source) => {
  const toStock = ['return', 'transfer', 'fetch'].includes(mode);
  switch (source) {
    case 'STOCK':
      return qty(item.stockQuantity) > 0 ? null : 'Nothing in stock';
    case 'USED':
      if (!(qty(item.usedQuantity) > 0)) return 'Nothing used';
      if (toStock && !item.regenerable) return 'Single time use';
      return null;
    case 'DAMAGED':
      if (!item.damageReturnToStore) return 'Feature does not allow damage return';
      return freeDamaged(item) > 0 ? null : 'No damaged quantity to request';
    case 'PARTIAL':
      if (!(qty(item.stockQuantity) > 0 && qty(item.usedQuantity) > 0)) return 'Needs both stock and used';
      if (toStock && !item.regenerable) return 'Single time use';
      return null;
    default:
      return 'Not allowed';
  }
};

const sourceLimit = (item, source) => {
  if (source === 'STOCK') return qty(item.stockQuantity);
  if (source === 'USED') return qty(item.usedQuantity);
  if (source === 'DAMAGED') return freeDamaged(item);
  return qty(item.stockQuantity) + qty(item.usedQuantity);
};

// Which row buttons make sense for a stock row
const canDo = (item, mode) => MODES[mode].sources.some(source => !sourceState(item, mode, source))
  && (mode !== 'use' || item.usable !== false)
  && (mode !== 'regenerate' || item.regenerable);

const loadMyActivity = () => Promise.all([fetchMyInventory(), fetchMyUsage(), fetchMyTransferHistory(), fetchMyMovements(), fetchMyDamageReturns(), fetchMyReturnRequests()]);

// Transfer history holds both directions: OUT = received from store, IN = returned to store
const isReturnEntry = (transfer) => transfer.transferType === 'IN' && transfer.receiverDetails?.role !== 'SUPERVISOR';

// Screens for a logged-in supervisor: My Stock (stock / used / damaged + actions) and History
const SupervisorPortal = ({ view = 'stock' }) => {
  const [profile, setProfile] = useState(null);
  const [inventory, setInventory] = useState([]);
  const [usageHistory, setUsageHistory] = useState([]);
  const [transferHistory, setTransferHistory] = useState([]);
  const [movements, setMovements] = useState([]);
  const [damageReturns, setDamageReturns] = useState([]);
  const [returnRequests, setReturnRequests] = useState([]);
  const [historyTab, setHistoryTab] = useState('movements');
  const [search, setSearch] = useState('');

  const [modal, setModal] = useState(null); // { item, mode, sourceSupervisor? }
  const [panel, setPanel] = useState(null); // 'fetch' | 'claim'

  const applyActivity = ([inventoryRes, usageRes, transferRes, movementRes, damageRes, returnRes]) => {
    setInventory(inventoryRes.data.payload || []);
    setUsageHistory(usageRes.data.payload || []);
    setTransferHistory(transferRes.data.payload || []);
    setMovements(movementRes.data.payload || []);
    setDamageReturns(damageRes.data.payload || []);
    setReturnRequests(returnRes.data.payload || []);
  };

  const reload = async () => applyActivity(await loadMyActivity());

  useEffect(() => {
    let active = true;
    fetchMyProfile()
      .then(response => active && setProfile(response.data.payload))
      .catch(error => notify.error(error.message || 'Failed to load profile'));
    loadMyActivity()
      .then(results => active && applyActivity(results))
      .catch(error => notify.error(error.message || 'Failed to load stock'));
    return () => { active = false; };
  }, []);

  const key = search.trim().toLowerCase();
  const matches = (productId, productName) =>
    !key || String(productId).includes(key) || productName?.toLowerCase().includes(key);

  const visibleStock = inventory.filter(item => matches(item.productId, item.productName));
  const visibleUsage = usageHistory.filter(usage => matches(usage.productId, usage.productName));
  const visibleMovements = movements.filter(m => matches(m.productId, m.productName));
  const returnEntries = transferHistory.filter(isReturnEntry);

  const done = async () => {
    setModal(null);
    setPanel(null);
    await reload();
  };

  const rowButton = (item, mode, className, Icon, label) => (
    <button className={className} onClick={() => setModal({ item, mode })} disabled={!canDo(item, mode)}>
      <Icon size={14} /> {label}
    </button>
  );

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.headerRow}>
          <h1 className={styles.title}>{view === 'history' ? 'History' : profile ? `Welcome, ${profile.name}` : 'My Stock'}</h1>
          {profile && <span className={styles.headerMeta}>{profile.storeName} • {profile.phoneNumber}</span>}
        </div>
      </div>

      <div className={styles.mainContent}>
        <div className={styles.tableCard}>
          {view === 'stock' ? (
            <>
              <div className={`${styles.toolbar} ${styles.toolbarRow}`}>
                <input className={styles.input} placeholder="Search by item code or name" value={search}
                  onChange={(e) => setSearch(e.target.value)} />
                <div className={styles.toolbarButtons}>
                  <button className={styles.outlineBtn} onClick={() => setPanel('fetch')}>
                    <Download size={15} /> Fetch Supervisor
                  </button>
                  <button className={styles.outlineBtn} onClick={() => setPanel('claim')}>
                    <PlusCircle size={15} /> Claim
                  </button>
                </div>
              </div>
              <div className={styles.tableContainer}>
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Item Code</th>
                      <th>Item Name</th>
                      <th>Packing</th>
                      <th>Stock</th>
                      <th>Used</th>
                      <th>Damaged</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleStock.length ? visibleStock.map(item => (
                      <tr key={item.supervisorInventoryId}>
                        <td>{item.productId}</td>
                        <td>
                          {item.productName}
                          <br />
                          <span className={styles.categoryTag}>
                            {item.categoryName || 'No category'}{item.featureName ? ` / ${item.featureName}` : ''} • {item.regenerable ? 'Reusable' : 'Single use'}
                          </span>
                        </td>
                        <td>{item.packingSize} {UNIT_LABEL[item.packingUnit]}</td>
                        <td className={qty(item.stockQuantity) > 0 ? styles.positive : styles.muted}>
                          {formatQuantity(qty(item.stockQuantity), item.packingUnit)}
                        </td>
                        <td className={qty(item.usedQuantity) > 0 ? styles.usedQty : styles.muted}>
                          {formatQuantity(qty(item.usedQuantity), item.packingUnit)}
                        </td>
                        <td className={qty(item.damagedQuantity) > 0 ? styles.damagedQty : styles.muted}>
                          {formatQuantity(qty(item.damagedQuantity), item.packingUnit)}
                          {qty(item.pendingDamageReturnQuantity) > 0 && (
                            <><br /><small className={styles.hint}>{formatQuantity(item.pendingDamageReturnQuantity, item.packingUnit)} awaiting store</small></>
                          )}
                        </td>
                        <td>
                          <div className={styles.rowActionsWrap}>
                            {item.usable !== false && rowButton(item, 'use', styles.useBtn, ClipboardList, 'Use')}
                            {item.regenerable && rowButton(item, 'regenerate', styles.outlineBtn, RefreshCw, 'Regenerate')}
                            {rowButton(item, 'damage', styles.warnBtn, AlertTriangle, 'Damage')}
                            {rowButton(item, 'return', styles.returnRowBtn, Undo2, 'Return')}
                            {rowButton(item, 'transfer', styles.outlineBtn, Send, 'Transfer')}
                          </div>
                        </td>
                      </tr>
                    )) : (
                      <EmptyRow colSpan={7} text={inventory.length ? 'No matching stock.' : 'No stock yet.'} />
                    )}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <>
              <div className={styles.tabs}>
                {HISTORY_TABS.map(tab => (
                  <button
                    key={tab.key}
                    className={`${styles.tab} ${historyTab === tab.key ? styles.activeTab : ''}`}
                    onClick={() => setHistoryTab(tab.key)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className={styles.tableContainer}>
                {historyTab === 'movements' && <MovementTable movements={visibleMovements} />}

                {historyTab === 'usage' && (
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Usage ID</th>
                        <th>Item Name</th>
                        <th>Packing</th>
                        <th>Used</th>
                        <th>Stock Before</th>
                        <th>Stock After</th>
                        <th>Remark</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visibleUsage.length ? visibleUsage.map(usage => (
                        <tr key={usage.id}>
                          <td>{formatDate(usage.date)}</td>
                          <td>{usage.usageReferenceId}</td>
                          <td>{usage.productName}</td>
                          <td>{usage.packingSize} {UNIT_LABEL[usage.packingUnit]}</td>
                          <td className={styles.negative}>{formatQuantity(usage.usageQuantity, usage.packingUnit)}</td>
                          <td>{formatQuantity(usage.balanceAtTimeOfUsage, usage.packingUnit)}</td>
                          <td>{formatQuantity(usage.balanceAfterUse, usage.packingUnit)}</td>
                          <td>{usage.remark || '-'}</td>
                        </tr>
                      )) : (
                        <EmptyRow colSpan={8} text="No usage logged yet." />
                      )}
                    </tbody>
                  </table>
                )}

                {historyTab === 'returnRequests' && <ReturnRequestTable requests={returnRequests} />}

                {historyTab === 'damage' && <DamageReturnTable requests={damageReturns} />}

                {historyTab === 'returns' && (
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Transfer ID</th>
                        <th>Returned To</th>
                        <th>Items</th>
                      </tr>
                    </thead>
                    <tbody>
                      {returnEntries.length ? returnEntries.map(transfer => (
                        <tr key={transfer.transferId}>
                          <td>{formatDate(transfer.transferDate)} {transfer.transferTime}</td>
                          <td>{transfer.transferId}</td>
                          <td>{transfer.receiverDetails?.name || transfer.receiverDetails?.storeName || '-'}</td>
                          <td className={styles.itemsCell}>
                            {(transfer.stockDetails || []).map((stock, index) => (
                              <div key={index}>
                                {stock.productName} ({stock.packingSize} {UNIT_LABEL[stock.packingUnit]}) -{' '}
                                <strong>{formatQuantity(stock.incomingQuantity, stock.packingUnit)}</strong>
                              </div>
                            ))}
                          </td>
                        </tr>
                      )) : (
                        <EmptyRow colSpan={4} text="No stock returned yet." />
                      )}
                    </tbody>
                  </table>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {modal && (
        <StockActionModal
          item={modal.item}
          mode={modal.mode}
          sourceSupervisor={modal.sourceSupervisor}
          onClose={() => setModal(null)}
          onDone={done}
        />
      )}

      {panel === 'fetch' && !modal && (
        <FetchSupervisorModal
          onClose={() => setPanel(null)}
          onPick={(item, sourceSupervisor) => setModal({ item, mode: 'fetch', sourceSupervisor })}
        />
      )}

      {panel === 'claim' && <ClaimModal onClose={() => setPanel(null)} onDone={done} />}
    </div>
  );
};

/* ================= QUANTITY INPUT ================= */

// Quantity typed in any compatible unit (or bags / bottles / loose pieces), converted to the packing unit
const useQuantityInput = (packingUnit, packingSize) => {
  const [value, setValue] = useState('');
  const [unit, setUnit] = useState(packingUnit);

  // another packing picked (claim): start over in its unit
  const packingKey = `${packingUnit}|${packingSize}`;
  const [lastPackingKey, setLastPackingKey] = useState(packingKey);
  if (packingKey !== lastPackingKey) {
    setLastPackingKey(packingKey);
    setUnit(packingUnit);
    setValue('');
  }

  const isCount = isCountUnit(packingUnit);
  const loosePieces = hasLoosePieces(packingUnit, packingSize);
  const units = !packingUnit ? [] : isCount
    ? [packingUnit, ...(loosePieces ? [PIECES] : [])]
    : [...unitsFor(null, packingUnit), PACK];
  const unitLabel = (u) => {
    if (u === PACK) return packLabel(packingUnit);
    if (u === PIECES) return PIECES_LABEL;
    return isCount && loosePieces ? packName(u) : UNIT_LABEL[u];
  };

  const quantity = value === '' || !packingUnit ? 0 : round3(
    unit === PACK
      ? parseFloat(value) * parseFloat(packingSize)
      : unit === PIECES
        ? piecesToStock(value, packingSize)
        : convertUnit(value, unit, packingUnit)
  );

  const metadata = unit === PACK
    ? { transferType: 'bags', transferUnit: packingUnit, weight: `${quantity.toFixed(2)} ${packingUnit}`, unit: String(Number(value).toFixed(2)) }
    : {
        transferType: 'weight',
        transferUnit: unit === PIECES ? packingUnit : unit,
        weight: `${Number(value || 0).toFixed(2)} ${unit === PIECES ? PIECES_LABEL : unit}`,
        unit: String(stockToPacks(quantity, packingUnit, packingSize).toFixed(2)),
      };

  return { value, setValue, unit, setUnit, units, unitLabel, quantity, metadata, packingUnit };
};

const QuantityInput = ({ q, limit, label = 'Quantity', autoFocus = false }) => {
  const wholeOnly = SMALL_UNITS.includes(q.unit);
  const over = limit !== undefined && q.quantity > limit + 0.0005;
  return (
    <>
      <label className={styles.label}>{label}</label>
      <div className={styles.qtyInput}>
        <input
          className={styles.input}
          placeholder="0"
          autoFocus={autoFocus}
          value={q.value}
          onChange={(e) => {
            const pattern = wholeOnly ? /^\d*$/ : /^\d*\.?\d{0,3}$/;
            if (e.target.value === '' || pattern.test(e.target.value)) q.setValue(e.target.value);
          }}
        />
        <select
          className={styles.input}
          value={q.unit}
          onChange={(e) => {
            q.setUnit(e.target.value);
            if (SMALL_UNITS.includes(e.target.value) && q.value.includes('.')) q.setValue('');
          }}
        >
          {q.units.map(u => <option key={u} value={u}>{q.unitLabel(u)}</option>)}
        </select>
      </div>
      {q.value !== '' && (
        <small className={over ? styles.errorText : styles.muted}>
          {q.unit !== q.packingUnit && `= ${formatQuantity(q.quantity, q.packingUnit)} `}
          {over && `(only ${formatQuantity(limit, q.packingUnit)} available)`}
        </small>
      )}
    </>
  );
};

/* ================= MODAL SHELL ================= */

const ModalShell = ({ title, subtitle, onClose, busy, footer, children, danger = false }) => {
  useEffect(() => {
    const onKeyDown = (e) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, busy]);

  return (
    <div className={styles.modalOverlay} onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className={styles.modal} role="dialog" aria-modal="true">
        <div className={styles.modalHeader}>
          <div>
            <h3 className={styles.modalTitle} style={danger ? { color: '#c62828' } : undefined}>{title}</h3>
            {subtitle && <small className={styles.muted}>{subtitle}</small>}
          </div>
          <button className={styles.closeBtn} onClick={onClose} disabled={busy} aria-label="Close"><X size={18} /></button>
        </div>
        <div className={styles.modalBody}>{children}</div>
        <div className={styles.modalFooter}>{footer}</div>
      </div>
    </div>
  );
};

/* ================= STOCK ACTION MODAL ================= */

/**
 * One stock row: use, regenerate, damage, return to store, transfer to / fetch from a supervisor.
 * The source picker chooses which column the quantity comes from (stock / used / damaged / partial).
 */
const StockActionModal = ({ item, mode, sourceSupervisor, onClose, onDone }) => {
  const config = MODES[mode];
  const firstSource = config.sources.find(source => !sourceState(item, mode, source)) || config.sources[0];
  const [source, setSource] = useState(firstSource);
  const main = useQuantityInput(item.packingUnit, item.packingSize);
  const usedPart = useQuantityInput(item.packingUnit, item.packingSize);
  const [remark, setRemark] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isPartial = source === 'PARTIAL';
  const isDamageReturn = mode === 'return' && source === 'DAMAGED';
  const needsManager = mode === 'return' && !isDamageReturn;
  const needsReceiver = mode === 'transfer';

  // return: target store (own store by default) + its manager (first one preselected, changeable)
  const [returnStoreId, setReturnStoreId] = useState('');
  const [managers, setManagers] = useState([]);
  const [managerId, setManagerId] = useState('');
  useEffect(() => {
    if (mode !== 'return') return undefined;
    let active = true;
    fetchManagers(returnStoreId || undefined)
      .then(response => {
        if (!active) return;
        const list = response.data.payload || [];
        setManagers(list);
        setManagerId(list.length ? list[0].userId : '');
      })
      .catch(error => notify.error(error.message));
    return () => { active = false; };
  }, [mode, returnStoreId]);

  // transfer: receiver store + supervisor
  const [stores, setStores] = useState([]);
  const [storeId, setStoreId] = useState('');
  const [supervisors, setSupervisors] = useState([]);
  const [receiverId, setReceiverId] = useState('');
  useEffect(() => {
    if (mode !== 'transfer' && mode !== 'return') return undefined;
    let active = true;
    fetchStores()
      .then(response => active && setStores(response.data.payload || []))
      .catch(error => notify.error(error.message));
    return () => { active = false; };
  }, [mode]);
  useEffect(() => {
    if (mode !== 'transfer') return undefined;
    let active = true;
    fetchSupervisors(storeId || undefined)
      .then(response => active && setSupervisors(response.data.payload || []))
      .catch(error => notify.error(error.message));
    return () => { active = false; };
  }, [mode, storeId]);

  const stockPartLimit = qty(item.stockQuantity);
  const usedPartLimit = qty(item.usedQuantity);
  const total = isPartial ? round3(main.quantity + usedPart.quantity) : main.quantity;
  const limit = sourceLimit(item, source);

  const validate = () => {
    if (needsManager && !managerId) return 'Select the manager receiving the stock';
    if (needsReceiver && !receiverId) return 'Select the supervisor to transfer to';
    if (!(total > 0)) return 'Enter a quantity';
    if (isPartial) {
      if (main.quantity > stockPartLimit + 0.0005) return `Only ${formatQuantity(stockPartLimit, item.packingUnit)} in stock`;
      if (usedPart.quantity > usedPartLimit + 0.0005) return `Only ${formatQuantity(usedPartLimit, item.packingUnit)} used`;
    } else if (total > limit + 0.0005) {
      return `Only ${formatQuantity(limit, item.packingUnit)} available`;
    }
    return null;
  };

  const buildItem = () => {
    const metadata = isPartial
      ? { transferType: 'weight', transferUnit: item.packingUnit, weight: `${total.toFixed(2)} ${item.packingUnit}`, unit: String(stockToPacks(total, item.packingUnit, item.packingSize).toFixed(2)) }
      : main.metadata;
    return {
      supervisorInventoryId: item.supervisorInventoryId,
      source,
      quantity: total,
      stockQuantity: isPartial ? main.quantity : null,
      usedQuantity: isPartial ? usedPart.quantity : null,
      transferMetadata: metadata,
    };
  };

  const submit = async () => {
    const error = validate();
    if (error) {
      notify.warning(error);
      return;
    }
    const line = buildItem();
    const amount = `${formatQuantity(total, item.packingUnit)} of ${item.productName}`;
    const trimmedRemark = remark.trim() || null;

    const confirmText = {
      return: isDamageReturn
        ? `Request the store to take back ${amount} (damaged)?`
        : `Send a return request for ${amount} to ${managers.find(m => m.userId === managerId)?.name || 'the store'}? Your stock changes only after the store accepts it.`,
      transfer: `Transfer ${amount} to ${supervisors.find(s => String(s.supervisorId) === String(receiverId))?.name}?`,
      fetch: `Fetch ${amount} from ${sourceSupervisor?.name}?`,
      damage: `Mark ${amount} as damaged?`,
    }[mode];
    if (confirmText) {
      const confirmed = await confirmAction(confirmText, { title: config.title, confirmText: config.button, danger: mode === 'damage' || mode === 'return' });
      if (!confirmed) return;
    }

    try {
      setSubmitting(true);
      let response;
      if (mode === 'use') {
        response = await logMyUsage({ remark: trimmedRemark, usageList: [{ supervisorInventoryId: line.supervisorInventoryId, quantity: line.quantity, usageMetadata: line.transferMetadata }] });
      } else if (mode === 'regenerate') {
        response = await regenerateStock({ remark: trimmedRemark, itemList: [line] });
      } else if (mode === 'damage') {
        response = await markDamaged({ remark: trimmedRemark, itemList: [line] });
      } else if (isDamageReturn) {
        response = await requestDamageReturn({ remark: trimmedRemark, itemList: [line] });
      } else if (mode === 'return') {
        response = await returnToStore({ targetStoreId: returnStoreId ? Number(returnStoreId) : null, managerUserId: managerId, remark: trimmedRemark, returnList: [line] });
      } else if (mode === 'transfer') {
        response = await transferToSupervisor({ receiverSupervisorId: Number(receiverId), remark: trimmedRemark, transferList: [line] });
      } else {
        response = await fetchFromSupervisor({ sourceSupervisorId: sourceSupervisor.supervisorId, remark: trimmedRemark, transferList: [line] });
      }
      notify.success(response.data.message || 'Done');
      await onDone();
    } catch (err) {
      notify.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const subtitle = (
    <>
      {item.productId} • {item.packingSize} {UNIT_LABEL[item.packingUnit]} • Stock{' '}
      <strong className={styles.positive}>{formatQuantity(qty(item.stockQuantity), item.packingUnit)}</strong> • Used{' '}
      <strong className={styles.usedQty}>{formatQuantity(qty(item.usedQuantity), item.packingUnit)}</strong> • Damaged{' '}
      <strong className={styles.damagedQty}>{formatQuantity(qty(item.damagedQuantity), item.packingUnit)}</strong>
      {sourceSupervisor && <> • From <strong>{sourceSupervisor.name}</strong></>}
    </>
  );

  return (
    <ModalShell
      title={`${config.title} - ${item.productName}`}
      subtitle={subtitle}
      onClose={onClose}
      busy={submitting}
      danger={mode === 'return' || mode === 'damage'}
      footer={(
        <>
          <button className={styles.secondaryBtn} onClick={onClose} disabled={submitting}>Cancel</button>
          <button className={mode === 'return' || mode === 'damage' ? styles.returnBtn : styles.primaryBtn} onClick={submit} disabled={submitting}>
            {isDamageReturn ? 'Request Damage Return' : config.button}
          </button>
        </>
      )}
    >
      {config.sources.length > 1 && (
        <>
          <label className={styles.label}>{mode === 'damage' ? 'Damage from' : 'Take from'}</label>
          <div className={styles.sourceChips}>
            {config.sources.map(s => {
              const reason = sourceState(item, mode, s);
              return (
                <button
                  key={s}
                  type="button"
                  className={source === s ? styles.sourceChipActive : styles.sourceChip}
                  disabled={!!reason}
                  title={reason || ''}
                  onClick={() => setSource(s)}
                >
                  {SOURCE_LABEL[s]}{reason ? ` (${reason})` : ''}
                </button>
              );
            })}
          </div>
          {['return', 'transfer', 'fetch'].includes(mode) && !isDamageReturn && (
            <small className={styles.hint}>Received quantity always goes into the receiver's free stock.</small>
          )}
          {isDamageReturn && (
            <small className={styles.hint}>The store manager must accept. Accepted damaged items are removed from you; store stock does not change.</small>
          )}
        </>
      )}

      {needsManager && (
        <>
          <label className={styles.label}>Return to store</label>
          <select className={styles.input} value={returnStoreId} onChange={(e) => { setReturnStoreId(e.target.value); setManagerId(''); }}>
            <option value="">My store</option>
            {stores.map(s => <option key={s.storeId} value={s.storeId}>{s.storeName}</option>)}
          </select>
          <label className={styles.label}>Hand over to (manager)</label>
          <select className={styles.input} value={managerId} onChange={(e) => setManagerId(e.target.value)}>
            <option value="">{managers.length ? 'Select manager' : 'No active manager in this store'}</option>
            {managers.map(m => <option key={m.userId} value={m.userId}>{m.name}</option>)}
          </select>
          <small className={styles.hint}>A return request is sent to the store. Your stock moves only after the store accepts it.</small>
        </>
      )}

      {needsReceiver && (
        <>
          <label className={styles.label}>To store</label>
          <select className={styles.input} value={storeId} onChange={(e) => { setStoreId(e.target.value); setReceiverId(''); }}>
            <option value="">My store</option>
            {stores.map(s => <option key={s.storeId} value={s.storeId}>{s.storeName}</option>)}
          </select>
          <label className={styles.label}>To supervisor</label>
          <select className={styles.input} value={receiverId} onChange={(e) => setReceiverId(e.target.value)}>
            <option value="">{supervisors.length ? 'Select supervisor' : 'No other supervisors in this store'}</option>
            {supervisors.map(s => <option key={s.supervisorId} value={s.supervisorId}>{s.name} - {s.phoneNumber}</option>)}
          </select>
        </>
      )}

      {isPartial ? (
        <>
          <QuantityInput q={main} limit={stockPartLimit} label="From stock" autoFocus />
          <QuantityInput q={usedPart} limit={usedPartLimit} label="From used" />
          {total > 0 && <small className={styles.muted}>Total {formatQuantity(total, item.packingUnit)}</small>}
        </>
      ) : (
        <QuantityInput q={main} limit={limit} autoFocus />
      )}

      <label className={styles.label}>Remark (optional)</label>
      <input className={styles.input} placeholder="e.g. site / work name or reason" value={remark}
        onChange={(e) => setRemark(e.target.value)} />
    </ModalShell>
  );
};

/* ================= FETCH FROM SUPERVISOR ================= */

const FetchSupervisorModal = ({ onClose, onPick }) => {
  const [stores, setStores] = useState([]);
  const [storeId, setStoreId] = useState('');
  const [supervisors, setSupervisors] = useState([]);
  const [supervisorId, setSupervisorId] = useState('');
  const [stock, setStock] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchStores()
      .then(response => setStores(response.data.payload || []))
      .catch(error => notify.error(error.message));
  }, []);

  useEffect(() => {
    let active = true;
    fetchSupervisors(storeId || undefined)
      .then(response => active && setSupervisors(response.data.payload || []))
      .catch(error => notify.error(error.message));
    return () => { active = false; };
  }, [storeId]);

  useEffect(() => {
    if (!supervisorId) return undefined;
    let active = true;
    fetchOtherSupervisorInventory(supervisorId)
      .then(response => active && setStock(response.data.payload || []))
      .catch(error => notify.error(error.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [supervisorId]);

  const source = supervisors.find(s => String(s.supervisorId) === String(supervisorId));
  const fetchable = stock.filter(item => canDo(item, 'fetch'));

  return (
    <ModalShell
      title="Fetch from Supervisor"
      subtitle="Pick a supervisor and the item to pull into your stock"
      onClose={onClose}
      footer={<button className={styles.secondaryBtn} onClick={onClose}>Close</button>}
    >
      <label className={styles.label}>Store</label>
      <select className={styles.input} value={storeId} onChange={(e) => { setStoreId(e.target.value); setSupervisorId(''); setStock([]); }}>
        <option value="">My store</option>
        {stores.map(s => <option key={s.storeId} value={s.storeId}>{s.storeName}</option>)}
      </select>

      <label className={styles.label}>Supervisor</label>
      <select className={styles.input} value={supervisorId} onChange={(e) => { setSupervisorId(e.target.value); setStock([]); setLoading(!!e.target.value); }}>
        <option value="">{supervisors.length ? 'Select supervisor' : 'No other supervisors in this store'}</option>
        {supervisors.map(s => <option key={s.supervisorId} value={s.supervisorId}>{s.name} - {s.phoneNumber}</option>)}
      </select>

      {supervisorId && (
        <div style={{ maxHeight: 320, overflowY: 'auto', marginTop: 10 }}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Item</th>
                <th>Stock</th>
                <th>Used</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={4} className={styles.muted}>Loading...</td></tr>
              ) : fetchable.length ? fetchable.map(item => (
                <tr key={item.supervisorInventoryId}>
                  <td>{item.productName} ({item.packingSize} {UNIT_LABEL[item.packingUnit]})</td>
                  <td>{formatQuantity(qty(item.stockQuantity), item.packingUnit)}</td>
                  <td>{formatQuantity(qty(item.usedQuantity), item.packingUnit)}</td>
                  <td>
                    <button className={styles.useBtn} onClick={() => onPick(item, source)}>
                      <Download size={14} /> Fetch
                    </button>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={4} className={styles.muted}>Nothing to fetch from this supervisor.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </ModalShell>
  );
};

/* ================= CLAIM ================= */

// Claim: add stock to own inventory without a source supervisor / store
const ClaimModal = ({ onClose, onDone }) => {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [productId, setProductId] = useState('');
  const [packingId, setPackingId] = useState('');
  const [remark, setRemark] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchClaimProducts()
      .then(response => setProducts(response.data.payload || []))
      .catch(error => notify.error(error.message));
  }, []);

  const key = search.trim().toLowerCase();
  const visible = products.filter(p => !key || String(p.productId).includes(key) || p.productName.toLowerCase().includes(key)).slice(0, 100);
  const product = products.find(p => String(p.productId) === String(productId));
  const packing = product?.packingList?.find(p => String(p.packingId) === String(packingId));
  const q = useQuantityInput(packing?.packingUnit, packing?.packingSize);

  const submit = async () => {
    if (!packing) {
      notify.warning('Select product and packing');
      return;
    }
    if (!(q.quantity > 0)) {
      notify.warning('Enter a quantity');
      return;
    }
    const confirmed = await confirmAction(`Claim ${formatQuantity(q.quantity, packing.packingUnit)} of ${product.productName} into your stock?`, { title: 'Claim stock', confirmText: 'Claim' });
    if (!confirmed) return;
    try {
      setSubmitting(true);
      const response = await claimStock({ remark: remark.trim() || null, claimList: [{ packingId: packing.packingId, quantity: q.quantity, transferMetadata: q.metadata }] });
      notify.success(response.data.message || 'Stock claimed');
      await onDone();
    } catch (error) {
      notify.error(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title="Claim Stock"
      subtitle="Adds stock to your inventory without taking it from anyone"
      onClose={onClose}
      busy={submitting}
      footer={(
        <>
          <button className={styles.secondaryBtn} onClick={onClose} disabled={submitting}>Cancel</button>
          <button className={styles.primaryBtn} onClick={submit} disabled={submitting}>Claim</button>
        </>
      )}
    >
      <label className={styles.label}>Product</label>
      <input className={styles.input} placeholder="Search by item code or name" value={search} onChange={(e) => setSearch(e.target.value)} />
      <select className={styles.input} value={productId} onChange={(e) => {
        const next = products.find(p => String(p.productId) === e.target.value);
        setProductId(e.target.value);
        setPackingId(next?.packingList?.length === 1 ? String(next.packingList[0].packingId) : '');
      }}>
        <option value="">Select product</option>
        {visible.map(p => <option key={p.productId} value={p.productId}>{p.productId} - {p.productName}{p.categoryName ? ` (${p.categoryName})` : ''}</option>)}
      </select>

      {product && (
        <>
          <label className={styles.label}>Packing</label>
          <select className={styles.input} value={packingId} onChange={(e) => setPackingId(e.target.value)}>
            <option value="">{product.packingList?.length ? 'Select packing' : 'Product has no packing'}</option>
            {(product.packingList || []).map(p => <option key={p.packingId} value={p.packingId}>{p.packingSize} {UNIT_LABEL[p.packingUnit]}</option>)}
          </select>
        </>
      )}

      {packing && <QuantityInput q={q} />}

      <label className={styles.label}>Remark (optional)</label>
      <input className={styles.input} placeholder="e.g. where the stock came from" value={remark} onChange={(e) => setRemark(e.target.value)} />
    </ModalShell>
  );
};

const EmptyRow = ({ colSpan, text }) => (
  <tr>
    <td colSpan={colSpan} className={styles.emptyRow}>
      <Package size={40} />
      <p>{text}</p>
    </td>
  </tr>
);

export default SupervisorPortal;
