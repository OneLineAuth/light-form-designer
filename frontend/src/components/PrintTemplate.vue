<template>
  <!-- 打印区域，屏幕隐藏，打印时显示 -->
  <div id="print-section" class="print-container">
    
    <!-- 表头区域：公司名称 + 表单名称 -->
    <div class="print-header">
      <h2 class="company-name">{{ globalConfig.companyName }}</h2>
      <h1 class="form-title">{{ schema.name }}</h1>
    </div>

    <!-- 复用详情页的栅格排版，保证格式绝对一致 -->
    <el-descriptions :column="2" border class="print-desc">
      <el-descriptions-item
        v-for="field in visibleFields"
        :key="field.field"
        :label="field.label"
        :span="['textarea', 'image'].includes(field.type) ? 2 : 1"
      >
        <!-- 下拉与单选 -->
        <template v-if="['select', 'radio'].includes(field.type)">
          {{ getOptionLabel(field, record[field.field]) }}
        </template>
        
        <!-- 多选 -->
        <template v-else-if="field.type === 'checkbox'">
          {{ getCheckboxLabel(field, record[field.field]) }}
        </template>
        
        <!-- 开关 -->
        <template v-else-if="field.type === 'switch'">
          {{ record[field.field] ? '是' : '否' }}
        </template>
        
        <!-- 图片 -->
        <template v-else-if="field.type === 'image'">
          <img
            v-if="record[field.field]"
            :src="record[field.field]"
            style="max-width: 150px; max-height: 150px; object-fit: contain;"
          />
          <span v-else>—</span>
        </template>

        <!-- 多行文本 -->
        <template v-else-if="field.type === 'textarea'">
          <div style="white-space: pre-wrap;">{{ record[field.field] || '—' }}</div>
        </template>

        <!-- 默认纯文本 -->
        <template v-else>
          {{ record[field.field] || '—' }}
        </template>
      </el-descriptions-item>
    </el-descriptions>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { FormSchema, FieldSchema } from '@/types/form';
import { globalConfig } from '@/utils/appConfig';

const props = defineProps<{
  schema: FormSchema;
  record: Record<string, any>;
}>();

const visibleFields = computed<FieldSchema[]>(() => {
  return (props.schema?.fields || [])
    .filter(f => f.detailVisible !== false)
    .sort((a, b) => a.order - b.order);
});

// 选项转文字
const getOptionLabel = (col: FieldSchema, val: string) => {
  if (!val) return '—';
  const opt = col.options?.find((o) => o.value === val);
  return opt ? opt.label : val;
};

// 多选转文字
const getCheckboxLabel = (col: FieldSchema, vals: string[]) => {
  if (!vals || vals.length === 0) return '—';
  return vals.map((v) => getOptionLabel(col, v)).join('、');
};
</script>

<style scoped>
/* 屏幕上隐藏整个打印区域 */
.print-container {
  display: none; 
}

/* 表头样式 */
.print-header {
  text-align: center;
  margin-bottom: 24px;
}
.company-name {
  font-size: 22px;
  color: #333;
  margin: 0 0 10px 0;
  letter-spacing: 2px;
}
.form-title {
  font-size: 28px;
  color: #000;
  margin: 0;
  font-weight: bold;
}
</style>

<style>
/* 👇 核心打印样式（没有 scoped，为了影响全局） */
@media print {
  /* 1. 精准隐藏所有不需要打印的元素 */
  .sidebar, 
  .topbar, 
  .form-table, 
  .el-dialog, 
  .el-drawer, 
  .el-overlay, 
  .page-container > .header {
    display: none !important;
  }

  /* 2. 强制重置外层容器背景和边距，防止出现灰色底和留白 */
  html, body, #app, .main-layout, .main-container, .content, .page-container, .body {
    background: #fff !important;
    background-color: #fff !important;
    height: auto !important;
    min-height: 0 !important;
    padding: 0 !important;
    margin: 0 !important;
    box-shadow: none !important;
    border: none !important;
    overflow: visible !important;
  }

  /* 3. 将打印区域强制显示并占满全屏 */
  #print-section {
    display: block !important;
    width: 100% !important;
    position: relative;
    padding: 20px !important;
  }

  /* 4. 强制去除 Element Plus 默认的灰底，确保打印出纯黑边框和白底 */
  .print-desc .el-descriptions__body,
  .print-desc .el-descriptions__table {
    border-collapse: collapse !important;
    background: #fff !important;
  }
  .print-desc .el-descriptions__label,
  .print-desc .el-descriptions__content {
    border: 1px solid #000 !important;
    background: #fff !important;
    color: #000 !important;
  }
  .print-desc .el-descriptions__label {
    background-color: #f8f8f8 !important;
    font-weight: bold !important;
  }

  /* 5. 确保打印时颜色不被浏览器省墨模式屏蔽 */
  * {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  @page { 
    size: auto; 
    margin: 15mm; 
  }
}
</style>