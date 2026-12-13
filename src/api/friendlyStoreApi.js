import axios from "axios";
import {
  FRIENDLY_STORE_LIST_URL,
  FRIENDLY_STORE_ADD_URL,
  FRIENDLY_STORE_UPDATE_URL,
  FRIENDLY_STORE_LEDGER_URL,
  FRIENDLY_STORE_ENTRY_ADD_URL,
  FRIENDLY_STORE_ENTRY_CANCEL_URL,
  FRIENDLY_STORE_CHALLAN_URL,
  FRIENDLY_STORE_PRODUCTS_URL,
} from "../constants/apiConstants";
import { getSessionData } from "../component/utils/getSessionData";

// Friendly (external) stores: no login, manual in / out entries with challan and balance.
// Nothing here changes our inventory, transfer history or supervisor history.

const authHeaders = () => {
  const { token } = getSessionData();
  if (!token) {
    throw new Error("Authentication token not found");
  }
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
};

const call = async (request, fallbackMessage) => {
  try {
    return await request();
  } catch (error) {
    if (axios.isAxiosError(error) && error.response) {
      const data = error.response.data;
      const details = Array.isArray(data?.errorList) && data.errorList.length > 1 ? `: ${data.errorList.join(", ")}` : "";
      throw new Error((data?.message || fallbackMessage) + details);
    }
    if (axios.isAxiosError(error) && error.request) {
      throw new Error("Server not responding. Please try again later.");
    }
    throw new Error(error.message || fallbackMessage);
  }
};

// admin may pass storeId to see one store's friendly stores
export const fetchFriendlyStores = (storeId) =>
  call(() => axios.get(FRIENDLY_STORE_LIST_URL, { params: storeId ? { storeId } : {}, headers: authHeaders() }), "Failed to fetch friendly stores");

export const addFriendlyStore = (store) =>
  call(() => axios.post(FRIENDLY_STORE_ADD_URL, store, { headers: authHeaders() }), "Failed to create friendly store");

export const updateFriendlyStore = (store) =>
  call(() => axios.put(FRIENDLY_STORE_UPDATE_URL, store, { headers: authHeaders() }), "Failed to update friendly store");

// { friendlyStore, balances: [...], entries: [... newest first, items carry balanceAfter] }
export const fetchFriendlyStoreLedger = (friendlyStoreId) =>
  call(() => axios.get(FRIENDLY_STORE_LEDGER_URL, { params: { friendlyStoreId }, headers: authHeaders() }), "Failed to fetch friendly store ledger");

// entry: { friendlyStoreId, entryType: 'IN' | 'OUT', entryDate, personName, ..., items: [{ packingId, quantity }] }
export const addFriendlyStoreEntry = (entry) =>
  call(() => axios.post(FRIENDLY_STORE_ENTRY_ADD_URL, entry, { headers: authHeaders() }), "Failed to save entry");

// admin only
export const cancelFriendlyStoreEntry = (entryId, reason) =>
  call(() => axios.post(FRIENDLY_STORE_ENTRY_CANCEL_URL, null, { params: { entryId, reason }, headers: authHeaders() }), "Failed to cancel entry");

export const fetchFriendlyStoreProducts = () =>
  call(() => axios.get(FRIENDLY_STORE_PRODUCTS_URL, { headers: authHeaders() }), "Failed to fetch products");

// downloads the challan PDF of one entry
export const downloadFriendlyChallan = async (entryId, challanNo) => {
  const response = await call(() => axios.get(FRIENDLY_STORE_CHALLAN_URL, {
    params: { entryId },
    headers: { ...authHeaders(), Accept: "application/pdf" },
    responseType: "blob",
    showLoader: true,
  }), "Failed to generate challan");

  const url = window.URL.createObjectURL(new Blob([response.data], { type: "application/pdf" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `Friendly_Challan_${challanNo || entryId}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};
