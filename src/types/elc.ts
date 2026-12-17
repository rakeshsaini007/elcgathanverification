export type SheetName = 'Govt_School' | 'Private_School';

export type ElcFormationOption = '' | 'Yes' | 'No';

export interface SchoolRecord {
  sNo: string;
  udiseCode: string;
  schoolName: string;
  hosName: string;
  hosMobile: string;
  elcFormed: string;
  referenceId: string;
}

export interface LookupResponse {
  ok: boolean;
  found: boolean;
  sheetName?: SheetName;
  rowNumber?: number;
  school?: SchoolRecord;
  message?: string;
  error?: string;
}

export interface SubmitResponse {
  ok: boolean;
  message?: string;
  sheetName?: SheetName;
  rowNumber?: number;
  school?: SchoolRecord;
  error?: string;
}

export interface PingResponse {
  ok: boolean;
  message?: string;
  availableSheets?: string[];
  error?: string;
}

export interface CheckRefResponse {
  ok: boolean;
  isDuplicate: boolean;
  conflict?: {
    sheetName: SheetName;
    rowNumber: number;
    udiseCode: string;
    schoolName: string;
  };
  message?: string;
  error?: string;
}

export interface SubmissionHistoryItem {
  id: string;
  udiseCode: string;
  schoolName: string;
  sheetName: SheetName;
  rowNumber: number;
  referenceId: string;
  submittedAt: string;
}
