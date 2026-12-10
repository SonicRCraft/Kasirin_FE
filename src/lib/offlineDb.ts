import type { CategoryItem, ProductItem, TransactionRecord } from '@/types/api'

const DB_NAME = 'kasirin_offline_v1'
const DB_VERSION = 1

export interface PendingOfflineTransaction {
  client_tx_id: string
  tenant_id: string
  payload: {
    client_tx_id: string
    transacted_at: string
    items: Array<{ product_id: string; qty: number; discount_amount: number }>
    discount_amount: number
    tax_amount: number
    payment_method: 'cash' | 'qris' | 'transfer'
    amount_paid: number
    notes: string | null
  }
  local_receipt: TransactionRecord
  sync_status: 'pending' | 'failed'
  error_message?: string
  created_at: string
}

interface CachedProductRecord extends ProductItem {
  tenant_id: string
}

interface CachedCategoryRecord extends CategoryItem {
  tenant_id: string
}

let dbPromise: Promise<IDBDatabase> | null = null

function openOfflineDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('products_cache')) {
        const store = db.createObjectStore('products_cache', { keyPath: 'id' })
        store.createIndex('by_tenant', 'tenant_id', { unique: false })
      }
      if (!db.objectStoreNames.contains('categories_cache')) {
        const store = db.createObjectStore('categories_cache', { keyPath: 'id' })
        store.createIndex('by_tenant', 'tenant_id', { unique: false })
      }
      if (!db.objectStoreNames.contains('pending_transactions')) {
        const store = db.createObjectStore('pending_transactions', { keyPath: 'client_tx_id' })
        store.createIndex('by_tenant', 'tenant_id', { unique: false })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
}

function requestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error)
  })
}

export async function saveCatalogCache(
  tenantId: string,
  products: ProductItem[],
  categories: CategoryItem[],
): Promise<void> {
  const db = await openOfflineDb()
  const tx = db.transaction(['products_cache', 'categories_cache'], 'readwrite')
  const prodStore = tx.objectStore('products_cache')
  const catStore = tx.objectStore('categories_cache')

  // Remove old entries for this tenant first
  const existingProds = await requestToPromise(
    prodStore.index('by_tenant').getAllKeys(tenantId),
  )
  for (const key of existingProds) {
    prodStore.delete(key)
  }
  const existingCats = await requestToPromise(
    catStore.index('by_tenant').getAllKeys(tenantId),
  )
  for (const key of existingCats) {
    catStore.delete(key)
  }

  for (const p of products) {
    const rec: CachedProductRecord = { ...p, tenant_id: tenantId }
    prodStore.put(rec)
  }
  for (const c of categories) {
    const rec: CachedCategoryRecord = { ...c, tenant_id: tenantId }
    catStore.put(rec)
  }

  await transactionDone(tx)
}

export async function loadCatalogCache(tenantId: string): Promise<{
  products: ProductItem[]
  categories: CategoryItem[]
}> {
  const db = await openOfflineDb()
  const tx = db.transaction(['products_cache', 'categories_cache'], 'readonly')
  const prodRecs = await requestToPromise<CachedProductRecord[]>(
    tx.objectStore('products_cache').index('by_tenant').getAll(tenantId),
  )
  const catRecs = await requestToPromise<CachedCategoryRecord[]>(
    tx.objectStore('categories_cache').index('by_tenant').getAll(tenantId),
  )
  return {
    products: prodRecs.map(({ tenant_id: _tid, ...p }) => p),
    categories: catRecs.map(({ tenant_id: _tid, ...c }) => c),
  }
}

export async function decrementCachedProductStock(
  items: Array<{ product_id: string; qty: number }>,
): Promise<void> {
  const db = await openOfflineDb()
  const tx = db.transaction(['products_cache'], 'readwrite')
  const store = tx.objectStore('products_cache')
  for (const item of items) {
    const existing = await requestToPromise<CachedProductRecord | undefined>(
      store.get(item.product_id),
    )
    if (existing) {
      existing.current_stock = Math.max(0, existing.current_stock - item.qty)
      store.put(existing)
    }
  }
  await transactionDone(tx)
}

export async function enqueueOfflineTransaction(
  entry: PendingOfflineTransaction,
): Promise<void> {
  const db = await openOfflineDb()
  const tx = db.transaction(['pending_transactions'], 'readwrite')
  tx.objectStore('pending_transactions').put(entry)
  await transactionDone(tx)
}

export async function listPendingTransactions(
  tenantId: string,
): Promise<PendingOfflineTransaction[]> {
  const db = await openOfflineDb()
  const tx = db.transaction(['pending_transactions'], 'readonly')
  const rows = await requestToPromise<PendingOfflineTransaction[]>(
    tx.objectStore('pending_transactions').index('by_tenant').getAll(tenantId),
  )
  return rows.sort((a, b) => a.created_at.localeCompare(b.created_at))
}

export async function updatePendingTransaction(
  entry: PendingOfflineTransaction,
): Promise<void> {
  const db = await openOfflineDb()
  const tx = db.transaction(['pending_transactions'], 'readwrite')
  tx.objectStore('pending_transactions').put(entry)
  await transactionDone(tx)
}

export async function removePendingTransaction(clientTxId: string): Promise<void> {
  const db = await openOfflineDb()
  const tx = db.transaction(['pending_transactions'], 'readwrite')
  tx.objectStore('pending_transactions').delete(clientTxId)
  await transactionDone(tx)
}
