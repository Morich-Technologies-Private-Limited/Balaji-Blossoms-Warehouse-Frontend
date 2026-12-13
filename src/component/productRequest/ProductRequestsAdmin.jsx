import { useEffect, useState } from 'react';
import { Check, RefreshCw, Search, X } from 'lucide-react';
import styles from '../category/Category.module.css';
import CategoryModal from '../category/CategoryModal';
import { fetchProductRequests, actOnProductRequest } from '../../api/productChangeRequestApi';
import { notify, confirmAction } from '../utils/feedback';
import { REQUEST_TYPE_LABEL, requestTarget, requestChange, formatDateTime } from './productRequestFormat';
import RequestStatusBadge from './RequestStatusBadge';

const TABS = [
  { key: 'PENDING', label: 'Waiting' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: '', label: 'All' },
];

/**
 * Admin: product master change requests from store users. Approve = the change is applied now
 * (checked again, e.g. a packing cannot be deleted while stock exists). Reject needs a note.
 */
const ProductRequestsAdmin = () => {
  const [tab, setTab] = useState('PENDING');
  const [search, setSearch] = useState('');
  const [refreshCount, setRefreshCount] = useState(0);
  const [result, setResult] = useState({ key: null, rows: [] });
  const [rejecting, setRejecting] = useState(null); // request being rejected (note pop up)
  const [rejectNote, setRejectNote] = useState('');
  const [busyId, setBusyId] = useState(null);

  const requestKey = `${tab}|${refreshCount}`;
  const loading = result.key !== requestKey;

  useEffect(() => {
    let alive = true;
    fetchProductRequests(tab)
      .then(response => alive && setResult({ key: requestKey, rows: response.data.payload || [] }))
      .catch(error => {
        if (!alive) return;
        notify.error(error.message);
        setResult({ key: requestKey, rows: [] });
      });
    return () => { alive = false; };
  }, [requestKey, tab]);

  const reload = () => setRefreshCount(c => c + 1);

  const approve = async (r) => {
    const confirmed = await confirmAction(
      `Approve "${REQUEST_TYPE_LABEL[r.requestType]}" for ${requestTarget(r)}? The change is applied now.`,
      { title: 'Approve request', confirmText: 'Approve' }
    );
    if (!confirmed) return;
    try {
      setBusyId(r.requestId);
      const response = await actOnProductRequest(r.requestId, 'APPROVED');
      notify.success(response.data.message || 'Approved');
      reload();
    } catch (error) {
      notify.error(error.message);
    } finally {
      setBusyId(null);
    }
  };

  const reject = async (e) => {
    e?.preventDefault();
    if (!rejectNote.trim()) {
      notify.warning('Write why the request is rejected');
      return;
    }
    try {
      setBusyId(rejecting.requestId);
      const response = await actOnProductRequest(rejecting.requestId, 'REJECTED', rejectNote.trim());
      notify.success(response.data.message || 'Rejected');
      setRejecting(null);
      setRejectNote('');
      reload();
    } catch (error) {
      notify.error(error.message);
    } finally {
      setBusyId(null);
    }
  };

  const key = search.trim().toLowerCase();
  const rows = loading ? [] : result.rows.filter(r =>
    !key ||
    [requestTarget(r), requestChange(r), r.requestedByName, r.reason, REQUEST_TYPE_LABEL[r.requestType]]
      .some(text => text?.toLowerCase().includes(key))
  );

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Product Requests</h1>
          <p className={styles.subtitle}>Store users ask to add, change or delete products and packings. Approving applies the change.</p>
        </div>
        <div className={styles.headerActions}>
          <button className={styles.btnGhost} onClick={reload} disabled={loading}>
            <RefreshCw size={18} /> Refresh
          </button>
        </div>
      </div>

      <div className={styles.content}>
        <div className={styles.card}>
          <div className={styles.toolbar}>
            <div className={styles.chips} role="tablist">
              {TABS.map(t => (
                <button
                  key={t.key || 'all'}
                  role="tab"
                  aria-selected={tab === t.key}
                  className={tab === t.key ? styles.btnPrimary : styles.btnOutline}
                  style={{ padding: '0.45rem 0.9rem' }}
                  onClick={() => setTab(t.key)}
                >
                  {t.label}
                  {t.key === 'PENDING' && tab === 'PENDING' && !loading ? ` (${result.rows.length})` : ''}
                </button>
              ))}
            </div>
            <div className={styles.search}>
              <Search size={18} color="#64748b" />
              <input placeholder="Search product, user or reason" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Request</th>
                  <th>Product</th>
                  <th>Change</th>
                  <th>Requested by</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.length ? rows.map(r => (
                  <tr key={r.requestId}>
                    <td>{r.requestId}</td>
                    <td><strong>{REQUEST_TYPE_LABEL[r.requestType]}</strong></td>
                    <td>{requestTarget(r)}</td>
                    <td>
                      {requestChange(r)}
                      {r.reason && <div className={styles.muted}>Reason: {r.reason}</div>}
                    </td>
                    <td>
                      {r.requestedByName || r.requestedByUserId}
                      <div className={styles.muted}>{r.requestedByRole?.replaceAll('_', ' ').toLowerCase()} · {formatDateTime(r.requestDate)}</div>
                    </td>
                    <td>
                      <RequestStatusBadge status={r.status} />
                      {r.status !== 'PENDING' && (
                        <div className={styles.muted}>
                          {r.actionByName} · {formatDateTime(r.actionDate)}
                          {r.adminRemark && <><br />{r.adminRemark}</>}
                        </div>
                      )}
                    </td>
                    <td>
                      {r.status === 'PENDING' ? (
                        <div className={styles.rowActions}>
                          <button className={styles.iconBtn} style={{ borderColor: '#16a34a', color: '#15803d' }}
                            onClick={() => approve(r)} disabled={busyId === r.requestId}>
                            <Check size={15} /> Approve
                          </button>
                          <button className={styles.dangerBtn}
                            onClick={() => { setRejecting(r); setRejectNote(''); }} disabled={busyId === r.requestId}>
                            <X size={15} /> Reject
                          </button>
                        </div>
                      ) : <span className={styles.muted}>-</span>}
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={7} className={styles.empty}>
                      {loading ? 'Loading requests...' : key ? 'No matching requests.' : tab === 'PENDING' ? 'Nothing waiting for approval.' : 'No requests.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {rejecting && (
        <CategoryModal
          title="Reject Request"
          subtitle={`${REQUEST_TYPE_LABEL[rejecting.requestType]} · ${requestTarget(rejecting)}`}
          busy={busyId === rejecting.requestId}
          onClose={() => setRejecting(null)}
          footer={(
            <>
              <button className={styles.btnOutline} onClick={() => setRejecting(null)} disabled={busyId === rejecting.requestId}>Cancel</button>
              <button type="submit" form="reject-form" className={styles.btnPrimary} style={{ background: '#dc2626' }}
                disabled={busyId === rejecting.requestId}>
                Reject
              </button>
            </>
          )}
        >
          <form id="reject-form" onSubmit={reject}>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="reject-note">Reason for rejecting *</label>
              <textarea id="reject-note" className={styles.input} rows={3} maxLength={500} autoFocus
                value={rejectNote} onChange={(e) => setRejectNote(e.target.value)}
                placeholder="The requester sees this note" />
            </div>
          </form>
        </CategoryModal>
      )}
    </div>
  );
};

export default ProductRequestsAdmin;
