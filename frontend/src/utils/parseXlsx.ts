import * as XLSX from 'xlsx';
import type {
  FieldType, FieldSchema, FormSchema,
  ParseIssue, ParseResult, ParseMeta,
} from '@/types/form';

const TYPE_ENUM: FieldType[] = [
  'text', 'textarea', 'number', 'email', 'phone',
  'date', 'select', 'radio', 'checkbox', 'switch', 'image',
];
const WITH_OPTIONS: FieldType[] = ['select', 'radio', 'checkbox'];
const RESERVED = new Set(['id', 'created_at', 'updated_at', '__proto__', 'constructor']);
const FIELD_RE = /^[a-zA-Z][a-zA-Z0-9_]{0,63}$/;

const KNOWN_COLS = new Set([
  'field', 'label', 'type', 'required', 'options', 'default', 'placeholder',
  'maxlength', 'min', 'max', 'pattern', 'patternmsg', 'order',
  'listvisible', 'detailvisible', 'filterable', 'width', 'colspan', 'group',
]);

// 中英文表头映射字典
const HEADER_MAP: Record<string, string> = {
  '字段名': 'field', 'field': 'field',
  '标签': 'label', '标签名': 'label', 'label': 'label',
  '类型': 'type', 'type': 'type',
  '必填': 'required', 'required': 'required',
  '选项': 'options', 'options': 'options',
  '默认值': 'default', 'default': 'default',
  '占位符': 'placeholder', 'placeholder': 'placeholder',
  '最大长度': 'maxlength', 'maxlength': 'maxlength',
  '最小值': 'min', 'min': 'min',
  '最大值': 'max', 'max': 'max',
  '正则': 'pattern', 'pattern': 'pattern',
  '正则提示': 'patternmsg', 'patternmsg': 'patternmsg',
  '排序': 'order', 'order': 'order',
  '列表可见': 'listvisible', 'listvisible': 'listvisible',
  '详情可见': 'detailvisible', 'detailvisible': 'detailvisible',
  '可筛选': 'filterable', 'filterable': 'filterable',
  '列宽': 'width', 'width': 'width',
  '栅格宽度': 'colspan', 'colspan': 'colspan',
  '分组': 'group', 'group': 'group',
};

