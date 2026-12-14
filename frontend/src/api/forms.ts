import axios from 'axios';
import type { AppConfig } from '@/types/config';

const api = axios.create({
  baseURL: '/api', // 会被 Vite 代理到 localhost:8000
  timeout: 5000,
});

export interface ApiResponse<T = any> {
  code: number;
  data: T;
  message: string;
}

// 获取列表（支持传 keyword）
export const getRecords = (formId: string, params?: { page?: number; size?: number; keyword?: string; filters?: string }) => {
  return api.get<ApiResponse<{ items: any[]; total: number }>>(`/forms/${formId}/records`, {
    params
  });
};

// 新增
export const createRecord = (formId: string, data: Record<string, any>) => {
  return api.post<ApiResponse>(`/forms/${formId}/records`, { data });
};

// 更新
export const updateRecord = (formId: string, id: number, data: Record<string, any>) => {
  return api.put<ApiResponse>(`/forms/${formId}/records/${id}`, { data });
};

// 删除
export const deleteRecord = (formId: string, id: number) => {
  return api.delete<ApiResponse>(`/forms/${formId}/records/${id}`);
};

// 获取所有表单（用于菜单）
export const getFormsList = () => {
  return api.get<ApiResponse<{ form_id: string; name: string }[]>>('/forms');
};

// 获取指定表单的 Schema
export const getFormSchema = (formId: string) => {
  return api.get<ApiResponse<any>>(`/forms/${formId}`);
};

// 发布表单
export const publishForm = (data: { formId: string; name: string; schema_json: string }) => {
  return api.post<ApiResponse>('/forms', data);
};

// 删除表单
export const deleteForm = (formId: string) => {
  return api.delete<ApiResponse>(`/forms/${formId}`);
};

// 获取全局配置
export const getAppConfig = () => {
  return api.get<ApiResponse<AppConfig>>('/config');
};

// 批量导入数据
export const batchCreateRecords = (formId: string, data_list: Record<string, any>[]) => {
  return api.post<ApiResponse<{ count: number }>>(`/forms/${formId}/batch`, { data_list });
};