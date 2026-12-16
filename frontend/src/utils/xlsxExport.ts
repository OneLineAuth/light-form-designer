import * as XLSX from 'xlsx';
import type { FormSchema } from '@/types/form';

const BASE_SCHEMA_COLS = [
  '字段名', '标签名', '类型', '必填', '选项', '栅格宽度',
];

const OPTIONAL_SCHEMA_COLS = [
  '数据源', '默认值', '占位符', '最大长度', '最小值', '最大值',
  '正则', '正则提示', '排序', '列表可见', '详情可见',
  '可筛选', '列宽', '分组',
];

const RULE_BASE_COLS = ['目标字段', '动作', '条件'];
const RULE_FULL_COLS = ['规则ID', '目标字段', '动作', '条件'];

const SERVICE_BASE_COLS = ['服务ID', '类型', 'URL'];
const SERVICE_FULL_COLS = [
  '服务ID', '名称', '类型', '方法', 'URL', '触发时机',
  '返回路径', '标签字段', '值字段', '鉴权配置',
];

const DICT_HEADERS = [
  '所属Sheet', '列名', '内部键', '是否必填', '枚举值/格式', '说明', '示例',
];

const DICT_ROWS: any[][] = [
  ['_schema', '字段名', 'field', '是', '字母开头，仅字母数字下划线', '字段唯一键，发布后不建议修改', 'name'],
  ['_schema', '标签名', 'label', '是', '文本', '页面显示名称', '姓名'],
  ['_schema', '类型', 'type', '是', 'text/textarea/number/email/phone/date/select/radio/checkbox/switch/image', '控件类型', 'select'],
  ['_schema', '必填', 'required', '否', 'true/false/是/否/1/0，默认 false', '是否必填', 'true'],
  ['_schema', '选项', 'options', '条件必填', '标签:值,英文逗号分隔', 'select/radio/checkbox 必填，除非用数据源', '男:1,女:2'],
  ['_schema', '数据源', 'optionssource', '条件必填', '引用 _services 的服务ID', '远程下拉时使用', 's_city'],
  ['_schema', '默认值', 'default', '否', '需在选项值域内', '默认值', '1'],
  ['_schema', '占位符', 'placeholder', '否', '文本', '输入提示', '请输入姓名'],
  ['_schema', '最大长度', 'maxlength', '否', '整数', '文本最大长度', '50'],
  ['_schema', '最小值', 'min', '否', '数字', '数值下限', '0'],
  ['_schema', '最大值', 'max', '否', '数字', '数值上限', '120'],
  ['_schema', '正则', 'pattern', '否', '正则表达式', '文本校验', '^1[3-9]\\d{9}$'],
  ['_schema', '正则提示', 'patternmsg', '否', '文本', '正则不通过提示', '手机号格式不正确'],
  ['_schema', '排序', 'order', '否', '整数，升序', '不填按 Excel 行序', '10'],
  ['_schema', '列表可见', 'listvisible', '否', '布尔，默认 true', '是否作为列表列', 'true'],
  ['_schema', '详情可见', 'detailvisible', '否', '布尔，默认 true', '是否在详情/打印展示', 'true'],
  ['_schema', '可筛选', 'filterable', '否', '布尔，默认 false', '是否进入高级筛选', 'true'],
  ['_schema', '列宽', 'width', '否', '整数，默认 140', '列表列宽（px）', '140'],
  ['_schema', '栅格宽度', 'colspan', '否', '1~24 整数，默认 24', '8=三列，12=两列，24=单列', '12'],
  ['_schema', '分组', 'group', '否', '文本', '预留分组', '基本信息'],
  ['_rules', '规则ID', 'id', '否', '文本', '不填自动 r{行号}', 'r1'],
  ['_rules', '目标字段', 'target', '是', '字段名或中文标签名', '被控制的字段', 'phone'],
  ['_rules', '动作', 'action', '是', 'visible/hidden/required/optional', '显隐或必填控制', 'required'],
  ['_rules', '条件', 'condition', '是', '字段 == 值 / != / in (...)/ not in (...)', '声明式条件', 'type in (1,2)'],
  ['_services', '服务ID', 'id', '是', '字母数字下划线', '供字段数据源引用', 's_city'],
  ['_services', '名称', 'name', '否', '文本', '默认同服务ID', '城市列表'],
  ['_services', '类型', 'type', '是', 'datasource/webhook', '远程数据源/提交后推送', 'datasource'],
  ['_services', '方法', 'method', '否', 'GET/POST', 'datasource 默认 GET，webhook 默认 POST', 'GET'],
  ['_services', 'URL', 'url', '是', 'http/https 地址', '支持 {字段名} 占位符', 'https://example.com/api?province={province}'],
  ['_services', '触发时机', 'trigger', '否', 'load/submit', 'datasource 默认 load，webhook 默认 submit', 'load'],
  ['_services', '返回路径', 'listpath', '否', '点路径，如 data.items', '不填默认尝试 data.items/items/根数组', 'data.items'],
  ['_services', '标签字段', 'labelfield', '否', '文本，默认 label', '返回项的显示字段', 'label'],
  ['_services', '值字段', 'valuefield', '否', '文本，默认 value', '返回项的值字段', 'value'],
  ['_services', '鉴权配置', 'authprofile', '否', '引用 secrets.json 配置名', '后端代理注入鉴权', 'apifox_mock'],
];

