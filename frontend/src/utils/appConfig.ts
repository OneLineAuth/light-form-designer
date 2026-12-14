import { reactive } from 'vue';
import { getAppConfig } from '@/api/forms';
import type { AppConfig } from '@/types/config';

// 1. 定义全局响应式对象
export const globalConfig = reactive<AppConfig>({
  companyName: '您的公司名称',
  systemName: '轻量表单系统'
});

// 2. 定义拉取配置的方法
export const fetchAppConfig = async () => {
  try {
    const res = await getAppConfig();
    Object.assign(globalConfig, res.data.data);
    document.title = globalConfig.systemName;
  } catch (err) {
    console.error('获取配置失败，使用默认值', err);
  }
};