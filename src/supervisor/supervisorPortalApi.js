import axios from "axios";
import {
  SUPERVISOR_LOGIN_URL,
  SELF_SUPERVISOR_PROFILE_URL,
  SELF_SUPERVISOR_INVENTORY_URL,
  SELF_SUPERVISOR_USAGE_URL,
  SELF_SUPERVISOR_TRANSFER_HISTORY_URL,
  SELF_SUPERVISOR_RETURN_URL,
  SELF_SUPERVISOR_RETURN_REQUESTS_URL,
  SELF_SUPERVISOR_MANAGERS_URL,
  SELF_SUPERVISOR_STORES_URL,
  SELF_SUPERVISOR_SUPERVISORS_URL,
  SELF_SUPERVISOR_TRANSFER_URL,
  SELF_SUPERVISOR_REGENERATE_URL,
  SELF_SUPERVISOR_DAMAGE_URL,
  SELF_SUPERVISOR_DAMAGE_RETURN_URL,
  SELF_SUPERVISOR_DAMAGE_RETURNS_URL,
  SELF_SUPERVISOR_OTHER_INVENTORY_URL,
  SELF_SUPERVISOR_FETCH_URL,
  SELF_SUPERVISOR_PRODUCTS_URL,
  SELF_SUPERVISOR_CLAIM_URL,
  SELF_SUPERVISOR_MOVEMENTS_URL,
} from "../constants/apiConstants";
import { getSessionData } from "../component/utils/getSessionData";

// All API calls available to a logged-in supervisor (own data only, resolved from the token)

const SUPERVISOR_HOME = "/supervisor/stock";

const authHeaders = () => {
  const { token } = getSessionData();
  if (!token) {
    throw new Error("Authentication token not found");
  }
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
};

const handleError = (error, fallbackMessage) => {
  if (axios.isAxiosError(error)) {
    if (error.response) {
      console.error("API Error:", error.response.data);
      const data = error.response.data;
      const details = Array.isArray(data?.errorList) && data.errorList.length ? `: ${data.errorList.join(", ")}` : "";
      throw new Error((data?.message || fallbackMessage) + details);
    } else if (error.request) {
      console.error("No response from server");
      throw new Error("Server not responding. Please try again later.");
    }
  }
  console.error("Unexpected Error:", error);
  throw new Error(error.message || "Something went wrong");
};

const get = async (url, fallbackMessage) => {
  try {
    return await axios.get(url, { headers: authHeaders() });
  } catch (error) {
    handleError(error, fallbackMessage);
  }
};

/* ============ Login (phone number + password) ============ */

export const supervisorLoginApi = async (phoneNumber, password) => {
  try {
    const response = await axios.post(SUPERVISOR_LOGIN_URL, null, {
      params: { phoneNumber, password },
    });

    const data = response.data;

    if (data.status === "SUCCESS" && data.payload) {
      const supervisor = data.payload;

      sessionStorage.setItem("user", JSON.stringify({
        userId: supervisor.userId,
        supervisorId: supervisor.supervisorId,
        name: supervisor.name,
        userRole: supervisor.userRole,
        storeName: supervisor.storeName,
      }));

      sessionStorage.setItem("token", supervisor.token);
      sessionStorage.setItem("storeId", supervisor.storeId);
      sessionStorage.setItem("role", supervisor.userRole);

      return { success: true, navLink: SUPERVISOR_HOME };
    }

    return { success: false, message: data.message || "Login failed" };
  } catch (error) {
    console.error("Supervisor login error:", error);
    return {
      success: false,
      message: error.response?.data?.message || "Network error occurred",
    };
  }
};

/* ============ Own data ============ */

export const fetchMyProfile = () =>
  get(SELF_SUPERVISOR_PROFILE_URL, "Failed to fetch profile");

export const fetchMyInventory = () =>
  get(SELF_SUPERVISOR_INVENTORY_URL, "Failed to fetch stock");

export const fetchMyUsage = () =>
  get(SELF_SUPERVISOR_USAGE_URL, "Failed to fetch usage history");

export const fetchMyTransferHistory = () =>
  get(SELF_SUPERVISOR_TRANSFER_HISTORY_URL, "Failed to fetch received stock");