const ENUM_HEADERS = ['枚举组', '枚举值', '说明'];
const ENUM_ROWS: any[][] = [
  ['字段类型', 'text, textarea, number, email, phone, date, select, radio, checkbox, switch, image', '_schema.类型'],
  ['布尔值', 'true, false, 是, 否, 1, 0, y, n', '布尔列写法'],
  ['规则动作', 'visible, hidden, required, optional', '_rules.动作'],
  ['服务类型', 'datasource, webhook', '_services.类型'],
  ['触发时机', 'load, submit', '_services.触发时机'],
];

const setCols = (ws: XLSX.WorkSheet, widths: number[]) => {
  ws['!cols'] = widths.map((wch) => ({ wch }));
};

const appendDictSheet = (wb: XLSX.WorkBook) => {
  const aoa: any[][] = [
    DICT_HEADERS,
    ...DICT_ROWS,
    [],
    ENUM_HEADERS,
    ...ENUM_ROWS,
  ];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  setCols(ws, [12, 18, 16, 10, 40, 46, 28]);
  XLSX.utils.book_append_sheet(wb, ws, '_dict');
};

/**
 * 1. 下载空白模板：精简版 + 字典
 */
export const downloadBlankTemplate = () => {
  const wb = XLSX.utils.book_new();

  const schemaData = [
    BASE_SCHEMA_COLS,
    ['name', '姓名', 'text', 'true', '', '12'],
    ['type', '人员分类', 'select', 'true', '月嫂:1,育婴师:2', '12'],
    ['remark', '备注', 'textarea', 'false', '', '24'],
  ];
  const wsSchema = XLSX.utils.aoa_to_sheet(schemaData);
  setCols(wsSchema, [16, 16, 14, 10, 28, 12]);
  XLSX.utils.book_append_sheet(wb, wsSchema, '_schema');

  const rulesData = [
    RULE_BASE_COLS,
    ['remark', 'hidden', 'type == 1'],
  ];
  const wsRules = XLSX.utils.aoa_to_sheet(rulesData);
  setCols(wsRules, [16, 14, 30]);
  XLSX.utils.book_append_sheet(wb, wsRules, '_rules');

  const servicesData = [
    SERVICE_BASE_COLS,
    ['s_city', 'datasource', 'https://example.com/api/cities?province={province}'],
  ];
  const wsServices = XLSX.utils.aoa_to_sheet(servicesData);
  setCols(wsServices, [16, 16, 60]);
  XLSX.utils.book_append_sheet(wb, wsServices, '_services');

  appendDictSheet(wb);

  XLSX.writeFile(wb, '空白表单模板.xlsx');
};

/**
 * 2. 下载当前表单配置：按实际使用情况动态带可选列，避免重传丢失
 */
