import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';
import styles from '../category/Category.module.css';
import { fetchMyProductRequests } from '../../api/productChangeRequestApi';
import { notify } from '../utils/feedback';
import { REQUEST_TYPE_LABEL, requestTarget, requestChange, formatDateTime } from './productRequestFormat';
import RequestStatusBadge from './RequestStatusBadge';

/**
 * The logged in user's product change requests and their status.
 * Change `reloadKey` to reload after submitting a new request.
 */
const MyProductRequests = ({ reloadKey }) => {
  const [requests, setRequests] = useState([]);
  const [loadedKey, setLoadedKey] = useState(null);
  const [open, setOpen] = useState(true);
  const [refreshCount, setRefreshCount] = useState(0);
  const key = `${reloadKey}|${refreshCount}`;
  const loading = loadedKey !== key;

  useEffect(() => {
    let alive = true;
    fetchMyProductRequests()
      .then(response => alive && setRequests(response.data.payload || []))
      .catch(error => alive && notify.error(error.message))
      .finally(() => alive && setLoadedKey(key));
    return () => { alive = false; };
  }, [key]);

  const pending = requests.filter(r => r.status === 'PENDING').length;

  return (
    <div className={styles.card} style={{ marginTop: '1.25rem' }}>
      <div className={styles.toolbar} style={{ justifyContent: 'space-between' }}>
        <button
          className={styles.countLink}
          style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '1.05rem' }}
          onClick={() => setOpen(!open)}
          aria-expanded={open}
        >
          {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
          My Product Requests {pending > 0 && <span className={styles.chipAmber}>{pending} waiting</span>}
        </button>
        <button className={styles.iconBtn} onClick={() => setRefreshCount(c => c + 1)} disabled={loading}>
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {open && (
        <div className={styles.tableWrap} style={{ maxHeight: 360, overflowY: 'auto' }}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>#</th>
                <th>Request</th>
                <th>Product</th>
                <th>Change</th>
                <th>Status</th>
                <th>Admin note</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {requests.length ? requests.map(r => (
                <tr key={r.requestId}>
                  <td>{r.requestId}</td>
                  <td><strong>{REQUEST_TYPE_LABEL[r.requestType]}</strong></td>
                  <td>{requestTarget(r)}</td>
                  <td>{requestChange(r)}{r.reason && <div className={styles.muted}>Reason: {r.reason}</div>}</td>
                  <td><RequestStatusBadge status={r.status} /></td>
                  <td className={styles.muted}>{r.adminRemark || '-'}</td>
                  <td className={styles.muted} style={{ whiteSpace: 'nowrap' }}>{formatDateTime(r.requestDate)}</td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={7} className={styles.empty}>
                    {loading ? 'Loading...' : 'You have not requested any product changes yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default MyProductRequests;
