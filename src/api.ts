import axios from "axios";
import type { Calendar } from "./lib/bs";
import type { UsedTitle } from "./lib/titles";

// Same-origin by default: next.config.ts forwards /api to the Go server, so the sign-in cookie is
// first-party on any host. Set NEXT_PUBLIC_API_URL only to call an API directly.
const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "/api";

axios.defaults.withCredentials = true;

// Working inside someone else's shared budget: every request names it, and the API checks membership.
const WORKSPACE_KEY = "workspace-id";
export const getActiveWorkspace = (): string =>
  typeof window === "undefined" ? "" : (localStorage.getItem(WORKSPACE_KEY) ?? "");
export const setActiveWorkspace = (id: string): void => {
  if (typeof window === "undefined") return;
  if (id) localStorage.setItem(WORKSPACE_KEY, id);
  else localStorage.removeItem(WORKSPACE_KEY);
};
axios.interceptors.request.use((config) => {
  const ws = getActiveWorkspace();
  if (ws && !String(config.url ?? "").includes("/auth/")) config.headers.set("X-Workspace", ws);
  return config;
});

const LAST_USER_KEY = "last-user-id";

export interface Me {
  user_id: string;
  email?: string;
  name?: string;
  /** Google profile picture URL; may be empty. */
  picture?: string;
}

export const getMe = async (): Promise<Me> => {
  try {
    const response = await axios.get(`${API_BASE}/me`);
    if (typeof window !== "undefined" && response.data?.user_id) {
      localStorage.setItem(LAST_USER_KEY, response.data.user_id);
    }
    return response.data;
  } catch (err) {
    // Offline: keep the app open for the last signed-in user instead of showing the login form.
    if (axios.isAxiosError(err) && !err.response && typeof window !== "undefined") {
      const cached = localStorage.getItem(LAST_USER_KEY);
      if (cached) return { user_id: cached };
    }
    throw err;
  }
};

export const logoutUser = async (): Promise<void> => {
  if (typeof window !== "undefined") localStorage.removeItem(LAST_USER_KEY);
  await axios.post(`${API_BASE}/logout`);
};

/** Empty when the server has no Google client ID yet. */
export const getGoogleClientId = async (): Promise<string> => {
  const response = await axios.get(`${API_BASE}/auth/config`);
  return response.data.google_client_id ?? "";
};

/** Trades the ID token from Google's button for a session cookie; creates the account the first time. */
export const loginWithGoogle = async (credential: string): Promise<Me> => {
  const response = await axios.post(`${API_BASE}/auth/google`, { credential });
  return response.data;
};

export type EntryKind = "expense" | "income" | "transfer" | "lent" | "borrowed";

/** What the add and edit form sends. A transfer amount is in the sending account's currency. */
export interface EntryInput {
  kind: EntryKind;
  category: string;
  /** Defaults to the category when empty. For a loan, the other person. */
  name: string;
  /** NPR. Negative: money back, a loan given back, or money taken out of savings. */
  amount: number;
  /** YYYY-MM-DD; picks the month it counts in. */
  date: string;
  /** HH:MM on that day, or empty. */
  time?: string;
  account: string;
  to_account: string;
  bucket: string;
  note: string;
  /** The goal that paid for this, or that income or borrowed money went into. */
  goal?: string;
}

export interface Transaction {
  id: string;
  kind: EntryKind;
  amount: number;
  description: string;
  date: string;
  /** HH:MM; left out when not known. */
  time?: string;
  category_name: string;
  bucket: string;
  account: string;
  to_account: string;
  note: string;
  goal?: string;
  /** Counted in its month. Bank statement rows are only listed. */
  linked: boolean;
  /** The part of a loan that has not come back; 0 for everything else. Missing from an older API. */
  still_open?: number;
  /** Income minus spending of that whole day; savings are neither. */
  day_total?: number;
}

export interface TransactionSummary {
  spent: number;
  /** Moved to savings and goals; never part of `spent`. */
  saved?: number;
  income: number;
  /** Every category that has transactions, for the filter menu. */
  categories: string[];
}

export interface TransactionFilters {
  category?: string;
  account?: string;
  /** Everything that went into or out of this goal. */
  goal?: string;
  /** "saving" lists only money moved to savings; "expense" leaves it out. "loan" is lent and borrowed. */
  kind?: EntryKind | "saving" | "loan";
  from?: string;
  to?: string;
}

