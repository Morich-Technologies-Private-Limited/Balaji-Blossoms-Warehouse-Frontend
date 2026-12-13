import axios from "axios";
import {
  PRODUCT_REQUEST_SUBMIT_URL,
  PRODUCT_REQUEST_MINE_URL,
  PRODUCT_REQUEST_LIST_URL,
  PRODUCT_REQUEST_PENDING_COUNT_URL,
  PRODUCT_REQUEST_ACTION_URL,
} from "../constants/apiConstants";
import { getSessionData } from "../component/utils/getSessionData";

/*
 * Product master change requests. Every add / update / delete of a product or packing is a request:
 * store users' requests wait for admin approval, admin's own requests are applied straight away.
 *
 * request body: { requestType, productId, packingId, productName, unitType, categoryId, packingSize, packingUnit, reason }
 * requestType: ADD_PRODUCT | UPDATE_PRODUCT | DELETE_PRODUCT | ADD_PACKING | UPDATE_PACKING | DELETE_PACKING
 */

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
      const details = Array.isArray(data?.errorList) && data.errorList.length ? `: ${data.errorList.join(", ")}` : "";
      throw new Error((data?.message || fallbackMessage) + details);
    }
    if (axios.isAxiosError(error) && error.request) {
      throw new Error("Server not responding. Please try again later.");
    }
    throw new Error(error.message || fallbackMessage);
  }
};

// response.data.payload is the saved request; payload.status APPROVED = already applied (admin), PENDING = waiting
export const submitProductChange = (request) =>
  call(() => axios.post(PRODUCT_REQUEST_SUBMIT_URL, request, { headers: authHeaders() }), "Failed to send request");

export const fetchMyProductRequests = () =>
  call(() => axios.get(PRODUCT_REQUEST_MINE_URL, { headers: authHeaders() }), "Failed to fetch your requests");

// admin
export const fetchProductRequests = (status) =>
  call(() => axios.get(PRODUCT_REQUEST_LIST_URL, { params: status ? { status } : {}, headers: authHeaders() }), "Failed to fetch requests");

export const fetchPendingProductRequestCount = () =>
  call(() => axios.get(PRODUCT_REQUEST_PENDING_COUNT_URL, { headers: authHeaders() }), "Failed to count requests");

// action: APPROVED (change applied now) or REJECTED (remark required)
export const actOnProductRequest = (requestId, action, remark) =>
  call(() => axios.post(PRODUCT_REQUEST_ACTION_URL, null, {
    params: { requestId, action, ...(remark ? { remark } : {}) },
    headers: authHeaders(),
  }), "Failed to update request");
