<template>
  <el-form
    ref="formRef"
    :model="formData"
    :rules="rules"
    label-position="right"
    label-width="100px"
    class="dynamic-form"
    @submit.prevent
  >
    <el-row :gutter="24">
      <el-col
        v-for="field in schema.fields"
        :key="field.field"
        :span="field.colSpan"
      >
        <el-form-item :label="field.label" :prop="field.field">
          <!-- 文本输入 -->
          <el-input
            v-if="['text', 'email', 'phone'].includes(field.type)"
            v-model="formData[field.field]"
            :placeholder="field.placeholder || `请输入${field.label}`"
            :maxlength="field.maxLength"
            clearable
          />

          <!-- 多行文本 -->
          <el-input
            v-else-if="field.type === 'textarea'"
            v-model="formData[field.field]"
            type="textarea"
            :rows="3"
            :placeholder="field.placeholder || `请输入${field.label}`"
            :maxlength="field.maxLength"
          />

          <!-- 数字输入 -->
          <el-input-number
            v-else-if="field.type === 'number'"
            v-model="formData[field.field]"
            :min="field.min"
            :max="field.max"
            :placeholder="field.placeholder"
            style="width: 100%"
            controls-position="right"
          />

          <!-- 日期选择 -->
          <el-date-picker
            v-else-if="field.type === 'date'"
            v-model="formData[field.field]"
            type="date"
            value-format="YYYY-MM-DD"
            :placeholder="field.placeholder || '请选择日期'"
            style="width: 100%"
          />

          <!-- 下拉选择 -->
          <el-select
            v-else-if="field.type === 'select'"
            v-model="formData[field.field]"
            :placeholder="field.placeholder || '请选择'"
            style="width: 100%"
            clearable
          >
            <el-option
              v-for="opt in field.options"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </el-select>

          <!-- 单选框 -->
          <el-radio-group
            v-else-if="field.type === 'radio'"
            v-model="formData[field.field]"
          >
            <el-radio
              v-for="opt in field.options"
              :key="opt.value"
              :label="opt.value"
            >
              {{ opt.label }}
            </el-radio>
          </el-radio-group>

          <!-- 多选框 -->
          <el-checkbox-group
            v-else-if="field.type === 'checkbox'"
            v-model="formData[field.field]"
          >
            <el-checkbox
              v-for="opt in field.options"
              :key="opt.value"
              :label="opt.value"
            >
              {{ opt.label }}
            </el-checkbox>
          </el-checkbox-group>

          <!-- 开关 -->
          <el-switch
            v-else-if="field.type === 'switch'"
            v-model="formData[field.field]"
          />

          <!-- 图片上传 -->
          <div v-else-if="field.type === 'image'" style="width: 100%">
            <el-image
              v-if="formData[field.field]"
              :src="formData[field.field]"
              style="width: 100px; height: 100px; border-radius: 6px; margin-bottom: 8px; display: block;"
              :preview-src-list="[formData[field.field]]"
              fit="cover"
            />
            <el-upload
              action="/api/upload"
              :show-file-list="false"
              :on-success="(res: any) => handleImageSuccess(field.field, res)"
              :before-upload="beforeImageUpload"
            >
              <el-button size="small" type="primary">上传图片</el-button>
            </el-upload>
          </div>
        </el-form-item>
      </el-col>
    </el-row>

    <!-- 底部操作区 -->
    <div class="form-actions">
      <el-button @click="$emit('cancel')">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSubmit">
        保存
      </el-button>
    </div>
  </el-form>
</template>

<script setup lang="ts">
import { ref, reactive, watch } from 'vue';
import { ElMessage } from 'element-plus';
import type { FormInstance, FormRules } from 'element-plus';
import type { FormSchema, FieldSchema } from '@/types/form';

const props = defineProps<{
  schema: FormSchema;
  modelValue: Record<string, any>;
  submitting?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:modelValue', value: Record<string, any>): void;
  (e: 'submit', value: Record<string, any>): void;
  (e: 'cancel'): void;
}>();

const formRef = ref<FormInstance>();
const formData = reactive<Record<string, any>>({ ...props.modelValue });

// 监听外部传入的数据变化（编辑时回显）
watch(
  () => props.modelValue,
  (val) => {
    Object.assign(formData, val);
  },
  { deep: true }
);

// 监听内部输入变化，同步给父组件
watch(
  formData,
  (val) => {
    emit('update:modelValue', { ...val });
  },
  { deep: true }
);

// 自动生成校验规则
const rules = reactive<FormRules>({});

watch(
  () => props.schema.fields,
  (fields) => {
    const newRules: FormRules = {};
    fields.forEach((field: FieldSchema) => {
      const fieldRules: any[] = [];

      if (field.required) {
        fieldRules.push({
          required: true,
          message: `请填写${field.label}`,
          trigger: ['blur', 'change'],
        });
      }

      if (field.type === 'email') {
        fieldRules.push({
          pattern: /^[\w.-]+@[\w.-]+\.\w+$/,
          message: '邮箱格式不正确',
          trigger: 'blur',
        });
      } else if (field.type === 'phone') {
        fieldRules.push({
          pattern: /^1[3-9]\d{9}$/,
          message: '手机号格式不正确',
          trigger: 'blur',
        });
      } else if (field.pattern) {
        fieldRules.push({
          pattern: new RegExp(field.pattern),
          message: field.patternMsg || `${field.label}格式不正确`,
          trigger: 'blur',
        });
      }

      if (fieldRules.length > 0) {
        newRules[field.field] = fieldRules;
      }
    });
    Object.assign(rules, newRules);
  },
  { immediate: true }
);

const handleSubmit = async () => {
  if (!formRef.value) return;
  await formRef.value.validate((valid) => {
    if (valid) {
      emit('submit', { ...formData });
    }
  });
};

// 图片上传
const handleImageSuccess = (fieldName: string, res: any) => {
  if (res.code === 0) {
    formData[fieldName] = res.data.url;
    ElMessage.success('图片上传成功');
  } else {
    ElMessage.error('图片上传失败');
  }
};

const beforeImageUpload = (file: File) => {
  const isLt2M = file.size / 1024 / 1024 < 2;
  if (!isLt2M) {
    ElMessage.error('图片大小不能超过 2MB!');
    return false;
  }
  return true;
};
</script>

<style scoped>
.dynamic-form {
  max-width: 960px;
  margin: 0 auto;
}

/* 统一标签区域：固定宽度、右对齐、不换行 */
:deep(.el-form-item__label) {
  width: 100px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  justify-content: flex-end;
}

/* 内容区域占满剩余宽度 */
:deep(.el-form-item__content) {
  flex: 1;
  min-width: 0;
}

/* 数字输入框文字左对齐，跟普通输入框保持一致 */
:deep(.el-input-number .el-input__inner) {
  text-align: left;
}

.form-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 32px;
  padding-top: 24px;
  border-top: 1px solid #ebeef5;
}
</style>