export const getTransactions = async (
  params: PageParams & TransactionFilters = {},
): Promise<PaginatedResponse<Transaction, TransactionSummary>> => {
  const response = await axios.get(`${API_BASE}/transactions`, { params });
  return response.data;
};

/** What is still open with one person. */
export interface Loan {
  kind: "lent" | "borrowed";
  person: string;
  amount: number;
  /** YYYY-MM-DD */
  since: string;
}

/** Titles used before with what they were filed under last, most used first. */
export const getTitles = async (): Promise<UsedTitle[]> => (await axios.get(`${API_BASE}/transactions/titles`)).data;

export const getLoans = async (): Promise<Loan[]> => (await axios.get(`${API_BASE}/loans`)).data;

/** Saves entries all together or not at all; month totals, accounts and goals follow. */
export const createEntries = async (entries: EntryInput[]): Promise<{ ids: string[] }> => {
  const response = await axios.post(`${API_BASE}/entries`, { entries });
  return response.data;
};

export const updateEntry = async (id: string, entry: EntryInput): Promise<void> => {
  await axios.put(`${API_BASE}/entries/${id}`, entry);
};

/** How a category is drawn, and which bucket its entries normally go in (empty for income). */
export interface CategoryLook {
  id: string;
  name: string;
  icon: string;
  color: string;
  bucket: string;
  /** Entries in the last 90 days. */
  uses: number;
}

export type CategoryStyle = Pick<CategoryLook, "icon" | "color" | "bucket">;

export interface CategoryTotal {
  category: string;
  total: number;
}

/** Spending per category (largest 20), for charts. */
export const getTransactionTotals = async (): Promise<CategoryTotal[]> => {
  const response = await axios.get(`${API_BASE}/transactions/totals`);
  return response.data;
};

export interface ImportMapping {
  /** Column index, -1 when the file has no date column. */
  date_col: number;
  desc_col: number;
  amount_col: number;
  has_header: boolean;
}

export interface ImportPreview {
  headers: string[];
  rows: string[][];
  delimiter: string;
  mapping: ImportMapping;
  total_rows: number;
}

export interface ImportResult {
  processed_count: number;
  imported_count: number;
  duplicate_count: number;
  invalid_count: number;
}

