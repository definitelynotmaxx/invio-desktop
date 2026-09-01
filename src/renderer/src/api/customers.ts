import { api } from './client'
import type { Customer, CreateCustomerRequest, UpdateCustomerRequest, Invoice } from './types'

export async function fetchCustomers(): Promise<Customer[]> {
  const res = await api.get<Customer[]>('/customers')
  return res.data
}

export async function fetchCustomer(id: string): Promise<Customer> {
  const res = await api.get<Customer>(`/customers/${id}`)
  return res.data
}

export async function createCustomer(payload: CreateCustomerRequest): Promise<Customer> {
  const res = await api.post<Customer>('/customers', payload)
  return res.data
}

export async function updateCustomer(payload: UpdateCustomerRequest): Promise<Customer> {
  const { id, ...data } = payload
  const res = await api.put<Customer>(`/customers/${id}`, data)
  return res.data
}

export async function deleteCustomer(id: string): Promise<void> {
  await api.delete(`/customers/${id}`)
}

/** Lädt Rechnungen und filtert clientseitig nach Kunde (Backend bietet keinen Filter). */
export async function fetchCustomerInvoices(customerId: string): Promise<Invoice[]> {
  const res = await api.get<Invoice[]>('/invoices')
  return res.data.filter((inv) => inv.customerId === customerId)
}