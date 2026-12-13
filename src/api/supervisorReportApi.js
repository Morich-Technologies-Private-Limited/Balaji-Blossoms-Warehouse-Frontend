import axios from "axios";
import {
  SUPERVISOR_REPORT_STOCK_WISE_URL,
  SUPERVISOR_REPORT_SUPERVISOR_WISE_URL,
} from "../constants/apiConstants";
import { getSessionData } from "../component/utils/getSessionData";

const authHeaders = () => {
  const { token } = getSessionData();
  if (!token) {
    throw new Error("Authentication token not found");
  }
  return { Authorization: `Bearer ${token}` };
};

const toError = (error, fallbackMessage) =>
  new Error(error.response?.data?.message || (error.response ? fallbackMessage : "Server not responding. Please try again later."));

// storeId: admin only (empty = all stores); managers always get their own store
const params = (storeId, supervisorId) => ({
  ...(storeId ? { storeId } : {}),
  ...(supervisorId ? { supervisorId } : {}),
});

const urlFor = (kind) => (kind === "stock" ? SUPERVISOR_REPORT_STOCK_WISE_URL : SUPERVISOR_REPORT_SUPERVISOR_WISE_URL);

// kind: 'stock' (one line per item, summed over supervisors) or 'supervisor' (one line per supervisor and item)
export const fetchSupervisorStockReport = async (kind, storeId, supervisorId) => {
  try {
    const response = await axios.get(urlFor(kind), { params: params(storeId, supervisorId), headers: authHeaders() });
    return response.data?.payload || [];
  } catch (error) {
    throw toError(error, "Failed to load report");
  }
};

// Downloads the report as .xlsx. Returns false when there is nothing to export.
export const exportSupervisorStockReport = async (kind, storeId, supervisorId) => {
  let response;
  try {
    response = await axios.get(`${urlFor(kind)}/export`, {
      params: params(storeId, supervisorId),
      headers: authHeaders(),
      responseType: "blob",
    });
  } catch (error) {
    throw toError(error, "Failed to export report");
  }
  if (response.status === 204 || !response.data?.size) return false;

  const fileName = kind === "stock" ? "supervisor-stock-wise" : "supervisor-wise-stock";
  const date = new Date().toISOString().slice(0, 10);
  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${fileName}-${date}.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
  return true;
};
