export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
 
 
export const LOGIN_URL = `${API_BASE_URL}/auth/login`;
export const GENERATE_OTP_URL = `${API_BASE_URL}/auth/generate-otp`;
export const VALIDATE_OTP_URL = `${API_BASE_URL}/auth/validate-otp`;

export const REGISTER_URL = `${API_BASE_URL}/admin/register`;
export const STORE_CREATE_URL = `${API_BASE_URL}/admin/create-store`;
export const FIND_ALL_USER_URL = `${API_BASE_URL}/admin/find/allUsers`;
export const CREATE_GRAPH_URL = `${API_BASE_URL}/admin/createProductGraph`;
export const CREATE_BACKUP_URL = `${API_BASE_URL}/store/create/backup`;

export const UPDATE_USER_STATUS_URL = `${API_BASE_URL}/admin/update/user/status`;
export const UPDATE_USER_STORE_URL = `${API_BASE_URL}/admin/update/user/store`;
export const VIEW_REQUEST_URL = `${API_BASE_URL}/admin/find/billRequest`;
export const DELETE_REQUEST_URL = `${API_BASE_URL}/admin/delete/billRequest/action`;

export const FIND_ALL_USER_INFORMATION_URL = `${API_BASE_URL}/admin/find/allUsers`;

export const FIND_ALL_STORE_URL = `${API_BASE_URL}/store/findAll`;
export const FIND_ALL_STORE_USER_URL = `${API_BASE_URL}/store/find/all-store/user`;
export const FIND_TRANSFER_HISTORY_URL = `${API_BASE_URL}/store/find/transfer-history`;
export const EXPORT_TRANSFER_HISTORY_URL = `${API_BASE_URL}/store/export/transfer-history`;

export const FETCH_STORE_INVENTORY_URL = `${API_BASE_URL}/store/inventory`;
export const EXPORT_STORE_INVENTORY_URL = `${API_BASE_URL}/store/export/inventory`;

export const VIEW_PDF_URL = `${API_BASE_URL}/product/view/pdf`;


export const FIND_ALL_PRODUCT_URL = `${API_BASE_URL}/product/findAll`;
export const FIND_PRODUCT_SEARCH_URL = `${API_BASE_URL}/product/search`;
export const FIND_PRODUCT_PACKING_URL = `${API_BASE_URL}/product/find/packing`;
export const FIND_PRODUCT_PACKING_WITHOUT_INVENTORY_URL = `${API_BASE_URL}/product/findProductPackingWithoutInventory`;

export const SEND_PRODUCT_URL = `${API_BASE_URL}/product/transfer-stock`;

export const ADD_INVENROTY_URL = `${API_BASE_URL}/product/add/inventory`;
export const ADD_SUB_STORE_INVENROTY_URL = `${API_BASE_URL}/product/substore/add/inventory`;

export const DELETE_STOCK_TRANSFER_URL = `${API_BASE_URL}/product/transferHistory/delete`;
export const DELETE_PRODUCT_PACKING_URL = `${API_BASE_URL}/product/packing/delete`;


export const ADD_PRODUCT_URL = `${API_BASE_URL}/product/add`;
export const ADD_PACKING_URL = `${API_BASE_URL}/product/add/packing`;

export const CHECK_PRODUCT_AVAILABILITY_URL = `${API_BASE_URL}/product/productName/check-availability`;

export const SUPERVISOR_LIST_URL = `${API_BASE_URL}/store/supervisor/list`;
export const SUPERVISOR_ADD_URL = `${API_BASE_URL}/store/supervisor/add`;
export const SUPERVISOR_TRANSFER_HISTORY_URL = `${API_BASE_URL}/store/supervisor/transfer-history`;

export const PRODUCT_EXPIRY_LIST_URL = `${API_BASE_URL}/product/expiry/list`;
export const PRODUCT_EXPIRY_ADD_URL = `${API_BASE_URL}/product/expiry/add`;
export const PRODUCT_EXPIRY_UPDATE_URL = `${API_BASE_URL}/product/expiry/update`;
export const PRODUCT_EXPIRY_DELETE_URL = `${API_BASE_URL}/product/expiry/delete`;

// In entry lines saved without expiry / rack (reminders dashboard)
export const EXPIRY_REMINDER_LIST_URL = `${API_BASE_URL}/product/expiry/reminder/list`;
export const EXPIRY_REMINDER_RESOLVE_URL = `${API_BASE_URL}/product/expiry/reminder/resolve`;
export const EXPIRY_REMINDER_DISMISS_URL = `${API_BASE_URL}/product/expiry/reminder/dismiss`;

