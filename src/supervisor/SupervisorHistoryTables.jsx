import { Package } from 'lucide-react';
import styles from './SupervisorPortal.module.css';
import { UNIT_LABEL, formatQuantity } from '../component/utils/units';
import { formatDate, formatDateTime } from '../component/utils/date';

// History tables of supervisor stock, shared by the supervisor portal and the manager's Supervisor Inventory view

const MOVEMENT_LABEL = {
  RECEIVED_FROM_STORE: 'Received from store',
  RETURNED_TO_STORE: 'Returned to store',
  RETURN_REQUESTED: 'Return requested',
  RETURN_REJECTED: 'Return rejected',
  TRANSFER_OUT: 'Sent to supervisor',
  TRANSFER_IN: 'Received from supervisor',
  CLAIM: 'Claimed',
  USED: 'Used',
  REGENERATED: 'Regenerated',
  DAMAGED: 'Marked damaged',
  DAMAGE_RETURN_REQUESTED: 'Damage return requested',
  DAMAGE_RETURN_ACCEPTED: 'Damage return accepted',
  DAMAGE_RETURN_REJECTED: 'Damage return rejected',
};

const STATUS_CLASS = { PENDING: 'muted', APPROVED: 'positive', REJECTED: 'negative' };
const STATUS_LABEL = { PENDING: 'Pending', APPROVED: 'Accepted', REJECTED: 'Rejected' };

const qty = (value) => Number(value) || 0;

const signed = (value, unit) => {
  const n = qty(value);
  if (n === 0) return '-';
  return `${n > 0 ? '+' : '-'}${formatQuantity(Math.abs(n), unit)}`;
};

const EmptyRow = ({ colSpan, text }) => (
  <tr>
    <td colSpan={colSpan} className={styles.emptyRow}>
      <Package size={40} />
      <p>{text}</p>
    </td>
  </tr>
);

// Transfer history: every change of supervisor stock, signed per column, with balances after it
export const MovementTable = ({ movements, showSupervisor = false }) => (
  <table className={styles.table}>
    <thead>
      <tr>
        <th>Date</th>
        <th>Reference</th>
        {showSupervisor && <th>Supervisor</th>}
        <th>Action</th>
        <th>Item</th>
        <th>Stock</th>
        <th>Used</th>
        <th>Damaged</th>
        <th>Balance (S / U / D)</th>
        <th>With</th>
        <th>Remark</th>
      </tr>
    </thead>
    <tbody>
      {movements.length ? movements.map(m => (
        <tr key={m.id}>
          <td>{formatDateTime(m.date)}</td>
          <td>{m.referenceId || '-'}</td>
          {showSupervisor && <td>{m.supervisorName}</td>}
          <td>{MOVEMENT_LABEL[m.movementType] || m.movementType}</td>
          <td>{m.productName} ({m.packingSize} {UNIT_LABEL[m.packingUnit]})</td>
          <td className={qty(m.stockChange) > 0 ? styles.positive : qty(m.stockChange) < 0 ? styles.negative : styles.muted}>{signed(m.stockChange, m.packingUnit)}</td>
          <td className={qty(m.usedChange) !== 0 ? styles.usedQty : styles.muted}>{signed(m.usedChange, m.packingUnit)}</td>
          <td className={qty(m.damagedChange) !== 0 ? styles.damagedQty : styles.muted}>{signed(m.damagedChange, m.packingUnit)}</td>
          <td>
            {formatQuantity(qty(m.stockAfter), m.packingUnit)} / {formatQuantity(qty(m.usedAfter), m.packingUnit)} / {formatQuantity(qty(m.damagedAfter), m.packingUnit)}
          </td>
          <td>
            {m.counterpartyName || '-'}
            {m.counterpartyStoreName && <><br /><small className={styles.muted}>{m.counterpartyStoreName}</small></>}
          </td>
          <td>{m.remark || '-'}</td>
        </tr>
      )) : (
        <EmptyRow colSpan={showSupervisor ? 11 : 10} text="No stock history yet." />
      )}
    </tbody>
  </table>
);

const SOURCE_TEXT = { STOCK: 'stock', USED: 'used', PARTIAL: 'stock + used' };

