import { useState, useEffect, useCallback } from 'react';
import { Package, Eye, X } from 'lucide-react';
import styles from './SupervisorActivity.module.css';
import {
  fetchSupervisors,
  fetchSupervisorInventory,
  fetchSupervisorUsage,
  fetchSupervisorTransferHistory,
  fetchSupervisorMovements,
  fetchDamageReturns,
  actOnDamageReturn,
  fetchReturnRequests,
  actOnReturnRequest,
} from '../../api/supervisorApi';
import { getSessionData } from '../utils/getSessionData';
import { useStores } from '../../context/StoreContext';
import { UNIT_LABEL, formatQuantity } from '../utils/units';
import { formatDate } from '../utils/date';
import { notify, confirmAction } from '../utils/feedback';
import { MovementTable, DamageReturnTable, ReturnRequestTable } from '../../supervisor/SupervisorHistoryTables';

const qty = (value) => Number(value) || 0;

/**
 * Supervisor Inventory tab: sub store manager / admin views a supervisor's stock, usage and received stock
 * (admin can switch store). Adding supervisors is done in the Supervisors tab (SupervisorManagement).
 * Screens for a logged-in supervisor live in src/supervisor.
 */
const SupervisorActivity = () => {
  const { role, storeId: sessionStoreId } = getSessionData();
  const isAdmin = role === 'ADMIN';
  const { stores } = useStores();

  const [selectedStoreId, setSelectedStoreId] = useState(sessionStoreId || '');
  const storeId = isAdmin ? selectedStoreId : undefined;

  const [supervisors, setSupervisors] = useState([]);
  const [selectedSupervisorId, setSelectedSupervisorId] = useState('');

  const [activeTab, setActiveTab] = useState('stock');
  const [inventory, setInventory] = useState([]);
  const [usageHistory, setUsageHistory] = useState([]);
  const [receivedHistory, setReceivedHistory] = useState([]);
  const [movements, setMovements] = useState([]);
  const [damageReturns, setDamageReturns] = useState([]); // whole store, all statuses
  const [returnRequests, setReturnRequests] = useState([]); // returns addressed to the store, all statuses
  const [packingFilter, setPackingFilter] = useState(null); // "View usage" of one stock row

  const selectedSupervisor = supervisors.find(s => s.supervisorId === Number(selectedSupervisorId));
  // returns go to the store manager: admin only views them (no Accept / Reject, no waiting list)
  const canActOnReturns = !isAdmin;
  const pendingDamageReturns = damageReturns.filter(r => r.status === 'PENDING');
  const supervisorDamageReturns = damageReturns.filter(r => r.supervisorId === Number(selectedSupervisorId));
  const pendingReturnRequests = returnRequests.filter(r => r.status === 'PENDING');
  const supervisorReturnRequests = returnRequests.filter(r => r.supervisorId === Number(selectedSupervisorId));

  /* ================= LOADERS ================= */

  // stock, usage, received stock and stock history of the selected supervisor
  const fetchActivity = useCallback(() => Promise.all([
    fetchSupervisorInventory(selectedSupervisorId, storeId),
    fetchSupervisorUsage(selectedSupervisorId, storeId),
    fetchSupervisorTransferHistory(selectedSupervisorId, storeId),
    fetchSupervisorMovements(selectedSupervisorId, storeId),
  ]), [selectedSupervisorId, storeId]);

  const applyActivity = ([inventoryRes, usageRes, receivedRes, movementRes]) => {
    setInventory(inventoryRes.data.payload || []);
    setUsageHistory(usageRes.data.payload || []);
    setReceivedHistory(receivedRes.data.payload || []);
    setMovements(movementRes.data.payload || []);
  };

  const loadDamageReturns = useCallback(() =>
    fetchDamageReturns(null, storeId)
      .then(response => setDamageReturns(response.data.payload || []))
      .catch(error => console.error('Failed to load damage returns', error)), [storeId]);

  useEffect(() => {
    loadDamageReturns();
  }, [loadDamageReturns]);

  // store manager accepts / rejects a supervisor's damaged items (accepted: removed from supervisor, store stock unchanged)
  const handleDamageReturn = async (request, action) => {
    const accept = action === 'APPROVED';
    const confirmed = await confirmAction(
      accept
        ? `Accept ${formatQuantity(request.quantity, request.packingUnit)} damaged ${request.productName} from ${request.supervisorName}? It is removed from the supervisor and not added to store stock.`
        : `Reject damage return of ${request.productName} from ${request.supervisorName}?`,
      { title: accept ? 'Accept damage return' : 'Reject damage return', confirmText: accept ? 'Accept' : 'Reject', danger: !accept }
    );
    if (!confirmed) return;
    try {
      const response = await actOnDamageReturn(request.requestId, action, null, storeId);
      notify.success(response.data.message || 'Done');
      await loadDamageReturns();
      if (selectedSupervisorId) applyActivity(await fetchActivity());
    } catch (error) {
      notify.error(error.message);
    }
  };

  // supervisor -> store return requests addressed to this store (from its own or other stores' supervisors)
  const loadReturnRequests = useCallback(() =>
    fetchReturnRequests(null, storeId)
      .then(response => setReturnRequests(response.data.payload || []))
      .catch(error => console.error('Failed to load return requests', error)), [storeId]);

  useEffect(() => {
    loadReturnRequests();
  }, [loadReturnRequests]);

  // accepted: stock leaves the supervisor and is added to this store's inventory; rejected: nothing moves
  const handleReturnRequest = async (request, action) => {
    const accept = action === 'APPROVED';
    const items = (request.lines || []).map(line => `${formatQuantity(line.quantity, line.packingUnit)} ${line.productName}`).join(', ');
    const confirmed = await confirmAction(
      accept
        ? `Accept ${items} from ${request.supervisorName}? It is added to ${request.targetStoreName} stock.`
        : `Reject the return of ${items} from ${request.supervisorName}? The supervisor keeps the stock.`,
      { title: accept ? 'Accept return' : 'Reject return', confirmText: accept ? 'Accept' : 'Reject', danger: !accept }
    );
    if (!confirmed) return;
    try {
      const response = await actOnReturnRequest(request.requestId, action, null);
      notify.success(response.data.message || 'Done');
      await loadReturnRequests();
      if (selectedSupervisorId) applyActivity(await fetchActivity());
    } catch (error) {
      notify.error(error.message);
    }
  };

  useEffect(() => {
    let active = true;
    fetchSupervisors(storeId)
      .then(response => active && setSupervisors(response.data.payload || []))
      .catch(error => console.error('Failed to load supervisors', error));
    return () => { active = false; };
  }, [storeId]);

  useEffect(() => {
    if (!selectedSupervisorId) return undefined;
    let active = true;
    fetchActivity()
      .then(results => active && applyActivity(results))
      .catch(error => notify.error(error.message || 'Failed to load supervisor data'));
    return () => { active = false; };
  }, [fetchActivity, selectedSupervisorId]);

  const handleStoreChange = (value) => {
    setSelectedStoreId(value);
    setSupervisors([]);
    handleSupervisorChange('');
  };

  const handleSupervisorChange = (value) => {
    setSelectedSupervisorId(value);
    setPackingFilter(null);
    setInventory([]);
    setUsageHistory([]);
    setReceivedHistory([]);
    setMovements([]);
  };

  /* ================= VIEW ================= */

  const viewUsage = (item) => {
    setPackingFilter({ packingId: item.packingId, label: `${item.productName} - ${item.packingSize} ${UNIT_LABEL[item.packingUnit]}` });
    setActiveTab('usage');
  };

  const visibleUsage = packingFilter
    ? usageHistory.filter(usage => usage.packingId === packingFilter.packingId)
    : usageHistory;

  const tabs = [
    { key: 'stock', label: 'Stock' },
    { key: 'usage', label: 'Usage History' },
    { key: 'received', label: 'Received Stock' },
    { key: 'movements', label: 'Stock History' },
    { key: 'returnRequests', label: 'Return Requests' },
    { key: 'damage', label: 'Damage Returns' },
  ];

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.headerRow}>
          <h1 className={styles.title}>Supervisor Inventory</h1>
          {isAdmin && (
            <select className={styles.storeSelect} value={selectedStoreId} onChange={(e) => handleStoreChange(e.target.value)}>
              {stores.map(store => (
                <option key={store.storeId} value={store.storeId}>{store.storeName}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className={styles.mainContent}>
        {/* ============ Stock returns waiting for this store ============ */}
        {canActOnReturns && pendingReturnRequests.length > 0 && (
          <div className={styles.tableCard}>
            <div style={{ padding: '0.75rem 1rem', fontWeight: 600 }}>
              Stock returns waiting for approval ({pendingReturnRequests.length})
            </div>
            <div className={styles.tableContainer}>
              <ReturnRequestTable requests={pendingReturnRequests} showSupervisor onAction={handleReturnRequest} />
            </div>
          </div>
        )}

        {/* ============ Damage returns waiting for this store ============ */}
        {canActOnReturns && pendingDamageReturns.length > 0 && (
          <div className={styles.tableCard}>
            <div style={{ padding: '0.75rem 1rem', fontWeight: 600 }}>
              Damage returns waiting for approval ({pendingDamageReturns.length})
            </div>
            <div className={styles.tableContainer}>
              <DamageReturnTable requests={pendingDamageReturns} showSupervisor onAction={handleDamageReturn} />
            </div>
          </div>
        )}

        {/* ============ Supervisor selection ============ */}
        <div className={styles.card}>
          <div className={styles.selectorRow}>
            <select
              className={styles.input}
              value={selectedSupervisorId}
              onChange={(e) => handleSupervisorChange(e.target.value)}
            >
              <option value="">{supervisors.length ? 'Select a supervisor' : 'No supervisor found - add from Supervisors tab'}</option>
              {supervisors.map(s => (
                <option key={s.supervisorId} value={s.supervisorId}>{s.name} - {s.phoneNumber}</option>
              ))}
            </select>
          </div>
        </div>

        {/* ============ Tabs ============ */}
        {selectedSupervisor ? (
          <div className={styles.tableCard}>
            <div className={styles.tabs}>
              {tabs.map(tab => (
                <button
                  key={tab.key}
                  className={`${styles.tab} ${activeTab === tab.key ? styles.activeTab : ''}`}
                  onClick={() => setActiveTab(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className={styles.tableContainer}>
              {/* ---------- STOCK ---------- */}
              {activeTab === 'stock' && (
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Item Code</th>
                      <th>Item Name</th>
                      <th>Category</th>
                      <th>Packing</th>
                      <th>Stock</th>
                      <th>Used</th>
                      <th>Damaged</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventory.length ? inventory.map(item => (
                      <tr key={item.supervisorInventoryId}>
                        <td>{item.productId}</td>
                        <td>{item.productName}</td>
                        <td>{item.categoryName || '-'}</td>
                        <td>{item.packingSize} {UNIT_LABEL[item.packingUnit]}</td>
                        <td className={qty(item.stockQuantity) > 0 ? styles.positive : styles.muted}>
                          {formatQuantity(qty(item.stockQuantity), item.packingUnit)}
                        </td>
                        <td className={qty(item.usedQuantity) > 0 ? styles.negative : styles.muted}>
                          {formatQuantity(qty(item.usedQuantity), item.packingUnit)}
                        </td>
                        <td className={qty(item.damagedQuantity) > 0 ? styles.negative : styles.muted}>
                          {formatQuantity(qty(item.damagedQuantity), item.packingUnit)}
                        </td>
                        <td>
                          <button className={styles.iconBtn} onClick={() => viewUsage(item)} title="View usage">
                            <Eye size={16} /> Usage
                          </button>
                        </td>
                      </tr>
                    )) : (
                      <EmptyRow colSpan={8} text="No stock found." />
                    )}
                  </tbody>
                </table>
              )}

              {/* ---------- USAGE HISTORY ---------- */}
              {activeTab === 'usage' && (
                <>
                  {packingFilter && (
                    <div className={styles.filterChip}>
                      Showing usage of <strong>{packingFilter.label}</strong>
                      <button onClick={() => setPackingFilter(null)} title="Show all"><X size={14} /></button>
                    </div>
                  )}
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Usage ID</th>
                        <th>Item Name</th>
                        <th>Packing</th>
                        <th>Used</th>
                        <th>Before</th>
                        <th>After</th>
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
                </>
              )}

              {/* ---------- RECEIVED STOCK ---------- */}
              {activeTab === 'received' && (
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Transfer ID</th>
                      <th>Sent By</th>
                      <th>Items</th>
                    </tr>
                  </thead>
                  <tbody>
                    {receivedHistory.length ? receivedHistory.map(transfer => (
                      <tr key={transfer.transferId}>
                        <td>{formatDate(transfer.transferDate)} {transfer.transferTime}</td>
                        <td>{transfer.transferId}</td>
                        <td>{transfer.senderDetails?.name || transfer.createdBy || '-'}</td>
                        <td className={styles.itemsCell}>
                          {(transfer.stockDetails || []).map((stock, index) => (
                            <div key={index}>
                              {stock.productName} ({stock.packingSize} {UNIT_LABEL[stock.packingUnit]}) -{' '}
                              <strong>{formatQuantity(stock.outgoingQuantity, stock.packingUnit)}</strong>
                            </div>
                          ))}
                        </td>
                      </tr>
                    )) : (
                      <EmptyRow colSpan={4} text="No stock received yet." />
                    )}
                  </tbody>
                </table>
              )}

              {/* ---------- STOCK HISTORY (all movements) ---------- */}
              {activeTab === 'movements' && <MovementTable movements={movements} />}

              {/* ---------- DAMAGE RETURNS (approved = audit report) ---------- */}
              {activeTab === 'damage' && (
                <DamageReturnTable requests={supervisorDamageReturns} onAction={canActOnReturns ? handleDamageReturn : undefined} />
              )}

              {activeTab === 'returnRequests' && (
                <ReturnRequestTable requests={supervisorReturnRequests} onAction={canActOnReturns ? handleReturnRequest : undefined} />
              )}
            </div>
          </div>
        ) : (
          <div className={styles.placeholder}>
            <Package size={48} />
            <p>Select a supervisor to see stock, usage and received stock.</p>
          </div>
        )}
      </div>
    </div>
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

export default SupervisorActivity;
