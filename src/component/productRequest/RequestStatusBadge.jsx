import styles from '../category/Category.module.css';
import { STATUS_LABEL } from './productRequestFormat';

const TONE = { PENDING: styles.chipAmber, APPROVED: styles.chipGreen, REJECTED: styles.chipGray };

const RequestStatusBadge = ({ status }) => (
  <span className={TONE[status] || styles.chipGray} style={status === 'REJECTED' ? { background: '#fee2e2', color: '#b91c1c' } : undefined}>
    {STATUS_LABEL[status] || status}
  </span>
);

export default RequestStatusBadge;
