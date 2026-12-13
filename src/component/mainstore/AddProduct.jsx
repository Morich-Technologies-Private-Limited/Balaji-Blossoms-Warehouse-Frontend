import React, { useState, useEffect, useRef } from 'react';
import styles from './AddProduct.module.css';
import { checkProductAvaliablity } from '../../api/checkProductAvaliablity';
import { findProducts } from '../../api/findProducts';
import { findProductPackingWithoutInventory } from '../../api/findProductPackingWithoutInventory';
import { CATEGORY_OPTIONS, CATEGORY_UNITS, UNIT_LABEL, isCountUnit, hasSinglePacking } from '../utils/units';
import { fetchCategories } from '../../api/categoryApi';
import FeatureOptions from '../category/FeatureOptions';
import { findFeature } from '../category/categoryConstants';
import { submitProductChange } from '../../api/productChangeRequestApi';
import { getSessionData } from '../utils/getSessionData';
import ProductChangeModal from '../productRequest/ProductChangeModal';
import MyProductRequests from '../productRequest/MyProductRequests';
import { submittedMessage } from '../productRequest/productRequestFormat';

/**
 * Product master. Every add / change / delete of a product or packing is a change request:
 * store users' requests wait for admin approval, admin's own are applied straight away.
 */
const AddProduct = () => {
  const isAdmin = getSessionData().role === 'ADMIN';
  const [changeModal, setChangeModal] = useState(null); // { mode, packing? } for edit / delete pop up
  const [requestsReloadKey, setRequestsReloadKey] = useState(0);
  const requestSent = () => setRequestsReloadKey(k => k + 1);

  // user defined categories (every product has exactly one, and one feature in it); `category` below is the unit type
  // the selects hold a feature id; findFeature gives its category back
  const [categories, setCategories] = useState([]);
  const [featureId, setFeatureId] = useState('');
  const [featureIdError, setFeatureIdError] = useState('');
  const [changeFeatureId, setChangeFeatureId] = useState('');

  useEffect(() => {
    fetchCategories()
      .then(response => setCategories(response.data.payload || []))
      .catch(error => console.error('Failed to load categories', error));
  }, []);

  const handleChangeCategory = async () => {
    if (!selectedProduct || !changeFeatureId || Number(changeFeatureId) === selectedProduct.featureId) return;
    const { category: target, feature } = findFeature(categories, changeFeatureId);
    if (!feature) return;
    try {
      const response = await submitProductChange({
        requestType: 'UPDATE_PRODUCT',
        productId: selectedProduct.productId,
        categoryId: target.categoryId,
        featureId: feature.featureId,
      });
      if (response.data.payload?.status === 'APPROVED') {
        setSelectedProduct({
          ...selectedProduct,
          categoryId: target.categoryId, categoryName: target.categoryName,
          featureId: feature.featureId, featureName: feature.featureName,
        });
      } else {
        setChangeFeatureId(selectedProduct.featureId ? String(selectedProduct.featureId) : '');
      }
      setSubmitStatus({ type: 'success', message: submittedMessage(response) });
      requestSent();
      setTimeout(() => setSubmitStatus(null), 4000);
    } catch (error) {
      setSubmitStatus({ type: 'error', message: error.message });
    }
  };

  const [showCreateProductModal, setShowCreateProductModal] = useState(false);
  const [showManagePackingModal, setShowManagePackingModal] = useState(false);
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState('');
  const [productNameError, setProductNameError] = useState('');
  const [categoryError, setCategoryError] = useState('');
  const [checkingAvailability, setCheckingAvailability] = useState(false);
  
  const [searchKey, setSearchKey] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [existingPackings, setExistingPackings] = useState([]);
  const [loadingPackings, setLoadingPackings] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  
  const [packingList, setPackingList] = useState([{ packingSize: '', packingUnit: '' }]);
  const [errors, setErrors] = useState({});
  const [submitStatus, setSubmitStatus] = useState(null);

  const searchInputRef = useRef(null);
  const dropdownRef = useRef(null);

  // Auto-search when user types more than 2 characters
  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      if (searchKey.trim().length > 1 && !selectedProduct) {
        handleSearchProduct();
      } else if (searchKey.trim().length <= 1) {
        setSearchResults([]);
        setShowDropdown(false);
        setHighlightedIndex(-1);
      }
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [searchKey, selectedProduct]);

  // Reset highlighted index when search results change
  useEffect(() => {
    setHighlightedIndex(-1);
  }, [searchResults]);

  // Scroll highlighted item into view
  useEffect(() => {
    if (highlightedIndex >= 0 && dropdownRef.current) {
      const highlightedElement = dropdownRef.current.children[highlightedIndex];
      if (highlightedElement) {
        highlightedElement.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
    }
  }, [highlightedIndex]);

  // SOLID: KG/G, LIQUID: L/ML, NOS / BUNDLE / PACKET / BOX: only their own count unit (same rules as backend)
  const getValidUnits = (selectedCategory) => CATEGORY_UNITS[selectedCategory] || [];

  // NOS products: only one packing, always size 1
  const isCountProduct = (product) => !!product && hasSinglePacking(product.category);

  // BUNDLE / PACKET / BOX products: any packing size (25 PACKET = 25 pieces in a packet), unit is always their own
  const newPackingRow = (product) => {
    if (isCountProduct(product)) return { packingSize: '1', packingUnit: product.category };
    if (product && isCountUnit(product.category)) return { packingSize: '', packingUnit: product.category };
    return { packingSize: '', packingUnit: '' };
  };

  const countPackingExists = isCountProduct(selectedProduct) && existingPackings.length > 0;

  // packing size must be a whole number for G / ML and for count units (1 NOS, 25 PACKET ...)
  const isSmallUnit = (unit) => {
    return unit === 'GRAM' || unit === 'MILLILITER' || isCountUnit(unit);
  };

  const normalizePacking = (size, unit) => {
    const normalizedSize = size.toString().trim().replace(/\s+/g, '');
    const normalizedUnit = unit.toUpperCase().trim();
    return `${normalizedSize}${normalizedUnit}`;
  };

  const checkProductAvailability = async (name) => {
    if (!name.trim()) {
      setProductNameError('Product name is required');
      return false;
    }

    setCheckingAvailability(true);
    try {
      const response = await checkProductAvaliablity(name);
      const data = response.data.payload
      
      if (data.status) {
        setProductNameError('');
        return true;
      } else {
        setProductNameError(data.message || 'Product name not available');
        return false;
      }
    } catch (error) {
      setProductNameError('Error checking product availability');
      return false;
    } finally {
      setCheckingAvailability(false);
    }
  };

  const handleCreateProduct = async () => {
    let hasError = false;

    if (!productName.trim()) {
      setProductNameError('Product name is required');
      hasError = true;
    }

    if (!category) {
      setCategoryError('Unit type is required');
      hasError = true;
    }

    if (!featureId) {
      setFeatureIdError('Category feature is required');
      hasError = true;
    }

    if (hasError) return;

    const isAvailable = await checkProductAvailability(productName);
    if (!isAvailable) return;

    const { category: chosenCategory, feature: chosenFeature } = findFeature(categories, featureId);
    const productData = {
      productName: productName.trim(),
      category: category,
      categoryId: chosenCategory?.categoryId,
      featureId: chosenFeature?.featureId,
    };

    try {
      const response = await submitProductChange({
        requestType: 'ADD_PRODUCT',
        productName: productData.productName,
        unitType: productData.category,
        categoryId: productData.categoryId,
        featureId: productData.featureId,
      });
      const applied = response.data.payload?.status === 'APPROVED';
      if (response.data.status === 'SUCCESS') {
        requestSent();
        // NOS: backend also creates its single packing (size 1)
        setSubmitStatus({
          type: 'success',
          message: !applied
            ? 'Request sent to admin for approval. The product appears once it is approved.'
            : hasSinglePacking(productData.category)
              ? `Product created with packing 1 ${UNIT_LABEL[productData.category] || productData.category}`
              : 'Product created successfully! Add its packings below.'
        });
        setShowCreateProductModal(false);
        setProductName('');
        setCategory('');
        setFeatureId('');
        setProductNameError('');
        setCategoryError('');
        setFeatureIdError('');
        setTimeout(() => setSubmitStatus(null), 5000);

        // admin: open the new product right away (shows its packing / lets you add packings)
        if (applied && response.data.payload?.productId) {
          handleSelectProduct({ productId: response.data.payload.productId, ...productData });
        }
      } else {
        setSubmitStatus({
          type: 'error',
          message: response.data.message || 'Failed to create product'
        });
      }
    } catch (error) {
      setSubmitStatus({
        type: 'error',
        message: error.message || 'An error occurred while creating the product'
      });
    }
  };

  const handleSearchProduct = async () => {
    if (!searchKey.trim() || searchKey.trim().length <= 1) {
      return;
    }

    try {
      const response = await findProducts(searchKey);
      
      if (response.data.status === 'SUCCESS' ) {
        setSearchResults(response.data.payload);
        setShowDropdown(true);
      } else {
        setSearchResults([]);
        setShowDropdown(false);
      }
    } catch (error) {
      setSearchResults([]);
      setShowDropdown(false);
    }
  };

  const fetchProductPackings = async (productId) => {
    setLoadingPackings(true);
    try {
      const response = await findProductPackingWithoutInventory(productId);
      
      if (response.data.status === 'SUCCESS' && response.data.payload) {
        setExistingPackings(response.data.payload);
      } else {
        setExistingPackings([]);
      }
    } catch (error) {
      console.error('Error fetching packings:', error);
      setExistingPackings([]);
      setSubmitStatus({
        type: 'error',
        message: 'Error loading existing packings'
      });
    } finally {
      setLoadingPackings(false);
    }
  };

  const handleSelectProduct = async (product) => {
    setSelectedProduct(product);
    setChangeFeatureId(product.featureId ? String(product.featureId) : '');
    setSearchResults([]);
    setSearchKey(product.productName);
    setShowDropdown(false);
    setHighlightedIndex(-1);
    setPackingList([newPackingRow(product)]);
    setErrors({});

    // Call the packing API when product is selected
    await fetchProductPackings(product.productId);
  };

  const handleKeyDown = (e) => {
    if (!showDropdown || searchResults.length === 0) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setHighlightedIndex((prev) => 
          prev < searchResults.length - 1 ? prev + 1 : prev
        );
        break;
      case 'ArrowUp':
        e.preventDefault();
        setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : -1));
        break;
      case 'Enter':
        e.preventDefault();
        if (highlightedIndex >= 0 && highlightedIndex < searchResults.length) {
          handleSelectProduct(searchResults[highlightedIndex]);
        }
        break;
      case 'Escape':
        setShowDropdown(false);
        setHighlightedIndex(-1);
        break;
      default:
        break;
    }
  };

  // edit / delete pop up finished: admin changes are applied, store users' wait for approval
  const handleChangeDone = async (request) => {
    const mode = changeModal?.mode;
    setChangeModal(null);
    requestSent();
    if (request?.status !== 'APPROVED') return;
    if (mode === 'deleteProduct') {
      setSelectedProduct(null);
      setSearchKey('');
      setExistingPackings([]);
      return;
    }
    if (mode === 'editProduct') {
      setSelectedProduct(prev => ({
        ...prev,
        productName: request.newProductName || prev.productName,
        category: request.newUnitType || prev.category,
        categoryId: request.newCategoryId ?? prev.categoryId,
        categoryName: request.newCategoryName || prev.categoryName,
        featureId: request.newFeatureId ?? prev.featureId,
        featureName: request.newFeatureName || prev.featureName,
      }));
      if (request.newProductName) setSearchKey(request.newProductName);
      if (request.newFeatureId) setChangeFeatureId(String(request.newFeatureId));
    }
    await fetchProductPackings(selectedProduct.productId);
  };

  const validatePacking = (packing, selectedCategory, currentIndex) => {
    if (!selectedProduct) {
      return 'Please select a product first';
    }

    const validUnits = getValidUnits(selectedCategory);

    if (!packing.packingUnit) {
      return 'Please select a packing unit';
    }

    if (!validUnits.includes(packing.packingUnit)) {
      return `Invalid unit for ${selectedCategory} products. Please use ${validUnits.join(' or ')}`;
    }

    if (!packing.packingSize || packing.packingSize.trim() === '') {
      return 'Packing size is required';
    }

    const sizeValue = parseFloat(packing.packingSize);
    if (isNaN(sizeValue) || sizeValue <= 0) {
      return 'Packing size must be a valid number greater than 0';
    }

    if (hasSinglePacking(packing.packingUnit) && sizeValue !== 1) {
      return `Packing size must be 1 for ${UNIT_LABEL[packing.packingUnit] || packing.packingUnit}`;
    }

    if (packing.packingUnit && isSmallUnit(packing.packingUnit)) {
      if (packing.packingSize.includes('.')) {
        return `Decimal values are not allowed for ${UNIT_LABEL[packing.packingUnit] || packing.packingUnit} packing size`;
      }
    }

    const currentNormalized = normalizePacking(packing.packingSize, packing.packingUnit);
    
    
    // Check against existing packings
    for (const existing of existingPackings) {
      const existingNormalized = normalizePacking(existing.packingSize, existing.packingUnit);
      if (currentNormalized === existingNormalized) {
        return 'This packing already exists for this product';
      }
    }

    // Check against current packing list
    for (let i = 0; i < packingList.length; i++) {
      if (i !== currentIndex && packingList[i].packingSize && packingList[i].packingUnit) {
        const otherNormalized = normalizePacking(packingList[i].packingSize, packingList[i].packingUnit);
        if (currentNormalized === otherNormalized) {
          return 'This packing size and unit combination already exists';
        }
      }
    }

    return null;
  };

  const handleAddPacking = () => {
    if (isCountProduct(selectedProduct)) return;
    setPackingList([...packingList, newPackingRow(selectedProduct)]);
  };

  const handleRemovePacking = (index) => {
    const newPackingList = packingList.filter((_, i) => i !== index);
    setPackingList(newPackingList.length > 0 ? newPackingList : [newPackingRow(selectedProduct)]);

    const newErrors = { ...errors };
    delete newErrors[`packing_${index}`];
    setErrors(newErrors);
  };

  const handlePackingChange = (index, field, value) => {
    const newPackingList = [...packingList];

    if (field === 'packingSize') {
      if (value.includes('.') && newPackingList[index].packingUnit && isSmallUnit(newPackingList[index].packingUnit)) {
        const newErrors = { ...errors };
        newErrors[`packing_${index}`] = `Decimal values are not allowed for ${UNIT_LABEL[newPackingList[index].packingUnit] || newPackingList[index].packingUnit} packing size`;
        setErrors(newErrors);

        newPackingList[index][field] = '';
        setPackingList(newPackingList);

        setTimeout(() => {
          const currentErrors = { ...errors };
          delete currentErrors[`packing_${index}`];
          setErrors(currentErrors);
        }, 3000);
        return;
      }

      const sanitizedValue = value.replace(/[^\d.]/g, '');
      newPackingList[index][field] = sanitizedValue;
    } else {
      const previousUnit = newPackingList[index].packingUnit;
      newPackingList[index][field] = value;

      // NOS: packing size is always 1
      if (field === 'packingUnit' && hasSinglePacking(value)) {
        newPackingList[index].packingSize = '1';
      } else if (field === 'packingUnit' && hasSinglePacking(previousUnit)) {
        newPackingList[index].packingSize = '';
      } else if (field === 'packingUnit' && isSmallUnit(value) && newPackingList[index].packingSize.includes('.')) {
        newPackingList[index].packingSize = '';
        const newErrors = { ...errors };
        newErrors[`packing_${index}`] = `Decimal values are not allowed for ${UNIT_LABEL[value] || value} packing size. Size field has been cleared.`;
        setErrors(newErrors);

        setTimeout(() => {
          const currentErrors = { ...errors };
          delete currentErrors[`packing_${index}`];
          setErrors(currentErrors);
        }, 3000);
      }
    }

    setPackingList(newPackingList);

    if (field === 'packingUnit' || (field === 'packingSize' && !value.includes('.'))) {
      const newErrors = { ...errors };
      delete newErrors[`packing_${index}`];
      setErrors(newErrors);
    }
  };

  const handleSubmitPacking = async (e) => {
    e.preventDefault();

    if (!selectedProduct) {
      setSubmitStatus({
        type: 'error',
        message: 'Please select a product first'
      });
      return;
    }

    if (isCountProduct(selectedProduct) && (countPackingExists || packingList.length > 1)) {
      setSubmitStatus({
        type: 'error',
        message: `${selectedProduct.category} products can have only one packing`
      });
      return;
    }

    const newErrors = {};

    packingList.forEach((packing, index) => {
      const error = validatePacking(packing, selectedProduct.category, index);
      if (error) {
        newErrors[`packing_${index}`] = error;
      }
    });

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setSubmitStatus({
        type: 'error',
        message: 'Please fix the errors before submitting'
      });
      return;
    }

    setErrors({});

    // one request per packing so admin can approve / reject each
    const failures = [];
    let applied = 0;
    let requested = 0;
    for (const p of packingList) {
      try {
        const response = await submitProductChange({
          requestType: 'ADD_PACKING',
          productId: selectedProduct.productId,
          packingSize: parseInt(p.packingSize),
          packingUnit: p.packingUnit,
        });
        if (response.data.payload?.status === 'APPROVED') applied++;
        else requested++;
      } catch (error) {
        failures.push(`${p.packingSize} ${UNIT_LABEL[p.packingUnit] || p.packingUnit}: ${error.message}`);
      }
    }

    if (applied || requested) requestSent();
    if (!failures.length) setPackingList([newPackingRow(selectedProduct)]);
    if (applied) await fetchProductPackings(selectedProduct.productId);

    const done = [
      applied ? `${applied} packing${applied === 1 ? '' : 's'} added` : null,
      requested ? `${requested} packing request${requested === 1 ? '' : 's'} sent to admin for approval` : null,
    ].filter(Boolean).join(', ');
    setSubmitStatus(failures.length
      ? { type: 'error', message: [done, ...failures].filter(Boolean).join(' · ') }
      : { type: 'success', message: done });
    if (!failures.length) setTimeout(() => setSubmitStatus(null), 5000);
  };

  return (
    <div className={styles.pageContainer}>
      <header className={styles.pageHeader}>
        <h1 className={styles.pageTitle}>Product Master</h1>
        {!isAdmin && (
          <p style={{ margin: '4px 0 0', opacity: 0.85 }}>
            Adding, changing or deleting products and packings is sent to admin for approval.
          </p>
        )}
      </header>

      <main className={styles.pageContent}>
        <div className={styles.contentWrapper}>
          {submitStatus && (
            <div className={`${styles.alert} ${submitStatus.type === 'success' ? styles.alertSuccess : styles.alertDanger}`}>
              {submitStatus.message}
              <button onClick={() => setSubmitStatus(null)} className={styles.alertClose}>×</button>
            </div>
          )}

          {/* Search Product Section with Create Button */}
          <div className={styles.formSection}>
            <label className={styles.formLabel}>Search Product</label>
            <div className={styles.searchWrapper}>
              <div className={styles.searchInputWrapper}>
                <input
                  ref={searchInputRef}
                  type="text"
                  className={styles.formControl}
                  value={searchKey}
                  onChange={(e) => setSearchKey(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="Type at least 2 characters to search..."
                  onFocus={() => {
                    if (searchResults.length > 0 && searchKey.trim().length > 2) {
                      setShowDropdown(true);
                    }
                  }}
                />
                {showDropdown && searchResults.length > 0 && (
                  <div className={styles.searchResults} ref={dropdownRef}>
                    {searchResults.map((product, index) => (
                      <div
                        key={product.productId}
                        className={styles.searchResultItem}
                        style={index === highlightedIndex ? {
                          backgroundColor: '#dbeafe',
                          borderLeft: '3px solid #2a5298'
                        } : {}}
                        onClick={() => handleSelectProduct(product)}
                        onMouseEnter={() => setHighlightedIndex(index)}
                      >
                        <div className={styles.productName}>{product.productName}</div>
                       <div className={styles.productCategory}>
                         {product.categoryName ? `${product.categoryName}${product.featureName ? ` / ${product.featureName}` : ''}` : 'No category'} • {product.category}
                       </div>

                      </div>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                className={styles.btnCreateProduct}
                onClick={() => setShowCreateProductModal(true)}
              >
                + Create New Product
              </button>
            </div>

            {selectedProduct && (
              <div className={styles.selectedProductBadge}>
                <span>
                  Selected: <strong>{selectedProduct.productName}</strong> ({selectedProduct.category}) • Category:{' '}
                  <select
                    className={styles.formSelect}
                    style={{ display: 'inline-block', width: 'auto', padding: '2px 8px', margin: '0 6px' }}
                    value={changeFeatureId}
                    onChange={(e) => setChangeFeatureId(e.target.value)}
                  >
                    <option value="">Select category / feature</option>
                    <FeatureOptions categories={categories} />
                  </select>
                  {changeFeatureId && Number(changeFeatureId) !== selectedProduct.featureId && (
                    <button type="button" className={styles.btnCreateProduct} style={{ padding: '2px 10px' }} onClick={handleChangeCategory}>
                      {isAdmin ? 'Change' : 'Request change'}
                    </button>
                  )}
                  <button type="button" className={styles.btnManagePacking} style={{ padding: '2px 10px', marginLeft: 8 }}
                    onClick={() => setChangeModal({ mode: 'editProduct' })}>
                    Edit product
                  </button>
                  <button type="button" className={styles.btnDeletePacking} style={{ padding: '2px 10px', marginLeft: 6 }}
                    onClick={() => setChangeModal({ mode: 'deleteProduct' })}>
                    Delete product
                  </button>
                </span>
                <button
                  onClick={() => {
                    setSelectedProduct(null);
                    setSearchKey('');
                    setExistingPackings([]);
                    setPackingList([{ packingSize: '', packingUnit: '' }]);
                    setErrors({});
                  }}
                  className={styles.clearSelection}
                >
                  ×
                </button>
              </div>
            )}
          </div>

          {/* Loading Packings */}
          {loadingPackings && (
            <div className={styles.loadingSection}>
              <p>Loading existing packings...</p>
            </div>
          )}

          {/* Existing Packings */}
          {selectedProduct && !loadingPackings && existingPackings.length > 0 && (
            <div className={styles.existingPackingsSection}>
              <div className={styles.existingPackingsHeader}>
                <h3 className={styles.sectionTitle}>Existing Packings</h3>
                <button
                  type="button"
                  className={styles.btnManagePacking}
                  onClick={() => setShowManagePackingModal(true)}
                >
                  Manage Packings
                </button>
              </div>
              <div className={styles.existingPackingsList}>
                {existingPackings.map((packing, index) => (
                  <div key={index} className={styles.existingPackingItem}>
                    {packing.packingSize} {packing.packingUnit}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* NOS products have only one packing */}
          {selectedProduct && !loadingPackings && countPackingExists && (
            <div className={styles.loadingSection}>
              <p>{selectedProduct.category} products can have only one packing, and it is already added.</p>
            </div>
          )}

          {/* Add Packing Section */}
          {selectedProduct && !loadingPackings && !countPackingExists && (
            <div className={styles.packingSection}>
              <div className={styles.packingHeader}>
                <h3 className={styles.sectionTitle}>Add New Packing</h3>
                {!isCountProduct(selectedProduct) && (
                  <button
                    type="button"
                    className={styles.btnAddPacking}
                    onClick={handleAddPacking}
                  >
                    + Add Packing
                  </button>
                )}
              </div>

              <div className={styles.tableWrapper}>
                <table className={styles.packingTable}>
                  <thead>
                    <tr>
                      <th>Packing Unit *</th>
                      <th>Packing Size *</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                </table>

                <div className={styles.tableBodyWrapper}>
                  <table className={styles.packingTable}>
                    <tbody>
                      {packingList.map((packing, index) => (
                        <tr key={index}>
                          <td>
                            <select
                              className={`${styles.tableSelect} ${errors[`packing_${index}`] ? styles.isInvalid : ''}`}
                              value={packing.packingUnit}
                              onChange={(e) => handlePackingChange(index, 'packingUnit', e.target.value)}
                              disabled={!!selectedProduct && isCountUnit(selectedProduct.category)}
                            >
                              <option value="">Select unit</option>
                              {selectedProduct && getValidUnits(selectedProduct.category).map(unit => (
                                <option key={unit} value={unit}>{UNIT_LABEL[unit] || unit}</option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <input
                              type="text"
                              className={`${styles.tableInput} ${errors[`packing_${index}`] ? styles.isInvalid : ''}`}
                              value={packing.packingSize}
                              onChange={(e) => handlePackingChange(index, 'packingSize', e.target.value)}
                              placeholder="Enter size"
                              disabled={!packing.packingUnit || hasSinglePacking(packing.packingUnit)}
                            />
                            {errors[`packing_${index}`] && (
                              <div className={styles.errorText}>
                                {errors[`packing_${index}`]}
                              </div>
                            )}
                          </td>
                          <td>
                            {packingList.length > 1 && (
                              <button
                                type="button"
                                className={`btn btn-danger ${styles.btnRemove}`}
                                onClick={() => handleRemovePacking(index)}
                              >
                                Remove
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          <MyProductRequests reloadKey={requestsReloadKey} />
        </div>
      </main>

      {selectedProduct && !loadingPackings && !countPackingExists && (
        <footer className={styles.pageFooter}>
          <div className={styles.footerContent}>
            <button
              type="submit"
              className={`btn btn-primary ${styles.btnSubmit}`}
              onClick={handleSubmitPacking}
            >
              {isAdmin ? 'Add Packing' : 'Request Packing'}
            </button>
            <button
              type="button"
              className={`btn btn-secondary ${styles.btnReset}`}
              onClick={() => {
                setPackingList([newPackingRow(selectedProduct)]);
                setErrors({});
              }}
            >
              Reset
            </button>
          </div>
        </footer>
      )}

      {/* Create Product Modal */}
      {showCreateProductModal && (
        <div className={styles.modalOverlay} onClick={() => setShowCreateProductModal(false)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Create New Product</h2>
              <button
                className={styles.modalClose}
                onClick={() => setShowCreateProductModal(false)}
              >
                ×
              </button>
            </div>
            <div className={styles.modalBody}>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Product Name *</label>
                <input
                  type="text"
                  className={`${styles.formControl} ${productNameError ? styles.isInvalid : ''}`}
                  value={productName}
                  onChange={(e) => {
                    setProductName(e.target.value);
                    setProductNameError('');
                  }}
                  placeholder="Enter product name"
                />
                {productNameError && (
                  <div className={styles.invalidFeedback}>{productNameError}</div>
                )}
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Category / Feature *</label>
                <select
                  className={`${styles.formSelect} ${featureIdError ? styles.isInvalid : ''}`}
                  value={featureId}
                  onChange={(e) => {
                    setFeatureId(e.target.value);
                    setFeatureIdError('');
                  }}
                >
                  <option value="">{categories.length ? 'Select category / feature' : 'No categories - add them under Categories'}</option>
                  <FeatureOptions categories={categories} />
                </select>
                {featureIdError && (
                  <div className={styles.invalidFeedback}>{featureIdError}</div>
                )}
              </div>
              <div className={styles.formGroup}>
                <label className={styles.formLabel}>Unit Type *</label>
                <select
                  className={`${styles.formSelect} ${categoryError ? styles.isInvalid : ''}`}
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setCategoryError('');
                  }}
                >
                  <option value="">Select unit type</option>
                  {CATEGORY_OPTIONS.map(option => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
                {categoryError && (
                  <div className={styles.invalidFeedback}>{categoryError}</div>
                )}
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.btnModalCancel}
                onClick={() => {
                  setShowCreateProductModal(false);
                  setProductName('');
                  setCategory('');
                  setFeatureId('');
                  setProductNameError('');
                  setCategoryError('');
                  setFeatureIdError('');
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                className={styles.btnModalSubmit}
                onClick={handleCreateProduct}
                disabled={checkingAvailability}
              >
                {checkingAvailability ? 'Checking...' : isAdmin ? 'Create Product' : 'Request Product'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manage Packing Modal */}
      {showManagePackingModal && (
        <div className={styles.modalOverlay} onClick={() => setShowManagePackingModal(false)}>
          <div className={styles.modalContentLarge} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>Manage Packings - {selectedProduct?.productName}</h2>
              <button
                className={styles.modalClose}
                onClick={() => setShowManagePackingModal(false)}
              >
                ×
              </button>
            </div>
            <div className={styles.modalBodyNoPadding}>
              <div className={styles.managePackingTableWrapper}>
                <table className={styles.managePackingTable}>
                  <thead>
                    <tr>
                      <th>Packing ID</th>
                      <th>Packing Size</th>
                      <th>Packing Unit</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {existingPackings.length === 0 ? (
                      <tr>
                        <td colSpan="4" className={styles.noData}>
                          No packings available
                        </td>
                      </tr>
                    ) : (
                      existingPackings.map((packing) => (
                        <tr key={packing.packingId}>
                          <td>{packing.packingId}</td>
                          <td>{packing.packingSize}</td>
                          <td>{packing.packingUnit}</td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <button
                              type="button"
                              className={styles.btnManagePacking}
                              style={{ marginRight: 6 }}
                              onClick={() => setChangeModal({ mode: 'editPacking', packing })}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className={styles.btnDeletePacking}
                              onClick={() => setChangeModal({ mode: 'deletePacking', packing })}
                            >
                              Delete
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.btnModalCancel}
                onClick={() => setShowManagePackingModal(false)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {changeModal && selectedProduct && (
        <ProductChangeModal
          mode={changeModal.mode}
          product={selectedProduct}
          packing={changeModal.packing}
          categories={categories}
          isAdmin={isAdmin}
          onClose={() => setChangeModal(null)}
          onDone={handleChangeDone}
        />
      )}
    </div>
  );
};


export default AddProduct;