export const downloadFormConfig = (schema: FormSchema) => {
  const wb = XLSX.utils.book_new();
  const fields = schema.fields || [];

  const hasOptionsSource = fields.some((f) => !!f.optionsSource);
  const hasDefault = fields.some((f) => f.defaultValue !== undefined && f.defaultValue !== '');
  const hasPlaceholder = fields.some((f) => !!f.placeholder);
  const hasMaxLength = fields.some((f) => f.maxLength !== undefined);
  const hasMin = fields.some((f) => f.min !== undefined);
  const hasMax = fields.some((f) => f.max !== undefined);
  const hasPattern = fields.some((f) => !!f.pattern);
  const hasCustomOrder = fields.some((f) => f.order !== f.sourceRow * 10);
  const hasListVisible = fields.some((f) => f.listVisible === false);
  const hasDetailVisible = fields.some((f) => f.detailVisible === false);
  const hasFilterable = fields.some((f) => f.filterable === true);
  const hasWidth = fields.some((f) => f.width !== 140);
  const hasGroup = fields.some((f) => !!f.group);

  const schemaCols = [...BASE_SCHEMA_COLS];

  const pushIf = (cond: boolean, col: string) => {
    if (cond && !schemaCols.includes(col)) schemaCols.push(col);
  };

  pushIf(hasOptionsSource, '数据源');
  pushIf(hasDefault, '默认值');
  pushIf(hasPlaceholder, '占位符');
  pushIf(hasMaxLength, '最大长度');
  pushIf(hasMin, '最小值');
  pushIf(hasMax, '最大值');
  pushIf(hasPattern, '正则');
  pushIf(hasPattern, '正则提示');
  pushIf(hasCustomOrder, '排序');
  pushIf(hasListVisible, '列表可见');
  pushIf(hasDetailVisible, '详情可见');
  pushIf(hasFilterable, '可筛选');
  pushIf(hasWidth, '列宽');
  pushIf(hasGroup, '分组');

  const getFieldValue = (f: any, col: string): any => {
    switch (col) {
      case '字段名': return f.field;
      case '标签名': return f.label;
      case '类型': return f.type;
      case '必填': return f.required ? 'true' : 'false';
      case '选项':
        return (f.options || []).map((o: any) => `${o.label}:${o.value}`).join(',');
      case '栅格宽度': return f.colSpan;
      case '数据源': return f.optionsSource || '';
      case '默认值': return f.defaultValue || '';
      case '占位符': return f.placeholder || '';
      case '最大长度': return f.maxLength ?? '';
      case '最小值': return f.min ?? '';
      case '最大值': return f.max ?? '';
      case '正则': return f.pattern || '';
      case '正则提示': return f.patternMsg || '';
      case '排序': return f.order;
      case '列表可见': return f.listVisible ? 'true' : 'false';
      case '详情可见': return f.detailVisible ? 'true' : 'false';
      case '可筛选': return f.filterable ? 'true' : 'false';
      case '列宽': return f.width;
      case '分组': return f.group || '';
      default: return '';
    }
  };

  const schemaRows = [
    schemaCols,
    ...fields.map((f) => schemaCols.map((col) => getFieldValue(f, col))),
  ];
  const wsSchema = XLSX.utils.aoa_to_sheet(schemaRows);
  setCols(wsSchema, schemaCols.map((c) => (c === '选项' ? 28 : 16)));
  XLSX.utils.book_append_sheet(wb, wsSchema, '_schema');

  if (schema.rules && schema.rules.length > 0) {
    const ruleRows = [
      RULE_FULL_COLS,
      ...schema.rules.map((r) => [r.id, r.target, r.action, r.condition]),
    ];
    const wsRules = XLSX.utils.aoa_to_sheet(ruleRows);
    setCols(wsRules, [12, 16, 14, 32]);
    XLSX.utils.book_append_sheet(wb, wsRules, '_rules');
  } else {
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([RULE_BASE_COLS]),
      '_rules',
    );
  }

  if (schema.services && schema.services.length > 0) {
    const serviceRows = [
      SERVICE_FULL_COLS,
      ...schema.services.map((s) => [
        s.id, s.name, s.type, s.method, s.url,
        s.trigger, s.listPath || '', s.labelField || '', s.valueField || '',
        (s as any).authProfile || '',
      ]),
    ];
    const wsServices = XLSX.utils.aoa_to_sheet(serviceRows);
    setCols(wsServices, [14, 16, 14, 10, 60, 12, 18, 12, 12, 16]);
    XLSX.utils.book_append_sheet(wb, wsServices, '_services');
  } else {
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.aoa_to_sheet([SERVICE_BASE_COLS]),
      '_services',
    );
  }

  appendDictSheet(wb);
  XLSX.writeFile(wb, `${schema.name}_配置.xlsx`);
};

