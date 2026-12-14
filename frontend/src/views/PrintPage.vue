<template>
  <div class="print-container">
    <!-- 去掉了按钮，因为会自动呼出打印，打印完自动返回 -->
    <div class="paper" v-if="schema && record">
      <h1 class="title">{{ schema.name }}</h1>
      
      <table class="print-table">
        <tbody>
          <tr v-for="(field, idx) in visibleFields" :key="field.field">
            <th>{{ field.label }}</th>
            <td>
              <template v-if="['select', 'radio'].includes(field.type)">
                {{ getOptionLabel(field, record[field.field]) }}
              </template>
              <template v-else-if="field.type === 'image'">
                <el-image 
                  v-if="record[field.field]" 
                  :src="record[field.field]" 
                  style="max-width: 120px; max-height: 120px; object-fit: contain;" 
                />
                <span v-else>—</span>
              </template>
              <template v-else>
                {{ record[field.field] || '—' }}
              </template>
            </td>
            <!-- 补全奇数列的空白单元格 -->
            <template v-if="(idx + 1) % 2 !== 0 && idx === visibleFields.length - 1">
              <th></th><td></td>
            </template>
          </tr>
        </tbody>
      </table>
    </div>
    
    <div v-else style="text-align: center; padding: 50px; color: #909399;">
      正在加载打印数据...
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { getFormSchema, getRecords } from '@/api/forms';
import type { FormSchema, FieldSchema } from '@/types/form';

const route = useRoute();
const router = useRouter();
const formId = route.params.formId as string;
const recordId = Number(route.params.id);

const schema = ref<FormSchema | null>(null);
const record = ref<Record<string, any> | null>(null);

const visibleFields = computed<FieldSchema[]>(() => {
  return (schema.value?.fields || [])
    .filter(f => f.detailVisible !== false && f.type !== 'textarea')
    .sort((a, b) => a.order - b.order);
});

const getOptionLabel = (col: FieldSchema, val: string) => {
  if (!val) return '—';
  return col.options?.find((o) => o.value === val)?.label || val;
};

// 👇 核心逻辑：当用户点完打印，或者点击了“取消”关闭了打印弹窗时，自动返回列表页
const handleAfterPrint = () => {
  router.back();
};

onMounted(async () => {
  try {
    const resSchema = await getFormSchema(formId);
    schema.value = resSchema.data.data;
    const resData = await getRecords(formId);
    record.value = resData.data.data.items.find((i: any) => i.id === recordId)?.data || null;

    // 数据加载完毕，给 Vue 300ms 的渲染时间，然后自动呼出打印面板
    setTimeout(() => {
      window.print();
    }, 300);
  } catch (e) {
    console.error(e);
  }

  // 监听浏览器的打印完成事件
  window.addEventListener('afterprint', handleAfterPrint);
});

onUnmounted(() => {
  window.removeEventListener('afterprint', handleAfterPrint);
});
</script>

<!-- 👇 这里写全局样式，专门干掉 #app 的 100% 高度 -->
<style>
@media print {
  html, body, #app {
    height: auto !important;
    min-height: 0 !important;
    overflow: visible !important;
    background: #fff;
  }
  @page {
    size: auto;
    margin: 5mm; /* 控制页边距 */
  }
}
</style>

<style scoped>
/* 屏幕预览样式 */
.print-container {
  padding: 40px;
  background-color: #f0f2f5;
  min-height: 100vh;
  box-sizing: border-box;
}
.paper {
  max-width: 800px;
  margin: 0 auto;
  background: #fff;
  padding: 40px;
  box-shadow: 0 0 10px rgba(0,0,0,0.1);
  box-sizing: border-box;
}
.title {
  text-align: center;
  font-size: 24px;
  margin-bottom: 30px;
}
.print-table {
  width: 100%;
  border-collapse: collapse;
}
.print-table th, .print-table td {
  border: 1px solid #333;
  padding: 12px;
  font-size: 14px;
}
.print-table th {
  background-color: #f5f5f5;
  width: 15%;
  text-align: center;
}
.print-table td {
  width: 35%;
}

/* 打印专属样式：清空外边距和内边距 */
@media print {
  .print-container {
    padding: 0 !important;
    min-height: auto !important; /* 干掉 100vh */
    background: #fff !important;
  }
  .paper {
    box-shadow: none !important;
    margin: 0 !important;
    padding: 0 !important;
    max-width: 100% !important;
  }
}
</style>