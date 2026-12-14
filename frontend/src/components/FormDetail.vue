<template>
  <div class="form-detail">
    <el-descriptions :column="2" border>
      <el-descriptions-item
        v-for="field in visibleFields"
        :key="field.field"
        :label="field.label"
        :span="['textarea', 'image'].includes(field.type) ? 2 : 1"
      >
        <!-- 下拉与单选：显示 Label -->
        <template v-if="['select', 'radio'].includes(field.type)">
          {{ getOptionLabel(field, record[field.field]) }}
        </template>
        
        <!-- 多选：拼接 Label -->
        <template v-else-if="field.type === 'checkbox'">
          {{ getCheckboxLabel(field, record[field.field]) }}
        </template>
        
        <!-- 开关：显示 Tag -->
        <template v-else-if="field.type === 'switch'">
          <el-tag :type="record[field.field] ? 'success' : 'info'" size="small">
            {{ record[field.field] ? '是' : '否' }}
          </el-tag>
        </template>
        
        <!-- 图片：点击可大图预览 -->
        <template v-else-if="field.type === 'image'">
          <el-image
            v-if="record[field.field]"
            :src="record[field.field]"
            style="max-width: 200px; max-height: 200px; border-radius: 6px;"
            :preview-src-list="[record[field.field]]"
            fit="cover"
            preview-teleported
          />
          <span v-else>—</span>
        </template>

        <!-- 多行文本：保留换行 -->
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

const props = defineProps<{
  schema: FormSchema;
  record: Record<string, any>;
}>();

// 过滤出 detailVisible 为 true 的字段，并按 order 排序
const visibleFields = computed<FieldSchema[]>(() => {
  return (props.schema?.fields || [])
    .filter((f) => f.detailVisible !== false)
    .sort((a, b) => a.order - b.order);
});

// 辅助函数：选项值转标签
const getOptionLabel = (col: FieldSchema, val: string) => {
  if (!val) return '—';
  const opt = col.options?.find((o) => o.value === val);
  return opt ? opt.label : `${val} (已失效)`;
};

const getCheckboxLabel = (col: FieldSchema, vals: string[]) => {
  if (!vals || vals.length === 0) return '—';
  return vals.map((v) => getOptionLabel(col, v)).join('、');
};
</script>

<style scoped>
.form-detail {
  padding-top: 8px;
}
/* 调整 descriptions 标签的宽度和颜色 */
:deep(.el-descriptions__label) {
  width: 120px;
  color: #606266;
  font-weight: 500;
}
</style>