// Supervisor -> store return requests; stock moves only on Accept. onAction adds Accept / Reject buttons.
export const ReturnRequestTable = ({ requests, showSupervisor = false, onAction }) => (
  <table className={styles.table}>
    <thead>
      <tr>
        <th>Requested</th>
        <th>Request</th>
        {showSupervisor && <th>Supervisor</th>}
        <th>Items</th>
        <th>To Store / Manager</th>
        <th>Status</th>
        <th>Remarks</th>
        <th>Action By</th>
        {onAction && <th>Action</th>}
      </tr>
    </thead>
    <tbody>
      {requests.length ? requests.map(r => (
        <tr key={r.requestId}>
          <td>{formatDateTime(r.requestDate)}</td>
          <td>RTN-{r.requestId}</td>
          {showSupervisor && (
            <td>
              {r.supervisorName}
              {r.supervisorStoreName && <><br /><small className={styles.muted}>{r.supervisorStoreName}</small></>}
            </td>
          )}
          <td>
            {(r.lines || []).map((line, index) => (
              <div key={index}>
                {line.productName} ({line.packingSize} {UNIT_LABEL[line.packingUnit]}):{' '}
                <strong>{formatQuantity(line.quantity, line.packingUnit)}</strong>
                <small className={styles.muted}> from {SOURCE_TEXT[line.source] || line.source}</small>
              </div>
            ))}
          </td>
          <td>
            {r.targetStoreName}
            <br /><small className={styles.muted}>{r.managerName}</small>
          </td>
          <td className={styles[STATUS_CLASS[r.status]]}><strong>{STATUS_LABEL[r.status] || r.status}</strong></td>
          <td>
            {r.remark || '-'}
            {r.actionRemark && <><br /><small className={styles.muted}>Store: {r.actionRemark}</small></>}
          </td>
          <td>{r.actionByName ? `${r.actionByName} (${formatDate(r.actionDate)})` : '-'}</td>
          {onAction && (
            <td>
              {r.status === 'PENDING' ? (
                <div className={styles.rowActionsWrap}>
                  <button className={styles.useBtn} onClick={() => onAction(r, 'APPROVED')}>Accept</button>
                  <button className={styles.returnRowBtn} onClick={() => onAction(r, 'REJECTED')}>Reject</button>
                </div>
              ) : '-'}
            </td>
          )}
        </tr>
      )) : (
        <EmptyRow colSpan={(showSupervisor ? 8 : 7) + (onAction ? 1 : 0)} text="No return requests." />
      )}
    </tbody>
  </table>
);

// Damage return requests; accepted rows are the damaged goods audit report. onAction adds Accept / Reject buttons.
export const DamageReturnTable = ({ requests, showSupervisor = false, onAction }) => (
  <table className={styles.table}>
    <thead>
      <tr>
        <th>Requested</th>
        <th>Request</th>
        {showSupervisor && <th>Supervisor</th>}
        <th>Item</th>
        <th>Category</th>
        <th>Quantity</th>
        <th>Status</th>
        <th>Remarks</th>
        <th>Action By</th>
        {onAction && <th>Action</th>}
      </tr>
    </thead>
    <tbody>
      {requests.length ? requests.map(r => (
        <tr key={r.requestId}>
          <td>{formatDate(r.requestDate)}</td>
          <td>DRR-{r.storeId}-{String(r.requestId).padStart(4, '0')}</td>
          {showSupervisor && <td>{r.supervisorName}</td>}
          <td>{r.productName} ({r.packingSize} {UNIT_LABEL[r.packingUnit]})</td>
          <td>{r.categoryName || '-'}</td>
          <td className={styles.damagedQty}>{formatQuantity(r.quantity, r.packingUnit)}</td>
          <td className={styles[STATUS_CLASS[r.status]]}><strong>{STATUS_LABEL[r.status] || r.status}</strong></td>
          <td>
            {r.supervisorRemark || '-'}
            {r.managerRemark && <><br /><small className={styles.muted}>Store: {r.managerRemark}</small></>}
          </td>
          <td>{r.actionByName ? `${r.actionByName} (${formatDate(r.actionDate)})` : '-'}</td>
          {onAction && (
            <td>
              {r.status === 'PENDING' ? (
                <div className={styles.rowActionsWrap}>
                  <button className={styles.useBtn} onClick={() => onAction(r, 'APPROVED')}>Accept</button>
                  <button className={styles.returnRowBtn} onClick={() => onAction(r, 'REJECTED')}>Reject</button>
                </div>
              ) : '-'}
            </td>
          )}
        </tr>
      )) : (
        <EmptyRow colSpan={(showSupervisor ? 9 : 8) + (onAction ? 1 : 0)} text="No damage return requests." />
      )}
    </tbody>
  </table>
);
