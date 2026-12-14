export type FieldType =
  | 'text' | 'textarea' | 'number' | 'email' | 'phone'
  | 'date' | 'select' | 'radio' | 'checkbox' | 'switch' | 'image';

export interface FieldOption {
  label: string;
  value: string;
}

export interface FieldSchema {
  field: string;
  label: string;
  type: FieldType;
  required: boolean;
  options?: FieldOption[];
  defaultValue?: string;
  placeholder?: string;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string;
  patternMsg?: string;
  order: number;
  listVisible: boolean;
  detailVisible: boolean;
  filterable?: boolean;
  width: number;
  colSpan: 12 | 24;
  group?: string;
  sourceRow: number;
}

export interface FormSchema {
  formId: string;
  name: string;
  version: number;
  fields: FieldSchema[];
  publishedAt: string;
  warnings: string[];
}

export interface ParseIssue {
  code: string;
  level: 'fatal' | 'warning';
  row?: number;
  message: string;
}

export interface ParseResult {
  schema: FormSchema | null;
  issues: ParseIssue[];
}

export interface ParseMeta {
  formId: string;
  name: string;
  version?: number;
}