export function parseFormXlsx(buf: ArrayBuffer, meta: ParseMeta): ParseResult {
  const issues: ParseIssue[] = [];
  const fatal = (code: string, message: string, row?: number) =>
    issues.push({ code, level: 'fatal', message, row });
  const warn = (code: string, message: string, row?: number) =>
    issues.push({ code, level: 'warning', message, row });

  let wb: XLSX.WorkBook;
  try {
    wb = XLSX.read(buf, { type: 'array' });
  } catch {
    fatal('E001', '解析失败：文件不是有效的 xlsx');
    return { schema: null, issues };
  }

  const sheetName = wb.SheetNames.find((n) => n.trim() === '_schema');
  if (!sheetName) {
    fatal('E001', '未找到 `_schema` 工作表，请确认 Sheet 名称（大小写敏感）');
    return { schema: null, issues };
  }
  const sheet = wb.Sheets[sheetName];
  const rows: any[][] = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: '',
    blankrows: true,
  });

  const headerRow = rows[0] ?? [];
  if (headerRow.every((c) => String(c ?? '').trim() === '')) {
    fatal('E002', '`_schema` 为空或缺少表头');
    return { schema: null, issues };
  }

  const colIndex: Record<string, number> = {};
  const unknownCols: string[] = [];
  headerRow.forEach((c, i) => {
    const rawKey = String(c ?? '').trim();
    if (!rawKey) return;
    // 先查中文映射，没有再转小写
    const key = HEADER_MAP[rawKey] || rawKey.toLowerCase();
    colIndex[key] = i;
    if (!KNOWN_COLS.has(key)) unknownCols.push(rawKey);
  });
  if (unknownCols.length) {
    warn('W001', `存在未识别列，已忽略：${unknownCols.join(', ')}`);
  }
  for (const need of ['field', 'label', 'type']) {
    if (colIndex[need] === undefined) {
      fatal('E003', `缺少必填列：${need}`);
    }
  }
  if (issues.some((i) => i.level === 'fatal')) {
    return { schema: null, issues };
  }

  const fields: FieldSchema[] = [];
  const seenFields = new Set<string>();
  const dataRows = rows.slice(1);

  dataRows.forEach((row, i) => {
    const excelRow = i + 2;
    if (!row || row.every((c) => String(c ?? '').trim() === '')) return;

    const cell = (name: string): string => {
      const idx = colIndex[name];
      if (idx === undefined) return '';
      return String(row[idx] ?? '').trim();
    };
    const rowFatal = (code: string, msg: string) => fatal(code, msg, excelRow);

    const field = cell('field');
    if (!field) { rowFatal('E004', 'field 为空'); return; }
    if (!FIELD_RE.test(field)) {
      rowFatal('E004', `field "${field}" 不合法，须以字母开头，仅含字母数字下划线`);
      return;
    }
    if (RESERVED.has(field)) {
      rowFatal('E004', `field "${field}" 为保留字`);
      return;
    }
    if (seenFields.has(field)) {
      rowFatal('E005', `field "${field}" 重复`);
      return;
    }

    const label = cell('label');
    if (!label) { rowFatal('E008', 'label 为空'); return; }

    const rawType = cell('type').toLowerCase();
    if (!TYPE_ENUM.includes(rawType as FieldType)) {
      rowFatal('E006', `type "${cell('type')}" 不支持，可选：${TYPE_ENUM.join('/')}`);
      return;
    }
    const type = rawType as FieldType;

    let options: { label: string; value: string }[] | undefined;
    const rawOptions = cell('options');
    if (WITH_OPTIONS.includes(type)) {
      if (!rawOptions) {
        rowFatal('E007', `type "${type}" 必须填写 options`);
        return;
      }
      const parsed = parseOptions(rawOptions, excelRow, issues);
      if (!parsed) return;
      options = parsed;
    } else if (rawOptions) {
      warn('W001', `type "${type}" 不支持 options，已忽略`, excelRow);
    }

    let defaultValue: string | undefined;
    const rawDefault = cell('default');
    if (rawDefault) {
      if (options) {
        if (options.some((o) => o.value === rawDefault)) defaultValue = rawDefault;
        else warn('W003', `default "${rawDefault}" 不在 options 内，已丢弃`, excelRow);
      } else {
        defaultValue = rawDefault;
      }
    }

    let pattern: string | undefined;
    let patternMsg: string | undefined;
    const rawPattern = cell('pattern');
    if (rawPattern) {
      try {
        new RegExp(rawPattern);
        pattern = rawPattern;
        patternMsg = cell('patternmsg') || `${label}格式不正确`;
      } catch {
        warn('W006', `pattern "${rawPattern}" 不是合法正则，已丢弃`, excelRow);
      }
    }

    // 自由栅格跨度：1~24 任意整数
    let colSpan = 24;
    const rawSpan = cell('colspan');
    if (rawSpan) {
      const n = Number(rawSpan);
      if (Number.isInteger(n) && n >= 1 && n <= 24) {
        colSpan = n;
      } else {
        warn('W005', `colSpan "${rawSpan}" 非法（需为 1~24 的整数），已降级为 24`, excelRow);
      }
    }
    // textarea 未显式填跨度时默认独占一行
    if (type === 'textarea' && !rawSpan) {
      colSpan = 24;
    }

    const num = (name: string): number | undefined => {
      const raw = cell(name);
      if (!raw) return undefined;
      const n = Number(raw);
      return Number.isFinite(n) ? n : undefined;
    };

    const orderRaw = num('order');
    const widthRaw = num('width');

    fields.push({
      field,
      label,
      type,
      required: parseBool(cell('required'), excelRow, issues),
      options,
      defaultValue,
      placeholder: cell('placeholder') || undefined,
      maxLength: num('maxlength'),
      min: num('min'),
      max: num('max'),
      pattern,
      patternMsg,
      order: orderRaw ?? excelRow * 10,
      listVisible: parseBoolDefault(cell('listvisible'), true, excelRow, issues),
      detailVisible: parseBoolDefault(cell('detailvisible'), true, excelRow, issues),
      filterable: parseBool(cell('filterable'), excelRow, issues),
      width: widthRaw ?? 140,
      colSpan,
      group: cell('group') || undefined,
      sourceRow: excelRow,
    });
    seenFields.add(field);
  });

  if (fields.length > 100) {
    fatal('E009', `字段数 ${fields.length} 超过上限 100`);
  }
  if (fields.length === 0 && !issues.some((i) => i.level === 'fatal')) {
    fatal('E009', '未解析到任何字段，请检查 `_schema` 数据行');
  }

  if (issues.some((i) => i.level === 'fatal')) {
    return { schema: null, issues };
  }
  fields.sort((a, b) => a.order - b.order || a.sourceRow - b.sourceRow);

  // 按最终渲染顺序校验每行栅格组合是否刚好凑成 24
  let rowSum = 0;
  fields.forEach((f) => {
    rowSum += f.colSpan;
    if (rowSum > 24) {
      warn('W007', `字段 "${f.label}" 所在行栅格总跨度超过 24（当前累计 ${rowSum}），会导致自动换行`, f.sourceRow);
      rowSum = f.colSpan;
    } else if (rowSum === 24) {
      rowSum = 0;
    }
  });
  if (rowSum > 0) {
    warn('W008', `最后一行栅格总跨度为 ${rowSum}，不足 24，页面右侧可能会留白`);
  }

  const schema: FormSchema = {
    formId: meta.formId,
    name: meta.name,
    version: meta.version ?? 1,
    fields,
    publishedAt: new Date().toISOString(),
    warnings: issues.filter((i) => i.level === 'warning').map((i) => i.message),
  };
  return { schema, issues };
}

