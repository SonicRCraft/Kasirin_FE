export interface UserSummary {
  id: string
  username: string
  email: string
  full_name: string
  phone: string | null
  address: string | null
  is_active: boolean
  role_code: string
  role_name: string
  last_login_at: string | null
}

export interface TenantSummary {
  id: string
  tenant_name: string
  slug: string
  business_type: string
  phone: string | null
  address: string | null
  logo_object_key: string | null
  logo_url: string | null
  receipt_footer: string | null
}

export interface PlanSummary {
  id: string
  code: string
  name: string
  monthly_price: number
  max_users: number
  features: Record<string, boolean>
}

export interface MeResponse {
  user: UserSummary
  tenant: TenantSummary
  permissions: string[]
  plan: PlanSummary
  subscription_status: string
  subscription_ends_at: string
}

export interface TokenPair {
  access_token: string
  refresh_token: string
  token_type: string
  expires_in: number
}

export interface CategoryItem {
  id: string
  category_name: string
  created_at: string
}

export interface ProductItem {
  id: string
  category_id: string | null
  category_name: string | null
  sku: string | null
  barcode: string | null
  product_name: string
  product_size: string | null
  unit: string
  cost_price: number
  selling_price: number
  current_stock: number
  img_object_key: string | null
  img_url: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface TransactionItemLine {
  id: string
  product_id: string
  product_name_snapshot: string
  unit_snapshot: string
  qty: number
  unit_price: number
  discount_amount: number
  line_total: number
}

export interface TransactionRecord {
  id: string
  invoice_number: string
  cashier_id: string
  cashier_name: string
  shift_id?: string | null
  subtotal: number
  discount_amount: number
  tax_amount: number
  total_amount: number
  amount_paid: number
  change_amount: number
  payment_method: string
  status: string
  receipt_object_key: string | null
  receipt_proxy_url: string | null
  notes: string | null
  transacted_at: string
  voided_at: string | null
  items: TransactionItemLine[]
}

export interface ReceiptUrlResponse {
  invoice_number: string
  receipt_object_key: string
  presigned_url: string
  proxy_url: string
  whatsapp_share_text: string
}

export interface SeatQuota {
  plan_code: string
  plan_name: string
  base_max_users: number
  addon_users: number
  effective_max_users: number
  active_users: number
  remaining_slots: number
}

export interface UserListItem extends UserSummary {
  created_at: string
}

export interface RoleOptionItem {
  id: string
  code: string
  role_name: string
  description: string | null
  is_system: boolean
}

export interface SubscriptionAddonItem {
  id: string
  addon_type: string
  quantity: number
  unit_price: number
  status: string
  starts_at: string
  expires_at: string
}

export interface SubscriptionInvoiceItem {
  id: string
  invoice_number: string
  invoice_type: string
  amount: number
  status: string
  payment_method: string | null
  proof_object_key: string | null
  proof_url: string | null
  paid_at: string | null
  created_at: string
}

export interface SubscriptionCurrentResponse {
  plan_code: string
  plan_name: string
  monthly_price: number
  status: string
  starts_at: string
  ends_at: string
  features: Record<string, boolean>
  quota: SeatQuota
  addons: SubscriptionAddonItem[]
  invoices: SubscriptionInvoiceItem[]
}

export interface DashboardRopAlertPoint {
  alert_id: string
  product_id: string
  product_name: string
  unit: string
  current_stock: number
  rop_level: number
  recommended_eoq: number
  alert_type: string
  status: string
}

export interface DashboardSummary {
  today_revenue: number
  today_transactions: number
  today_items_sold: number
  today_avg_basket: number
  month_revenue: number
  month_transactions: number
  gross_profit_month: number | null
  inventory_asset_value: number | null
  open_rop_alerts_count: number
  rop_alerts: DashboardRopAlertPoint[]
  total_products: number
  daily_trend: Array<{ date: string; revenue: number; transactions: number }>
  top_products: Array<{
    product_id: string
    product_name: string
    unit: string
    qty_sold: number
    revenue: number
  }>
  payment_breakdown: Array<{ payment_method: string; count: number; total: number }>
  low_stock_products: Array<{ id: string; product_name: string; unit: string; current_stock: number }>
}

// Phase 2: Inventory, EOQ & ROP, Suppliers, PO, Stock Movements, Audit Logs

export interface SupplierItem {
  id: string
  supplier_name: string
  contact_person: string | null
  phone: string | null
  address: string | null
  default_lead_time_days: number
  is_active: boolean
  created_at: string
}

export interface EoqRopProductRow {
  product_id: string
  product_name: string
  sku: string | null
  unit: string
  cost_price: number
  current_stock: number
  preferred_supplier_id: string | null
  preferred_supplier_name: string | null
  calc_mode: 'auto' | 'manual'
  ordering_cost: number
  holding_cost_rate: number
  manual_annual_demand: number | null
  manual_holding_cost: number | null
  lead_time_days: number
  safety_stock: number
  avg_daily_demand: number
  eoq_qty: number
  rop_level: number
  needs_reorder: boolean
  last_calculated_at: string | null
}

export interface StockMovementItem {
  id: string
  product_id: string
  product_name: string
  unit: string
  created_by_name: string | null
  movement_type: string
  qty_delta: number
  stock_before: number
  stock_after: number
  reference_type: string | null
  reference_id: string | null
  notes: string | null
  created_at: string
}

export interface StockAlertItem {
  id: string
  product_id: string
  product_name: string
  unit: string
  cost_price: number
  current_stock: number
  preferred_supplier_id: string | null
  preferred_supplier_name: string | null
  alert_type: string
  stock_at_trigger: number
  rop_at_trigger: number
  recommended_eoq: number
  status: string
  linked_po_id: string | null
  triggered_at: string
  resolved_at: string | null
}

export interface PurchaseOrderLine {
  id: string
  product_id: string
  product_name: string
  unit: string
  ordered_qty: number
  received_qty: number
  unit_cost: number
  line_total: number
}

export interface PurchaseOrderRecord {
  id: string
  po_number: string
  supplier_id: string
  supplier_name: string
  created_by_name: string
  status: 'draft' | 'ordered' | 'partial_received' | 'received' | 'cancelled'
  total_cost: number
  expected_date: string | null
  ordered_at: string | null
  received_at: string | null
  notes: string | null
  created_at: string
  items: PurchaseOrderLine[]
}

export interface AuditLogItem {
  id: string
  actor_id: string | null
  actor_name: string
  actor_role: string
  action: string
  module: string
  entity_type: string | null
  entity_id: string | null
  summary: string
  metadata_json: Record<string, unknown>
  ip_address: string | null
  created_at: string
}

// Priority 1: Cashier Shifts (Blind Close) & Kasbon (Piutang Pelanggan)

export interface CashierShiftItem {
  id: string
  cashier_id: string
  cashier_name: string
  status: 'open' | 'closed'
  opening_cash: number
  expected_cash: number | null
  closing_cash_actual: number | null
  cash_difference: number | null
  total_cash_sales: number
  total_non_cash_sales: number
  total_kasbon_sales: number
  total_kasbon_cash_collected: number
  transaction_count: number
  notes: string | null
  opened_at: string
  closed_at: string | null
}

export interface KasbonPaymentItem {
  id: string
  amount: number
  payment_method: string
  received_by: string
  received_by_name: string
  notes: string | null
  paid_at: string
}

export interface KasbonRecordItem {
  id: string
  transaction_id: string | null
  invoice_number: string | null
  customer_name: string
  customer_phone: string | null
  total_amount: number
  paid_amount: number
  remaining_amount: number
  status: 'unpaid' | 'partial' | 'paid' | 'voided'
  due_date: string | null
  notes: string | null
  created_by: string
  created_by_name: string
  created_at: string
  updated_at: string
  payments: KasbonPaymentItem[]
}

export interface KasbonSummaryResponse {
  total_unpaid_amount: number
  active_kasbon_count: number
  total_paid_amount: number
  items: KasbonRecordItem[]
}

export interface KasbonWhatsappReminder {
  whatsapp_url: string
  message_text: string
  phone_normalized: string | null
}
