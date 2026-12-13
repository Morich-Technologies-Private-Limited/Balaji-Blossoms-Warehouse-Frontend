import axios from "axios";
import {
  CATEGORY_LIST_URL,
  CATEGORY_ADD_URL,
  CATEGORY_UPDATE_URL,
  CATEGORY_DELETE_URL,
  CATEGORY_ASSIGN_URL,
  CATEGORY_ASSIGN_BULK_URL,
  CATEGORY_PRODUCTS_URL,
} from "../constants/apiConstants";
import { getSessionData } from "../component/utils/getSessionData";

// User defined product categories: { categoryId, categoryName, description, regenerable, usable, damageReturnToStore, productCount }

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

export const fetchCategories = () =>
  call(() => axios.get(CATEGORY_LIST_URL, { headers: authHeaders() }), "Failed to fetch categories");

export const addCategory = (category) =>
  call(() => axios.post(CATEGORY_ADD_URL, category, { headers: authHeaders() }), "Failed to add category");

export const updateCategory = (category) =>
  call(() => axios.put(CATEGORY_UPDATE_URL, category, { headers: authHeaders() }), "Failed to update category");

export const deleteCategory = (categoryId) =>
  call(() => axios.delete(CATEGORY_DELETE_URL, { params: { categoryId }, headers: authHeaders() }), "Failed to delete category");

// move a product to another category
export const assignProductCategory = (productId, categoryId) =>
  call(() => axios.patch(CATEGORY_ASSIGN_URL, null, { params: { productId, categoryId }, headers: authHeaders() }), "Failed to change category");

// move several products to one category at once
export const assignCategoryToProducts = (categoryId, productIds) =>
  call(() => axios.patch(CATEGORY_ASSIGN_BULK_URL, { categoryId, productIds }, { headers: authHeaders() }), "Failed to change category");

// every product with its category: [{ productId, productName, category (unit type), categoryId, categoryName }]
export const fetchProductsWithCategory = () =>
  call(() => axios.get(CATEGORY_PRODUCTS_URL, { headers: authHeaders() }), "Failed to fetch products");
