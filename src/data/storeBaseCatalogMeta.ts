export interface BaseStoreProductMeta {
  id: string;
  skuRef: string;
  namePt: string;
  category: string;
  priceKz: number;
  defaultStockCount: number;
}

export const BASE_STORE_PRODUCTS_META: BaseStoreProductMeta[] = [];
