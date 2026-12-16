export type FieldType =
  | 'text' | 'textarea' | 'number' | 'email' | 'phone'
  | 'date' | 'select' | 'radio' | 'checkbox' | 'switch'
  | 'image';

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
  optionsSource?: string; // 远程数据源服务 ID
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
  colSpan: number;
  group?: string;
  sourceRow: number;
}

export type RuleAction = 'visible' | 'hidden' | 'required' | 'optional';

export interface ParsedCondition {
  field: string;
  op: '==' | '!=' | 'in' | 'not_in';
  value?: string;
  values?: string[];
  raw: string;
}

export interface FieldRule {
  id: string;
  target: string;
  action: RuleAction;
  condition: string;
  parsed: ParsedCondition;
  sourceRow: number;
}

export type ServiceType = 'datasource' | 'webhook';
export type ServiceTrigger = 'load' | 'submit';

export interface ServiceSchema {
  id: string;
  name: string;
  type: ServiceType;
  method: 'GET' | 'POST';
  url: string;
  trigger: ServiceTrigger;
  listPath?: string;
  labelField?: string;
  valueField?: string;
  sourceRow: number;
}

export interface FormSchema {
  formId: string;
  name: string;
  version: number;
  fields: FieldSchema[];
  rules?: FieldRule[];
  services?: ServiceSchema[];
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