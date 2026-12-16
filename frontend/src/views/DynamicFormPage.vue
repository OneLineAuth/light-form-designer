<template>
  <PageContainer :title="schema?.name || '加载中...'">
    <template v-if="schema">
      <!-- 当前生效的筛选条件展示区 -->
      <div v-if="activeFilterTags.length > 0" class="active-filters-bar">
        <span class="filter-label">当前筛选条件：</span>
        <el-tag
          v-for="tag in activeFilterTags"
          :key="tag.field"
          closable
          type="info"
          class="filter-tag"
          @close="removeSingleFilter(tag.field)"
        >
          {{ tag.label }}: {{ tag.valueLabel }}
        </el-tag>
        <el-button
          link
          type="danger"
          style="margin-left: 12px; font-size: 13px;"
          @click="handleResetFilter"
        >
          清空全部
        </el-button>
      </div>

      <!-- 表格组件 -->
      <FormTable
        :schema="schema"
        :records="tableData"
        :total="total"
        :loading="loading"
        @create="handleCreate"
        @edit="handleEdit"
        @delete="handleDelete"
        @view="handleView"
        @search="handleSearch"
        @page-change="handlePageChange"
        @print="handlePrint"
      >
        <template #toolbar-extra>
          <el-button
            v-if="filterableFields.length > 0"
            type="default"
            :icon="Filter"
            @click="showFilterDrawer = true"
          >
            高级筛选
          </el-button>
        </template>
      </FormTable>

      <!-- 高级筛选抽屉 -->
      <el-drawer v-model="showFilterDrawer" title="高级筛选" size="320px">
        <el-form label-position="top">
          <el-form-item
            v-for="field in filterableFields"
            :key="field.field"
            :label="field.label"
          >
            <!-- 下拉/单选筛选 -->
            <el-select
              v-if="['select', 'radio'].includes(field.type)"
              v-model="filterValues[field.field]"
              placeholder="全部"
              clearable
              style="width: 100%"
            >
              <el-option
                v-for="opt in field.options"
                :key="opt.value"
                :label="opt.label"
                :value="opt.value"
              />
            </el-select>

            <!-- 文本输入筛选 -->
            <el-input
              v-else
              v-model="filterValues[field.field]"
              placeholder="输入精确内容"
              clearable
            />
          </el-form-item>
        </el-form>

        <template #footer>
          <div style="display: flex; gap: 12px;">
            <el-button style="flex: 1" @click="handleResetFilter">重置</el-button>
            <el-button style="flex: 1" type="primary" @click="handleFilter">确认查询</el-button>
          </div>
        </template>
      </el-drawer>

      <!-- 新增/编辑弹窗 -->
      <el-dialog
        v-model="dialogVisible"
        :title="dialogMode === 'create' ? '新增数据' : '编辑数据'"
        width="800px"
        destroy-on-close
      >
        <DynamicForm
          v-model="currentFormData"
          :schema="schema"
          :submitting="submitting"
          @submit="submitForm"
          @cancel="dialogVisible = false"
        />
      </el-dialog>

      <!-- 详情抽屉 -->
      <el-drawer
        v-model="drawerVisible"
        title="数据详情"
        size="600px"
        destroy-on-close
      >
        <template v-if="currentDetailData">
          <FormDetail :schema="schema" :record="currentDetailData" />

          <!-- 操作人留痕信息 -->
          <div
            v-if="currentDetailMeta"
            style="margin-top: 16px; padding-top: 12px; border-top: 1px solid #ebeef5; color: #909399; font-size: 13px; line-height: 1.8;"
          >
            <div>创建时间：{{ formatTime(currentDetailMeta.createdAt) }}</div>
            <div>创建人：{{ currentDetailMeta.createdBy || '—' }}</div>
            <div>最后修改人：{{ currentDetailMeta.updatedBy || '—' }}</div>
          </div>
        </template>
      </el-drawer>

      <!-- 隐藏的打印模板 -->
      <PrintTemplate
        v-if="printRecord"
        :schema="schema"
        :record="printRecord"
      />
    </template>

    <el-empty v-else description="找不到该表单，或者加载中..." />
  </PageContainer>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, computed, nextTick } from 'vue';
