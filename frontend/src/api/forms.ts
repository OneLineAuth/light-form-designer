import axios from 'axios';
import type { AppConfig } from '@/types/config';

const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
});

// 请求自动带 Token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// 401 自动清理并回登录页
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (
      err.response?.status === 401 &&
      !window.location.pathname.startsWith('/login')
    ) {
      localStorage.removeItem('token');
      localStorage.removeItem('username');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  },
);

export interface ApiResponse<T = any> {
  code: number;
  data: T;
  message: string;
}

export const getAppConfig = () => {
  return api.get<ApiResponse<AppConfig>>('/config');
};

export const getFormsList = () => {
  return api.get<ApiResponse<{ form_id: string; name: string }[]>>('/forms');
};

export const getFormSchema = (formId: string) => {
  return api.get<ApiResponse<any>>(`/forms/${formId}`);
};

export const publishForm = (data: {
  formId: string;
  name: string;
  schema_json: string;
}) => {
  return api.post<ApiResponse>('/forms', data);
};

export const deleteForm = (formId: string) => {
  return api.delete<ApiResponse>(`/forms/${formId}`);
};

export const getRecords = (
  formId: string,
  params?: {
    page?: number;
    size?: number;
    keyword?: string;
    filters?: string;
  },
) => {
  return api.get<ApiResponse<{ items: any[]; total: number }>>(
    `/forms/${formId}/records`,
    { params },
  );
};

export const createRecord = (formId: string, data: Record<string, any>) => {
  return api.post<ApiResponse>(`/forms/${formId}/records`, { data });
};

export const updateRecord = (
  formId: string,
  id: number,
  data: Record<string, any>,
) => {
  return api.put<ApiResponse>(`/forms/${formId}/records/${id}`, { data });
};

export const deleteRecord = (formId: string, id: number) => {
  return api.delete<ApiResponse>(`/forms/${formId}/records/${id}`);
};

export const batchCreateRecords = (
  formId: string,
  data_list: Record<string, any>[],
) => {
  return api.post<ApiResponse<{ count: number }>>(`/forms/${formId}/batch`, {
    data_list,
  });
};

export const invokeDatasource = (
  formId: string,
  serviceId: string,
  params: Record<string, any> = {},
) => {
  return api.post<ApiResponse<{ items: { label: string; value: string }[] }>>(
    `/forms/${formId}/services/${serviceId}/invoke`,
    { params },
  );
};