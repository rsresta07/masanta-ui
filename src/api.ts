import axios from "axios";

const API_BASE = "http://localhost:8080";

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
}

export interface BudgetWorkspaceResponse {
  months: BudgetMonth[];
  plan: SavingsPlanItem[];
  prediction: BudgetPrediction;
}

export const getBudgetWorkspace = async (): Promise<BudgetWorkspaceResponse> => {
  const response = await axios.get(`${API_BASE}/budget/months`);
  return response.data;
};

export const createBudgetMonth = async (data: {
  name: string;
  start_year: number;
  start_month: number;
  starting_balance: number;
  total_net_income: number;
  budget: number;
  goal_fundamentals_pct?: number;
  goal_fun_pct?: number;
  goal_future_pct?: number;
}) => {
  const response = await axios.post(`${API_BASE}/budget/months`, data);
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