/**
 * 3. 导出表单数据
 */
export const exportFormData = (schema: FormSchema, records: any[]) => {
  const wb = XLSX.utils.book_new();
  const headers = schema.fields.map((f) => f.label);

  const dataRows = records.map((record) => {
    return schema.fields.map((f) => {
      const val = record.data[f.field];
      if (val === undefined || val === null || val === '') return '';

      if (['select', 'radio'].includes(f.type) && f.options) {
        const opt = f.options.find((o) => o.value === String(val));
        return opt ? opt.label : val;
      }

      if (f.type === 'checkbox' && Array.isArray(val)) {
        return val
          .map((v) => f.options?.find((o) => o.value === v)?.label || v)
          .join('、');
      }

      if (f.type === 'image') return val;
      return String(val);
    });
  });

  const ws = XLSX.utils.aoa_to_sheet([headers, ...dataRows]);

  schema.fields.forEach((field, colIndex) => {
    if (field.type !== 'image') return;

    for (let rowIndex = 1; rowIndex <= records.length; rowIndex++) {
      const cellAddress = XLSX.utils.encode_cell({ r: rowIndex, c: colIndex });
      const cell = ws[cellAddress];

      if (cell && cell.v) {
        const imagePath = String(cell.v);
        const origin = window.location.origin;
        const fullUrl = imagePath.startsWith('http')
          ? imagePath
          : `${origin}${imagePath}`;

        cell.v = '点击查看图片';
        cell.l = {
          Target: fullUrl,
          Tooltip: '点击在浏览器中打开图片',
        };
        cell.s = {
          font: { color: { rgb: '0563C1' }, underline: true },
        };
      }
    }
  });

  XLSX.utils.book_append_sheet(wb, ws, '数据');
  XLSX.writeFile(wb, `${schema.name}_数据导出.xlsx`);
};

/**
 * 4. 从 Excel 解析导入数据
 */
export const parseDataExcel = async (
  file: File,
  schema: FormSchema,
): Promise<Record<string, any>[]> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];

        const rows = XLSX.utils.sheet_to_json<any>(ws, { header: 1 });
        if (rows.length <= 1) return resolve([]);

        const headers = rows[0] as string[];
        const dataRows = rows.slice(1);
        const result: Record<string, any>[] = [];

        const headerToField: Record<
          string,
          { field: string; type: string; options?: any }
        > = {};

        schema.fields.forEach((f) => {
          headerToField[f.label] = {
            field: f.field,
            type: f.type,
            options: f.options,
          };
        });

        dataRows.forEach((row) => {
          const recordData: Record<string, any> = {};

          headers.forEach((header, index) => {
            const mapping = headerToField[header];
            if (!mapping) return;

            const cellValue = row[index];
            if (cellValue === undefined || cellValue === null) return;

            const { field, type, options } = mapping;

            if (['select', 'radio'].includes(type) && options) {
              const opt = options.find((o) => o.label === String(cellValue));
              recordData[field] = opt ? opt.value : cellValue;
            } else if (type === 'checkbox' && options) {
              const strVal = String(cellValue);
              if (!strVal) {
                recordData[field] = [];
                return;
              }
              const vals = strVal.split('、').map((s) => s.trim());
              recordData[field] = vals.map(
                (v) => options.find((o) => o.label === v)?.value || v,
              );
            } else if (type === 'switch') {
              recordData[field] =
                String(cellValue) === '是' ||
                cellValue === true ||
                String(cellValue).toLowerCase() === 'true';
            } else if (type === 'number') {
              recordData[field] = Number(cellValue);
            } else {
              recordData[field] = String(cellValue);
            }
          });

          result.push(recordData);
        });

        resolve(result);
      } catch (err) {
        reject(err);
      }
    };

    reader.onerror = reject;
    reader.readAsArrayBuffer(file);
  });
};