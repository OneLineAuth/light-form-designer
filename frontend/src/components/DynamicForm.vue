<template>
  <el-form
    ref="formRef"
    :model="formData"
    :rules="formRules"
    label-position="right"
    label-width="100px"
    class="dynamic-form"
    @submit.prevent
  >
    <el-row :gutter="24">
      <el-col
        v-for="field in visibleFields"
        :key="field.field"
        :span="field.colSpan"
      >
        <el-form-item :label="field.label" :prop="field.field">
          <el-input
            v-if="['text', 'email', 'phone'].includes(field.type)"
            v-model="formData[field.field]"
            :placeholder="field.placeholder || `请输入${field.label}`"
            :maxlength="field.maxLength"
            clearable
          />

          <el-input
            v-else-if="field.type === 'textarea'"
            v-model="formData[field.field]"
            type="textarea"
            :rows="3"
            :placeholder="field.placeholder || `请输入${field.label}`"
            :maxlength="field.maxLength"
          />

          <el-input-number
            v-else-if="field.type === 'number'"
            v-model="formData[field.field]"
            :min="field.min"
            :max="field.max"
            :placeholder="field.placeholder"
            style="width: 100%"
            controls-position="right"
          />

          <el-date-picker
            v-else-if="field.type === 'date'"
            v-model="formData[field.field]"
            type="date"
            value-format="YYYY-MM-DD"
            :placeholder="field.placeholder || '请选择日期'"
            style="width: 100%"
          />

          <el-select
            v-else-if="field.type === 'select'"
            v-model="formData[field.field]"
            :placeholder="field.placeholder || '请选择'"
            :loading="loadingOptions[field.field]"
            style="width: 100%"
            clearable
          >
            <el-option
              v-for="opt in getFieldOptions(field)"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            />
          </el-select>

          <el-radio-group
            v-else-if="field.type === 'radio'"
            v-model="formData[field.field]"
          >
            <el-radio
              v-for="opt in getFieldOptions(field)"
              :key="opt.value"
              :label="opt.value"
            >
              {{ opt.label }}
            </el-radio>
          </el-radio-group>

          <el-checkbox-group
            v-else-if="field.type === 'checkbox'"
            v-model="formData[field.field]"
          >
            <el-checkbox
              v-for="opt in getFieldOptions(field)"
              :key="opt.value"
              :label="opt.value"
            >
              {{ opt.label }}
            </el-checkbox>
          </el-checkbox-group>

          <el-switch
            v-else-if="field.type === 'switch'"
            v-model="formData[field.field]"
          />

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
			  :headers="uploadHeaders"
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

    <div class="form-actions">
      <el-button @click="$emit('cancel')">取消</el-button>
      <el-button type="primary" :loading="submitting" @click="handleSubmit">
        保存
      </el-button>
    </div>
  </el-form>
</template>

<script setup lang="ts">
import { ref, reactive, watch, computed, onMounted } from 'vue';
import { ElMessage } from 'element-plus';
import type { FormInstance, FormRules } from 'element-plus';
import type { FormSchema, FieldSchema, FieldOption } from '@/types/form';
import { evaluateCondition } from '@/utils/rules';
import { invokeDatasource } from '@/api/forms';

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

const dynamicOptions = reactive<Record<string, FieldOption[]>>({});
const loadingOptions = reactive<Record<string, boolean>>({});
const requestSeq = reactive<Record<string, number>>({});

watch(
  () => props.modelValue,
  (val) => {
    Object.assign(formData, val);
  },
  { deep: true }
);

watch(
  formData,
  (val) => {
    emit('update:modelValue', { ...val });
  },
  { deep: true }
);

// -------- 联动规则 --------

const fieldStates = computed<Record<string, { visible: boolean; required: boolean }>>(() => {
  const states: Record<string, { visible: boolean; required: boolean }> = {};
  const rules = props.schema.rules || [];

  props.schema.fields.forEach((field) => {
    let visible = true;
    let required = field.required;

    rules.forEach((rule) => {
      if (rule.target !== field.field) return;
      const match = evaluateCondition(rule.parsed, formData);

      if (rule.action === 'visible') visible = match;
      else if (rule.action === 'hidden') visible = !match;
      else if (rule.action === 'required' && match) required = true;
      else if (rule.action === 'optional' && match) required = false;
    });

    states[field.field] = { visible, required };
  });

  return states;
});

const visibleFields = computed<FieldSchema[]>(() => {
  return props.schema.fields.filter((field) => {
    const state = fieldStates.value[field.field];
    return state ? state.visible : true;
  });
});

