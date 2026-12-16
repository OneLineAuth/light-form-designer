import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import { parseFormXlsx } from './parseXlsx';

function buildXlsx(sheets: Record<string, any[][]>): ArrayBuffer {
  const wb = XLSX.utils.book_new();
  for (const [name, aoa] of Object.entries(sheets)) {
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), name);
  }
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
}

const META = { formId: 'test_form', name: '测试表单' };
const HEAD = ['field', 'label', 'type', 'required', 'options', 'placeholder', 'listVisible', 'colSpan'];

const codes = (r: ReturnType<typeof parseFormXlsx>) => r.issues.map((i) => i.code);

describe('parseFormXlsx', () => {
  it('正常 3 字段', () => {
    const buf = buildXlsx({ _schema: [
      HEAD,
      ['name', '客户名称', 'text', 'true', '', '请输入', 'true', '12'],
      ['level', '等级', 'select', 'true', '重要:1,普通:2', '', 'true', '12'],
      ['remark', '备注', 'textarea', 'false', '', '', 'false', '24'],
    ]});
    const r = parseFormXlsx(buf, META);
    expect(r.schema).not.toBeNull();
    expect(r.schema!.fields).toHaveLength(3);
    expect(r.schema!.fields[1].options).toEqual([
      { label: '重要', value: '1' },
      { label: '普通', value: '2' },
    ]);
    expect(r.schema!.fields[0].colSpan).toBe(12);
    expect(r.schema!.fields[2].colSpan).toBe(24);
  });

  it('E001 缺 _schema', () => {
    const buf = buildXlsx({ Sheet1: [['a']] });
    expect(codes(parseFormXlsx(buf, META))).toContain('E001');
  });

  it('E002 空表', () => {
    const buf = buildXlsx({ _schema: [['', '', '']] });
    expect(codes(parseFormXlsx(buf, META))).toContain('E002');
  });

  it('E003 缺 type 列', () => {
    const buf = buildXlsx({ _schema: [['field', 'label'], ['a', 'A']] });
    expect(codes(parseFormXlsx(buf, META))).toContain('E003');
  });

  it('E004 field 非法', () => {
    const buf = buildXlsx({ _schema: [HEAD, ['1name', 'A', 'text']] });
    expect(codes(parseFormXlsx(buf, META))).toContain('E004');
  });

  it('E005 field 重复', () => {
    const buf = buildXlsx({ _schema: [
      HEAD, ['a', 'A', 'text'], ['a', 'B', 'text'],
    ]});
    expect(codes(parseFormXlsx(buf, META))).toContain('E005');
  });

  it('E006 type 非法', () => {
    const buf = buildXlsx({ _schema: [HEAD, ['a', 'A', 'selec']] });
    expect(codes(parseFormXlsx(buf, META))).toContain('E006');
  });

  it('E007 select 缺 options', () => {
    const buf = buildXlsx({ _schema: [HEAD, ['a', 'A', 'select']] });
    expect(codes(parseFormXlsx(buf, META))).toContain('E007');
  });

  it('E008 label 为空', () => {
    const buf = buildXlsx({ _schema: [HEAD, ['a', '', 'text']] });
    expect(codes(parseFormXlsx(buf, META))).toContain('E008');
  });

  it('E009 超 100 行', () => {
    const rows = [HEAD];
    for (let i = 0; i < 101; i++) rows.push([`f${i}`, `L${i}`, 'text']);
    expect(codes(parseFormXlsx(buildXlsx({ _schema: rows }), META))).toContain('E009');
  });

  it('W003 default 越界被丢弃', () => {
    const ws = XLSX.utils.aoa_to_sheet([
      [...HEAD, 'default'],
      ['level', '等级', 'select', 'true', 'A:1,B:2', '', 'true', '24', '9'],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '_schema');
    const b2 = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    const r = parseFormXlsx(b2, META);
    expect(r.schema!.fields[0].defaultValue).toBeUndefined();
    expect(codes(r)).toContain('W003');
  });

  it('W004 中文逗号自动纠正', () => {
    const buf = buildXlsx({ _schema: [
      HEAD, ['level', '等级', 'select', 'true', 'A:1，B:2', '', 'true', '24'],
    ]});
    const r = parseFormXlsx(buf, META);
    expect(r.schema!.fields[0].options).toHaveLength(2);
    expect(codes(r)).toContain('W004');
  });

  it('W005 colSpan 非法降级', () => {
    const buf = buildXlsx({ _schema: [
      HEAD, ['a', 'A', 'text', '', '', '', '', '18'],
    ]});
    const r = parseFormXlsx(buf, META);
    expect(r.schema!.fields[0].colSpan).toBe(24);
    expect(codes(r)).toContain('W005');
  });

  it('空行跳过且行号准确', () => {
    const buf = buildXlsx({ _schema: [
      HEAD,
      ['a', 'A', 'text'],
      ['', '', ''],
      ['1bad', 'B', 'text'],
    ]});
    const r = parseFormXlsx(buf, META);
    const e = r.issues.find((i) => i.code === 'E004');
    expect(e!.row).toBe(4);
  });
  
  it('解析 _rules 联动规则', () => {
    const buf = buildXlsx({
      _schema: [
        HEAD,
        ['type', '人员分类', 'select', 'true', '月嫂:1,育婴师:2', '', 'true', '24'],
        ['phone', '联系电话', 'phone', 'false', '', '', 'true', '24'],
      ],
      _rules: [
        ['规则ID', '目标字段', '动作', '条件'],
        ['r1', '联系电话', 'visible', '人员分类 == 1'],
        ['r2', 'phone', 'required', 'type == 1'],
      ],
    });

    const r = parseFormXlsx(buf, META);
    expect(r.schema).not.toBeNull();
    expect(r.schema!.rules).toHaveLength(2);
    expect(r.schema!.rules![0].target).toBe('phone');
    expect(r.schema!.rules![0].parsed.field).toBe('type');
    expect(r.schema!.rules![1].action).toBe('required');
  });
});