<template>
  <PageContainer title="工作台">
    <div class="welcome-section">
      <h3>欢迎回来，admin 👋</h3>
      <p>请选择一个业务表单开始工作：</p>
    </div>

    <el-row :gutter="20" class="card-list">
      <el-col
        v-for="item in formList"
        :key="item.form_id"
        :xs="24"
        :sm="12"
        :md="8"
        :lg="6"
      >
        <el-card class="form-card" shadow="hover" @click="goToForm(item.form_id)">
          <div class="card-content">
            <div class="icon-box">
              <el-icon :size="28"><Document /></el-icon>
            </div>
            <div class="info">
              <div class="title">{{ item.name }}</div>
              <div class="id">ID: {{ item.form_id }}</div>
            </div>
          </div>
          <div class="card-footer">
            <span>点击进入</span>
            <el-icon><ArrowRight /></el-icon>
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-empty v-if="formList.length === 0" description="暂无表单，请前往表单管理发布" />
  </PageContainer>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { Document, ArrowRight } from '@element-plus/icons-vue';
import PageContainer from '@/components/PageContainer.vue';
import { getFormsList } from '@/api/forms';

const router = useRouter();
const formList = ref<{ form_id: string; name: string }[]>([]);

const fetchForms = async () => {
  try {
    const res = await getFormsList();
    formList.value = res.data.data;
  } catch (e) {
    console.error(e);
  }
};

onMounted(() => {
  fetchForms();
});

const goToForm = (formId: string) => {
  router.push(`/f/${formId}`);
};
</script>

<style scoped>
.welcome-section {
  margin-bottom: 24px;
}
.welcome-section h3 {
  margin: 0 0 8px 0;
  font-size: 20px;
  color: #303133;
}
.welcome-section p {
  margin: 0;
  color: #909399;
  font-size: 14px;
}

.card-list {
  margin-top: 16px;
}

.form-card {
  cursor: pointer;
  border-radius: 8px;
  margin-bottom: 20px;
  transition: all 0.3s;
}
.form-card:hover {
  transform: translateY(-4px);
}

.card-content {
  display: flex;
  align-items: center;
  gap: 16px;
}
.icon-box {
  width: 56px;
  height: 56px;
  background-color: #ecf5ff;
  color: #409EFF;
  border-radius: 8px;
  display: flex;
  justify-content: center;
  align-items: center;
}
.info {
  flex: 1;
  min-width: 0;
}
.title {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.id {
  font-size: 12px;
  color: #909399;
}

.card-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px dashed #ebeef5;
  color: #409EFF;
  font-size: 13px;
}
</style>