<template>
  <div class="page-container">
    <!-- 如果有标题或者右侧操作按钮，显示头部 -->
    <div v-if="title || $slots.header" class="header">
      <h2 v-if="title" class="title">{{ title }}</h2>
      <div class="extra">
        <slot name="header"></slot>
      </div>
    </div>
    
    <!-- 内容区 -->
    <div class="body">
      <slot></slot>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  title?: string;
}>();
</script>

<style scoped>
.page-container {
  background-color: #fff;
  border-radius: 8px;
  padding: 24px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
  min-height: 100%;
  box-sizing: border-box;
}
.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  padding-bottom: 16px;
  border-bottom: 1px solid #ebeef5;
}
.title {
  margin: 0;
  font-size: 18px;
  color: #303133;
  font-weight: 600;
}
</style>