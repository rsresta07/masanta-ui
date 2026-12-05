import axios from "axios";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

axios.defaults.withCredentials = true;

export const getMe = async (): Promise<{ user_id: string }> => {
  const response = await axios.get(`${API_BASE}/me`);
  return response.data;
};

export const logoutUser = async (): Promise<void> => {
  await axios.post(`${API_BASE}/logout`);
};

export const loginUser = async (credentials: {
  email: string;
  password: string;
}): Promise<{ token: string }> => {
  const response = await axios.post(`${API_BASE}/login`, credentials);
  return response.data;
};

export const registerUser = async (credentials: {
  email: string;
  password: string;
}): Promise<{ token: string }> => {
  const response = await axios.post(`${API_BASE}/register`, credentials);
  return response.data;
};

// Match the struct from your Go backend
export interface Transaction {
  id: string;
  amount: number;
  description: string;
  date: string;
  category_name: string;
}

export const getTransactions = async (): Promise<Transaction[]> => {
  const response = await axios.get(`${API_BASE}/transactions`);
  return response.data;
};

export const uploadStatement = async (file: File) => {
  const formData = new FormData();
  formData.append("file", file);
  const response = await axios.post(`${API_BASE}/transactions/bulk`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
};

export const addSingleTransaction = async (data: {
  description: string;
  amount: number;
  date: string;
}) => {
  const response = await axios.post(`${API_BASE}/transactions`, data);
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
}

export interface SavingsPlanItem {
  name: string;
  target_amount: number;
  collected_total: number;
  type: string;
  remarks: string;
}

export interface CategoryExpense {
  category: string;
  bucket: string;
  amount: number;
}

export interface AccountBalance {
  account: string;
  amount: number;
}

export interface MonthlySheet {
  month: string;
  starting_balance: number;
  total_net_income: number;
  budget: number;
  total_allocated: number;
  total_expense: number;
  remaining: number;
  expenses?: CategoryExpense[];
  accounts?: AccountBalance[];
}

export interface XlsxPredictionResponse {
  workbook: {
    months: MonthlySheet[];
    plan: SavingsPlanItem[];
  };
  prediction: BudgetPrediction;
  imported_count?: number;
}

export const getXlsxPrediction = async (): Promise<XlsxPredictionResponse> => {
  const response = await axios.get(`${API_BASE}/xlsx/predict`);
  return response.data;
};

export const importXlsxFile = async (
  file: File,
): Promise<XlsxPredictionResponse> => {
  const formData = new FormData();
  formData.append("file", file);
  const response = await axios.post(`${API_BASE}/xlsx/import`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
};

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
  /** Length of this Nepali month (29-32 days). */
  days: number;
  /** Days remaining including today; 0 once the month is over. */
  days_left: number;
  /** Today falls inside this month. */
  is_current: boolean;
  /** starting_balance + income - expenses; carried into the next month. */
  closing_balance: number;
}

export interface BudgetWorkspaceResponse {
  months: BudgetMonth[];
  plan: SavingsPlanItem[];
  prediction: BudgetPrediction;
}

/** The month that contains today (falls back to the newest month). */
export function pickCurrentMonth(months: BudgetMonth[]): BudgetMonth | undefined {
  return months.find((m) => m.is_current) ?? months[0];
}

export const getBudgetWorkspace = async (): Promise<BudgetWorkspaceResponse> => {
  const response = await axios.get(`${API_BASE}/budget/months`);
  return response.data;
};

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  has_more: boolean;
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
  /** 1 = Baisakh ... 12 = Chaitra */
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

/** Adds a Nepali month. Without arguments, creates the month after the latest one. */
export const createBudgetMonth = async (data?: {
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

export const upsertSavingsPlan = async (data: {
  name: string;
  type: string;
  target_amount: number;
  collected_total: number;
  remarks?: string;
}) => {
  const response = await axios.post(`${API_BASE}/budget/savings`, data);
  return response.data;
};

export const deleteSavingsPlan = async (name: string) => {
  const response = await axios.delete(`${API_BASE}/budget/savings`, {
    params: { name },
  });
  return response.data;
};

export interface CategoryItem {
  id: string;
  name: string;
  is_default: boolean;
  transaction_count: number;
  total_amount: number;
}

export const getCategories = async (): Promise<CategoryItem[]> => {
  const response = await axios.get(`${API_BASE}/categories`);
  return response.data;
};

export const createCategory = async (name: string): Promise<CategoryItem> => {
  const response = await axios.post(`${API_BASE}/categories`, { name });
  return response.data;
};

export const deleteCategory = async (id: string): Promise<void> => {
  await axios.delete(`${API_BASE}/categories/${id}`);
};
