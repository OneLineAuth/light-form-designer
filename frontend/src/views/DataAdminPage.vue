<template>
  <PageContainer title="数据管理">
    <div class="data-admin-container">
      <el-card shadow="never" class="box-card">
        <el-form inline>
          <el-form-item label="选择业务表单">
            <el-select v-model="selectedFormId" placeholder="请选择要操作的表单" style="width: 300px" @change="handleFormChange">
              <el-option
                v-for="item in formList"
                :key="item.form_id"
                :label="item.name"
                :value="item.form_id"
              />
            </el-select>
          </el-form-item>
          
          <el-form-item v-if="selectedFormId">
            <el-button type="primary" :icon="Download" :loading="exporting" @click="handleExport">
              导出数据
            </el-button>
            
            <el-upload
              action="#"
              :auto-upload="false"
              :show-file-list="false"
              :on-change="handleImport"
              accept=".xlsx"
              style="display: inline-block; margin-left: 12px"
            >
              <el-button type="success" :icon="Upload" :loading="importing">
                导入数据
              </el-button>
            </el-upload>
          </el-form-item>
        </el-form>

        <div v-if="selectedFormId" class="tips">
          <el-alert
            title="导入说明"
            type="info"
            :closable="false"
            show-icon
          >
            <p>1. 请先点击“导出数据”下载一份当前表单的数据作为模板。</p>
            <p>2. 在 Excel 中照葫芦画瓢添加数据，**不要修改表头名称**。</p>
            <p>3. 保存为 .xlsx 文件后，点击“导入数据”上传，系统会自动解析并入库。</p>
          </el-alert>
        </div>
      </el-card>

      <!-- 预览区域：如果选择了表单，展示该表单的数据 -->
      <el-card v-if="selectedFormId" shadow="never" class="box-card" style="margin-top: 20px">
        <template #header>
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <span>数据预览 (最近 20 条)</span>
            <el-button link type="primary" @click="router.push(`/f/${selectedFormId}`)">
              去业务页面管理 <el-icon><ArrowRight /></el-icon>
            </el-button>
          </div>
        </template>
        
        <FormTable
          v-if="currentSchema"
          :schema="currentSchema"
          :records="tableData"
          :total="total"
          :loading="loading"
		  :readonly="true"
          @search="() => {}"
          @create="() => {}"
          @edit="() => {}"
          @delete="() => {}"
          @view="() => {}"
          @page-change="() => {}"
        />
        <!-- 隐藏 FormTable 的操作和分页，纯展示 -->
      </el-card>
    </div>
  </PageContainer>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Download, Upload, ArrowRight } from '@element-plus/icons-vue';
import PageContainer from '@/components/PageContainer.vue';
import FormTable from '@/components/FormTable.vue';
import { getFormsList, getFormSchema, getRecords, batchCreateRecords } from '@/api/forms';
import { exportFormData, parseDataExcel } from '@/utils/xlsxExport';
import type { FormSchema } from '@/types/form';

const router = useRouter();

const formList = ref<{ form_id: string; name: string }[]>([]);
const selectedFormId = ref('');
const currentSchema = ref<FormSchema | null>(null);
const tableData = ref<any[]>([]);
const total = ref(0);
const loading = ref(false);

const exporting = ref(false);
const importing = ref(false);

onMounted(async () => {
  try {
    const res = await getFormsList();
    formList.value = res.data.data;
  } catch (e) {
    ElMessage.error('获取表单列表失败');
  }
});

const handleFormChange = async (val: string) => {
  if (!val) return;
  loading.value = true;
  try {
    // 1. 获取 Schema
    const schemaRes = await getFormSchema(val);
    currentSchema.value = schemaRes.data.data;
    // 2. 获取前 20 条数据展示
    const dataRes = await getRecords(val, { page: 1, size: 20 });
    tableData.value = dataRes.data.data.items;
    total.value = dataRes.data.data.total;
  } catch (e) {
    ElMessage.error('加载表单数据失败');
  } finally {
    loading.value = false;
  }
};

const handleExport = async () => {
  if (!selectedFormId.value || !currentSchema.value) return;
  exporting.value = true;
  try {
    // 拉取全量数据（假设最多 10000 条）
    const res = await getRecords(selectedFormId.value, { page: 1, size: 10000 });
    const allRecords = res.data.data.items;
    exportFormData(currentSchema.value, allRecords);
    ElMessage.success('导出成功');
  } catch (e) {
    ElMessage.error('导出失败');
  } finally {
    exporting.value = false;
  }
};

const handleImport = async (uploadFile: any) => {
  if (!selectedFormId.value || !currentSchema.value) return;
  const file = uploadFile.raw;
  if (!file) return;

  importing.value = true;
  try {
    const dataList = await parseDataExcel(file, currentSchema.value);
    if (dataList.length === 0) {
      ElMessage.warning('文件为空或表头与当前表单不匹配');
      return;
    }

    await ElMessageBox.confirm(`解析到 ${dataList.length} 条数据，确定要导入吗？`, '确认导入', { type: 'info' });

    const res = await batchCreateRecords(selectedFormId.value, dataList);
    ElMessage.success(res.data.message);
    
    // 刷新预览
    handleFormChange(selectedFormId.value);
  } catch (error: any) {
    if (error !== 'cancel') {
      ElMessage.error('导入失败，请检查 Excel 格式');
      console.error(error);
    }
  } finally {
    importing.value = false;
  }
};
</script>

<style scoped>
.data-admin-container {
  max-width: 1000px;
}
.box-card {
  border-radius: 8px;
}
.tips {
  margin-top: 20px;
}
.tips p {
  margin: 4px 0;
  font-size: 13px;
  color: #606266;
}
</style>