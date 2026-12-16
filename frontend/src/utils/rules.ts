import type { ParsedCondition } from '@/types/form';

/**
 * 支持的条件语法：
 * field == value
 * field != value
 * field in (a,b,c)
 * field not in (a,b,c)
 * value 支持 '' / "" 表示空字符串
 */
export function parseCondition(raw: string): ParsedCondition | null {
  const text = raw.trim();
  if (!text) return null;

  const inMatch = text.match(/^([^=!]+?)\s+(not\s+)?in\s*\((.+)\)$/i);
  if (inMatch) {
    const field = inMatch[1].trim();
    const isNot = !!inMatch[2];
    const valuesRaw = inMatch[3];
    const values = valuesRaw
      .replace(/，/g, ',')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (!field || values.length === 0) return null;

    return {
      field,
      op: isNot ? 'not_in' : 'in',
      values,
      raw: text,
    };
  }

  const eqMatch = text.match(/^([^=!]+?)\s*(==|!=)\s*(.*)$/);
  if (eqMatch) {
    const field = eqMatch[1].trim();
    const op = eqMatch[2] as '==' | '!=';
    let value = eqMatch[3].trim();

    if (
      (value.startsWith("'") && value.endsWith("'")) ||
      (value.startsWith('"') && value.endsWith('"'))
    ) {
      value = value.slice(1, -1);
    }

    if (!field) return null;

    return {
      field,
      op,
      value,
      raw: text,
    };
  }

  return null;
}

export function evaluateCondition(
  cond: ParsedCondition,
  formData: Record<string, any>,
): boolean {
  const raw = formData[cond.field];
  const val = Array.isArray(raw)
    ? raw.join(',')
    : raw === undefined || raw === null
      ? ''
      : String(raw);

  switch (cond.op) {
    case '==':
      return val === (cond.value ?? '');
    case '!=':
      return val !== (cond.value ?? '');
    case 'in':
      return (cond.values || []).includes(val);
    case 'not_in':
      return !(cond.values || []).includes(val);
    default:
      return false;
  }
}