export const SUPERVISOR_LOGIN_URL = `${API_BASE_URL}/auth/supervisor/login`;

// Sub store manager: supervisor management
export const SUPERVISOR_CREATE_LOGIN_URL = `${API_BASE_URL}/store/supervisor/create-login`;
export const SUPERVISOR_LOGIN_STATUS_URL = `${API_BASE_URL}/store/supervisor/login-status`;
export const SUPERVISOR_INVENTORY_URL = `${API_BASE_URL}/store/supervisor/inventory`;
export const SUPERVISOR_USAGE_URL = `${API_BASE_URL}/store/supervisor/usage`;

// Logged-in supervisor (own data only)
export const SELF_SUPERVISOR_PROFILE_URL = `${API_BASE_URL}/supervisor/me`;
export const SELF_SUPERVISOR_INVENTORY_URL = `${API_BASE_URL}/supervisor/inventory`;
export const SELF_SUPERVISOR_USAGE_URL = `${API_BASE_URL}/supervisor/usage`;
export const SELF_SUPERVISOR_TRANSFER_HISTORY_URL = `${API_BASE_URL}/supervisor/transfer-history`;
export const SELF_SUPERVISOR_RETURN_URL = `${API_BASE_URL}/supervisor/return-to-store`;
export const SELF_SUPERVISOR_RETURN_REQUESTS_URL = `${API_BASE_URL}/supervisor/return-requests`;
export const PRODUCT_EXPIRY_PACKING_AVAILABILITY_URL = `${API_BASE_URL}/product/expiry/packing-availability`;

// Logged-in supervisor: stock columns (stock / used / damaged), import, history
export const SELF_SUPERVISOR_MANAGERS_URL = `${API_BASE_URL}/supervisor/managers`;
export const SELF_SUPERVISOR_STORES_URL = `${API_BASE_URL}/supervisor/stores`;
export const SELF_SUPERVISOR_SUPERVISORS_URL = `${API_BASE_URL}/supervisor/supervisors`;
export const SELF_SUPERVISOR_TRANSFER_URL = `${API_BASE_URL}/supervisor/transfer-to-supervisor`;
export const SELF_SUPERVISOR_REGENERATE_URL = `${API_BASE_URL}/supervisor/regenerate`;
export const SELF_SUPERVISOR_DAMAGE_URL = `${API_BASE_URL}/supervisor/damage`;
export const SELF_SUPERVISOR_DAMAGE_RETURN_URL = `${API_BASE_URL}/supervisor/damage-return`;
export const SELF_SUPERVISOR_DAMAGE_RETURNS_URL = `${API_BASE_URL}/supervisor/damage-returns`;
export const SELF_SUPERVISOR_OTHER_INVENTORY_URL = `${API_BASE_URL}/supervisor/supervisor-inventory`;
export const SELF_SUPERVISOR_FETCH_URL = `${API_BASE_URL}/supervisor/fetch-from-supervisor`;
export const SELF_SUPERVISOR_PRODUCTS_URL = `${API_BASE_URL}/supervisor/products`;
export const SELF_SUPERVISOR_CLAIM_URL = `${API_BASE_URL}/supervisor/claim`;
export const SELF_SUPERVISOR_MOVEMENTS_URL = `${API_BASE_URL}/supervisor/movements`;

// Manager: supervisor stock history + damage return approvals (approved = damage audit report)
export const SUPERVISOR_MOVEMENTS_URL = `${API_BASE_URL}/store/supervisor/movements`;
// supervisor stock report (stock wise / supervisor wise) + Excel export
export const SUPERVISOR_REPORT_STOCK_WISE_URL = `${API_BASE_URL}/store/supervisor/report/stock-wise`;
export const SUPERVISOR_REPORT_SUPERVISOR_WISE_URL = `${API_BASE_URL}/store/supervisor/report/supervisor-wise`;
export const SUPERVISOR_DAMAGE_RETURNS_URL = `${API_BASE_URL}/store/supervisor/damage-returns`;
export const SUPERVISOR_DAMAGE_RETURN_ACTION_URL = `${API_BASE_URL}/store/supervisor/damage-returns/action`;
// supervisor -> store return requests (stock moves only after the store accepts)
export const SUPERVISOR_RETURN_REQUESTS_URL = `${API_BASE_URL}/store/supervisor/return-requests`;
export const SUPERVISOR_RETURN_REQUEST_ACTION_URL = `${API_BASE_URL}/store/supervisor/return-requests/action`;

