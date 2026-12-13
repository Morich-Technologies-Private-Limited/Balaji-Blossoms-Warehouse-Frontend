import { UNIT_LABEL } from '../utils/units';

export const REQUEST_TYPE_LABEL = {
  ADD_PRODUCT: 'Add product',
  UPDATE_PRODUCT: 'Update product',
  DELETE_PRODUCT: 'Delete product',
  ADD_PACKING: 'Add packing',
  UPDATE_PACKING: 'Update packing',
  DELETE_PACKING: 'Delete packing',
};

export const STATUS_LABEL = { PENDING: 'Waiting for admin', APPROVED: 'Approved', REJECTED: 'Rejected' };

const packing = (size, unit) => (unit ? `${size} ${UNIT_LABEL[unit] || unit}` : '-');

// "what" the request is about and "change" it asks for, for tables
export const requestTarget = (r) => {
  const name = r.currentProductName || r.newProductName || '-';
  const id = r.productId ? `#${r.productId} ` : '';
  if (r.requestType === 'UPDATE_PACKING' || r.requestType === 'DELETE_PACKING') {
    return `${id}${name} · ${packing(r.currentPackingSize, r.currentPackingUnit)}`;
  }
  return `${id}${name}`;
};

// "Category / Feature", or just the category for requests made before features
const withFeature = (categoryName, featureName) =>
  categoryName && featureName ? `${categoryName} / ${featureName}` : categoryName;

export const requestChange = (r) => {
  switch (r.requestType) {
    case 'ADD_PRODUCT':
      return [
        `${r.newProductName}`,
        `Unit type ${r.newUnitType}`,
        `Category ${withFeature(r.newCategoryName, r.newFeatureName)}`,
        r.newPackingUnit ? `Packing ${packing(r.newPackingSize, r.newPackingUnit)}` : null,
      ].filter(Boolean).join(' · ');
    case 'UPDATE_PRODUCT':
      return [
        r.newProductName ? `Name: ${r.currentProductName} → ${r.newProductName}` : null,
        r.newUnitType ? `Unit type: ${r.currentUnitType} → ${r.newUnitType}` : null,
        r.newCategoryName
          ? `Category: ${withFeature(r.currentCategoryName, r.currentFeatureName) || 'None'} → ${withFeature(r.newCategoryName, r.newFeatureName)}`
          : null,
      ].filter(Boolean).join(' · ');
    case 'ADD_PACKING':
      return `New packing ${packing(r.newPackingSize, r.newPackingUnit)}`;
    case 'UPDATE_PACKING':
      return `${packing(r.currentPackingSize, r.currentPackingUnit)} → ${packing(r.newPackingSize, r.newPackingUnit)}`;
    case 'DELETE_PRODUCT':
      return 'Remove the product and all its packings';
    case 'DELETE_PACKING':
      return `Remove packing ${packing(r.currentPackingSize, r.currentPackingUnit)}`;
    default:
      return '-';
  }
};

export const formatDateTime = (value) => (value ? new Date(value).toLocaleString('en-IN', {
  day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
}) : '-');

// message after submitting: admin's requests are applied at once
export const submittedMessage = (response) =>
  response?.data?.payload?.status === 'APPROVED'
    ? response.data.message || 'Done'
    : 'Request sent to admin for approval';
