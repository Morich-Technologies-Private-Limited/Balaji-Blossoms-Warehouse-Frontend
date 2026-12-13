import { useState } from 'react';
import styles from '../category/Category.module.css';
import CategoryModal from '../category/CategoryModal';
import { submitProductChange } from '../../api/productChangeRequestApi';
import { CATEGORY_OPTIONS, CATEGORY_UNITS, UNIT_LABEL, hasSinglePacking } from '../utils/units';
import { notify } from '../utils/feedback';
import { submittedMessage } from './productRequestFormat';
import FeatureOptions from '../category/FeatureOptions';
import { findFeature } from '../category/categoryConstants';

const TITLES = {
  editProduct: 'Edit Product',
  deleteProduct: 'Delete Product',
  editPacking: 'Edit Packing',
  deletePacking: 'Delete Packing',
};

/**
 * Pop up to request a change to a product / packing. Store users' requests wait for admin approval,
 * admin's are applied at once (the button text says which).
 * mode: editProduct | deleteProduct | editPacking | deletePacking
 * product: { productId, productName, category (unit type), categoryId, featureId }, packing: { packingId, packingSize, packingUnit }
 */
const ProductChangeModal = ({ mode, product, packing, categories = [], isAdmin, onClose, onDone }) => {
  const [name, setName] = useState(product?.productName || '');
  const [unitType, setUnitType] = useState(product?.category || '');
  const [featureId, setFeatureId] = useState(product?.featureId ? String(product.featureId) : '');
  const [packingSize, setPackingSize] = useState(packing ? String(packing.packingSize) : '');
  const [packingUnit, setPackingUnit] = useState(packing?.packingUnit || '');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const isDelete = mode === 'deleteProduct' || mode === 'deletePacking';
  const units = CATEGORY_UNITS[product?.category] || [];

  const buildRequest = () => {
    switch (mode) {
      case 'editProduct': {
        const changes = {};
        if (name.trim() && name.trim() !== product.productName) changes.productName = name.trim();
        if (unitType && unitType !== product.category) changes.unitType = unitType;
        if (featureId && Number(featureId) !== product.featureId) {
          const { category, feature } = findFeature(categories, featureId);
          if (feature) {
            changes.categoryId = category.categoryId;
            changes.featureId = feature.featureId;
          }
        }
        if (!Object.keys(changes).length) return { error: 'Change at least one field' };
        return { requestType: 'UPDATE_PRODUCT', productId: product.productId, ...changes };
      }
      case 'editPacking': {
        const size = Number(packingSize);
        if (!packingUnit) return { error: 'Select the packing unit' };
        if (!Number.isInteger(size) || size <= 0) return { error: 'Packing size must be a whole number above 0' };
        if (size === packing.packingSize && packingUnit === packing.packingUnit) return { error: 'Nothing changed' };
        return { requestType: 'UPDATE_PACKING', productId: product.productId, packingId: packing.packingId, packingSize: size, packingUnit };
      }
      case 'deleteProduct':
        if (!reason.trim()) return { error: 'Give a reason for deleting' };
        return { requestType: 'DELETE_PRODUCT', productId: product.productId };
      case 'deletePacking':
        if (!reason.trim()) return { error: 'Give a reason for deleting' };
        return { requestType: 'DELETE_PACKING', productId: product.productId, packingId: packing.packingId };
      default:
        return { error: 'Unknown change' };
    }
  };

  const submit = async (e) => {
    e?.preventDefault();
    const { error, ...request } = buildRequest();
    if (error) {
      notify.warning(error);
      return;
    }
    try {
      setSaving(true);
      const response = await submitProductChange({ ...request, reason: reason.trim() || null });
      notify.success(submittedMessage(response));
      await onDone?.(response.data.payload);
    } catch (err) {
      notify.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const action = isDelete ? 'Delete' : 'Save';
  const footer = (
    <>
      <button type="button" className={styles.btnOutline} onClick={onClose} disabled={saving}>Cancel</button>
      <button
        type="submit"
        form="product-change-form"
        className={styles.btnPrimary}
        style={isDelete ? { background: '#dc2626' } : undefined}
        disabled={saving}
      >
        {saving ? 'Sending...' : isAdmin ? action : `Request ${action.toLowerCase()}`}
      </button>
    </>
  );

  const packingLabel = packing ? `${packing.packingSize} ${UNIT_LABEL[packing.packingUnit] || packing.packingUnit}` : '';

  return (
    <CategoryModal
      title={TITLES[mode]}
      subtitle={`${product.productName}${packing ? ` · ${packingLabel}` : ''}${isAdmin ? '' : ' — needs admin approval'}`}
      busy={saving}
      onClose={onClose}
      footer={footer}
    >
      <form id="product-change-form" onSubmit={submit}>
        {mode === 'editProduct' && (
          <>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="pc-name">Product name</label>
              <input id="pc-name" className={styles.input} value={name} maxLength={100} onChange={(e) => setName(e.target.value)} autoFocus />
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="pc-category">Category / Feature</label>
              <select id="pc-category" className={styles.input} value={featureId} onChange={(e) => setFeatureId(e.target.value)}>
                <option value="">Select category / feature</option>
                <FeatureOptions categories={categories} />
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="pc-unit-type">Unit type</label>
              <select id="pc-unit-type" className={styles.input} value={unitType} onChange={(e) => setUnitType(e.target.value)}>
                {CATEGORY_OPTIONS.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
              <span className={styles.muted}>Only possible when the existing packings fit the new unit type.</span>
            </div>
          </>
        )}

        {mode === 'editPacking' && (
          <>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="pc-unit">Packing unit</label>
              <select
                id="pc-unit"
                className={styles.input}
                value={packingUnit}
                onChange={(e) => {
                  setPackingUnit(e.target.value);
                  if (hasSinglePacking(e.target.value)) setPackingSize('1');
                }}
              >
                {units.map(unit => <option key={unit} value={unit}>{UNIT_LABEL[unit] || unit}</option>)}
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="pc-size">Packing size</label>
              <input
                id="pc-size"
                className={styles.input}
                inputMode="numeric"
                value={packingSize}
                onChange={(e) => setPackingSize(e.target.value.replace(/[^\d]/g, ''))}
                disabled={hasSinglePacking(packingUnit)}
                autoFocus
              />
              <span className={styles.muted}>A packing can only be changed while no store or supervisor holds stock of it.</span>
            </div>
          </>
        )}

        {isDelete && (
          <p style={{ marginTop: 0 }}>
            {mode === 'deleteProduct'
              ? 'The product and all its packings will be removed. Only possible when no store or supervisor holds stock of it.'
              : 'This packing will be removed. Only possible when no store or supervisor holds stock of it.'}
            {' '}Transfer history is not affected.
          </p>
        )}

        <div className={styles.field}>
          <label className={styles.label} htmlFor="pc-reason">Reason{isDelete ? ' *' : ''}</label>
          <textarea
            id="pc-reason"
            className={styles.input}
            rows={3}
            maxLength={500}
            placeholder={isAdmin ? 'Optional note' : 'Tell the admin why this change is needed'}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            autoFocus={isDelete}
          />
        </div>
      </form>
    </CategoryModal>
  );
};

export default ProductChangeModal;