export const previewStatement = async (file: File): Promise<ImportPreview> => {
  const formData = new FormData();
  formData.append("file", file);
  const response = await axios.post(`${API_BASE}/transactions/preview`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
};

export const uploadStatement = async (
  file: File,
  mapping?: ImportMapping,
): Promise<ImportResult> => {
  const formData = new FormData();
  formData.append("file", file);
  if (mapping) {
    formData.append("date_col", String(mapping.date_col));
    formData.append("desc_col", String(mapping.desc_col));
    formData.append("amount_col", String(mapping.amount_col));
    formData.append("has_header", String(mapping.has_header));
  }
  const response = await axios.post(`${API_BASE}/transactions/bulk`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
};

export const deleteTransaction = async (id: string) => {
  const response = await axios.delete(`${API_BASE}/transactions/${id}`);
  return response.data;
};

export interface CategoryPrediction {
  category: string;
  bucket: string;
  predicted_amount: number;
  average_amount: number;
  last_month_amount: number;
  trend: "up" | "down" | "stable";
  /** About 80% range from how far earlier forecasts missed. */
  low?: number;
  high?: number;
  confidence?: "high" | "medium" | "low";
  /** Forecaster that backtested best for this category. */
  method?: string;
  /** Set when this month of the year stood out the same way in both of the last two years; 0 otherwise. */
  seasonal_factor?: number;
  /** The amount comes from a recurring rule. */
  known_bill?: boolean;
  /** Part of predicted_amount that comes from planned one-time costs. */
  planned?: number;
  /** Months of history behind it. */
  months?: number;
}

export interface BucketSummary {
  bucket: string;
  predicted_amount: number;
  recommended_pct: number;
  predicted_pct: number;
}

export interface BudgetPrediction {
  next_month: string;
  predicted_total_expense: number;
  average_monthly_expense: number;
  average_monthly_income: number;
  recommended_budget: number;
  projected_savings: number;
  bucket_breakdown: BucketSummary[];
  category_predictions: CategoryPrediction[];
  months_analyzed: number;
  /** Future You deposits; not part of predicted_total_expense. */
  predicted_savings?: number;
  predicted_income?: number;
  low_income?: number;
  high_income?: number;
  income_confidence?: "high" | "medium" | "low";
  income_method?: string;
  /** The same pay every month, so it can be stated plainly. */
  income_steady?: boolean;
  low_total_expense?: number;
  high_total_expense?: number;
  /** How close past total forecasts landed; null until about 4 months exist. */
  accuracy_pct?: number | null;
  /** How much expected spending exceeds expected income; 0 when it does not. */
  shortfall?: number;
  /** Finished months, oldest first, with what would have been forecast for each. */
  history?: ForecastPoint[];
  /** "Dashain", "Tihar", both, or "" when next month has no festival. */
  festival?: string;
  /** What the festival adds, learned from past seasons; 0 while there are none to go by. */
  festival_extra?: number;
  /** What past festivals would have added to the average of a usual month. */
  festival_left_out?: number;
  /** Part of predicted_total_expense that comes from planned one-time costs. */
  planned_total?: number;
}

export interface ForecastPoint {
  month: string;
  spent: number;
  saved: number;
  income: number;
  /** null when there was too little history to forecast that month. */
  predicted: number | null;
}

export interface CategoryOutlook {
  category: string;
  bucket: string;
  spent: number;
  usual: number;
  projected: number;
}

/** How the current month is likely to end. */
export interface Outlook {
  month: string;
  days: number;
  days_elapsed: number;
  days_left: number;
  spent: number;
  saved: number;
  income: number;
  /** Usual income not entered yet this month; not counted in safe_to_spend. */
  income_to_come: number;
  budget: number;
  projected: number;
  low: number;
  high: number;
  projected_left: number;
  safe_to_spend: number;
  safe_per_day: number;
  /** Still to be set aside for savings this month. */
  kept_back: number;
  status: "good" | "tight" | "over" | "unknown";
  /** What status compares with: the budget or, without one, the money the month will have. */
  limit: number;
  categories: CategoryOutlook[];
  /** One-time costs planned for this month and not paid yet. */
  planned?: number;
  festival?: string;
}

/** Part of a goal's money, in NPR. An empty account means it was never written down. */
export interface GoalMoney {
  account: string;
  amount: number;
}

export interface SavingsPlanItem {
  name: string;
  target_amount: number;
  collected_total: number;
  type: string;
  remarks: string;
  /** YYYY-MM-DD or empty. */
  target_date?: string;
  /** Average monthly deposit over the last finished months. */
  monthly_pace?: number;
  pace_months?: number;
  /** The accounts that hold the money now. */
  places?: GoalMoney[];
  /** The accounts (or income) the money came from. */
  sources?: GoalMoney[];
}

export interface CategoryExpense {
  category: string;
  bucket: string;
  amount: number;
}

export interface AccountBalance {
  account: string;
  amount: number;
  /** ISO code the balance is held in; missing or empty means NPR. */
  currency?: string;
  /** Kept apart from money to spend, by the person's choice. */
  savings?: boolean;
  /** Goal money the account holds on top of `amount`, in its currency. Running month only; see `heldIn`. */
  in_goals?: number;
}

export interface IncomeItem {
  source: string;
  amount: number;
}

/** Readable message from a failed API call. */
export function errorMessage(error: unknown, fallback = "Something went wrong."): string {
  if (axios.isAxiosError(error)) {
    const apiMessage = (error.response?.data as { error?: string } | undefined)?.error;
    if (apiMessage) return apiMessage;
    if (!error.response) return "Cannot reach the server. Check that the API is running.";
  }
  return fallback;
}

export interface BudgetMonth {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  starting_balance: number;
  total_net_income: number;
  budget: number;
  goal_fundamentals_pct: number;
  goal_fun_pct: number;
  goal_future_pct: number;
  incomes: IncomeItem[];
  expenses: CategoryExpense[];
  accounts: AccountBalance[];
  /** Length of this month (28-32 days). */
  days: number;
  /** Days remaining including today; 0 once the month is over. */
  days_left: number;
  /** Today falls inside this month. */
  is_current: boolean;
  /** starting_balance + income - expenses; carried into the next month. */
  closing_balance: number;
  /** NPR in savings accounts at the start and now; part of the two balances above. Use `lib/money.ts`. */
  set_aside_start?: number;
  set_aside?: number;
  /** Lent out minus given back and borrowed. Neither spending nor income. */
  lent?: number;
}

export interface BudgetWorkspaceResponse {
  /** Every category with its icon and color, most used first. */
  looks?: CategoryLook[];
  /** The months this budget runs by. Missing on an older API, which only knows Nepali ones. */
  calendar?: Calendar;
  /** NPR per one unit of each currency (NPR itself is 1). */
  rates?: Record<string, number>;
  months: BudgetMonth[];
  plan: SavingsPlanItem[];
  prediction: BudgetPrediction;
  outlook?: Outlook | null;
  /** One-time costs still to be paid, soonest first. */
  planned?: PlannedCost[];
}

export interface PlannedCost {
  id: string;
  name: string;
  category: string;
  bucket: string;
  amount: number;
  /** e.g. "Magh 2083" */
  month: string;
  month_start: string;
  /** Its month is over and it was not paid; it is no longer counted. */
  overdue: boolean;
}

export const createPlannedCost = async (data: {
  name: string;
  category: string;
  bucket: string;
  amount: number;
  /** What `bs_year` and `bs_month` are counted in. The API refuses the one this budget does not use. */
  calendar: Calendar;
  bs_year: number;
  bs_month: number;
}): Promise<void> => {
  await axios.post(`${API_BASE}/budget/planned`, data);
};

export const deletePlannedCost = async (id: string): Promise<void> => {
  await axios.delete(`${API_BASE}/budget/planned/${id}`);
};

/** Records the cost as an entry and takes it off the plan. Deleting that entry brings the plan back. */
export const payPlannedCost = async (id: string, data: { amount: number; date: string; account: string }): Promise<void> => {
  await axios.post(`${API_BASE}/budget/planned/${id}/paid`, data);
};

/** The month that contains today (falls back to the newest month). */
export function pickCurrentMonth(months: BudgetMonth[]): BudgetMonth | undefined {
  return months.find((m) => m.is_current) ?? months[0];
}

export const getBudgetWorkspace = async (): Promise<BudgetWorkspaceResponse> => {
  const response = await axios.get(`${API_BASE}/budget/months`);
  return response.data;
};

/** Every list endpoint answers with this envelope. Pages hold at most 20 items. */
export interface PaginatedResponse<T, S = unknown> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  has_more: boolean;
  /** Whole-list figures (totals, counts) that one page cannot show. */
  summary?: S;
}

export interface PageParams {
  page?: number;
  limit?: number;
  search?: string;
}

export const PAGE_SIZE = 20;

/**
 * Reads every page of a list. Use for calculations that need the whole list
 * (alerts, payoff plans); lists on screen should load one page at a time instead.
 */
export async function fetchAllPages<T, S>(
  fetchPage: (params: PageParams) => Promise<PaginatedResponse<T, S>>,
): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; page <= 100; page++) {
    const res = await fetchPage({ page, limit: PAGE_SIZE });
    out.push(...res.items);
    if (!res.has_more) break;
  }
  return out;
}

