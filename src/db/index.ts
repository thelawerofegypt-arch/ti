import Dexie, { type Table } from 'dexie';

export enum CaseStatus {
  DRAFT = 'مسودة',
  UNDER_INSPECTION = 'قيد الفحص',
  UNDER_INVESTIGATION = 'قيد التحقيق',
  BEFORE_BOARD = 'معروض على مجلس',
  FINISHED = 'منتهي',
  CLOSED = 'مغلق',
  ACTIVE_INCOMING = 'واردات متداولة',
  FINISHED_INCOMING = 'الواردات المنتهية',
}

export interface Member {
  id?: number;
  name: string;
  rank: string;
  workplace: string;
  prosecutionId?: number;
  history: { date: string; rank: string; workplace: string }[];
}

export interface Prosecution {
  id?: number;
  name: string;
}

export interface AuditLog {
  id?: number;
  caseId: number;
  userId: string;
  timestamp: Date;
  action: 'إضافة' | 'تعديل' | 'حذف' | 'إغلاق' | 'إعادة فتح';
  field?: string;
  oldValue?: any;
  newValue?: any;
}

export interface Case {
  id?: number;
  status: CaseStatus;
  
  // Incoming (وارد)
  incomingNumber: string;
  incomingDate: string;
  complainant?: string;
  complainantNationalId?: string;
  memberId: number; // المشكو في حقه
  subject: string;
  caseNumber: string;
  caseYear: string;
  prosecutionName: string;
  prosecutionId?: number;
  analysisNumber?: string;
  category: 'فنية' | 'مسلكية';
  decision?: 'فحص' | 'فحص وعرض';
  
  // Inspection (دورة الفحص)
  inspection?: {
    number: string;
    year: string;
    referralDate: string;
    inspectorId: number;
    result: string;
    isClosed: boolean;
  };

  // Written Note (ملحوظة كتابية)
  writtenNote?: {
    text: string;
    outgoingNumber: string;
    outgoingDate: string;
    receivedDate: string;
    objected: boolean;
    isClosed: boolean;
  };

  // Oral Note (ملحوظة شفوية)
  oralNote?: {
    text: string;
    date: string;
    receivedDate: string;
    objected: boolean;
    isClosed: boolean;
  };

  // Merge (ضم)
  mergedInspection?: {
    targetNumber: string;
    targetYear: string;
    date: string;
  };
  mergedInvestigation?: {
    targetNumber: string;
    targetYear: string;
    date: string;
  };

  // Archive/Save (حفظ)
  saveNote?: {
    date: string;
    text: string;
    type: string;
    isClosed: boolean;
  };

  // Objection (اعتراض)
  objection?: {
    incomingNumber: string;
    date: string;
    number: string;
    committeeIds: number[]; // 3 members
    result: string;
    decisionText: string;
    isClosed: boolean;
  };

  // Investigation (تحقيق)
  investigation?: {
    number: string;
    year: string;
    inspectionId?: string;
    type: string;
    subject: string;
    investigatorId: number;
    referredMemberId?: number;
    referredMemberWorkplace?: string;
    referralAuthority: 'رئيس الهيئة' | 'وزير العدل';
    referralDetails: any;
    result: string;
    saveNote?: {
      date: string;
      text: string;
      type: string;
      isClosed: boolean;
    };
    writtenNote?: {
      text: string;
      outgoingNumber: string;
      outgoingDate: string;
      receivedDate: string;
      objected: boolean;
      isClosed: boolean;
    };
    oralNote?: {
      text: string;
      date: string;
      receivedDate: string;
      objected: boolean;
      isClosed: boolean;
    };
    merge?: {
      targetNumber: string;
      targetYear: string;
    };
    alert?: {
      outgoingNumber: string;
      outgoingDate: string;
      receivedDate: string;
      objected: boolean;
      objectionDate?: string;
      objectionNumber?: string;
      sentToCouncilDate?: string;
      councilDecisionDate?: string;
      councilSessionDate?: string;
      objectionResult?: string;
      decisionText?: string;
      isClosed: boolean;
    };
    disciplinaryBoard?: {
      referralDate: string;
      ministerDecisionNumber: string;
      ministerDecisionDate: string;
      caseNumber: string;
      caseYear: string;
      verdictDate: string;
      verdict: string;
      decisionText: string;
      isClosed: boolean;
    };
    objection?: {
      incomingNumber: string;
      date: string;
      number: string;
      committeeIds: number[];
      result: string;
      decisionText: string;
      isClosed: boolean;
    };
    isClosed: boolean;
  };

  // Disciplinary Board (مجلس تأديب)
  board?: {
    type: 'الهيئة العادية' | 'هيئة الصلاحية';
    outgoingNumber: string;
    date: string;
    sessionDate: string;
    verdict: string;
    details: string;
    isClosed: boolean;
  };

  displayTitle?: string;
  createdAt: Date;
  updatedAt: Date;
  
  // Tracking
  reopenHistory?: { date: Date; reason: string; person: string }[];
  referralHistory?: { date: Date; fromMemberId: number; toMemberId: number; reason?: string }[];
}

export class AppDatabase extends Dexie {
  members!: Table<Member>;
  cases!: Table<Case>;
  auditLogs!: Table<AuditLog>;
  prosecutions!: Table<Prosecution>;

  constructor() {
    super('JudicialInspectionDB');
    this.version(5).stores({
      members: '++id, name, rank, workplace, prosecutionId',
      cases: '++id, status, incomingNumber, memberId, caseNumber, caseYear, analysisNumber, createdAt, updatedAt, prosecutionId',
      auditLogs: '++id, caseId, timestamp, action',
      prosecutions: '++id, &name'
    });
  }
}

export const db = new AppDatabase();