// User defined product categories
export const CATEGORY_LIST_URL = `${API_BASE_URL}/product/category/list`;
export const CATEGORY_ADD_URL = `${API_BASE_URL}/product/category/add`;
export const CATEGORY_UPDATE_URL = `${API_BASE_URL}/product/category/update`;
export const CATEGORY_DELETE_URL = `${API_BASE_URL}/product/category/delete`;
export const CATEGORY_ASSIGN_URL = `${API_BASE_URL}/product/category/assign`;
export const CATEGORY_ASSIGN_BULK_URL = `${API_BASE_URL}/product/category/assign-bulk`;
export const CATEGORY_PRODUCTS_URL = `${API_BASE_URL}/product/category/products`;
export const CATEGORY_FEATURE_ADD_URL = `${API_BASE_URL}/product/category/feature/add`;
export const CATEGORY_FEATURE_UPDATE_URL = `${API_BASE_URL}/product/category/feature/update`;
export const CATEGORY_FEATURE_DELETE_URL = `${API_BASE_URL}/product/category/feature/delete`;

// product master change requests (admin approval)
export const PRODUCT_REQUEST_SUBMIT_URL = `${API_BASE_URL}/product/change-request/submit`;
export const PRODUCT_REQUEST_MINE_URL = `${API_BASE_URL}/product/change-request/mine`;
export const PRODUCT_REQUEST_LIST_URL = `${API_BASE_URL}/product/change-request/list`;
export const PRODUCT_REQUEST_PENDING_COUNT_URL = `${API_BASE_URL}/product/change-request/pending-count`;
export const PRODUCT_REQUEST_ACTION_URL = `${API_BASE_URL}/product/change-request/action`;

// Main store -> sub store -> supervisor direct transfer
export const SUPERVISOR_BY_STORE_URL = `${API_BASE_URL}/store/supervisor/by-store`;
export const MAIN_TO_SUPERVISOR_TRANSFER_URL = `${API_BASE_URL}/product/main-store/supervisor/transfer-stock`;

// Inventory correction (admin defines window + allowed stores, those stores correct own inventory without in/out entries)
export const INVENTORY_CORRECTION_STATUS_URL = `${API_BASE_URL}/store/inventory-correction/status`;
export const INVENTORY_CORRECTION_WINDOW_URL = `${API_BASE_URL}/admin/inventory-correction/window`;
export const INVENTORY_CORRECTION_WINDOW_CLOSE_URL = `${API_BASE_URL}/admin/inventory-correction/window/close`;
export const INVENTORY_CORRECTION_APPLY_URL = `${API_BASE_URL}/store/inventory-correction/apply`;
export const INVENTORY_CORRECTION_LOGS_URL = `${API_BASE_URL}/store/inventory-correction/logs`;

// Fast inventory view: product master first, quantities in background (existing /store/inventory unchanged)
export const STORE_INVENTORY_PRODUCTS_URL = `${API_BASE_URL}/store/inventory/v2/products`;
export const STORE_INVENTORY_ITEMS_URL = `${API_BASE_URL}/store/inventory/v2/items`;

// Friendly (external, no login) stores: manual in / out entries, challan, balance. Separate from transfers / supervisor history
export const FRIENDLY_STORE_LIST_URL = `${API_BASE_URL}/store/friendly-store/list`;
export const FRIENDLY_STORE_ADD_URL = `${API_BASE_URL}/store/friendly-store/add`;
export const FRIENDLY_STORE_UPDATE_URL = `${API_BASE_URL}/store/friendly-store/update`;
export const FRIENDLY_STORE_LEDGER_URL = `${API_BASE_URL}/store/friendly-store/ledger`;
export const FRIENDLY_STORE_ENTRY_ADD_URL = `${API_BASE_URL}/store/friendly-store/entry/add`;
export const FRIENDLY_STORE_ENTRY_CANCEL_URL = `${API_BASE_URL}/store/friendly-store/entry/cancel`;
export const FRIENDLY_STORE_CHALLAN_URL = `${API_BASE_URL}/store/friendly-store/entry/challan`;
export const FRIENDLY_STORE_PRODUCTS_URL = `${API_BASE_URL}/store/friendly-store/products`;
