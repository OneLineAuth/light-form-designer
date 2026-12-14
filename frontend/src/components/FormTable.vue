<template>
  <div class="form-table">
    <!-- 顶部工具条 -->
    <div class="toolbar" v-if="!readonly">
      <div class="toolbar-left">
        <el-input
          v-model="keyword"
          placeholder="全局模糊搜索..."
          clearable
          style="width: 240px"
          @keyup.enter="emit('search', keyword)"
        >
          <template #append>
            <el-button :icon="Search" @click="emit('search', keyword)" />
          </template>
        </el-input>
        
        <!-- 专门给外部预留的高级筛选按钮插槽 -->
        <slot name="toolbar-extra"></slot>
      </div>
      
      <el-button type="primary" :icon="Plus" @click="emit('create')">
        新增
      </el-button>
    </div>

    <!-- 表格区 -->
    <el-table
      :data="records"
      v-loading="loading"
      stripe
      style="width: 100%; margin-top: 16px"
      border
    >
      <!-- 动态列：仅展示 listVisible 为 true 且最多前 4 个 -->
      <el-table-column
        v-for="col in displayColumns"
        :key="col.field"
        :prop="col.field"
        :label="col.label"
        :min-width="col.width" 
        show-overflow-tooltip
      >
        <template #default="{ row }">
          <!-- 1. 下拉与单选 -->
          <template v-if="['select', 'radio'].includes(col.type)">
            {{ getOptionLabel(col, row.data[col.field]) }}
          </template>
          
          <!-- 2. 多选 -->
          <template v-else-if="col.type === 'checkbox'">
            {{ getCheckboxLabel(col, row.data[col.field]) }}
          </template>
          
          <!-- 3. 开关 -->
          <template v-else-if="col.type === 'switch'">
            <el-tag :type="row.data[col.field] ? 'success' : 'info'" size="small">
              {{ row.data[col.field] ? '是' : '否' }}
            </el-tag>
          </template>

          <!-- 4. 图片 -->
          <template v-else-if="col.type === 'image'">
            <el-image
              v-if="row.data[col.field]"
              :src="row.data[col.field]"
              style="width: 40px; height: 40px; border-radius: 4px;"
              :preview-src-list="[row.data[col.field]]"
              fit="cover"
              preview-teleported
            />
            <span v-else>—</span>
          </template>

          <!-- 5. 默认纯文本 -->
          <template v-else>
            {{ row.data[col.field] ?? '—' }}
          </template>
        </template>
      </el-table-column>

      <!-- 固定的操作列 -->
      <el-table-column v-if="!readonly" label="操作" width="240" fixed="right" align="center">
        <template #default="{ row }">
          <el-button link type="primary" @click="emit('view', row)">
            详情
          </el-button>
          <el-button link type="primary" @click="emit('edit', row)">
            编辑
          </el-button>
          <el-button link type="danger" @click="emit('delete', row)">
            删除
          </el-button>
          <el-button link type="primary" @click="emit('print', row)">
            打印
          </el-button>
        </template>
      </el-table-column>

      <template #empty>
        <el-empty description="暂无数据" />
      </template>
    </el-table>

    <!-- 分页区 -->
    <div class="pagination" v-if="!readonly">
      <el-pagination
        v-model:current-page="currentPage"
        v-model:page-size="pageSize"
        :total="total"
        :page-sizes="[10, 20, 50]"
        layout="total, sizes, prev, pager, next"
        @size-change="(size: number) => emit('page-change', 1, size)"
        @current-change="(page: number) => emit('page-change', page, pageSize)"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue';
import { Search, Plus } from '@element-plus/icons-vue';
import type { FormSchema, FieldSchema } from '@/types/form';

const props = defineProps<{
  schema: FormSchema;
  records: any[];
  total: number;
  loading?: boolean;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  (e: 'create'): void;
  (e: 'edit', row: any): void;
  (e: 'delete', row: any): void;
  (e: 'view', row: any): void;
  (e: 'search', keyword: string): void;
  (e: 'page-change', page: number, size: number): void;
  (e: 'print', row: any): void;
}>();

const keyword = ref('');
const currentPage = ref(1);
const pageSize = ref(20);

// 计算列表展示列
const displayColumns = computed<FieldSchema[]>(() => {
  return (props.schema?.fields || [])
    .filter((f) => f.listVisible)
    .sort((a, b) => a.order - b.order)
    .slice(0, 4);
});

// 选项值转标签
const getOptionLabel = (col: FieldSchema, val: string) => {
  if (!val) return '—';
  const opt = col.options?.find((o) => o.value === val);
  return opt ? opt.label : val;
};

const getCheckboxLabel = (col: FieldSchema, vals: string[]) => {
  if (!vals || vals.length === 0) return '—';
  return vals.map((v) => getOptionLabel(col, v)).join('、');
};
</script>

<style scoped>
.toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.pagination {
  display: flex;
  justify-content: flex-end;
  margin-top: 16px;
}
.toolbar-left {
  display: flex;
  gap: 12px;
  align-items: center;
}
</style>