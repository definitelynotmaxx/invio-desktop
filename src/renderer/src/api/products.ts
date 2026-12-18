import { api } from './client'
import type {
  CreateProductRequest,
  Product,
  ProductCategory,
  ProductOptionInput,
  ProductOptionUsage,
  ProductUnit,
  ProductUsage,
  UpdateProductRequest
} from './types'

export async function fetchProducts(includeInactive = false): Promise<Product[]> {
  const res = await api.get<Product[]>('/products', {
    params: includeInactive ? { includeInactive: 'true' } : undefined
  })
  return res.data
}

export async function fetchProduct(id: string): Promise<Product> {
  const res = await api.get<Product>(`/products/${id}`)
  return res.data
}

export async function createProduct(payload: CreateProductRequest): Promise<Product> {
  const res = await api.post<Product>('/products', payload)
  return res.data
}

export async function updateProduct(payload: UpdateProductRequest): Promise<Product> {
  const { id, ...data } = payload
  const res = await api.put<Product>(`/products/${id}`, data)
  return res.data
}

export async function deleteProduct(id: string): Promise<void> {
  await api.delete(`/products/${id}`)
}

export async function reactivateProduct(id: string): Promise<Product> {
  const res = await api.post<Product>(`/products/${id}/reactivate`)
  return res.data
}

export async function fetchProductUsage(id: string): Promise<ProductUsage> {
  const res = await api.get<ProductUsage>(`/products/${id}/usage`)
  return res.data
}

// Product categories

export async function fetchProductCategories(): Promise<ProductCategory[]> {
  const res = await api.get<ProductCategory[]>('/product-categories')
  return res.data
}

export async function createProductCategory(input: ProductOptionInput): Promise<ProductCategory> {
  const res = await api.post<ProductCategory>('/product-categories', input)
  return res.data
}

export async function updateProductCategory(
  id: string,
  input: Partial<ProductOptionInput>
): Promise<ProductCategory> {
  const res = await api.put<ProductCategory>(`/product-categories/${id}`, input)
  return res.data
}

export async function deleteProductCategory(id: string): Promise<void> {
  await api.delete(`/product-categories/${id}`)
}

export async function fetchProductCategoryUsage(id: string): Promise<ProductOptionUsage> {
  const res = await api.get<ProductOptionUsage>(`/product-categories/${id}/usage`)
  return res.data
}

// Product units

export async function fetchProductUnits(): Promise<ProductUnit[]> {
  const res = await api.get<ProductUnit[]>('/product-units')
  return res.data
}

export async function createProductUnit(input: ProductOptionInput): Promise<ProductUnit> {
  const res = await api.post<ProductUnit>('/product-units', input)
  return res.data
}

export async function updateProductUnit(
  id: string,
  input: Partial<ProductOptionInput>
): Promise<ProductUnit> {
  const res = await api.put<ProductUnit>(`/product-units/${id}`, input)
  return res.data
}

export async function deleteProductUnit(id: string): Promise<void> {
  await api.delete(`/product-units/${id}`)
}

export async function fetchProductUnitUsage(id: string): Promise<ProductOptionUsage> {
  const res = await api.get<ProductOptionUsage>(`/product-units/${id}/usage`)
  return res.data
}