function parseOptions(
  raw: string,
  row: number,
  issues: ParseIssue[],
): { label: string; value: string }[] | null {
  const fail = (code: string, msg: string) => {
    issues.push({ code, level: 'fatal', message: msg, row });
    return null;
  };

  let text = raw;
  if (text.includes('，')) {
    text = text.replace(/，/g, ',');
    issues.push({
      code: 'W004', level: 'warning',
      message: '检测到中文逗号，已自动纠正为英文逗号', row,
    });
  }
  const items = text.split(',').map((s) => s.trim()).filter(Boolean);
  if (items.length === 0) return fail('E007', 'options 为空');
  if (items.length > 100) return fail('E007', `options 数量 ${items.length} 超过上限 100`);

  const out: { label: string; value: string }[] = [];
  const seen = new Set<string>();
  for (const item of items) {
    const idx = item.indexOf(':');
    const label = idx === -1 ? item : item.slice(0, idx).trim();
    const value = idx === -1 ? item : item.slice(idx + 1).trim();
    if (!label) return fail('E007', `options 项 "${item}" 的 label 为空`);
    if (label.length > 30) return fail('E007', `options 项 "${label}" 超过 30 字符`);
    if (seen.has(value)) return fail('E007', `options 值 "${value}" 重复`);
    seen.add(value);
    out.push({ label, value });
  }
  return out;
}

function parseBool(raw: string, row: number, issues: ParseIssue[]): boolean {
  return parseBoolDefault(raw, false, row, issues);
}

function parseBoolDefault(
  raw: string,
  dft: boolean,
  row: number,
  issues: ParseIssue[],
): boolean {
  if (!raw) return dft;
  const v = raw.toLowerCase();
  if (['true', '1', '是', 'y', 'yes'].includes(v)) return true;
  if (['false', '0', '否', 'n', 'no'].includes(v)) return false;
  issues.push({
    code: 'W002', level: 'warning',
    message: `布尔值 "${raw}" 写法不规范，已按 ${dft} 处理`, row,
  });
  return dft;
}