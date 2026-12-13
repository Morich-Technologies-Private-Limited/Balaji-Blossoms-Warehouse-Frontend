import axios from "axios";
import {
  CATEGORY_LIST_URL,
  CATEGORY_ADD_URL,
  CATEGORY_UPDATE_URL,
  CATEGORY_DELETE_URL,
  CATEGORY_ASSIGN_URL,
  CATEGORY_ASSIGN_BULK_URL,
  CATEGORY_PRODUCTS_URL,
  CATEGORY_FEATURE_ADD_URL,
  CATEGORY_FEATURE_UPDATE_URL,
  CATEGORY_FEATURE_DELETE_URL,
} from "../constants/apiConstants";
import { getSessionData } from "../component/utils/getSessionData";

// User defined product categories: { categoryId, categoryName, description, productCount, features: [feature] }
// Feature (rule set inside a category): { featureId, categoryId, featureName, description, regenerable, usable, damageReturnToStore, productCount }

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

// new category with its first features: { categoryName, description, features: [..] }
export const addCategory = (category) =>
  call(() => axios.post(CATEGORY_ADD_URL, category, { headers: authHeaders() }), "Failed to add category");

// name and description only
export const updateCategory = (category) =>
  call(() => axios.put(CATEGORY_UPDATE_URL, category, { headers: authHeaders() }), "Failed to update category");

export const deleteCategory = (categoryId) =>
  call(() => axios.delete(CATEGORY_DELETE_URL, { params: { categoryId }, headers: authHeaders() }), "Failed to delete category");

export const addFeature = (feature) =>
  call(() => axios.post(CATEGORY_FEATURE_ADD_URL, feature, { headers: authHeaders() }), "Failed to add feature");

export const updateFeature = (feature) =>
  call(() => axios.put(CATEGORY_FEATURE_UPDATE_URL, feature, { headers: authHeaders() }), "Failed to update feature");

export const deleteFeature = (featureId) =>
  call(() => axios.delete(CATEGORY_FEATURE_DELETE_URL, { params: { featureId }, headers: authHeaders() }), "Failed to delete feature");

// move a product to another category feature (featureId may be left out when the category has one feature)
export const assignProductCategory = (productId, categoryId, featureId) =>
  call(() => axios.patch(CATEGORY_ASSIGN_URL, null, { params: { productId, categoryId, featureId }, headers: authHeaders() }), "Failed to change category");

// move several products to one category feature at once
export const assignCategoryToProducts = (categoryId, featureId, productIds) =>
  call(() => axios.patch(CATEGORY_ASSIGN_BULK_URL, { categoryId, featureId, productIds }, { headers: authHeaders() }), "Failed to change category");

// every product with its category and feature: [{ productId, productName, category (unit type), categoryId, categoryName, featureId, featureName }]
export const fetchProductsWithCategory = () =>
  call(() => axios.get(CATEGORY_PRODUCTS_URL, { headers: authHeaders() }), "Failed to fetch products");
