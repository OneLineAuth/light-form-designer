import * as XLSX from 'xlsx';
import type { FormSchema } from '@/types/form';

// 中文表头定义（用于模板下载和配置导出）
const CN_HEADERS = [
  '字段名', '标签名', '类型', '必填', '选项', '默认值', '占位符', 
  '最大长度', '最小值', '最大值', '正则', '正则提示', '排序', 
  '列表可见', '详情可见', '可筛选', '列宽', '栅格宽度'
];

/**
 * 1. 下载空白表单模板
 */
export const downloadBlankTemplate = () => {
  const wb = XLSX.utils.book_new();
  // 加几行示例数据，方便用户依葫芦画瓢
  const wsData = [
    CN_HEADERS,
    ['project_name', '项目名称', 'text', 'true', '', '', '请输入项目名称', '50', '', '', '', '', '10', 'true', 'true', 'true', '140', '12'],
    ['priority', '优先级', 'select', 'true', '高:1,中:2,低:3', '1', '请选择', '', '', '', '', '', '20', 'true', 'true', 'true', '140', '12'],
    ['remark', '备注', 'textarea', 'false', '', '', '选填', '200', '', '', '', '', '30', 'false', 'true', 'false', '140', '24'],
  ];
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  XLSX.utils.book_append_sheet(wb, ws, '_schema');
  XLSX.writeFile(wb, '空白表单模板.xlsx');
};

/**
 * 2. 导出已有表单的配置（Schema）
 */
export const downloadFormConfig = (schema: FormSchema) => {
  const wb = XLSX.utils.book_new();
  
  const dataRows = schema.fields.map(f => {
    // 特殊处理 options，将数组转回 "标签:值" 字符串
    let optionsStr = '';
    if (f.options && f.options.length > 0) {
      optionsStr = f.options.map(o => `${o.label}:${o.value}`).join(',');
    }

    return [
      f.field,
      f.label,
      f.type,
      f.required ? 'true' : 'false',
      optionsStr,
      f.defaultValue || '',
      f.placeholder || '',
      f.maxLength || '',
      f.min || '',
      f.max || '',
      f.pattern || '',
      f.patternMsg || '',
      f.order,
      f.listVisible ? 'true' : 'false',
      f.detailVisible ? 'true' : 'false',
      f.filterable ? 'true' : 'false',
      f.width,
      f.colSpan
    ];
  });

  const wsData = [CN_HEADERS, ...dataRows];
  const ws = XLSX.utils.aoa_to_sheet(wsData);
  XLSX.utils.book_append_sheet(wb, ws, '_schema');
  
  XLSX.writeFile(wb, `${schema.name}_配置.xlsx`);
};

/**
 * 3. 导出表单的所有数据（支持超链接图片）
 */
export const exportFormData = (schema: FormSchema, records: any[]) => {
  const wb = XLSX.utils.book_new();
  
  // 构造表头（用字段的中文 label）
  const headers = schema.fields.map(f => f.label);
  
  // 构造数据行
  const dataRows = records.map(record => {
    return schema.fields.map(f => {
      const val = record.data[f.field];
      if (val === undefined || val === null || val === '') return '';
      
      // 如果是下拉框，翻译成中文
      if (['select', 'radio'].includes(f.type) && f.options) {
        const opt = f.options.find(o => o.value === String(val));
        return opt ? opt.label : val;
      }
      // 多选框
      if (f.type === 'checkbox' && Array.isArray(val)) {
        return val.map(v => f.options?.find(o => o.value === v)?.label || v).join('、');
      }
      // 图片特殊处理：暂时只返回路径，稍后加超链接
      if (f.type === 'image') {
        return val;
      }
      return String(val);
    });
  });

  const wsData = [headers, ...dataRows];
  const ws = XLSX.utils.aoa_to_sheet(wsData);

  // 核心改造：遍历工作表，把图片路径替换成超链接
  schema.fields.forEach((field, colIndex) => {
    if (field.type !== 'image') return;
    
    // 从第二行开始（第一行是表头，索引为0）
    for (let rowIndex = 1; rowIndex <= records.length; rowIndex++) {
      // 获取对应单元格的坐标（如 A2, B2）
      const cellAddress = XLSX.utils.encode_cell({ r: rowIndex, c: colIndex });
      const cell = ws[cellAddress];
      
      // 如果该单元格有值（有图片路径）
      if (cell && cell.v) {
        const imagePath = String(cell.v);
        // 获取当前系统的域名（比如 http://localhost:8000）
        const origin = window.location.origin;
        // 拼接成绝对路径
        const fullUrl = imagePath.startsWith('http') ? imagePath : `${origin}${imagePath}`;
        
        // 把单元格的内容改成“点击查看图片”，并赋予超链接属性
        cell.v = '点击查看图片';
        cell.l = {
          Target: fullUrl,
          Tooltip: '点击在浏览器中打开图片',
        };
        // 稍微改一下字体颜色和样式（Excel 里的超链接默认是蓝色的）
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
 * 4. 从 Excel 中解析数据（用于导入）
 */
export const parseDataExcel = async (file: File, schema: FormSchema): Promise<Record<string, any>[]> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: 'array' });
        const ws = wb.Sheets[wb.SheetNames[0]];
        
        // 把 Excel 转成 JSON 数组
        const rows = XLSX.utils.sheet_to_json<any>(ws, { header: 1 });
        if (rows.length <= 1) {
          return resolve([]); // 只有表头
        }

        const headers = rows[0] as string[];
        const dataRows = rows.slice(1);
        
        const result: Record<string, any>[] = [];

        // 映射中文表头到 field
        const headerToField: Record<string, { field: string, type: string, options?: any }> = {};
        schema.fields.forEach(f => {
          headerToField[f.label] = { field: f.field, type: f.type, options: f.options };
        });

        dataRows.forEach(row => {
          const recordData: Record<string, any> = {};
          headers.forEach((header, index) => {
            const mapping = headerToField[header];
            if (!mapping) return; // 如果 Excel 表头不对应，直接忽略

            let cellValue = row[index];
            if (cellValue === undefined || cellValue === null) return;

            const { field, type, options } = mapping;

            // 把导出的中文 label 转回系统的 value
            if (['select', 'radio'].includes(type) && options) {
              const opt = options.find(o => o.label === String(cellValue));
              recordData[field] = opt ? opt.value : cellValue;
            } else if (type === 'checkbox' && options) {
              const strVal = String(cellValue);
              if (!strVal) { recordData[field] = []; return; }
              const vals = strVal.split('、').map(s => s.trim());
              recordData[field] = vals.map(v => options.find(o => o.label === v)?.value || v);
            } else if (type === 'switch') {
              recordData[field] = String(cellValue) === '是' || cellValue === true || String(cellValue).toLowerCase() === 'true';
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