export const getBudgetHistory = async (params: {
  page?: number;
  limit?: number;
  search?: string;
  bucket?: string;
}): Promise<PaginatedResponse<BudgetMonth>> => {
  const response = await axios.get(`${API_BASE}/budget/history`, { params });
  return response.data;
};

export interface WorkbookBucketCategory {
  category: string;
  bucket: string;
  total: number;
}

export const getWorkbookBucketCategories = async (params: {
  page?: number;
  limit?: number;
  search?: string;
}): Promise<PaginatedResponse<WorkbookBucketCategory>> => {
  const response = await axios.get(`${API_BASE}/budget/bucket-categories`, {
    params,
  });
  return response.data;
};

export const getMonthExpenses = async (
  monthId: string,
  params: {
    page?: number;
    limit?: number;
    search?: string;
  },
): Promise<PaginatedResponse<CategoryExpense>> => {
  const response = await axios.get(
    `${API_BASE}/budget/months/${monthId}/expenses`,
    { params },
  );
  return response.data;
};

export interface CalendarMonth {
  bs_year: number;
  /** 1 to 12 in the budget's calendar: Baisakh to Chaitra, or January to December */
  bs_month: number;
  name: string;
  start_date: string;
  end_date: string;
  days: number;
  exists: boolean;
  is_current: boolean;
}

export const getBudgetCalendar = async (): Promise<CalendarMonth[]> => {
  const response = await axios.get(`${API_BASE}/budget/calendar`);
  return response.data.months;
};

/** Changes the months of the whole budget, for everyone in it. Owner only; the API works all months out again. */
export const setBudgetCalendar = async (calendar: Calendar): Promise<void> => {
  await axios.put(`${API_BASE}/budget/calendar`, { calendar });
};