import { useRoute } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Filter } from '@element-plus/icons-vue';
import PageContainer from '@/components/PageContainer.vue';
import FormTable from '@/components/FormTable.vue';
import DynamicForm from '@/components/DynamicForm.vue';
import FormDetail from '@/components/FormDetail.vue';
import PrintTemplate from '@/components/PrintTemplate.vue';
import {
  getFormSchema,
  getRecords,
  createRecord,
  updateRecord,
  deleteRecord,
} from '@/api/forms';
import type { FormSchema } from '@/types/form';

const route = useRoute();
const currentFormId = computed(() => route.params.formId as string);

// 核心状态
const schema = ref<FormSchema | null>(null);
const loading = ref(false);
const tableData = ref<any[]>([]);

// 分页与搜索状态
const total = ref(0);
const currentPage = ref(1);
const pageSize = ref(20);
const searchKeyword = ref('');

// 高级筛选状态
const showFilterDrawer = ref(false);
const filterValues = ref<Record<string, string>>({});

const filterableFields = computed(() => {
  return (schema.value?.fields || []).filter((f) => f.filterable);
});

// 当前生效的筛选条件 Tag
const activeFilterTags = computed(() => {
  if (!schema.value) return [];
  const tags: { field: string; label: string; valueLabel: string }[] = [];

  for (const [key, val] of Object.entries(filterValues.value)) {
    if (!val) continue;

    const field = schema.value.fields.find((f) => f.field === key);
    if (!field) continue;

    let displayVal = val;
    if (field.options && field.options.length > 0) {
      const opt = field.options.find((o) => o.value === val);
      if (opt) displayVal = opt.label;
    }

    tags.push({
      field: key,
      label: field.label,
      valueLabel: displayVal,
    });
  }

  return tags;
});

// 弹窗与详情状态
const dialogVisible = ref(false);
const dialogMode = ref<'create' | 'edit'>('create');
const submitting = ref(false);
const currentFormData = ref<Record<string, any>>({});
const drawerVisible = ref(false);
const currentDetailData = ref<Record<string, any> | null>(null);
const currentDetailMeta = ref<{
  createdAt?: string;
  createdBy?: string;
  updatedBy?: string;
} | null>(null);
let editingId: number | null = null;

// 打印数据状态
const printRecord = ref<Record<string, any> | null>(null);

const formatTime = (val?: string) => {
  if (!val) return '—';
  return val.replace('T', ' ').slice(0, 19);
};

const initPage = async () => {
  loading.value = true;
  tableData.value = [];
  schema.value = null;

  try {
    const schemaRes = await getFormSchema(currentFormId.value);
    schema.value = schemaRes.data.data;
    await fetchList();
  } catch (error) {
    ElMessage.error('加载表单失败');
  } finally {
    loading.value = false;
  }
};

const fetchList = async () => {
  if (!schema.value) return;
  loading.value = true;

  try {
    const activeFilters: Record<string, string> = {};
    Object.keys(filterValues.value).forEach((key) => {
      if (filterValues.value[key]) {
        activeFilters[key] = filterValues.value[key];
      }
    });

    const res = await getRecords(currentFormId.value, {
      page: currentPage.value,
      size: pageSize.value,
      keyword: searchKeyword.value,
      filters:
        Object.keys(activeFilters).length > 0
          ? JSON.stringify(activeFilters)
          : '',
    });

    tableData.value = res.data.data.items;
    total.value = res.data.data.total;
  } catch (error) {
    ElMessage.error('获取数据失败');
  } finally {
    loading.value = false;
  }
};

const handleAfterPrint = () => {
  printRecord.value = null;
};

onMounted(() => {
  initPage();
  window.addEventListener('afterprint', handleAfterPrint);
});

