<template>
  <div class="login-container">
    <el-card class="login-card" shadow="always">
      <h2 class="title">{{ globalConfig.systemName }}</h2>
      <el-form :model="loginForm" :rules="rules" ref="formRef">
        <el-form-item prop="username">
          <el-input v-model="loginForm.username" placeholder="请输入账号 (admin)" size="large" clearable>
            <template #prefix><el-icon><User /></el-icon></template>
          </el-input>
        </el-form-item>
        <el-form-item prop="password">
          <el-input v-model="loginForm.password" type="password" placeholder="请输入密码 (123456)" size="large" show-password @keyup.enter="handleLogin">
            <template #prefix><el-icon><Lock /></el-icon></template>
          </el-input>
        </el-form-item>
        <el-form-item>
          <el-button type="primary" size="large" style="width: 100%" :loading="loading" @click="handleLogin">
            登 录
          </el-button>
        </el-form-item>
      </el-form>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive } from 'vue';
import { useRouter } from 'vue-router';
import { ElMessage } from 'element-plus';
import { User, Lock } from '@element-plus/icons-vue';
import axios from 'axios';
import { globalConfig } from '@/utils/appConfig';

const router = useRouter();
const formRef = ref();
const loading = ref(false);
const loginForm = reactive({ username: '', password: '' });

const rules = {
  username: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
};

const handleLogin = async () => {
  if (!formRef.value) return;
  await formRef.value.validate(async (valid: boolean) => {
    if (valid) {
      loading.value = true;
      try {
        // 直接请求代理地址
        const res = await axios.post('/api/login', loginForm);
        if (res.data.code === 0) {
          localStorage.setItem('token', res.data.data.token);
          ElMessage.success('登录成功');
          router.push('/'); // 跳转回主页
        }
      } catch (error: any) {
        ElMessage.error(error.response?.data?.detail || '登录失败');
      } finally {
        loading.value = false;
      }
    }
  });
};
</script>

<style scoped>
.login-container {
  height: 100vh;
  display: flex;
  justify-content: center;
  align-items: center;
  background-color: #2d3a4b; /* 深色背景，不依赖全局样式 */
  background-image: linear-gradient(135deg, #2d3a4b 0%, #1f2d3d 100%);
}
.login-card {
  width: 400px;
  border-radius: 8px;
  padding: 20px;
}
.title {
  text-align: center;
  margin-bottom: 30px;
  color: #303133;
  font-weight: 600;
  letter-spacing: 2px;
}
</style>