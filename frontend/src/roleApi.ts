import { apiFetch, apiFetchWithTimeout } from "./api";

export const adminApi = {
  stores: (status?: string) =>
    apiFetch<any[]>(
      `/admin/stores${status ? `?status=${status}` : ""}`
    ),

  vendorStores: (vendorId: string) =>
    apiFetch<any[]>(`/admin/vendors/${encodeURIComponent(vendorId)}/stores`),

  updateStore: (id: string, data: any) =>
    apiFetch(`/admin/stores/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  toggleStore: (id: string) =>
    apiFetch(`/admin/stores/${encodeURIComponent(id)}/toggle`, {
      method: "POST",
    }),

  storeItemCategories: (storeId: string) =>
    apiFetch<any[]>(`/admin/stores/${encodeURIComponent(storeId)}/item-categories`),

  createStoreItemCategory: (storeId: string, data: any) =>
    apiFetch<any>(`/admin/stores/${encodeURIComponent(storeId)}/item-categories`, {
      method: "POST",
      body: JSON.stringify(data),
    }),

  updateStoreItemCategory: (storeId: string, itemId: string, data: any) =>
    apiFetch<any>(`/admin/stores/${encodeURIComponent(storeId)}/item-categories/${encodeURIComponent(itemId)}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  deleteStoreItemCategory: (storeId: string, itemId: string) =>
    apiFetch<any>(`/admin/stores/${encodeURIComponent(storeId)}/item-categories/${encodeURIComponent(itemId)}`, {
      method: "DELETE",
    }),

  approveStore: (id: string) =>
    apiFetch(`/admin/stores/${id}/approve`, {
      method: "POST",
    }),

  rejectStore: (id: string) =>
    apiFetch(`/admin/stores/${id}/reject`, {
      method: "POST",
    }),

  serviceVendors: () =>
    apiFetch<any[]>("/admin/users?role=vendor"),
  updateServiceVendor: (id: string, data: any) =>
    apiFetch<any>(`/admin/service-vendors/${encodeURIComponent(id)}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  vendorServices: () =>
    apiFetch<any[]>("/admin/vendor-services"),

  createVendorService: (data: any) =>
    apiFetch("/admin/vendor-services", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  updateVendorService: (id: string, data: any) =>
    apiFetch(`/admin/vendor-services/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  deleteVendorService: (id: string) =>
    apiFetch(`/admin/vendor-services/${id}`, {
      method: "DELETE",
    }),

  dailyServiceStats: () => apiFetch<any>("/admin/daily-service-stats"),
  serviceBookings: () => apiFetch<any[]>("/admin/service-bookings"),
  updateServiceBooking: (id: string, status: string) => apiFetch<any>(`/admin/service-bookings/${encodeURIComponent(id)}/status`, { method: "POST", body: JSON.stringify({ status }) }),

  stats: () =>
    apiFetch<any>("/admin/stats"),

  orderActivity: (period: "daily" | "weekly" | "monthly") =>
    apiFetch<{ period: string; buckets: Array<{ start: string; label: string; orders: number }> }>(
      `/admin/order-activity?period=${encodeURIComponent(period)}`
    ),

  roojgarApplications: (status?: string) =>
    apiFetch<any[]>(
      `/admin/roojgar-applications${status ? `?status=${status}` : ""}`
    ),

  updateRoojgarStatus: (id: string, status: string) =>
    apiFetch(`/admin/roojgar-applications/${id}/status`, {
      method: "POST",
      body: JSON.stringify({ status }),
    }),

  users: (role?: string) =>
    apiFetch<any[]>(
      `/admin/users${role ? `?role=${role}` : ""}`
    ),

  toggleUser: (id: string) =>
    apiFetch(`/admin/users/${id}/toggle`, {
      method: "POST",
    }),

  deleteUser: (id: string) =>
    apiFetch(`/admin/users/${id}`, {
      method: "DELETE",
    }),

  orders: (status?: string) =>
    apiFetch<any[]>(
      `/admin/orders${status ? `?status=${status}` : ""}`
    ),
products: () =>
  apiFetch<any[]>("/admin/products"),

  updateOrderStatus: (id: string, status: string) =>
    apiFetch(`/admin/orders/${id}/status`, {
      method: "POST",
      body: JSON.stringify({ status }),
    }),

  createProduct: (data: any) =>
    apiFetch("/admin/products", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  updateProduct: (id: string, data: any) =>
    apiFetch(`/admin/products/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  deleteProduct: (id: string) =>
    apiFetch(`/admin/products/${id}`, {
      method: "DELETE",
    }),

  createCategory: (data: any) =>
    apiFetch("/admin/categories", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  updateCategory: (id: string, data: any) =>
    apiFetch(`/admin/categories/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  updateCategoryDeliveryTime: (id: string, data: any) =>
    apiFetch("/admin/categories/" + encodeURIComponent(id) + "/delivery-time", {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  deleteCategory: (id: string) =>
    apiFetch(`/admin/categories/${id}`, {
      method: "DELETE",
    }),

  itemCategories: () =>
    apiFetch<any[]>("/admin/item-categories"),

  createItemCategory: (data: any) =>
    apiFetch("/admin/item-categories", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  updateItemCategory: (id: string, data: any) =>
    apiFetch(`/admin/item-categories/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  deleteItemCategory: (id: string) =>
    apiFetch(`/admin/item-categories/${id}`, {
      method: "DELETE",
    }),

  createBanner: (data: any) =>
    apiFetch("/admin/banners", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  updateBanner: (id: string, data: any) =>
    apiFetch(`/admin/banners/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  deleteBanner: (id: string) =>
    apiFetch(`/admin/banners/${id}`, {
      method: "DELETE",
    }),

  getCommission: () =>
    apiFetch<any>("/admin/commission"),

  setCommission: (percent: number) =>
    apiFetch("/admin/commission", {
      method: "POST",
      body: JSON.stringify({ percent }),
    }),
};

export const vendorApi = {
  stats: () =>
    apiFetch("/vendor/stats"),

  createStore: (data: any) =>
    apiFetch("/vendor/stores", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  updateStore: (id: string, data: any) =>
    apiFetch("/vendor/stores/" + id, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  setStoreOnline: (id: string, online: boolean) =>
    apiFetch("/vendor/stores/" + id + "/online", {
      method: "POST",
      body: JSON.stringify({ online }),
    }),

  deleteStore: (id: string) =>
    apiFetch("/vendor/stores/" + id, {
      method: "DELETE",
    }),

  serviceStats: () => apiFetch<any>("/vendor/service-stats"),
  photographyShowcase: () => apiFetch<any>("/vendor/photography/showcase"),
  updatePhotographyShowcase: (data: any) => apiFetch<any>("/vendor/photography/showcase", { method: "PUT", body: JSON.stringify(data) }),
  serviceBookings: () => apiFetch<any[]>("/vendor/service-bookings"),
  carRentalBanner: () => apiFetch<any>("/vendor/car-rental/banner"),
  updateCarRentalBanner: (data: any) =>
    apiFetch<any>("/vendor/car-rental/banner", {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  holidayBanner: () => apiFetch<any>("/vendor/holiday/banner"),
  updateHolidayBanner: (url: string) =>
    apiFetch<any>("/vendor/holiday/banner", {
      method: "PUT",
      body: JSON.stringify({ url }),
    }),
  addHolidayBanner: (url: string) =>
    apiFetch<any>("/vendor/holiday/banner", {
      method: "POST",
      body: JSON.stringify({ url }),
    }),
  deleteHolidayBanner: (index: number) =>
    apiFetch<any>(`/vendor/holiday/banner/${index}`, {
      method: "DELETE",
    }),
  updateServiceBooking: (id: string, status: string) => apiFetch<any>(`/vendor/service-bookings/${encodeURIComponent(id)}/status`, { method: "POST", body: JSON.stringify({ status }) }),
  services: () =>
    apiFetch<any[]>("/vendor/services", { cache: "no-store" }),

  createService: (data: any) =>
    apiFetch("/vendor/services", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  updateService: (id: string, data: any) =>
    apiFetch(`/vendor/services/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  deleteService: (id: string) =>
    apiFetch(`/vendor/services/${id}`, {
      method: "DELETE",
    }),

  products: () =>
    apiFetch<any[]>("/vendor/products"),

  storeItemCategories: (storeId: string) =>
    apiFetch<any[]>(`/vendor/stores/${encodeURIComponent(storeId)}/item-categories`),

  createStoreItemCategory: (storeId: string, data: any) =>
    apiFetch<any>(`/vendor/stores/${encodeURIComponent(storeId)}/item-categories`, {
      method: "POST",
      body: JSON.stringify(data),
    }),

  updateStoreItemCategory: (storeId: string, itemId: string, data: any) =>
    apiFetch<any>(`/vendor/stores/${encodeURIComponent(storeId)}/item-categories/${encodeURIComponent(itemId)}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  deleteStoreItemCategory: (storeId: string, itemId: string) =>
    apiFetch<any>(`/vendor/stores/${encodeURIComponent(storeId)}/item-categories/${encodeURIComponent(itemId)}`, {
      method: "DELETE",
    }),

  createProduct: (data: any) =>
    apiFetchWithTimeout("/vendor/products", {
      method: "POST",
      body: JSON.stringify(data),
    }, 45000),

  updateProduct: (id: string, data: any) =>
    apiFetch("/vendor/products/" + id, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  toggleProductAvailability: (id: string, online: boolean) =>
    apiFetch(`/vendor/products/${encodeURIComponent(id)}/availability`, {
      method: "POST",
      body: JSON.stringify({ online }),
    }),

  duplicateProduct: (id: string) =>
    apiFetch(`/vendor/products/${encodeURIComponent(id)}/duplicate`, {
      method: "POST",
    }),

  deleteProduct: (id: string) =>
    apiFetch("/vendor/products/" + id, {
      method: "DELETE",
    }),

  orders: () =>
    apiFetch<any[]>("/vendor/orders"),

  pendingOrders: () =>
    apiFetch<any[]>("/vendor/pending-orders"),

  acceptOrder: (id: string) =>
    apiFetch("/vendor/orders/" + id + "/accept", {
      method: "POST",
    }),

  rejectOrder: (id: string) =>
    apiFetch("/vendor/orders/" + id + "/reject", {
      method: "POST",
    }),
};

export const deliveryApi = {
  me: () =>
    apiFetch<any>("/delivery/me"),

  toggleOnline: (online: boolean) =>
    apiFetch("/delivery/online", {
      method: "POST",
      body: JSON.stringify({ online }),
    }),

  available: () =>
    apiFetch<any[]>("/delivery/available"),

  claim: (id: string) =>
    apiFetch(`/delivery/orders/${id}/claim`, {
      method: "POST",
    }),

  markDelivered: (id: string) =>
    apiFetch(`/delivery/orders/${id}/delivered`, {
      method: "POST",
    }),

  my: () =>
    apiFetch<any[]>("/delivery/my"),

  updateCustomerLocation: (orderId: string, latitude: number, longitude: number, accuracy?: number) =>
    apiFetch("/orders/" + encodeURIComponent(orderId) + "/customer-location", {
      method: "POST",
      body: JSON.stringify({ latitude, longitude, accuracy }),
    }),

  updateDeliveryLocation: (orderId: string, latitude: number, longitude: number, accuracy?: number) =>
    apiFetch("/delivery/orders/" + encodeURIComponent(orderId) + "/location", {
      method: "POST",
      body: JSON.stringify({ latitude, longitude, accuracy }),
    }),

  stats: () =>
    apiFetch<any>("/delivery/stats"),
};