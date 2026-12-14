<template>
  <PageContainer title="表单管理">
    <div class="admin-container">
      <!-- 上传发布区 -->
      <el-card class="box-card" shadow="never">
        <template #header>
          <div class="card-header">
            <span>发布新表单（上传 Excel）</span>
            <el-button type="success" plain size="small" :icon="Download" @click="handleDownloadTemplate">
              下载空白模板
            </el-button>
          </div>
        </template>
        
        <el-form label-width="100px" style="max-width: 600px">
          <el-form-item label="表单ID">
            <el-input v-model="formId" placeholder="仅限小写字母和下划线，如：customer_form" />
          </el-form-item>
          <el-form-item label="表单名称">
            <el-input v-model="formName" placeholder="如：客户管理" />
          </el-form-item>
          <el-form-item label="Excel文件">
            <el-upload
              class="upload-demo"
              drag
              action="#"
              :auto-upload="false"
              :limit="1"
              :on-change="handleFileChange"
              :on-remove="() => file = null"
              accept=".xlsx"
            >
              <el-icon class="el-icon--upload"><upload-filled /></el-icon>
              <div class="el-upload__text">
                将 .xlsx 文件拖到此处，或 <em>点击上传</em>
              </div>
            </el-upload>
          </el-form-item>
          <el-form-item>
            <el-button type="primary" :loading="publishing" @click="handlePublish">
              解析并发布
            </el-button>
          </el-form-item>
        </el-form>
      </el-card>

      <!-- 解析结果展示区 -->
      <el-card v-if="parseIssues.length > 0" class="box-card" shadow="never" style="margin-top: 20px">
        <template #header>
          <span :style="{ color: hasFatal ? '#f56c6c' : '#e6a23c' }">
            解析结果：{{ hasFatal ? '存在致命错误，无法发布' : '仅存在警告，可发布' }}
          </span>
        </template>
        <div v-for="(issue, idx) in parseIssues" :key="idx" :style="{ color: issue.level === 'fatal' ? '#f56c6c' : '#e6a23c', marginBottom: '8px' }">
          [{{ issue.code }}] {{ issue.message }} {{ issue.row ? `(第 ${issue.row} 行)` : '' }}
        </div>
      </el-card>

      <!-- 已发布表单列表 -->
      <el-card class="box-card" shadow="never" style="margin-top: 20px">
        <template #header>
          <div class="card-header">
            <span>已发布表单列表</span>
            <el-button size="small" :icon="Refresh" circle @click="fetchPublishedForms" />
          </div>
        </template>
        
        <el-table :data="publishedForms" stripe style="width: 100%">
          <el-table-column prop="form_id" label="表单ID" width="200" />
          <el-table-column prop="name" label="表单名称" />
          <el-table-column label="操作" width="220" align="center">
            <template #default="{ row }">
              <!-- 👇 新增：下载配置按钮 -->
              <el-button link type="primary" @click="handleDownloadConfig(row)">
                下载配置
              </el-button>
              <el-button link type="danger" @click="handleDeleteForm(row)">
                删除表单
              </el-button>
            </template>
          </el-table-column>
        </el-table>
      </el-card>
    </div>
  </PageContainer>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { UploadFilled, Refresh, Download } from '@element-plus/icons-vue';
import PageContainer from '@/components/PageContainer.vue';
import { parseFormXlsx } from '@/utils/parseXlsx';
import { publishForm, getFormsList, deleteForm, getFormSchema } from '@/api/forms';
import { downloadBlankTemplate, downloadFormConfig } from '@/utils/xlsxExport'; // 👈 引入导出工具
import type { ParseIssue } from '@/types/form';

const formId = ref('');
const formName = ref('');
const file = ref<File | null>(null);
const publishing = ref(false);

const parseIssues = ref<ParseIssue[]>([]);
const hasFatal = computed(() => parseIssues.value.some((i) => i.level === 'fatal'));

const publishedForms = ref<{ form_id: string; name: string }[]>([]);

const fetchPublishedForms = async () => {
  try {
    const res = await getFormsList();
    publishedForms.value = res.data.data;
  } catch (e) {
    ElMessage.error('获取表单列表失败');
  }
};

onMounted(() => {
  fetchPublishedForms();
});

const handleFileChange = (uploadFile: any) => {
  file.value = uploadFile.raw;
  parseIssues.value = []; 
};

// 👇 下载空白模板
const handleDownloadTemplate = () => {
  downloadBlankTemplate();
};

const handlePublish = async () => {
  if (!formId.value || !formName.value || !file.value) {
    ElMessage.warning('请填写完整信息并上传 Excel 文件');
    return;
  }

  publishing.value = true;
  try {
    const buffer = await file.value.arrayBuffer();
    const result = parseFormXlsx(buffer, { formId: formId.value, name: formName.value });
    parseIssues.value = result.issues;

    if (!result.schema) {
      ElMessage.error('解析失败，请查看下方错误信息');
      return;
    }

    await publishForm({
      formId: result.schema.formId,
      name: result.schema.name,
      schema_json: JSON.stringify(result.schema)
    });

    ElMessage.success('表单发布成功！左侧菜单即将更新');
    fetchPublishedForms();

    setTimeout(() => {
      window.location.reload();
    }, 1000);

  } catch (error) {
    console.error(error);
    ElMessage.error('发布失败，请检查网络或后端服务');
  } finally {
    publishing.value = false;
  }
};

// 👇 下载当前表单的配置
const handleDownloadConfig = async (row: any) => {
  try {
    ElMessage.info('正在获取配置...');
    const res = await getFormSchema(row.form_id);
    downloadFormConfig(res.data.data);
    ElMessage.success('下载成功');
  } catch (e) {
    ElMessage.error('下载配置失败');
  }
};

const handleDeleteForm = (row: any) => {
  ElMessageBox.confirm(
    `确定要彻底删除表单 "${row.name}" 及其名下所有数据吗？该操作不可恢复！`, 
    '高危操作警告', 
    { type: 'error', confirmButtonText: '确定删除', cancelButtonText: '取消' }
  ).then(async () => {
    try {
      await deleteForm(row.form_id);
      ElMessage.success('删除成功');
      fetchPublishedForms(); 
      setTimeout(() => {
        window.location.reload();
      }, 500);
    } catch (e) {
      ElMessage.error('删除失败');
    }
  }).catch(() => {});
};
</script>

<style scoped>
.admin-container {
  max-width: 900px;
}
.card-header {
  font-weight: 600;
  display: flex;
  justify-content: space-between;
  align-items: center;
}
</style>