onUnmounted(() => {
  window.removeEventListener('afterprint', handleAfterPrint);
});

// 路由切换表单时清空所有状态，防止数据串台
watch(
  () => route.params.formId,
  (newId) => {
    if (newId) {
      currentPage.value = 1;
      pageSize.value = 20;
      searchKeyword.value = '';
      filterValues.value = {};
      showFilterDrawer.value = false;
      dialogVisible.value = false;
      drawerVisible.value = false;
      editingId = null;
      currentDetailMeta.value = null;
      printRecord.value = null;
      initPage();
    }
  },
);

// --- 交互逻辑 ---

const handleFilter = () => {
  currentPage.value = 1;
  showFilterDrawer.value = false;
  fetchList();
};

const handleResetFilter = () => {
  filterValues.value = {};
  currentPage.value = 1;
  fetchList();
};

const removeSingleFilter = (fieldKey: string) => {
  delete filterValues.value[fieldKey];
  currentPage.value = 1;
  fetchList();
};

const handleSearch = (keyword: string) => {
  searchKeyword.value = keyword;
  currentPage.value = 1;
  fetchList();
};

const handlePageChange = (page: number, size: number) => {
  currentPage.value = page;
  pageSize.value = size;
  fetchList();
};

const handleCreate = () => {
  dialogMode.value = 'create';
  editingId = null;
  currentFormData.value = {};
  dialogVisible.value = true;
};

const handleEdit = (row: any) => {
  dialogMode.value = 'edit';
  editingId = row.id;
  currentFormData.value = { ...row.data };
  dialogVisible.value = true;
};

const handleView = (row: any) => {
  currentDetailData.value = row.data;
  currentDetailMeta.value = {
    createdAt: row.createdAt,
    createdBy: row.createdBy,
    updatedBy: row.updatedBy,
  };
  drawerVisible.value = true;
};

const handleDelete = (row: any) => {
  const mainField =
    schema.value?.fields.find((f) => f.listVisible)?.field || '记录';
  const name = row.data[mainField] || '该记录';

  ElMessageBox.confirm(`确定要删除 "${name}" 吗？`, '提示', {
    type: 'warning',
  })
    .then(async () => {
      await deleteRecord(currentFormId.value, row.id);
      ElMessage.success('删除成功');

      if (tableData.value.length === 1 && currentPage.value > 1) {
        currentPage.value--;
      }

      fetchList();
    })
    .catch(() => {});
};

const submitForm = async (data: Record<string, any>) => {
  submitting.value = true;

  try {
    if (dialogMode.value === 'create') {
      await createRecord(currentFormId.value, data);
      ElMessage.success('新增成功');
    } else if (editingId) {
      await updateRecord(currentFormId.value, editingId, data);
      ElMessage.success('编辑成功');
    }

    dialogVisible.value = false;
    fetchList();
  } catch (error) {
    ElMessage.error('保存失败');
  } finally {
    submitting.value = false;
  }
};

// 打印：等待模板渲染和图片加载完成
const waitForImages = async () => {
  const images = document.querySelectorAll('#print-section img');
  const promises = Array.from(images).map((img) => {
    return new Promise<void>((resolve) => {
      const el = img as HTMLImageElement;
      if (el.complete) {
        resolve();
      } else {
        el.onload = () => resolve();
        el.onerror = () => resolve();
      }
    });
  });

  await Promise.all(promises);
};

const handlePrint = async (row: any) => {
  printRecord.value = row.data;
  await nextTick();
  await waitForImages();
  window.print();
};
</script>

<style scoped>
.active-filters-bar {
  display: flex;
  align-items: center;
  background-color: #f4f4f5;
  padding: 8px 16px;
  border-radius: 4px;
  margin-bottom: 16px;
  flex-wrap: wrap;
  gap: 8px;
}

.filter-label {
  font-size: 13px;
  color: #606266;
}

.filter-tag {
  background-color: #fff;
}
</style>