/** Adds a month. Without arguments, creates the month after the latest one. */
export const createBudgetMonth = async (data?: {
  calendar?: Calendar;
  bs_year?: number;
  bs_month?: number;
  starting_balance?: number;
  budget?: number;
}): Promise<{ id: string; name: string; start_date: string; end_date: string }> => {
  const response = await axios.post(`${API_BASE}/budget/months`, data ?? {});
  return response.data;
};

/** Resets a month's starting balance to the previous month's closing balance. */
export const syncCarryOver = async (
  id: string,
): Promise<{ starting_balance: number }> => {
  const response = await axios.post(`${API_BASE}/budget/months/${id}/carry-over`);
  return response.data;
};

export const updateBudgetMonth = async (
  id: string,
  data: {
    starting_balance: number;
    total_net_income: number;
    budget: number;
    goal_fundamentals_pct: number;
    goal_fun_pct: number;
    goal_future_pct: number;
    incomes: IncomeItem[];
    expenses: CategoryExpense[];
    accounts: AccountBalance[];
  },
) => {
  const response = await axios.put(`${API_BASE}/budget/months/${id}`, data);
  return response.data;
};

export const importWorkbookToDB = async (file: File) => {
  const formData = new FormData();
  formData.append("file", file);
  const response = await axios.post(`${API_BASE}/budget/import-xlsx`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
};

export interface SavingsSummary {
  total_saved: number;
  total_target: number;
  /** Savings counted up to each goal's target. Missing on an older API. */
  toward_target?: number;
}

export const getSavingsPlans = async (
  params: PageParams = {},
): Promise<PaginatedResponse<SavingsPlanItem, SavingsSummary>> => {
  const response = await axios.get(`${API_BASE}/budget/savings`, { params });
  return response.data;
};

export const upsertSavingsPlan = async (data: {
  name: string;
  type: string;
  target_amount: number;
  collected_total: number;
  remarks?: string;
  target_date?: string;
}) => {
  const response = await axios.post(`${API_BASE}/budget/savings`, data);
  return response.data;
};

/** Chooses whether an account is money to spend or savings. Moves no money. */
export const setAccountSavings = async (account: string, savings: boolean): Promise<void> => {
  await axios.put(`${API_BASE}/budget/accounts/savings`, { account, savings });
};

export const deleteSavingsPlan = async (name: string) => {
  const response = await axios.delete(`${API_BASE}/budget/savings`, {
    params: { name },
  });
  return response.data;
};

export interface CategoryItem extends CategoryStyle {
  id: string;
  name: string;
  is_default: boolean;
  transaction_count: number;
  total_amount: number;
}

export interface CategorySummary {
  total_tracked: number;
  default_count: number;
  custom_count: number;
}

export const getCategories = async (
  params: PageParams = {},
): Promise<PaginatedResponse<CategoryItem, CategorySummary>> => {
  const response = await axios.get(`${API_BASE}/categories`, { params });
  return response.data;
};

export const createCategory = async (name: string, style?: CategoryStyle): Promise<CategoryItem> => {
  const response = await axios.post(`${API_BASE}/categories`, { name, ...style });
  return response.data;
};

export const updateCategory = async (id: string, style: CategoryStyle): Promise<void> => {
  await axios.put(`${API_BASE}/categories/${id}`, style);
};

export const deleteCategory = async (id: string): Promise<void> => {
  await axios.delete(`${API_BASE}/categories/${id}`);
};

export type RecurringFrequency = "weekly" | "monthly" | "quarterly" | "yearly" | "custom";
export type RepeatUnit = "day" | "week" | "month" | "year";

export interface RecurringItem {
  id: string;
  kind: "expense" | "income";
  name: string;
  /** Expenses only. */
  bucket: string;
  amount: number;
  frequency: RecurringFrequency;
  /** Weekday 0 (Sun) - 6 for weekly, otherwise the day of the month, in the budget's calendar. */
  due_day: number;
  /** Month 1-12 for quarterly/yearly. */
  due_month: number;
  /** Only when custom: every 2 "week", counted from `starts_on` (YYYY-MM-DD). Missing from an older API. */
  every?: number;
  unit?: RepeatUnit | "";
  starts_on?: string;
  /** Amount normalised to one month. */
  monthly_cost: number;
  /** Next due date, YYYY-MM-DD. */
  next_due: string;
}

export interface RecurringSummary {
  monthly_expense: number;
  yearly_expense: number;
  monthly_income: number;
}

/** Soonest due first. */
export const getRecurringItems = async (
  params: PageParams = {},
): Promise<PaginatedResponse<RecurringItem, RecurringSummary>> => {
  const response = await axios.get(`${API_BASE}/budget/recurring`, { params });
  return response.data;
};

/** Saves a rule; the server also applies it once to the current month. */
export const createRecurringItem = async (data: {
  kind: "expense" | "income";
  name: string;
  bucket?: string;
  amount: number;
  frequency?: RecurringFrequency;
  /** What `due_day` and `due_month` are counted in. */
  calendar: Calendar;
  due_day?: number;
  due_month?: number;
  every?: number;
  unit?: RepeatUnit;
  starts_on?: string;
}): Promise<RecurringItem> => {
  const response = await axios.post(`${API_BASE}/budget/recurring`, data);
  return response.data;
};

export const deleteRecurringItem = async (id: string): Promise<void> => {
  await axios.delete(`${API_BASE}/budget/recurring/${id}`);
};

export interface Allowance {
  category: string;
  amount: number;
  rollover: boolean;
  carry_in: number;
  spent: number;
  available: number;
  remaining: number;
}

export interface AllowanceSummary {
  over_count: number;
  near_count: number;
}

export const getAllowances = async (
  params: PageParams = {},
): Promise<PaginatedResponse<Allowance, AllowanceSummary>> => {
  const response = await axios.get(`${API_BASE}/budget/allowances`, { params });
  return response.data;
};

/** Every limit, for alerts. */
export const getAllAllowances = (): Promise<Allowance[]> => fetchAllPages(getAllowances);

export const setAllowance = async (data: {
  category: string;
  amount: number;
  rollover: boolean;
}): Promise<void> => {
  await axios.put(`${API_BASE}/budget/allowances`, data);
};

export const deleteAllowance = async (category: string): Promise<void> => {
  await axios.delete(`${API_BASE}/budget/allowances`, { params: { category } });
};

export interface Anomaly {
  category: string;
  bucket: string;
  current: number;
  average: number;
  pct_over: number;
}

export interface Insights {
  month: string;
  anomalies: Anomaly[];
  pace: { projected: number; average: number; pct_over: number } | null;
  history_months: number;
}

export const getInsights = async (): Promise<Insights> => {
  const response = await axios.get(`${API_BASE}/budget/insights`);
  return response.data;
};

/** Downloads a full backup (json) or a flat ledger (csv) through the browser. */
export const downloadExport = async (format: "json" | "csv"): Promise<void> => {
  const response = await axios.get(`${API_BASE}/export`, {
    params: { format },
    responseType: "blob",
  });
  const url = URL.createObjectURL(response.data as Blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `budget-${format === "json" ? "backup" : "ledger"}-${new Date().toISOString().slice(0, 10)}.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

export interface Debt {
  id: string;
  name: string;
  balance: number;
  /** Annual interest rate in percent. */
  apr: number;
  min_payment: number;
}

export interface DebtSummary {
  total_balance: number;
  total_min_payment: number;
}

export const getDebts = async (
  params: PageParams = {},
): Promise<PaginatedResponse<Debt, DebtSummary>> => {
  const response = await axios.get(`${API_BASE}/budget/debts`, { params });
  return response.data;
};

/** Every debt, for the payoff plan. */
export const getAllDebts = (): Promise<Debt[]> => fetchAllPages(getDebts);

/** Creates a debt, or updates the one with the same name. */
export const saveDebt = async (data: Omit<Debt, "id">): Promise<Debt> => {
  const response = await axios.post(`${API_BASE}/budget/debts`, data);
  return response.data;
};

export const deleteDebt = async (id: string): Promise<void> => {
  await axios.delete(`${API_BASE}/budget/debts/${id}`);
};

export interface NetWorthPoint {
  month: string;
  start_date: string;
  assets: number;
  liabilities: number;
  /** What the savings goals held at the start of this month. */
  savings?: number;
  /** Owed to you minus what you owe people; part of net_worth. */
  loans?: number;
  /** Income on the month sheet that no account balance reflects yet (newest point only). */
  unassigned?: number;
  net_worth: number;
  /** An account in a currency with no known rate was left out of assets. */
  unconverted?: boolean;
}

export const getNetWorth = async (): Promise<NetWorthPoint[]> => {
  const response = await axios.get(`${API_BASE}/budget/networth`);
  return response.data;
};

export interface TagSummary {
  tag: string;
  total: number;
  count: number;
  first: string;
  last: string;
}

export interface TagEntry {
  id: string;
  tag: string;
  amount: number;
  category: string;
  note: string;
  date: string;
}

export const addTagEntry = async (data: {
  tag: string;
  amount: number;
  category?: string;
  note?: string;
  date?: string;
}): Promise<TagEntry> => {
  const response = await axios.post(`${API_BASE}/budget/tags`, data);
  return response.data;
};

export const getTags = async (
  params: PageParams = {},
): Promise<PaginatedResponse<TagSummary, { total_amount: number }>> => {
  const response = await axios.get(`${API_BASE}/budget/tags`, { params });
  return response.data;
};

export const getTagEntries = async (
  tag: string,
  params: PageParams = {},
): Promise<PaginatedResponse<TagEntry>> => {
  const response = await axios.get(`${API_BASE}/budget/tags/${encodeURIComponent(tag)}`, { params });
  return response.data;
};

export const deleteTagEntry = async (id: string): Promise<void> => {
  await axios.delete(`${API_BASE}/budget/tags/entries/${id}`);
};

export interface CashEvent {
  date: string;
  name: string;
  kind: "expense" | "income";
  amount: number;
  balance_after: number;
}

export interface CashFlow {
  /** Events in the whole window; `events` holds one page of them. */
  total: number;
  page: number;
  limit: number;
  has_more: boolean;
  from: string;
  to: string;
  opening_balance: number;
  events: CashEvent[];
  lowest_balance: number;
  lowest_date: string;
  shortfall: boolean;
}

export const getCashFlow = async (params: PageParams = {}): Promise<CashFlow> => {
  const response = await axios.get(`${API_BASE}/budget/cashflow`, { params });
  return response.data;
};

export interface RestoreResult {
  months: number;
  transactions: number;
  savings: number;
  recurring: number;
  allowances: number;
  tags: number;
  debts: number;
  planned?: number;
  skipped: number;
}

/** merge adds what is missing; replace clears this account's data first. */
export const restoreBackup = async (
  file: File,
  mode: "merge" | "replace",
): Promise<RestoreResult> => {
  const formData = new FormData();
  formData.append("file", file);
  const response = await axios.post(`${API_BASE}/import/backup`, formData, {
    params: { mode },
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
};

export interface RateTable {
  rates: Record<string, number>;
  source: string;
  rate_date: string;
  updated_at: string;
  /** The last refresh failed, so these rates may be old. */
  stale: boolean;
}

export const getRates = async (refresh = false): Promise<RateTable> => {
  const response = await axios.get(`${API_BASE}/budget/rates`, {
    params: refresh ? { refresh: 1 } : undefined,
  });
  return response.data;
};

export interface MoveGoalResult {
  goal: string;
  account: string;
  goal_collected: number;
  account_amount: number;
  account_currency: string;
}

/** Moves NPR between an account and a savings goal in the current month; net worth is unchanged. */
export const moveGoalMoney = async (data: {
  goal: string;
  account: string;
  amount: number;
  direction: "to_goal" | "to_account";
  /** The account that holds the goal's money, or held it when it comes back. */
  keep_in: string;
}): Promise<MoveGoalResult> => {
  const response = await axios.post(`${API_BASE}/budget/savings/move`, data);
  return response.data;
};

export interface BackupFile {
  name: string;
  size: number;
  created: string;
}

export interface BackupSettings {
  enabled: boolean;
  /** ISO time of the last automatic or manual backup; empty when there has been none. */
  last_backup_at: string;
  files: BackupFile[];
}

export const getBackupSettings = async (): Promise<BackupSettings> => {
  const response = await axios.get(`${API_BASE}/settings/backup`);
  return response.data;
};

export const setBackupEnabled = async (enabled: boolean): Promise<BackupSettings> => {
  const response = await axios.put(`${API_BASE}/settings/backup`, { enabled });
  return response.data;
};

export const runBackupNow = async (): Promise<BackupSettings> => {
  const response = await axios.post(`${API_BASE}/settings/backup/run`);
  return response.data;
};

export const downloadBackupFile = async (name: string): Promise<void> => {
  const response = await axios.get(`${API_BASE}/settings/backup/files/${encodeURIComponent(name)}`, {
    responseType: "blob",
  });
  const url = URL.createObjectURL(response.data as Blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

export interface HouseholdPerson {
  user_id: string;
  email: string;
}
export interface Household {
  active: string;
  you: HouseholdPerson;
  owner: HouseholdPerson;
  is_owner: boolean;
  members: HouseholdPerson[];
  workspaces: HouseholdPerson[];
}
export interface HouseholdActivity {
  people: {
    user_id: string;
    email: string;
    spent: number;
    saved: number;
    lines: { category: string; bucket: string; amount: number }[];
  }[];
}

export const getHousehold = async (): Promise<Household> =>
  (await axios.get(`${API_BASE}/household`)).data;
export const addHouseholdMember = async (email: string): Promise<void> => {
  await axios.post(`${API_BASE}/household/members`, { email });
};
export const removeHouseholdMember = async (userId: string): Promise<void> => {
  await axios.delete(`${API_BASE}/household/members/${userId}`);
};
export const getHouseholdActivity = async (): Promise<HouseholdActivity> =>
  (await axios.get(`${API_BASE}/household/activity`)).data;

export interface CashewPreview {
  first_date: string;
  last_date: string;
  transactions: number;
  months: { name: string; income: number; spent: number; saved: number; in_app: boolean }[];
  categories: { name: string; bucket: string; icon: string; color: string; known: boolean; total: number; monthly: number }[];
  /** savings: the choice made before or a suggestion. */
  accounts: { name: string; amount: number; currency: string; savings?: boolean; in_goals?: number }[];
  goals: { name: string; target: number; saved: number; in_app: boolean }[];
  recurring: { name: string; kind: "expense" | "income"; amount: number; frequency: string }[];
  limits: number;
  budget: number;
  transfers: number;
  unpaid: number;
  loans: number;
  lent_out: number;
  borrowed: number;
  /** Currencies with no known rate; their amounts are left out. */
  no_rate: string[] | null;
}

export interface CashewOptions {
  /** For months that are in both places. */
  existing: "keep" | "replace";
  buckets: Record<string, string>;
  transactions: boolean;
  goals: boolean;
  recurring: boolean;
  limits: boolean;
  /** Accounts kept apart from money to spend. */
  savings_accounts: string[];
}

export interface CashewResult {
  months_added: number;
  months_replaced: number;
  months_kept: number;
  transactions: number;
  goals: number;
  recurring: number;
  limits: number;
}

/** Reads a Cashew backup without saving anything. */
export const previewCashew = async (file: File): Promise<CashewPreview> => {
  const formData = new FormData();
  formData.append("file", file);
  const response = await axios.post(`${API_BASE}/import/cashew/preview`, formData);
  return response.data;
};

export const importCashew = async (file: File, options: CashewOptions): Promise<CashewResult> => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("options", JSON.stringify(options));
  const response = await axios.post(`${API_BASE}/import/cashew`, formData);
  return response.data;
};

// ---- notifications (off unless the server has its FIREBASE_* settings) ----

export interface PushConfig {
  /** False hides everything about notifications. */
  enabled: boolean;
  config: { api_key: string; project_id: string; messaging_sender_id: string; app_id: string; vapid_key: string };
}

export type NotificationKind = "bills" | "budget" | "idle" | "summary";

export interface AppNotification {
  id: string;
  category: NotificationKind;
  title: string;
  body: string;
  url: string;
  read_at: string | null;
  created_at: string;
}

export const getPushConfig = async (): Promise<PushConfig> => (await axios.get(`${API_BASE}/notifications/push/config`)).data;

export const subscribePush = async (token: string, deviceType: string): Promise<void> => {
  await axios.post(`${API_BASE}/notifications/push/subscribe`, { token, device_type: deviceType });
};

export const unsubscribePush = async (token: string): Promise<void> => {
  await axios.post(`${API_BASE}/notifications/push/unsubscribe`, { token });
};

export const sendTestPush = async (): Promise<void> => {
  await axios.post(`${API_BASE}/notifications/push/test`);
};

export const getNotifications = async (params: PageParams): Promise<PaginatedResponse<AppNotification>> =>
  (await axios.get(`${API_BASE}/notifications`, { params })).data;

export const getUnreadCount = async (): Promise<number> => (await axios.get(`${API_BASE}/notifications/unread-count`)).data.count;

/** Marks one notification read, or all of them. */
export const markNotificationsRead = async (id?: string): Promise<void> => {
  await axios.post(`${API_BASE}/notifications/${id ? `${encodeURIComponent(id)}/read` : "read-all"}`);
};

export interface NotificationPref {
  category: NotificationKind;
  push_enabled: boolean;
}

export const getNotificationPrefs = async (): Promise<NotificationPref[]> =>
  (await axios.get(`${API_BASE}/notifications/preferences`)).data;

export const setNotificationPref = async (pref: NotificationPref): Promise<void> => {
  await axios.put(`${API_BASE}/notifications/preferences`, pref);
};