// usage: { remark, usageList: [{ supervisorInventoryId, quantity, usageMetadata }] }
export const logMyUsage = async (usage) => {
  try {
    return await axios.post(SELF_SUPERVISOR_USAGE_URL, usage, { headers: authHeaders() });
  } catch (error) {
    handleError(error, "Failed to log usage");
  }
};

const post = async (url, body, fallbackMessage) => {
  try {
    return await axios.post(url, body, { headers: authHeaders() });
  } catch (error) {
    handleError(error, fallbackMessage);
  }
};

// Raise a return request to a store (own store when targetStoreId is empty); stock moves only after the store accepts
// returnDto: { targetStoreId, managerUserId, remark,
//              returnList: [{ supervisorInventoryId, source: STOCK|USED|PARTIAL, quantity, stockQuantity, usedQuantity, transferMetadata }] }
export const returnToStore = (returnDto) =>
  post(SELF_SUPERVISOR_RETURN_URL, returnDto, "Failed to send the return request");

export const fetchMyReturnRequests = () => get(SELF_SUPERVISOR_RETURN_REQUESTS_URL, "Failed to fetch return requests");

// Active managers of a store (own store when storeId is empty), to pick who receives returned stock
export const fetchManagers = async (storeId) => {
  try {
    return await axios.get(SELF_SUPERVISOR_MANAGERS_URL, { params: storeId ? { storeId } : {}, headers: authHeaders() });
  } catch (error) {
    handleError(error, "Failed to fetch managers");
  }
};

export const fetchStores = () => get(SELF_SUPERVISOR_STORES_URL, "Failed to fetch stores");

// Supervisors of a store (own store when storeId is omitted), self excluded
export const fetchSupervisors = async (storeId) => {
  try {
    return await axios.get(SELF_SUPERVISOR_SUPERVISORS_URL, { params: storeId ? { storeId } : {}, headers: authHeaders() });
  } catch (error) {
    handleError(error, "Failed to fetch supervisors");
  }
};

// transferDto: { receiverSupervisorId, remark, transferList: [{ supervisorInventoryId, source, quantity, stockQuantity, usedQuantity, transferMetadata }] }
export const transferToSupervisor = (transferDto) =>
  post(SELF_SUPERVISOR_TRANSFER_URL, transferDto, "Failed to transfer stock");

// Stock of another supervisor, to pick what to fetch
export const fetchOtherSupervisorInventory = async (supervisorId) => {
  try {
    return await axios.get(SELF_SUPERVISOR_OTHER_INVENTORY_URL, { params: { supervisorId }, headers: authHeaders() });
  } catch (error) {
    handleError(error, "Failed to fetch supervisor stock");
  }
};

// fetchDto: { sourceSupervisorId, remark, transferList: [...same as transfer, ids of the source supervisor's rows] }
export const fetchFromSupervisor = (fetchDto) =>
  post(SELF_SUPERVISOR_FETCH_URL, fetchDto, "Failed to fetch stock from supervisor");

// action dto: { remark, itemList: [{ supervisorInventoryId, source, quantity, stockQuantity, usedQuantity, transferMetadata }] }
export const regenerateStock = (actionDto) => post(SELF_SUPERVISOR_REGENERATE_URL, actionDto, "Failed to regenerate stock");
export const markDamaged = (actionDto) => post(SELF_SUPERVISOR_DAMAGE_URL, actionDto, "Failed to mark damaged");
export const requestDamageReturn = (actionDto) => post(SELF_SUPERVISOR_DAMAGE_RETURN_URL, actionDto, "Failed to request damage return");

export const fetchMyDamageReturns = () => get(SELF_SUPERVISOR_DAMAGE_RETURNS_URL, "Failed to fetch damage returns");

// product master with packings, for claim
export const fetchClaimProducts = () => get(SELF_SUPERVISOR_PRODUCTS_URL, "Failed to fetch products");

// claimDto: { remark, claimList: [{ packingId, quantity, transferMetadata }] }
export const claimStock = (claimDto) => post(SELF_SUPERVISOR_CLAIM_URL, claimDto, "Failed to claim stock");

// every change of own stock
export const fetchMyMovements = () => get(SELF_SUPERVISOR_MOVEMENTS_URL, "Failed to fetch stock history");