const formRules = computed<FormRules>(() => {
  const newRules: FormRules = {};

  props.schema.fields.forEach((field) => {
    const state = fieldStates.value[field.field];
    if (state && !state.visible) return;

    const fieldRules: any[] = [];

    if (state?.required) {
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

  return newRules;
});

watch(
  fieldStates,
  (states) => {
    Object.keys(states).forEach((field) => {
      if (!states[field].visible) {
        formRef.value?.clearValidate(field);
      }
    });
  },
  { deep: true }
);

// -------- 远程数据源 --------

const getFieldOptions = (field: FieldSchema): FieldOption[] => {
  if (field.optionsSource) {
    return dynamicOptions[field.field] || [];
  }
  return field.options || [];
};

const normalizeDependencyField = (dep: string): string => {
  const byKey = props.schema.fields.find((f) => f.field === dep);
  if (byKey) return byKey.field;

  const byLabel = props.schema.fields.find((f) => f.label === dep);
  return byLabel ? byLabel.field : dep;
};

const getServiceDependencies = (field: FieldSchema): string[] => {
  if (!field.optionsSource || !props.schema.services) return [];

  const service = props.schema.services.find((s) => s.id === field.optionsSource);
  if (!service) return [];

  const matches = service.url.match(/\{([^}]+)\}/g) || [];
  return matches.map((m) => normalizeDependencyField(m.slice(1, -1)));
};

const loadDatasource = async (field: FieldSchema) => {
  if (!field.optionsSource || !props.schema.services) return;

  const service = props.schema.services.find((s) => s.id === field.optionsSource);
  if (!service) return;

  const deps = getServiceDependencies(field);
  const params: Record<string, any> = {};

  for (const dep of deps) {
    const value = formData[dep];
    if (value === undefined || value === null || value === '') {
      dynamicOptions[field.field] = [];
      return;
    }
    params[dep] = value;
  }

  const seq = (requestSeq[field.field] || 0) + 1;
  requestSeq[field.field] = seq;
  loadingOptions[field.field] = true;

  try {
    const res = await invokeDatasource(props.schema.formId, service.id, params);
    if (requestSeq[field.field] !== seq) return;

    const items = res.data.data.items || [];
    dynamicOptions[field.field] = items;

    const current = formData[field.field];
    if (current !== undefined && current !== null && current !== '') {
      const exists = items.some((item) => String(item.value) === String(current));
      if (!exists) {
        formData[field.field] = field.type === 'checkbox' ? [] : '';
      }
    }
  } catch (e) {
    if (requestSeq[field.field] === seq) {
      console.error('加载远程数据源失败', e);
      ElMessage.error(`字段「${field.label}」数据源加载失败`);
    }
  } finally {
    if (requestSeq[field.field] === seq) {
      loadingOptions[field.field] = false;
    }
  }
};

onMounted(() => {
  props.schema.fields.forEach((field) => {
    if (field.optionsSource) {
      loadDatasource(field);
    }
  });
});

// 只监听各数据源依赖字段的签名，选择城市不会再触发 s_city
const dependencySignature = computed<Record<string, string>>(() => {
  const sig: Record<string, string> = {};

  props.schema.fields.forEach((field) => {
    if (!field.optionsSource) return;
    const deps = getServiceDependencies(field);
    sig[field.field] = deps.map((d) => String(formData[d] ?? '')).join('|');
  });

  return sig;
});

watch(dependencySignature, (newSig, oldSig) => {
  if (!oldSig) return;

  Object.keys(newSig).forEach((fieldKey) => {
    if (newSig[fieldKey] !== oldSig[fieldKey]) {
      const field = props.schema.fields.find((f) => f.field === fieldKey);
      if (field) {
        loadDatasource(field);
      }
    }
  });
});

// -------- 提交 --------

const handleSubmit = async () => {
  if (!formRef.value) return;
  await formRef.value.validate((valid) => {
    if (valid) {
      const payload: Record<string, any> = {};
      props.schema.fields.forEach((field) => {
        const state = fieldStates.value[field.field];
        if (!state || state.visible) {
          payload[field.field] = formData[field.field];
        }
      });
      emit('submit', payload);
    }
  });
};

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

const uploadHeaders = computed(() => {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
});
</script>

<style scoped>
.dynamic-form {
  max-width: 960px;
  margin: 0 auto;
}

:deep(.el-form-item__label) {
  width: 100px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  justify-content: flex-end;
}

:deep(.el-form-item__content) {
  flex: 1;
  min-width: 0;
}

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