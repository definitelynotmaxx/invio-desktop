import { api } from './client'
import type { Product, CreateProductRequest, UpdateProductRequest } from './types'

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