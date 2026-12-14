<template>
  <div class="main-layout">
    <!-- 侧边栏 -->
    <aside class="sidebar" :class="{ 'is-collapsed': isCollapsed }">
      <div class="logo">
        <span v-if="!isCollapsed">{{ globalConfig.systemName }}</span>
        <span v-else>轻</span>
      </div>
      <el-menu
        :default-active="route.path"
        class="menu"
        :collapse="isCollapsed"
        router
        background-color="#304156"
        text-color="#bfcbd9"
        active-text-color="#409EFF"
      >
        <!-- 首页 -->
        <el-menu-item index="/home">
          <el-icon><HomeFilled /></el-icon>
          <template #title>工作台首页</template>
        </el-menu-item>

        <!-- 动态表单菜单 -->
        <el-menu-item
          v-for="item in menuList"
          :key="item.form_id"
          :index="`/f/${item.form_id}`"
        >
          <el-icon><Document /></el-icon>
          <template #title>{{ item.name }}</template>
        </el-menu-item>

        <!-- 表单管理 -->
        <el-menu-item index="/admin/forms">
          <el-icon><Setting /></el-icon>
          <template #title>表单管理</template>
        </el-menu-item>

        <!-- 👇 新增：数据管理 -->
        <el-menu-item index="/admin/data">
          <el-icon><Coin /></el-icon>
          <template #title>数据管理</template>
        </el-menu-item>
      </el-menu>
    </aside>

    <!-- 右侧主体 -->
    <div class="main-container">
      <!-- 顶栏 -->
      <header class="topbar">
        <div class="topbar-left">
          <el-icon class="collapse-btn" @click="toggleCollapse">
            <Expand v-if="isCollapsed" />
            <Fold v-else />
          </el-icon>
          <el-breadcrumb separator="/">
            <el-breadcrumb-item :to="{ path: '/' }">首页</el-breadcrumb-item>
            <el-breadcrumb-item>{{ currentPageTitle }}</el-breadcrumb-item>
          </el-breadcrumb>
        </div>
        
        <!-- 右侧用户操作区 -->
        <div class="topbar-right" style="margin-left: auto;">
          <el-dropdown @command="handleCommand">
            <span class="el-dropdown-link" style="cursor: pointer; display: flex; align-items: center; gap: 4px;">
              {{ currentUser }}
              <el-icon><ArrowDown /></el-icon>
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="logout">退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </header>

      <!-- 内容区 -->
      <main class="content">
        <router-view />
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
// 👇 这里补充了 Coin 图标的引入
import { Document, Setting, Fold, Expand, ArrowDown, HomeFilled, Coin } from '@element-plus/icons-vue';
import { getFormsList } from '@/api/forms';
import { globalConfig } from '@/utils/appConfig';

const route = useRoute();
const router = useRouter();

const isCollapsed = ref(false);
const menuList = ref<{ form_id: string; name: string }[]>([]);

const currentUser = ref(localStorage.getItem('username') || 'admin');

const toggleCollapse = () => {
  isCollapsed.value = !isCollapsed.value;
};

const fetchMenus = async () => {
  try {
    const res = await getFormsList();
    menuList.value = res.data.data;
  } catch (e) {
    console.error('获取菜单失败', e);
  }
};

onMounted(() => {
  fetchMenus();
});

// 动态面包屑
const currentPageTitle = computed(() => {
  if (route.path === '/home') return '工作台';
  if (route.path === '/admin/forms') return '表单管理';
  if (route.path === '/admin/data') return '数据管理'; // 👈 新增路由匹配
  if (route.path.startsWith('/f/')) {
    const formId = route.params.formId as string;
    const target = menuList.value.find((item) => item.form_id === formId);
    return target ? target.name : '加载中...';
  }
  return '';
});

const handleCommand = (command: string) => {
  if (command === 'logout') {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    router.push('/login');
  }
};
</script>

<style scoped>
.main-layout {
  display: flex;
  height: 100vh;
  width: 100vw;
  overflow: hidden;
}

/* 侧边栏 */
.sidebar {
  width: 220px;
  background-color: #304156;
  transition: width 0.3s;
  display: flex;
  flex-direction: column;
}
.sidebar.is-collapsed {
  width: 64px;
}
.logo {
  height: 56px;
  line-height: 56px;
  text-align: center;
  color: #fff;
  font-weight: bold;
  font-size: 16px;
  background-color: #2b3643;
  white-space: nowrap;
  overflow: hidden;
}
.menu {
  border-right: none;
  flex: 1;
}

/* 右侧主体 */
.main-container {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

/* 顶栏 */
.topbar {
  height: 56px;
  background-color: #fff;
  display: flex;
  align-items: center;
  padding: 0 16px;
  box-shadow: 0 1px 4px rgba(0, 21, 41, 0.08);
  z-index: 10;
}
.topbar-left {
  display: flex;
  align-items: center;
  gap: 16px;
}
.collapse-btn {
  font-size: 20px;
  cursor: pointer;
  color: #606266;
}
.collapse-btn:hover {
  color: #409EFF;
}

/* 内容区 */
.content {
  flex: 1;
  padding: 24px;
  overflow-y: auto;
  background-color: #f0f2f5;
}
</style>