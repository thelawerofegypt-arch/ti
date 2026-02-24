import React, { useState, useEffect } from 'react';
import { db, CaseStatus, type Member, type Case, type AuditLog, type Prosecution } from './db';
import { useLiveQuery } from 'dexie-react-hooks';
import { Layout } from './components/Layout';
import { Button, Input, Select } from './components/UI';
import { SearchableSelect } from './components/SearchableSelect';
import { cn } from './utils/cn';
import { 
  Plus, 
  Search, 
  FileText, 
  Users, 
  History, 
  Settings, 
  Download, 
  Upload,
  Filter,
  ChevronLeft,
  CheckCircle2,
  Clock,
  AlertCircle,
  Lock,
  Unlock,
  X,
  Edit,
  RotateCcw,
  UserPlus,
  ShieldAlert,
  Database,
  Trash2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import * as XLSX from 'xlsx';

class ErrorBoundary extends React.Component<{children: React.ReactNode}, {hasError: boolean, error: any}> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error: any) {
    return { hasError: true, error };
  }
  componentDidCatch(error: any, errorInfo: any) {
    console.error('React Error Boundary caught:', error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
          <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full text-center">
            <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <h1 className="text-xl font-bold text-slate-800 mb-2">حدث خطأ غير متوقع</h1>
            <p className="text-slate-500 text-sm mb-6">{String(this.state.error)}</p>
            <Button variant="primary" onClick={() => window.location.reload()}>إعادة تحميل التطبيق</Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const formatDate = (dateStr: string | Date | undefined) => {
  if (!dateStr) return 'غير مسجل';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return 'تاريخ غير صالح';
  const d = String(date.getDate()).padStart(2, '0');
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const y = date.getFullYear();
  return `${d}/${m}/${y}`;
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}

function AppContent() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'members' | 'prosecutions' | 'search' | 'audit' | 'active_incoming' | 'finished_incoming' | 'system'>('dashboard');
  const [isAddingCase, setIsAddingCase] = useState(false);
  const [editingCase, setEditingCase] = useState<Case | null>(null);
  const [reopeningCase, setReopeningCase] = useState<Case | null>(null);
  const [referringCase, setReferringCase] = useState<Case | null>(null);
  const [selectedCaseId, setSelectedCaseId] = useState<number | null>(null);

  const members = useLiveQuery(() => db.members.toArray()) || [];
  const cases = useLiveQuery(() => db.cases.orderBy('updatedAt').reverse().toArray()) || [];
  const prosecutions = useLiveQuery(() => db.prosecutions.toArray()) || [];

  // Initial Seed
  useEffect(() => {
    const seed = async () => {
      try {
        const count = await db.members.count();
        if (count === 0) {
          await db.members.bulkAdd([
            { name: 'أحمد محمد علي', rank: 'رئيس نيابة', workplace: 'نيابة أكتوبر', history: [] },
            { name: 'سارة محمود حسن', rank: 'وكيل نيابة ممتاز', workplace: 'نيابة الهرم', history: [] },
            { name: 'محمود إبراهيم', rank: 'معاون نيابة', workplace: 'نيابة العجوزة', history: [] },
          ]);
        }
      } catch (err) {
        console.error('Database seeding failed:', err);
      }
    };
    seed();
  }, []);

  const handleExportJSON = () => {
    try {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ cases, members, auditLogs: [] }));
      const downloadAnchorNode = document.createElement('a');
      downloadAnchorNode.setAttribute("href", dataStr);
      downloadAnchorNode.setAttribute("download", `judicial_backup_${new Date().toISOString().split('T')[0]}.json`);
      document.body.appendChild(downloadAnchorNode);
      downloadAnchorNode.click();
      downloadAnchorNode.remove();
    } catch (err) {
      console.error('Export error:', err);
      alert('حدث خطأ أثناء التصدير');
    }
  };

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        if (data.members) await db.members.bulkPut(data.members);
        if (data.cases) await db.cases.bulkPut(data.cases);
        alert('تم استيراد البيانات بنجاح');
      } catch (err) {
        console.error('Import error:', err);
        alert('خطأ في تنسيق الملف أو محتواه');
      }
    };
    reader.readAsText(file);
  };

  const handleExportExcel = () => {
    try {
      const ws = XLSX.utils.json_to_sheet(cases);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Cases");
      XLSX.writeFile(wb, `inspection_cases_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (err) {
      console.error('Excel export error:', err);
      alert('حدث خطأ أثناء تصدير ملف Excel');
    }
  };

  // Global error handling for unhandled rejections
  useEffect(() => {
    const handleRejection = (event: PromiseRejectionEvent) => {
      console.error('Unhandled Promise Rejection:', event.reason);
      // Dexie errors often come as objects, log them clearly
      if (typeof event.reason === 'object' && event.reason !== null) {
        console.error('Rejection details:', JSON.stringify(event.reason, Object.getOwnPropertyNames(event.reason)));
      }
    };
    window.addEventListener('unhandledrejection', handleRejection);
    return () => window.removeEventListener('unhandledrejection', handleRejection);
  }, []);

  return (
    <Layout 
      activeTab={activeTab} 
      onTabChange={setActiveTab}
      onAddCase={() => setIsAddingCase(true)}
      onExport={handleExportJSON}
      onImport={handleImportJSON}
    >
      <AnimatePresence mode="wait">
        {activeTab === 'dashboard' && (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard title="إجمالي الملفات" value={cases.length} icon={<FileText className="w-5 h-5" />} color="blue" />
              <StatCard title="واردات متداولة" value={cases.filter(c => c.status === CaseStatus.ACTIVE_INCOMING).length} icon={<Clock className="w-5 h-5" />} color="orange" />
              <StatCard title="الواردات المنتهية" value={cases.filter(c => c.status === CaseStatus.FINISHED_INCOMING).length} icon={<CheckCircle2 className="w-5 h-5" />} color="emerald" />
              <StatCard title="أعضاء النيابة" value={members.length} icon={<Users className="w-5 h-5" />} color="indigo" />
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="font-bold text-slate-800">آخر الملفات المضافة</h3>
                <Button variant="ghost" size="sm" onClick={() => setActiveTab('active_incoming')}>عرض الكل</Button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-right">
                  <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
                    <tr>
                      <th className="px-6 py-3 font-medium">رقم الوارد</th>
                      <th className="px-6 py-3 font-medium">المشكو في حقه</th>
                      <th className="px-6 py-3 font-medium">الحالة</th>
                      <th className="px-6 py-3 font-medium">التاريخ</th>
                      <th className="px-6 py-3 font-medium">الإجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {cases.slice(0, 5).map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4 text-sm font-medium text-slate-900">{c.incomingNumber}</td>
                        <td className="px-6 py-4 text-sm text-slate-600">
                          {members.find(m => m.id === c.memberId)?.name || 'غير معروف'}
                        </td>
                        <td className="px-6 py-4">
                          <StatusBadge status={c.status} />
                        </td>
                        <td className="px-6 py-4 text-sm text-slate-500">
                          {formatDate(c.createdAt)}
                        </td>
                        <td className="px-6 py-4">
                          <Button variant="ghost" size="sm" onClick={() => { setSelectedCaseId(c.id!); if(c.status === CaseStatus.ACTIVE_INCOMING) setActiveTab('active_incoming'); else setActiveTab('finished_incoming'); }}>
                            <ChevronLeft className="w-4 h-4" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'active_incoming' && (
          <CaseList 
            title="واردات متداولة" 
            cases={cases.filter(c => c.status === CaseStatus.ACTIVE_INCOMING)} 
            members={members}
            onSelect={(id) => { setSelectedCaseId(id); }} 
            onEdit={(c) => { setEditingCase(c); setIsAddingCase(true); }}
            onRefer={(c) => setReferringCase(c)}
          />
        )}

        {activeTab === 'finished_incoming' && (
          <CaseList 
            title="الواردات المنتهية" 
            cases={cases.filter(c => c.status === CaseStatus.FINISHED_INCOMING)} 
            members={members}
            onSelect={(id) => { setSelectedCaseId(id); }} 
            onReopen={(c) => setReopeningCase(c)}
          />
        )}

        {activeTab === 'members' && (
          <MemberManagement members={members} />
        )}

        {activeTab === 'prosecutions' && (
          <ProsecutionManagement prosecutions={prosecutions} />
        )}

        {activeTab === 'search' && (
          <AdvancedSearch cases={cases} members={members} />
        )}

        {activeTab === 'system' && (
          <SystemManagement 
            onExport={handleExportJSON} 
            onImport={handleImportJSON} 
          />
        )}
      </AnimatePresence>

      {(isAddingCase || editingCase) && (
        <CaseModal 
          isOpen={!!(isAddingCase || editingCase)} 
          onClose={() => { setIsAddingCase(false); setEditingCase(null); }} 
          members={members}
          prosecutions={prosecutions}
          initialData={editingCase}
        />
      )}

      {reopeningCase && (
        <ReopenModal 
          isOpen={!!reopeningCase}
          onClose={() => setReopeningCase(null)}
          onConfirm={async (reason, person) => {
            try {
              const updatedCase = {
                ...reopeningCase,
                status: CaseStatus.ACTIVE_INCOMING,
                updatedAt: new Date(),
                reopenHistory: [
                  ...(reopeningCase.reopenHistory || []),
                  { date: new Date(), reason, person }
                ]
              };
              await db.cases.put(updatedCase);
              setReopeningCase(null);
              alert('تم إعادة فتح الفحص بنجاح ونقله للواردات المتداولة');
            } catch (err) {
              console.error('Reopen error:', err);
              alert('حدث خطأ أثناء إعادة فتح الفحص');
            }
          }}
        />
      )}

      {referringCase && (
        <ReferralModal 
          isOpen={!!referringCase}
          onClose={() => setReferringCase(null)}
          members={members}
          onConfirm={async (toMemberId, reason) => {
            try {
              const updatedCase = { ...referringCase };
              const fromMemberId = updatedCase.investigation?.investigatorId || updatedCase.inspection?.inspectorId || 0;

              if (updatedCase.investigation) {
                updatedCase.investigation = { ...updatedCase.investigation, investigatorId: toMemberId };
              } else if (updatedCase.inspection) {
                updatedCase.inspection = { ...updatedCase.inspection, inspectorId: toMemberId };
              } else {
                // If no stage yet, assume it's starting as an inspection
                updatedCase.inspection = { 
                  inspectorId: toMemberId,
                  number: '',
                  year: '2026',
                  referralDate: new Date().toISOString().split('T')[0],
                  result: '',
                  isClosed: false
                };
              }

              updatedCase.updatedAt = new Date();
              updatedCase.referralHistory = [
                ...(updatedCase.referralHistory || []),
                { date: new Date(), fromMemberId, toMemberId, reason }
              ];

              await db.cases.put(updatedCase);
              setReferringCase(null);
              alert('تم إحالة الفحص للعضو المختار بنجاح');
            } catch (err) {
              console.error('Referral error:', err);
              alert('حدث خطأ أثناء إحالة الفحص');
            }
          }}
        />
      )}
    </Layout>
  );
}

function StatCard({ title, value, icon, color }: { title: string, value: number, icon: React.ReactNode, color: string }) {
  const colors: any = {
    blue: 'bg-blue-50 text-blue-600 border-blue-100',
    orange: 'bg-orange-50 text-orange-600 border-orange-100',
    emerald: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    indigo: 'bg-indigo-50 text-indigo-600 border-indigo-100',
  };
  return (
    <div className={`p-6 rounded-xl border ${colors[color]} flex items-center gap-4 bg-white`}>
      <div className={`p-3 rounded-lg ${colors[color].replace('bg-white', '')}`}>
        {icon}
      </div>
      <div>
        <p className="text-sm text-slate-500 font-medium">{title}</p>
        <p className="text-2xl font-bold text-slate-900">{value}</p>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: CaseStatus }) {
  const styles: any = {
    [CaseStatus.DRAFT]: 'bg-slate-100 text-slate-600',
    [CaseStatus.UNDER_INSPECTION]: 'bg-blue-100 text-blue-700',
    [CaseStatus.UNDER_INVESTIGATION]: 'bg-orange-100 text-orange-700',
    [CaseStatus.BEFORE_BOARD]: 'bg-purple-100 text-purple-700',
    [CaseStatus.FINISHED]: 'bg-emerald-100 text-emerald-700',
    [CaseStatus.CLOSED]: 'bg-slate-800 text-white',
  };
  return (
    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${styles[status]}`}>
      {status}
    </span>
  );
}

// --- Case Modal (New Case / Edit Case) ---
function CaseModal({ isOpen, onClose, members, prosecutions, initialData }: { isOpen: boolean, onClose: () => void, members: Member[], prosecutions: Prosecution[], initialData?: Case | null }) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState<Partial<Case>>({
    incomingNumber: '',
    incomingDate: new Date().toISOString().split('T')[0],
    caseYear: '2026',
    status: CaseStatus.DRAFT,
    category: 'فنية',
    decision: 'فحص وعرض',
    subject: '',
    caseNumber: '',
    prosecutionName: '',
    complainant: '',
    complainantNationalId: ''
  });

  useEffect(() => {
    if (initialData) {
      setFormData(initialData);
    }
  }, [initialData]);

  const handleSubmit = async (type: 'temporary' | 'permanent') => {
    try {
      if (!formData.incomingNumber || !formData.memberId) {
        alert('يرجى إكمال البيانات الأساسية (رقم الوارد وعضو النيابة)');
        return;
      }

      setIsSubmitting(true);
      
      const title = type === 'permanent' 
        ? `الوارد رقم ${formData.incomingNumber} لسنة ${formData.caseYear}`
        : `التعامل مع الوارد رقم ${formData.incomingNumber} لسنة ${formData.caseYear}`;

      const caseData: Case = {
        ...formData as Case,
        status: type === 'permanent' ? CaseStatus.FINISHED_INCOMING : CaseStatus.ACTIVE_INCOMING,
        displayTitle: title,
        updatedAt: new Date(),
      };

      if (!initialData) {
        caseData.createdAt = new Date();
        await db.cases.add(caseData);
      } else {
        await db.cases.put(caseData);
      }
      
      setIsSubmitting(false);
      onClose();
    } catch (err: any) {
      console.error('Error in handleSubmit:', err);
      setIsSubmitting(false);
      if (err.name === 'ConstraintError') {
        alert('خطأ: رقم الوارد مكرر بالفعل في النظام');
      } else {
        alert('حدث خطأ غير متوقع أثناء الحفظ: ' + (err.message || String(err)));
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <motion.div 
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50 shrink-0">
          <h2 className="text-lg font-bold text-slate-800">{initialData ? 'تعديل بيانات الوارد' : 'قيد وارد جديد'}</h2>
          <Button variant="ghost" size="sm" onClick={onClose}><X className="w-5 h-5" /></Button>
        </div>
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input 
              label="رقم الوارد" 
              required 
              value={formData.incomingNumber} 
              onChange={e => setFormData({...formData, incomingNumber: e.target.value})}
            />
            <Input 
              label="تاريخ الوارد" 
              type="date" 
              required 
              value={formData.incomingDate} 
              onChange={e => setFormData({...formData, incomingDate: e.target.value})}
            />
            <div className="md:col-span-2">
              <SearchableSelect 
                label="المشكو في حقه (عضو النيابة)"
                options={members.map(m => ({ id: m.id!, label: m.name, sublabel: m.rank, details: m.workplace }))}
                value={formData.memberId}
                onChange={id => setFormData({...formData, memberId: id})}
              />
            </div>
            <Input 
              label="الشاكي" 
              value={formData.complainant} 
              onChange={e => setFormData({...formData, complainant: e.target.value})}
            />
            <Input 
              label="الرقم القومي (للشاكي)" 
              value={formData.complainantNationalId} 
              maxLength={14}
              onChange={e => setFormData({...formData, complainantNationalId: e.target.value})}
            />
            <Select 
              label="تصنيف الشكوى"
              value={formData.category}
              onChange={e => setFormData({...formData, category: e.target.value as any})}
            >
              <option value="فنية">فنية</option>
              <option value="مسلكية">مسلكية</option>
            </Select>
            <div className="md:col-span-2">
              <SearchableSelect 
                label="اسم النيابة"
                placeholder="اختر النيابة..."
                options={prosecutions.map(p => ({ id: p.id!, label: p.name }))}
                value={formData.prosecutionId}
                onChange={id => {
                  const p = prosecutions.find(x => x.id === id);
                  setFormData({...formData, prosecutionId: id, prosecutionName: p?.name || ''});
                }}
              />
            </div>
            <Input 
              label="رقم القضية" 
              value={formData.caseNumber} 
              onChange={e => setFormData({...formData, caseNumber: e.target.value})}
            />
            <Select 
              label="سنة القضية"
              value={formData.caseYear}
              onChange={e => setFormData({...formData, caseYear: e.target.value})}
            >
              {['2026', '2025', '2024', '2023'].map(y => <option key={y}>{y}</option>)}
            </Select>
            <div className="md:col-span-2">
              <Input 
                label="موضوع الشكوى" 
                value={formData.subject} 
                onChange={e => setFormData({...formData, subject: e.target.value})}
              />
            </div>
            <Select 
              label="القرار"
              value={formData.decision}
              onChange={e => setFormData({...formData, decision: e.target.value as any})}
            >
              <option value="فحص وعرض">فحص وعرض</option>
              <option value="فحص">فحص</option>
            </Select>

            {formData.decision === 'فحص' && (
              <motion.div 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-100"
              >
                <h3 className="md:col-span-2 font-bold text-slate-700 text-sm">بيانات دورة الفحص</h3>
                <Input 
                  label="رقم الفحص" 
                  value={formData.inspection?.number} 
                  onChange={e => setFormData({
                    ...formData, 
                    inspection: { ...(formData.inspection || {}), number: e.target.value } as any
                  })}
                />
                <Select 
                  label="سنة الفحص"
                  value={formData.inspection?.year || '2026'}
                  onChange={e => setFormData({
                    ...formData, 
                    inspection: { ...(formData.inspection || { year: '2026' }), year: e.target.value } as any
                  })}
                >
                  {['2026', '2027', '2028', '2029', '2030'].map(y => <option key={y}>{y}</option>)}
                </Select>
                <Input 
                  label="تاريخ الإحالة للفحص" 
                  type="date"
                  value={formData.inspection?.referralDate} 
                  onChange={e => setFormData({
                    ...formData, 
                    inspection: { ...(formData.inspection || {}), referralDate: e.target.value } as any
                  })}
                />
                <SearchableSelect 
                  label="المفتش المختص"
                  options={members.map(m => ({ id: m.id!, label: m.name, sublabel: m.rank }))}
                  value={formData.inspection?.inspectorId}
                  onChange={id => setFormData({
                    ...formData, 
                    inspection: { ...(formData.inspection || {}), inspectorId: id } as any
                  })}
                />
                <Select 
                  label="قرار الفحص"
                  value={formData.inspection?.result || 'قيد الفحص'}
                  onChange={e => setFormData({
                    ...formData, 
                    inspection: { ...(formData.inspection || {}), result: e.target.value } as any
                  })}
                >
                  <option value="قيد الفحص">قيد الفحص</option>
                  <option value="حفظ">حفظ</option>
                  <option value="ملحوظة كتابية">ملحوظة كتابية</option>
                  <option value="ملحوظة شفوية">ملحوظة شفوية</option>
                  <option value="احالة الى التحقيق">احالة الى التحقيق</option>
                  <option value="ضم لفحص أخر">ضم لفحص أخر</option>
                  <option value="ضم لتحقيق أخر">ضم لتحقيق أخر</option>
                </Select>

                {/* Conditional Workflows based on Inspection Result */}
                {formData.inspection?.result === 'حفظ' && (
                  <div className="md:col-span-2 p-4 bg-emerald-50/50 rounded-xl border border-emerald-100 space-y-4">
                    <h4 className="font-bold text-emerald-800 text-xs">بيانات قرار الحفظ</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="تاريخ قرار الحفظ" 
                        type="date"
                        value={formData.saveNote?.date}
                        onChange={e => setFormData({...formData, saveNote: {...(formData.saveNote || {}), date: e.target.value} as any})}
                      />
                      <Select 
                        label="نوع الحفظ"
                        value={formData.saveNote?.type}
                        onChange={e => setFormData({...formData, saveNote: {...(formData.saveNote || {}), type: e.target.value} as any})}
                      >
                        <option value="">اختر نوع الحفظ...</option>
                        <option value="عدم اختصاص ولائي">عدم اختصاص ولائي</option>
                        <option value="عدم اختصاص نوعي">عدم اختصاص نوعي</option>
                        <option value="عدم المخالفة">عدم المخالفة</option>
                        <option value="عدم الصحة">عدم الصحة</option>
                        <option value="عدم كفاية الدليل">عدم كفاية الدليل</option>
                        <option value="سابقة الفصل">سابقة الفصل</option>
                        <option value="انقضاء الادعاء التأديبي بالوفاة">انقضاء الادعاء التأديبي بالوفاة</option>
                        <option value="انقضاء الادعاء التأديبي بترك الخدمة">انقضاء الادعاء التأديبي بترك الخدمة</option>
                        <option value="عدم الأهمية">عدم الأهمية</option>
                        <option value="امتناع المسئولية">امتناع المسئولية</option>
                        <option value="امتناع العقاب">امتناع العقاب</option>
                      </Select>
                      <div className="md:col-span-2">
                        <Input 
                          label="نص قرار الحفظ" 
                          value={formData.saveNote?.text}
                          onChange={e => setFormData({...formData, saveNote: {...(formData.saveNote || {}), text: e.target.value} as any})}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {formData.inspection?.result === 'ملحوظة كتابية' && (
                  <div className="md:col-span-2 p-4 bg-blue-50/50 rounded-xl border border-blue-100 space-y-4">
                    <h4 className="font-bold text-blue-800 text-xs">بيانات الملحوظة الكتابية</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="رقم الصادر" 
                        value={formData.writtenNote?.outgoingNumber}
                        onChange={e => setFormData({...formData, writtenNote: {...(formData.writtenNote || {}), outgoingNumber: e.target.value} as any})}
                      />
                      <Input 
                        label="تاريخ الصادر" 
                        type="date"
                        value={formData.writtenNote?.outgoingDate}
                        onChange={e => setFormData({...formData, writtenNote: {...(formData.writtenNote || {}), outgoingDate: e.target.value} as any})}
                      />
                      <Input 
                        label="تاريخ استلام العضو للملحوظة" 
                        type="date"
                        value={formData.writtenNote?.receivedDate}
                        onChange={e => setFormData({...formData, writtenNote: {...(formData.writtenNote || {}), receivedDate: e.target.value} as any})}
                      />
                      <div className="flex items-center gap-2 pt-6">
                        <input 
                          type="checkbox" 
                          id="objected"
                          checked={formData.writtenNote?.objected}
                          onChange={e => setFormData({...formData, writtenNote: {...(formData.writtenNote || {}), objected: e.target.checked} as any})}
                          className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
                        />
                        <label htmlFor="objected" className="text-sm font-medium text-slate-700">هل اعترض العضو؟</label>
                      </div>
                      <div className="md:col-span-2">
                        <Input 
                          label="نص الملحوظة" 
                          value={formData.writtenNote?.text}
                          onChange={e => setFormData({...formData, writtenNote: {...(formData.writtenNote || {}), text: e.target.value} as any})}
                        />
                      </div>
                    </div>

                    {formData.writtenNote?.objected && (
                      <div className="pt-4 border-t border-blue-100 space-y-4">
                        <h5 className="font-bold text-blue-700 text-[10px] uppercase tracking-wider">بيانات الاعتراض</h5>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <Input 
                            label="رقم وارد الاعتراض" 
                            value={formData.objection?.incomingNumber}
                            onChange={e => setFormData({...formData, objection: {...(formData.objection || {}), incomingNumber: e.target.value} as any})}
                          />
                          <Input 
                            label="تاريخ الاعتراض" 
                            type="date"
                            value={formData.objection?.date}
                            onChange={e => setFormData({...formData, objection: {...(formData.objection || {}), date: e.target.value} as any})}
                          />
                          <Input 
                            label="رقم الاعتراض" 
                            value={formData.objection?.number}
                            onChange={e => setFormData({...formData, objection: {...(formData.objection || {}), number: e.target.value} as any})}
                          />
                          <div className="md:col-span-2 space-y-2">
                            <label className="text-xs font-bold text-slate-600">لجنة نظر الاعتراض (3 أعضاء)</label>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                              {[0, 1, 2].map(idx => (
                                <SearchableSelect 
                                  key={idx}
                                  placeholder={`عضو ${idx + 1}`}
                                  options={members.map(m => ({ id: m.id!, label: m.name, sublabel: m.rank }))}
                                  value={formData.objection?.committeeIds?.[idx]}
                                  onChange={id => {
                                    const currentIds = [...(formData.objection?.committeeIds || [undefined, undefined, undefined])];
                                    currentIds[idx] = id;
                                    setFormData({...formData, objection: {...(formData.objection || {}), committeeIds: currentIds} as any});
                                  }}
                                />
                              ))}
                            </div>
                          </div>
                          <Select 
                            label="نتيجة الاعتراض"
                            value={formData.objection?.result}
                            onChange={e => setFormData({...formData, objection: {...(formData.objection || {}), result: e.target.value} as any})}
                          >
                            <option value="">اختر النتيجة...</option>
                            <option value="قبول">قبول</option>
                            <option value="رفض">رفض</option>
                            <option value="تعديل">تعديل</option>
                          </Select>
                          {formData.objection?.result && (
                            <div className="md:col-span-2">
                              <Input 
                                label="المنطوق" 
                                value={formData.objection?.decisionText}
                                onChange={e => setFormData({...formData, objection: {...(formData.objection || {}), decisionText: e.target.value} as any})}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {formData.inspection?.result === 'ملحوظة شفوية' && (
                  <div className="md:col-span-2 p-4 bg-orange-50/50 rounded-xl border border-orange-100 space-y-4">
                    <h4 className="font-bold text-orange-800 text-xs">بيانات الملحوظة الشفوية</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="تاريخ الملحوظة" 
                        type="date"
                        value={formData.oralNote?.date}
                        onChange={e => setFormData({...formData, oralNote: {...(formData.oralNote || {}), date: e.target.value} as any})}
                      />
                      <Input 
                        label="تاريخ استلام العضو للملحوظة" 
                        type="date"
                        value={formData.oralNote?.receivedDate}
                        onChange={e => setFormData({...formData, oralNote: {...(formData.oralNote || {}), receivedDate: e.target.value} as any})}
                      />
                      <div className="flex items-center gap-2 pt-6">
                        <input 
                          type="checkbox" 
                          id="oral-objected"
                          checked={formData.oralNote?.objected}
                          onChange={e => setFormData({...formData, oralNote: {...(formData.oralNote || {}), objected: e.target.checked} as any})}
                          className="w-4 h-4 text-orange-600 border-slate-300 rounded focus:ring-orange-500"
                        />
                        <label htmlFor="oral-objected" className="text-sm font-medium text-slate-700">هل اعترض العضو؟</label>
                      </div>
                      <div className="md:col-span-2">
                        <Input 
                          label="نص الملحوظة" 
                          value={formData.oralNote?.text}
                          onChange={e => setFormData({...formData, oralNote: {...(formData.oralNote || {}), text: e.target.value} as any})}
                        />
                      </div>
                    </div>

                    {formData.oralNote?.objected && (
                      <div className="pt-4 border-t border-orange-100 space-y-4">
                        <h5 className="font-bold text-orange-700 text-[10px] uppercase tracking-wider">بيانات الاعتراض</h5>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <Input 
                            label="رقم وارد الاعتراض" 
                            value={formData.objection?.incomingNumber}
                            onChange={e => setFormData({...formData, objection: {...(formData.objection || {}), incomingNumber: e.target.value} as any})}
                          />
                          <Input 
                            label="تاريخ الاعتراض" 
                            type="date"
                            value={formData.objection?.date}
                            onChange={e => setFormData({...formData, objection: {...(formData.objection || {}), date: e.target.value} as any})}
                          />
                          <Input 
                            label="رقم الاعتراض" 
                            value={formData.objection?.number}
                            onChange={e => setFormData({...formData, objection: {...(formData.objection || {}), number: e.target.value} as any})}
                          />
                          <div className="md:col-span-2 space-y-2">
                            <label className="text-xs font-bold text-slate-600">لجنة نظر الاعتراض (3 أعضاء)</label>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                              {[0, 1, 2].map(idx => (
                                <SearchableSelect 
                                  key={idx}
                                  placeholder={`عضو ${idx + 1}`}
                                  options={members.map(m => ({ id: m.id!, label: m.name, sublabel: m.rank }))}
                                  value={formData.objection?.committeeIds?.[idx]}
                                  onChange={id => {
                                    const currentIds = [...(formData.objection?.committeeIds || [undefined, undefined, undefined])];
                                    currentIds[idx] = id;
                                    setFormData({...formData, objection: {...(formData.objection || {}), committeeIds: currentIds} as any});
                                  }}
                                />
                              ))}
                            </div>
                          </div>
                          <Select 
                            label="نتيجة الاعتراض"
                            value={formData.objection?.result}
                            onChange={e => setFormData({...formData, objection: {...(formData.objection || {}), result: e.target.value} as any})}
                          >
                            <option value="">اختر النتيجة...</option>
                            <option value="قبول">قبول</option>
                            <option value="رفض">رفض</option>
                            <option value="تعديل">تعديل</option>
                          </Select>
                          {formData.objection?.result && (
                            <div className="md:col-span-2">
                              <Input 
                                label="المنطوق" 
                                value={formData.objection?.decisionText}
                                onChange={e => setFormData({...formData, objection: {...(formData.objection || {}), decisionText: e.target.value} as any})}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {formData.inspection?.result === 'احالة الى التحقيق' && (
                  <div className="md:col-span-2 p-4 bg-purple-50/50 rounded-xl border border-purple-100 space-y-4">
                    <h4 className="font-bold text-purple-800 text-xs">بيانات الإحالة للتحقيق</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="رقم التحقيق" 
                        value={formData.investigation?.number}
                        onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), number: e.target.value} as any})}
                      />
                      <Select 
                        label="سنة التحقيق"
                        value={formData.investigation?.year || '2026'}
                        onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {year: '2026'}), year: e.target.value} as any})}
                      >
                        {['2026', '2027', '2028'].map(y => <option key={y}>{y}</option>)}
                      </Select>
                      <Select 
                        label="نوع التحقيق"
                        value={formData.investigation?.type}
                        onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), type: e.target.value} as any})}
                      >
                        <option value="">اختر النوع...</option>
                        <option value="فني">فني</option>
                        <option value="مسلكي">مسلكي</option>
                      </Select>
                      <Input 
                        label="موضوع التحقيق" 
                        value={formData.investigation?.subject}
                        onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), subject: e.target.value} as any})}
                      />
                      <div className="md:col-span-2">
                        <SearchableSelect 
                          label="اسم عضو النيابة المحال للتحقيق"
                          options={members.map(m => ({ id: m.id!, label: m.name, sublabel: m.rank }))}
                          value={formData.investigation?.referredMemberId || formData.memberId}
                          onChange={id => setFormData({...formData, investigation: {...(formData.investigation || {}), referredMemberId: id} as any})}
                        />
                      </div>
                      {(() => {
                        const refMember = members.find(m => m.id === (formData.investigation?.referredMemberId || formData.memberId));
                        return (
                          <>
                            <Input label="درجته القضائية" value={refMember?.rank || ''} disabled />
                            <Select 
                              label="جهة عمله" 
                              value={formData.investigation?.referredMemberWorkplace || refMember?.workplace || ''} 
                              onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), referredMemberWorkplace: e.target.value} as any})}
                            >
                              <option value="">اختر النيابة...</option>
                              {prosecutions.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
                            </Select>
                          </>
                        );
                      })()}
                      <Select 
                        label="الأمر بالإحالة"
                        value={formData.investigation?.referralAuthority}
                        onChange={e => {
                          const authority = e.target.value as any;
                          const member = members.find(m => m.id === formData.memberId);
                          const headRanks = ['معاون نيابة', 'مساعد نيابة', 'وكيل نيابة من الفئة الممتازة', 'رئيس نيابة ب', 'رئيس نيابة أ'];
                          const ministerRanks = ['وكيل عام', 'وكيل عام أول', 'نائب رئيس هيئة'];
                          
                          if (authority === 'رئيس الهيئة' && member && !headRanks.includes(member.rank)) {
                            alert('لا يمكن اختيار رئيس الهيئة لأن درجة العضو أعلى من رئيس نيابة أ');
                            return;
                          }
                          if (authority === 'وزير العدل' && member && !ministerRanks.includes(member.rank)) {
                            alert('وزير العدل يختص فقط بدرجات (وكيل عام، وكيل عام أول، نائب رئيس هيئة)');
                            return;
                          }
                          setFormData({...formData, investigation: {...(formData.investigation || {}), referralAuthority: authority} as any});
                        }}
                      >
                        <option value="">اختر جهة الإحالة...</option>
                        <option value="رئيس الهيئة">رئيس الهيئة</option>
                        <option value="وزير العدل">وزير العدل</option>
                      </Select>
                      {formData.investigation?.referralAuthority === 'رئيس الهيئة' && (
                        <div className="md:col-span-2">
                          <Input 
                            label="تاريخ صدور قرار معالى المستشار رئيس الهيئة" 
                            type="date"
                            value={formData.investigation?.referralDetails?.decisionDate}
                            onChange={e => setFormData({
                              ...formData, 
                              investigation: {
                                ...(formData.investigation || {}), 
                                referralDetails: {
                                  ...(formData.investigation?.referralDetails || {}), 
                                  decisionDate: e.target.value
                                }
                              } as any
                            })}
                          />
                        </div>
                      )}
                      {formData.investigation?.referralAuthority === 'وزير العدل' && (
                        <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-4">
                          <Input 
                            label="رقم القرار" 
                            value={formData.investigation?.referralDetails?.decisionNumber}
                            onChange={e => setFormData({
                              ...formData, 
                              investigation: {
                                ...(formData.investigation || {}), 
                                referralDetails: {
                                  ...(formData.investigation?.referralDetails || {}), 
                                  decisionNumber: e.target.value
                                }
                              } as any
                            })}
                          />
                          <Select 
                            label="سنة القرار"
                            value={formData.investigation?.referralDetails?.decisionYear || '2026'}
                            onChange={e => setFormData({
                              ...formData, 
                              investigation: {
                                ...(formData.investigation || {}), 
                                referralDetails: {
                                  ...(formData.investigation?.referralDetails || {}), 
                                  decisionYear: e.target.value
                                }
                              } as any
                            })}
                          >
                            {['2026', '2025', '2024'].map(y => <option key={y}>{y}</option>)}
                          </Select>
                          <Input 
                            label="تاريخ صدور قرار معالى وزير العدل" 
                            type="date"
                            value={formData.investigation?.referralDetails?.decisionDate}
                            onChange={e => setFormData({
                              ...formData, 
                              investigation: {
                                ...(formData.investigation || {}), 
                                referralDetails: {
                                  ...(formData.investigation?.referralDetails || {}), 
                                  decisionDate: e.target.value
                                }
                              } as any
                            })}
                          />
                        </div>
                      )}
                      <div className="md:col-span-2">
                        <SearchableSelect 
                          label="العضو المحقق"
                          options={members.map(m => ({ id: m.id!, label: m.name, sublabel: m.rank }))}
                          value={formData.investigation?.investigatorId}
                          onChange={id => setFormData({...formData, investigation: {...(formData.investigation || {}), investigatorId: id} as any})}
                        />
                      </div>
                      <div className="md:col-span-2">
                        <Select 
                          label="نتيجة التحقيق"
                          value={formData.investigation?.result}
                          onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), result: e.target.value} as any})}
                        >
                          <option value="">اختر النتيجة...</option>
                          <option value="حفظ">حفظ</option>
                          <option value="ملحوظة كتابية">ملحوظة كتابية</option>
                          <option value="ملحوظة شفوية">ملحوظة شفوية</option>
                          <option value="ضم">ضم</option>
                          <option value="تنبيه">تنبيه</option>
                          <option value="احالة الى مجلس التأديب بهيئته العادية">احالة الى مجلس التأديب بهيئته العادية</option>
                          <option value="احالة الى مجلس التأديب بهيئة صلاحية">احالة الى مجلس التأديب بهيئة صلاحية</option>
                        </Select>
                      </div>

                      {/* Investigation Result Details */}
                      {formData.investigation?.result === 'حفظ' && (
                        <div className="md:col-span-2 p-4 bg-emerald-50/50 rounded-xl border border-emerald-100 space-y-4">
                          <h5 className="font-bold text-emerald-800 text-[10px] uppercase">بيانات قرار الحفظ (تحقيق)</h5>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Input 
                              label="تاريخ قرار الحفظ" 
                              type="date"
                              value={formData.investigation?.saveNote?.date}
                              onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), saveNote: {...(formData.investigation?.saveNote || {}), date: e.target.value}} as any})}
                            />
                            <Select 
                              label="نوع الحفظ"
                              value={formData.investigation?.saveNote?.type}
                              onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), saveNote: {...(formData.investigation?.saveNote || {}), type: e.target.value}} as any})}
                            >
                              <option value="">اختر نوع الحفظ...</option>
                              <option value="عدم اختصاص ولائي">عدم اختصاص ولائي</option>
                              <option value="عدم اختصاص نوعي">عدم اختصاص نوعي</option>
                              <option value="عدم المخالفة">عدم المخالفة</option>
                              <option value="عدم الصحة">عدم الصحة</option>
                              <option value="عدم كفاية الدليل">عدم كفاية الدليل</option>
                              <option value="سابقة الفصل">سابقة الفصل</option>
                              <option value="انقضاء الادعاء التأديبي بالوفاة">انقضاء الادعاء التأديبي بالوفاة</option>
                              <option value="انقضاء الادعاء التأديبي بترك الخدمة">انقضاء الادعاء التأديبي بترك الخدمة</option>
                              <option value="عدم الأهمية">عدم الأهمية</option>
                              <option value="امتناع المسئولية">امتناع المسئولية</option>
                              <option value="امتناع العقاب">امتناع العقاب</option>
                            </Select>
                            <div className="md:col-span-2">
                              <Input 
                                label="نص قرار الحفظ" 
                                value={formData.investigation?.saveNote?.text}
                                onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), saveNote: {...(formData.investigation?.saveNote || {}), text: e.target.value}} as any})}
                              />
                            </div>
                          </div>
                        </div>
                      )}

                      {formData.investigation?.result === 'ملحوظة كتابية' && (
                        <div className="md:col-span-2 p-4 bg-blue-50/50 rounded-xl border border-blue-100 space-y-4">
                          <h5 className="font-bold text-blue-800 text-[10px] uppercase">بيانات الملحوظة الكتابية (تحقيق)</h5>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Input 
                              label="رقم الصادر" 
                              value={formData.investigation?.writtenNote?.outgoingNumber}
                              onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), writtenNote: {...(formData.investigation?.writtenNote || {}), outgoingNumber: e.target.value}} as any})}
                            />
                            <Input 
                              label="تاريخ الصادر" 
                              type="date"
                              value={formData.investigation?.writtenNote?.outgoingDate}
                              onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), writtenNote: {...(formData.investigation?.writtenNote || {}), outgoingDate: e.target.value}} as any})}
                            />
                            <Input 
                              label="تاريخ استلام العضو للملحوظة" 
                              type="date"
                              value={formData.investigation?.writtenNote?.receivedDate}
                              onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), writtenNote: {...(formData.investigation?.writtenNote || {}), receivedDate: e.target.value}} as any})}
                            />
                            <div className="flex items-center gap-2 pt-6">
                              <input 
                                type="checkbox" 
                                id="inv-written-objected"
                                checked={formData.investigation?.writtenNote?.objected}
                                onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), writtenNote: {...(formData.investigation?.writtenNote || {}), objected: e.target.checked}} as any})}
                                className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
                              />
                              <label htmlFor="inv-written-objected" className="text-sm font-medium text-slate-700">هل اعترض العضو؟</label>
                            </div>
                            <div className="md:col-span-2">
                              <Input 
                                label="نص الملحوظة" 
                                value={formData.investigation?.writtenNote?.text}
                                onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), writtenNote: {...(formData.investigation?.writtenNote || {}), text: e.target.value}} as any})}
                              />
                            </div>
                          </div>
                          {formData.investigation?.writtenNote?.objected && (
                            <div className="pt-4 border-t border-blue-100 space-y-4">
                              <h6 className="font-bold text-blue-700 text-[10px] uppercase tracking-wider">بيانات الاعتراض (تحقيق)</h6>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <Input 
                                  label="رقم وارد الاعتراض" 
                                  value={formData.investigation?.objection?.incomingNumber}
                                  onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), objection: {...(formData.investigation?.objection || {}), incomingNumber: e.target.value}} as any})}
                                />
                                <Input 
                                  label="تاريخ الاعتراض" 
                                  type="date"
                                  value={formData.investigation?.objection?.date}
                                  onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), objection: {...(formData.investigation?.objection || {}), date: e.target.value}} as any})}
                                />
                                <Input 
                                  label="رقم الاعتراض" 
                                  value={formData.investigation?.objection?.number}
                                  onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), objection: {...(formData.investigation?.objection || {}), number: e.target.value}} as any})}
                                />
                                <div className="md:col-span-2 space-y-2">
                                  <label className="text-xs font-bold text-slate-600">لجنة نظر الاعتراض (3 أعضاء)</label>
                                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                                    {[0, 1, 2].map(idx => (
                                      <SearchableSelect 
                                        key={idx}
                                        placeholder={`عضو ${idx + 1}`}
                                        options={members.map(m => ({ id: m.id!, label: m.name, sublabel: m.rank }))}
                                        value={formData.investigation?.objection?.committeeIds?.[idx]}
                                        onChange={id => {
                                          const currentIds = [...(formData.investigation?.objection?.committeeIds || [undefined, undefined, undefined])];
                                          currentIds[idx] = id;
                                          setFormData({...formData, investigation: {...(formData.investigation || {}), objection: {...(formData.investigation?.objection || {}), committeeIds: currentIds}} as any});
                                        }}
                                      />
                                    ))}
                                  </div>
                                </div>
                                <Select 
                                  label="نتيجة الاعتراض"
                                  value={formData.investigation?.objection?.result}
                                  onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), objection: {...(formData.investigation?.objection || {}), result: e.target.value}} as any})}
                                >
                                  <option value="">اختر النتيجة...</option>
                                  <option value="قبول">قبول</option>
                                  <option value="رفض">رفض</option>
                                  <option value="تعديل">تعديل</option>
                                </Select>
                                {formData.investigation?.objection?.result && (
                                  <div className="md:col-span-2">
                                    <Input 
                                      label="المنطوق" 
                                      value={formData.investigation?.objection?.decisionText}
                                      onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), objection: {...(formData.investigation?.objection || {}), decisionText: e.target.value}} as any})}
                                    />
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {formData.investigation?.result === 'ملحوظة شفوية' && (
                        <div className="md:col-span-2 p-4 bg-orange-50/50 rounded-xl border border-orange-100 space-y-4">
                          <h5 className="font-bold text-orange-800 text-[10px] uppercase">بيانات الملحوظة الشفوية (تحقيق)</h5>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Input 
                              label="تاريخ الملحوظة" 
                              type="date"
                              value={formData.investigation?.oralNote?.date}
                              onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), oralNote: {...(formData.investigation?.oralNote || {}), date: e.target.value}} as any})}
                            />
                            <Input 
                              label="تاريخ استلام العضو للملحوظة" 
                              type="date"
                              value={formData.investigation?.oralNote?.receivedDate}
                              onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), oralNote: {...(formData.investigation?.oralNote || {}), receivedDate: e.target.value}} as any})}
                            />
                            <div className="flex items-center gap-2 pt-6">
                              <input 
                                type="checkbox" 
                                id="inv-oral-objected"
                                checked={formData.investigation?.oralNote?.objected}
                                onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), oralNote: {...(formData.investigation?.oralNote || {}), objected: e.target.checked}} as any})}
                                className="w-4 h-4 text-orange-600 border-slate-300 rounded focus:ring-orange-500"
                              />
                              <label htmlFor="inv-oral-objected" className="text-sm font-medium text-slate-700">هل اعترض العضو؟</label>
                            </div>
                            <div className="md:col-span-2">
                              <Input 
                                label="نص الملحوظة" 
                                value={formData.investigation?.oralNote?.text}
                                onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), oralNote: {...(formData.investigation?.oralNote || {}), text: e.target.value}} as any})}
                              />
                            </div>
                          </div>
                          {formData.investigation?.oralNote?.objected && (
                            <div className="pt-4 border-t border-orange-100 space-y-4">
                              <h6 className="font-bold text-orange-700 text-[10px] uppercase tracking-wider">بيانات الاعتراض (تحقيق)</h6>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <Input 
                                  label="رقم وارد الاعتراض" 
                                  value={formData.investigation?.objection?.incomingNumber}
                                  onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), objection: {...(formData.investigation?.objection || {}), incomingNumber: e.target.value}} as any})}
                                />
                                <Input 
                                  label="تاريخ الاعتراض" 
                                  type="date"
                                  value={formData.investigation?.objection?.date}
                                  onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), objection: {...(formData.investigation?.objection || {}), date: e.target.value}} as any})}
                                />
                                <Input 
                                  label="رقم الاعتراض" 
                                  value={formData.investigation?.objection?.number}
                                  onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), objection: {...(formData.investigation?.objection || {}), number: e.target.value}} as any})}
                                />
                                <div className="md:col-span-2 space-y-2">
                                  <label className="text-xs font-bold text-slate-600">لجنة نظر الاعتراض (3 أعضاء)</label>
                                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                                    {[0, 1, 2].map(idx => (
                                      <SearchableSelect 
                                        key={idx}
                                        placeholder={`عضو ${idx + 1}`}
                                        options={members.map(m => ({ id: m.id!, label: m.name, sublabel: m.rank }))}
                                        value={formData.investigation?.objection?.committeeIds?.[idx]}
                                        onChange={id => {
                                          const currentIds = [...(formData.investigation?.objection?.committeeIds || [undefined, undefined, undefined])];
                                          currentIds[idx] = id;
                                          setFormData({...formData, investigation: {...(formData.investigation || {}), objection: {...(formData.investigation?.objection || {}), committeeIds: currentIds}} as any});
                                        }}
                                      />
                                    ))}
                                  </div>
                                </div>
                                <Select 
                                  label="نتيجة الاعتراض"
                                  value={formData.investigation?.objection?.result}
                                  onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), objection: {...(formData.investigation?.objection || {}), result: e.target.value}} as any})}
                                >
                                  <option value="">اختر النتيجة...</option>
                                  <option value="قبول">قبول</option>
                                  <option value="رفض">رفض</option>
                                  <option value="تعديل">تعديل</option>
                                </Select>
                                {formData.investigation?.objection?.result && (
                                  <div className="md:col-span-2">
                                    <Input 
                                      label="المنطوق" 
                                      value={formData.investigation?.objection?.decisionText}
                                      onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), objection: {...(formData.investigation?.objection || {}), decisionText: e.target.value}} as any})}
                                    />
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {formData.investigation?.result === 'ضم' && (
                        <div className="md:col-span-2 p-4 bg-slate-50/50 rounded-xl border border-slate-200 space-y-4">
                          <h5 className="font-bold text-slate-800 text-[10px] uppercase">بيانات الضم (تحقيق)</h5>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Input 
                              label="رقم التحقيق المضموم إليه" 
                              value={formData.investigation?.merge?.targetNumber}
                              onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), merge: {...(formData.investigation?.merge || {}), targetNumber: e.target.value}} as any})}
                            />
                            <Select 
                              label="سنة التحقيق المضموم إليه"
                              value={formData.investigation?.merge?.targetYear || '2026'}
                              onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), merge: {...(formData.investigation?.merge || {targetYear: '2026'}), targetYear: e.target.value}} as any})}
                            >
                              {['2026', '2025', '2024'].map(y => <option key={y}>{y}</option>)}
                            </Select>
                          </div>
                        </div>
                      )}

                      {formData.investigation?.result === 'تنبيه' && (
                        <div className="md:col-span-2 p-4 bg-yellow-50/50 rounded-xl border border-yellow-100 space-y-4">
                          <h5 className="font-bold text-yellow-800 text-[10px] uppercase">بيانات التنبيه (تحقيق)</h5>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Input 
                              label="رقم صادر التنبيه للعضو" 
                              value={formData.investigation?.alert?.outgoingNumber}
                              onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), alert: {...(formData.investigation?.alert || {}), outgoingNumber: e.target.value}} as any})}
                            />
                            <Input 
                              label="تاريخ صادر التنبيه" 
                              type="date"
                              value={formData.investigation?.alert?.outgoingDate}
                              onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), alert: {...(formData.investigation?.alert || {}), outgoingDate: e.target.value}} as any})}
                            />
                            <Input 
                              label="تاريخ استلام العضو للتنبيه" 
                              type="date"
                              value={formData.investigation?.alert?.receivedDate}
                              onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), alert: {...(formData.investigation?.alert || {}), receivedDate: e.target.value}} as any})}
                            />
                            <div className="flex items-center gap-2 pt-6">
                              <input 
                                type="checkbox" 
                                id="inv-alert-objected"
                                checked={formData.investigation?.alert?.objected}
                                onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), alert: {...(formData.investigation?.alert || {}), objected: e.target.checked}} as any})}
                                className="w-4 h-4 text-yellow-600 border-slate-300 rounded focus:ring-yellow-500"
                              />
                              <label htmlFor="inv-alert-objected" className="text-sm font-medium text-slate-700">هل اعترض العضو؟</label>
                            </div>
                          </div>
                          {formData.investigation?.alert?.objected && (
                            <div className="pt-4 border-t border-yellow-100 space-y-4">
                              <h6 className="font-bold text-yellow-700 text-[10px] uppercase tracking-wider">بيانات الاعتراض على التنبيه</h6>
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <Input 
                                  label="رقم الاعتراض" 
                                  value={formData.investigation?.alert?.objectionNumber}
                                  onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), alert: {...(formData.investigation?.alert || {}), objectionNumber: e.target.value}} as any})}
                                />
                                <Input 
                                  label="تاريخ الاعتراض" 
                                  type="date"
                                  value={formData.investigation?.alert?.objectionDate}
                                  onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), alert: {...(formData.investigation?.alert || {}), objectionDate: e.target.value}} as any})}
                                />
                                <Input 
                                  label="تاريخ ارسال الاعتراض الى المجلس الاعلى" 
                                  type="date"
                                  value={formData.investigation?.alert?.sentToCouncilDate}
                                  onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), alert: {...(formData.investigation?.alert || {}), sentToCouncilDate: e.target.value}} as any})}
                                />
                                <Input 
                                  label="تاريخ ورود قرار المجلس الاعلى" 
                                  type="date"
                                  value={formData.investigation?.alert?.councilDecisionDate}
                                  onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), alert: {...(formData.investigation?.alert || {}), councilDecisionDate: e.target.value}} as any})}
                                />
                                <Input 
                                  label="تاريخ جلسة انعقاد المجلس" 
                                  type="date"
                                  value={formData.investigation?.alert?.councilSessionDate}
                                  onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), alert: {...(formData.investigation?.alert || {}), councilSessionDate: e.target.value}} as any})}
                                />
                                <Select 
                                  label="نتيجة الاعتراض"
                                  value={formData.investigation?.alert?.objectionResult}
                                  onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), alert: {...(formData.investigation?.alert || {}), objectionResult: e.target.value}} as any})}
                                >
                                  <option value="">اختر النتيجة...</option>
                                  <option value="قبول">قبول</option>
                                  <option value="رفض">رفض</option>
                                  <option value="تعديل">تعديل</option>
                                </Select>
                                {formData.investigation?.alert?.objectionResult && (
                                  <div className="md:col-span-2">
                                    <Input 
                                      label="المنطوق" 
                                      value={formData.investigation?.alert?.decisionText}
                                      onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), alert: {...(formData.investigation?.alert || {}), decisionText: e.target.value}} as any})}
                                    />
                                  </div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      )}

                      {(formData.investigation?.result === 'احالة الى مجلس التأديب بهيئته العادية' || formData.investigation?.result === 'احالة الى مجلس التأديب بهيئة صلاحية') && (
                        <div className="md:col-span-2 p-4 bg-red-50/50 rounded-xl border border-red-100 space-y-4">
                          <h5 className="font-bold text-red-800 text-[10px] uppercase">بيانات مجلس التأديب ({formData.investigation?.result.includes('صلاحية') ? 'هيئة الصلاحية' : 'الهيئة العادية'})</h5>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <Input 
                              label="تاريخ الاحالة" 
                              type="date"
                              value={formData.investigation?.disciplinaryBoard?.referralDate}
                              onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), disciplinaryBoard: {...(formData.investigation?.disciplinaryBoard || {}), referralDate: e.target.value}} as any})}
                            />
                            <Input 
                              label="رقم قرار وزير العدل بالاحالة" 
                              value={formData.investigation?.disciplinaryBoard?.ministerDecisionNumber}
                              onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), disciplinaryBoard: {...(formData.investigation?.disciplinaryBoard || {}), ministerDecisionNumber: e.target.value}} as any})}
                            />
                            <Input 
                              label="تاريخ صدور قرار وزير العدل بالاحالة" 
                              type="date"
                              value={formData.investigation?.disciplinaryBoard?.ministerDecisionDate}
                              onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), disciplinaryBoard: {...(formData.investigation?.disciplinaryBoard || {}), ministerDecisionDate: e.target.value}} as any})}
                            />
                            <div className="grid grid-cols-2 gap-2">
                              <Input 
                                label="رقم الدعوى التأديبية" 
                                value={formData.investigation?.disciplinaryBoard?.caseNumber}
                                onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), disciplinaryBoard: {...(formData.investigation?.disciplinaryBoard || {}), caseNumber: e.target.value}} as any})}
                              />
                              <Select 
                                label="السنة"
                                value={formData.investigation?.disciplinaryBoard?.caseYear || '2026'}
                                onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), disciplinaryBoard: {...(formData.investigation?.disciplinaryBoard || {caseYear: '2026'}), caseYear: e.target.value}} as any})}
                              >
                                {['2026', '2025', '2024'].map(y => <option key={y}>{y}</option>)}
                              </Select>
                            </div>
                            <Input 
                              label="تاريخ صدور الحكم فى الدعوى" 
                              type="date"
                              value={formData.investigation?.disciplinaryBoard?.verdictDate}
                              onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), disciplinaryBoard: {...(formData.investigation?.disciplinaryBoard || {}), verdictDate: e.target.value}} as any})}
                            />
                            <Select 
                              label="الحكم الصادر"
                              value={formData.investigation?.disciplinaryBoard?.verdict}
                              onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), disciplinaryBoard: {...(formData.investigation?.disciplinaryBoard || {}), verdict: e.target.value}} as any})}
                            >
                              <option value="">اختر الحكم...</option>
                              {formData.investigation?.result === 'احالة الى مجلس التأديب بهيئته العادية' ? (
                                <>
                                  <option value="براءة">براءة</option>
                                  <option value="انذار">انذار</option>
                                  <option value="لوم">لوم</option>
                                  <option value="عزل">عزل</option>
                                </>
                              ) : (
                                <>
                                  <option value="رفض دعوى الصلاحية">رفض دعوى الصلاحية</option>
                                  <option value="رفض دعوى الصلاحية واعادة الدعوى لمجلس التأديب بهيئته العادية بتشكيل مغاير">رفض دعوى الصلاحية واعادة الدعوى لمجلس التأديب بهيئته العادية بتشكيل مغاير</option>
                                  <option value="قبول دعوى الصلاحية واحالة العضو الى وظيفة غير قضائية">قبول دعوى الصلاحية واحالة العضو الى وظيفة غير قضائية</option>
                                  <option value="قبول دعوى الصلاحية واحالة العضو الى المعاش">قبول دعوى الصلاحية واحالة العضو الى المعاش</option>
                                </>
                              )}
                            </Select>
                            {formData.investigation?.disciplinaryBoard?.verdict && (
                              <div className="md:col-span-2">
                                <Input 
                                  label="المنطوق" 
                                  value={formData.investigation?.disciplinaryBoard?.decisionText}
                                  onChange={e => setFormData({...formData, investigation: {...(formData.investigation || {}), disciplinaryBoard: {...(formData.investigation?.disciplinaryBoard || {}), decisionText: e.target.value}} as any})}
                                />
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {formData.inspection?.result === 'ضم لفحص أخر' && (
                  <div className="md:col-span-2 p-4 bg-slate-50/50 rounded-xl border border-slate-200 space-y-4">
                    <h4 className="font-bold text-slate-800 text-xs">بيانات الضم لفحص أخر</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="رقم الفحص المضموم إليه" 
                        required
                        value={formData.mergedInspection?.targetNumber}
                        onChange={e => setFormData({...formData, mergedInspection: {...(formData.mergedInspection || {}), targetNumber: e.target.value} as any})}
                      />
                      <Select 
                        label="سنة الفحص المضموم إليه"
                        value={formData.mergedInspection?.targetYear || '2026'}
                        onChange={e => setFormData({...formData, mergedInspection: {...(formData.mergedInspection || {targetYear: '2026'}), targetYear: e.target.value} as any})}
                      >
                        {['2026', '2025', '2024'].map(y => <option key={y}>{y}</option>)}
                      </Select>
                    </div>
                  </div>
                )}

                {formData.inspection?.result === 'ضم لتحقيق أخر' && (
                  <div className="md:col-span-2 p-4 bg-slate-50/50 rounded-xl border border-slate-200 space-y-4">
                    <h4 className="font-bold text-slate-800 text-xs">بيانات الضم لتحقيق أخر</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="رقم التحقيق المضموم إليه" 
                        required
                        value={formData.mergedInvestigation?.targetNumber}
                        onChange={e => setFormData({...formData, mergedInvestigation: {...(formData.mergedInvestigation || {}), targetNumber: e.target.value} as any})}
                      />
                      <Select 
                        label="سنة التحقيق المضموم إليه"
                        value={formData.mergedInvestigation?.targetYear || '2026'}
                        onChange={e => setFormData({...formData, mergedInvestigation: {...(formData.mergedInvestigation || {targetYear: '2026'}), targetYear: e.target.value} as any})}
                      >
                        {['2026', '2025', '2024'].map(y => <option key={y}>{y}</option>)}
                      </Select>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </div>
        </div>
        <div className="pt-4 flex justify-end gap-3 sticky bottom-0 bg-white border-t border-slate-100 mt-auto shrink-0 py-2 px-6">
          <Button variant="outline" type="button" onClick={onClose} disabled={isSubmitting}>إلغاء</Button>
          <Button variant="secondary" type="button" isLoading={isSubmitting} onClick={() => handleSubmit('temporary')}>حفظ وإغلاق الملف مؤقتاً</Button>
          <Button variant="primary" type="button" isLoading={isSubmitting} onClick={() => handleSubmit('permanent')}>حفظ وإغلاق الملف نهائياً</Button>
        </div>
      </motion.div>
    </div>
  );
}

// --- Reopen Modal ---
function ReopenModal({ isOpen, onClose, onConfirm }: { isOpen: boolean, onClose: () => void, onConfirm: (reason: string, person: string) => void }) {
  const [reason, setReason] = useState('');
  const [person, setPerson] = useState('');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <motion.div 
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <RotateCcw className="w-5 h-5 text-indigo-600" />
            إعادة فتح الفحص
          </h2>
          <Button variant="ghost" size="sm" onClick={onClose}><X className="w-5 h-5" /></Button>
        </div>
        
        <div className="space-y-4">
          <Input 
            label="سبب إعادة فتح الفحص" 
            placeholder="ادخل السبب..." 
            required 
            value={reason} 
            onChange={e => setReason(e.target.value)} 
          />
          <Input 
            label="القائم بإعادة الفتح" 
            placeholder="الاسم والوظيفة..." 
            required 
            value={person} 
            onChange={e => setPerson(e.target.value)} 
          />
        </div>

        <div className="pt-4 flex justify-end gap-3">
          <Button variant="outline" onClick={onClose}>إلغاء</Button>
          <Button 
            variant="primary" 
            disabled={!reason || !person} 
            onClick={() => onConfirm(reason, person)}
          >
            تأكيد إعادة الفتح
          </Button>
        </div>
      </motion.div>
    </div>
  );
}

// --- Referral Modal ---
function ReferralModal({ isOpen, onClose, members, onConfirm }: { isOpen: boolean, onClose: () => void, members: Member[], onConfirm: (toMemberId: number, reason: string) => void }) {
  const [toMemberId, setToMemberId] = useState<number | undefined>();
  const [reason, setReason] = useState('');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <motion.div 
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-4"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-indigo-600" />
            إحالة الفحص لعضو آخر
          </h2>
          <Button variant="ghost" size="sm" onClick={onClose}><X className="w-5 h-5" /></Button>
        </div>
        
        <div className="space-y-4">
          <SearchableSelect 
            label="العضو المحال إليه"
            options={members.map(m => ({ id: m.id!, label: m.name, sublabel: m.rank, details: m.workplace }))}
            value={toMemberId}
            onChange={id => setToMemberId(id)}
          />
          <Input 
            label="سبب الإحالة (اختياري)" 
            placeholder="ادخل السبب..." 
            value={reason} 
            onChange={e => setReason(e.target.value)} 
          />
        </div>

        <div className="pt-4 flex justify-end gap-3">
          <Button variant="outline" onClick={onClose}>إلغاء</Button>
          <Button 
            variant="primary" 
            disabled={!toMemberId} 
            onClick={() => onConfirm(toMemberId!, reason)}
          >
            تأكيد الإحالة
          </Button>
        </div>
      </motion.div>
    </div>
  );
}

// --- Case List (Sections) ---
function CaseList({ 
  title, 
  cases, 
  members, 
  onSelect, 
  onEdit, 
  onReopen, 
  onRefer 
}: { 
  title: string, 
  cases: Case[], 
  members: Member[], 
  onSelect: (id: number) => void, 
  onEdit?: (caseObj: Case) => void,
  onReopen?: (caseObj: Case) => void,
  onRefer?: (caseObj: Case) => void
}) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="space-y-6"
    >
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-800">{title}</h2>
        <span className="px-3 py-1 bg-slate-100 text-slate-600 rounded-full text-xs font-bold">
          {cases.length} ملف
        </span>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
        <table className="w-full text-right">
          <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
            <tr>
              <th className="px-6 py-3 font-medium">العنوان / رقم الوارد</th>
              <th className="px-6 py-3 font-medium">المشكو في حقه</th>
              <th className="px-6 py-3 font-medium">القائم بالفحص/التحقيق</th>
              <th className="px-6 py-3 font-medium text-center">تاريخ القيد</th>
              <th className="px-6 py-3 font-medium text-center">الإجراء</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {cases.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-6 py-4">
                  <p className="text-sm font-bold text-slate-900">{c.displayTitle || `وارد رقم ${c.incomingNumber}`}</p>
                  <p className="text-[10px] text-slate-400">سنة {c.caseYear}</p>
                </td>
                <td className="px-6 py-4 text-sm text-slate-600">
                  {members.find(m => m.id === c.memberId)?.name || 'غير معروف'}
                </td>
                <td className="px-6 py-4 text-sm text-slate-600">
                  {(() => {
                    const handlerId = c.investigation?.investigatorId || c.inspection?.inspectorId;
                    return members.find(m => m.id === handlerId)?.name || '-';
                  })()}
                </td>
                <td className="px-6 py-4 text-sm text-slate-500 text-center">
                  {formatDate(c.createdAt)}
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center justify-center gap-2">
                    {onRefer && (
                      <Button variant="ghost" size="sm" onClick={() => onRefer(c)} title="إحالة لعضو آخر">
                        <UserPlus className="w-4 h-4 text-emerald-600" />
                      </Button>
                    )}
                    {onReopen && (
                      <Button variant="ghost" size="sm" onClick={() => onReopen(c)} title="إعادة فتح الفحص">
                        <RotateCcw className="w-4 h-4 text-orange-600" />
                      </Button>
                    )}
                    {onEdit && (
                      <Button variant="ghost" size="sm" onClick={() => onEdit(c)} title="تعديل">
                        <Edit className="w-4 h-4 text-indigo-600" />
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" onClick={() => onSelect(c.id!)} title="عرض التفاصيل">
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
            {cases.length === 0 && (
              <tr>
                <td colSpan={4} className="px-6 py-12 text-center text-slate-400 italic">
                  لا توجد ملفات في هذا القسم
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </motion.div>
  );
}

// --- Case Management (Workflow) ---
function CaseManagement({ cases, members, prosecutions, selectedId, onClose }: { cases: Case[], members: Member[], prosecutions: Prosecution[], selectedId: number | null, onClose: () => void }) {
  const [currentCase, setCurrentCase] = useState<Case | null>(null);

  useEffect(() => {
    if (selectedId) {
      const c = cases.find(x => x.id === selectedId);
      if (c) setCurrentCase(c);
    } else {
      setCurrentCase(null);
    }
  }, [selectedId, cases]);

  if (!currentCase) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
        <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-4">
          <FileText className="w-8 h-8 text-slate-300" />
        </div>
        <h3 className="text-lg font-bold text-slate-800">اختر ملفاً للمتابعة</h3>
        <p className="text-slate-500 mt-1">قم باختيار أحد الملفات من القائمة الجانبية أو البحث للبدء في إدارة دورة العمل</p>
      </div>
    );
  }

  const handleSaveStage = async (stage: string, data: any) => {
    if (!currentCase?.id) return;
    
    try {
      const stageKey = stage as keyof Case;
      const currentStageData = (currentCase[stageKey] || {}) as object;
      
      const updatedCase = {
        ...currentCase,
        [stageKey]: { ...currentStageData, ...data },
        updatedAt: new Date()
      };

      await db.cases.update(currentCase.id, updatedCase);
      await logAction(currentCase.id, 'تعديل', stage, currentCase[stageKey], data);
      alert('تم حفظ البيانات مرحلياً');
    } catch (err) {
      console.error('Save stage error:', err);
      alert('حدث خطأ أثناء حفظ البيانات');
    }
  };

  const handleCloseStage = async (stage: string) => {
    if (!currentCase?.id) return;

    try {
      const stageKey = stage as keyof Case;
      const currentStageData = (currentCase[stageKey] || {}) as object;

      const updatedCase = {
        ...currentCase,
        [stageKey]: { ...currentStageData, isClosed: true },
        status: getNextStatus(stage),
        updatedAt: new Date()
      };

      await db.cases.update(currentCase.id, updatedCase);
      await logAction(currentCase.id, 'إغلاق', stage);
      alert('تم إغلاق المرحلة بنجاح');
    } catch (err) {
      console.error('Close stage error:', err);
      alert('حدث خطأ أثناء إغلاق المرحلة');
    }
  };

  const getNextStatus = (stage: string): CaseStatus => {
    switch(stage) {
      case 'inspection': return CaseStatus.UNDER_INVESTIGATION;
      case 'investigation': return CaseStatus.BEFORE_BOARD;
      case 'board': return CaseStatus.FINISHED;
      default: return currentCase?.status || CaseStatus.DRAFT;
    }
  };

  const member = members.find(m => m.id === currentCase.memberId);
  const logs = useLiveQuery(
    () => currentCase?.id ? db.auditLogs.where('caseId').equals(currentCase.id).reverse().toArray() : Promise.resolve([]),
    [currentCase?.id]
  ) || [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-6">
        {/* Header */}
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">
                <FileText className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">ملف رقم: {currentCase.incomingNumber}</h2>
                <p className="text-sm text-slate-500">تاريخ القيد: {formatDate(currentCase.incomingDate)}</p>
              </div>
            </div>
            <StatusBadge status={currentCase.status} />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-6 py-4 border-y border-slate-50">
            <div>
              <p className="text-xs text-slate-400 mb-1">المشكو في حقه</p>
              <p className="font-bold text-slate-800">{member?.name}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">الدرجة</p>
              <p className="font-bold text-slate-800">{member?.rank}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">جهة العمل</p>
              <p className="font-bold text-slate-800">{member?.workplace}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 gap-6 py-4 border-b border-slate-50">
            <div>
              <p className="text-xs text-slate-400 mb-1">الشاكي</p>
              <p className="font-bold text-slate-800">{currentCase.complainant || 'غير مسجل'}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">الرقم القومي</p>
              <p className="font-bold text-slate-800">{currentCase.complainantNationalId || 'غير مسجل'}</p>
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">تصنيف الشكوى</p>
              <p className="font-bold text-slate-800">{currentCase.category}</p>
            </div>
          </div>

          <div className="mt-6 flex gap-3">
            <Button variant="ghost" size="sm" onClick={onClose}>رجوع للقائمة</Button>
          </div>
        </div>

        {/* Workflow Stages */}
        <div className="space-y-4">
          <WorkflowSection 
            title="دورة الفحص" 
            status={currentCase.inspection?.isClosed ? 'completed' : 'pending'}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input 
                label="رقم الفحص" 
                defaultValue={currentCase.inspection?.number}
                disabled={currentCase.inspection?.isClosed}
              />
              <Input 
                label="سنة الفحص" 
                defaultValue={currentCase.inspection?.year}
                disabled={currentCase.inspection?.isClosed}
              />
              <div className="md:col-span-2">
                <SearchableSelect 
                  label="العضو الفاحص"
                  disabled={currentCase.inspection?.isClosed}
                  options={members.map(m => ({ id: m.id!, label: m.name, sublabel: m.rank }))}
                  value={currentCase.inspection?.inspectorId}
                  onChange={(id) => handleSaveStage('inspection', { inspectorId: id })}
                />
              </div>
              <Select 
                label="النتيجة"
                disabled={currentCase.inspection?.isClosed}
                value={currentCase.inspection?.result}
                onChange={(e) => handleSaveStage('inspection', { result: e.target.value })}
              >
                <option value="قيد الفحص">قيد الفحص</option>
                <option value="حفظ">حفظ</option>
                <option value="ملحوظة كتابية">ملحوظة كتابية</option>
                <option value="ملحوظة شفوية">ملحوظة شفوية</option>
                <option value="احالة الى التحقيق">احالة الى التحقيق</option>
                <option value="ضم لفحص أخر">ضم لفحص أخر</option>
                <option value="ضم لتحقيق أخر">ضم لتحقيق أخر</option>
              </Select>
              
              {!currentCase.inspection?.isClosed && (
                <div className="md:col-span-2 flex justify-end gap-2 pt-2">
                  <Button variant="outline" size="sm" onClick={() => handleSaveStage('inspection', {})}>حفظ مسودة</Button>
                  <Button variant="primary" size="sm" onClick={() => handleCloseStage('inspection')}>حفظ وإغلاق المرحلة</Button>
                </div>
              )}
            </div>
          </WorkflowSection>

          <WorkflowSection 
            title="دورة التحقيق" 
            status={currentCase.inspection?.isClosed || currentCase.inspection?.result === 'احالة الى التحقيق' ? (currentCase.investigation?.isClosed ? 'completed' : 'pending') : 'locked'}
          >
            {currentCase.inspection?.isClosed || currentCase.inspection?.result === 'احالة الى التحقيق' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input 
                  label="رقم التحقيق" 
                  defaultValue={currentCase.investigation?.number}
                  disabled={currentCase.investigation?.isClosed}
                  onBlur={(e) => handleSaveStage('investigation', { number: e.target.value })}
                />
                <Select 
                  label="سنة التحقيق"
                  value={currentCase.investigation?.year || '2026'}
                  disabled={currentCase.investigation?.isClosed}
                  onChange={(e) => handleSaveStage('investigation', { year: e.target.value })}
                >
                  {['2026', '2025', '2024'].map(y => <option key={y}>{y}</option>)}
                </Select>
                <Select 
                  label="نوع التحقيق"
                  value={currentCase.investigation?.type}
                  disabled={currentCase.investigation?.isClosed}
                  onChange={(e) => handleSaveStage('investigation', { type: e.target.value })}
                >
                  <option value="">اختر النوع...</option>
                  <option value="فني">فني</option>
                  <option value="مسلكي">مسلكي</option>
                </Select>
                <Input 
                  label="موضوع التحقيق" 
                  defaultValue={currentCase.investigation?.subject}
                  disabled={currentCase.investigation?.isClosed}
                  onBlur={(e) => handleSaveStage('investigation', { subject: e.target.value })}
                />
                <div className="md:col-span-2">
                  <SearchableSelect 
                    label="اسم عضو النيابة المحال للتحقيق"
                    disabled={currentCase.investigation?.isClosed}
                    options={members.map(m => ({ id: m.id!, label: m.name, sublabel: m.rank }))}
                    value={currentCase.investigation?.referredMemberId || currentCase.memberId}
                    onChange={(id) => handleSaveStage('investigation', { referredMemberId: id })}
                  />
                </div>
                {(() => {
                  const refMember = members.find(m => m.id === (currentCase.investigation?.referredMemberId || currentCase.memberId));
                  return (
                    <>
                      <Input label="درجته القضائية" value={refMember?.rank || ''} disabled />
                      <Select 
                        label="جهة عمله" 
                        disabled={currentCase.investigation?.isClosed}
                        value={currentCase.investigation?.referredMemberWorkplace || refMember?.workplace || ''} 
                        onChange={e => handleSaveStage('investigation', { referredMemberWorkplace: e.target.value })}
                      >
                        <option value="">اختر النيابة...</option>
                        {prosecutions.map(p => <option key={p.id} value={p.name}>{p.name}</option>)}
                      </Select>
                    </>
                  );
                })()}
                <Select 
                  label="الأمر بالإحالة"
                  value={currentCase.investigation?.referralAuthority}
                  disabled={currentCase.investigation?.isClosed}
                  onChange={(e) => {
                    const authority = e.target.value as any;
                    const member = members.find(m => m.id === currentCase.memberId);
                    const headRanks = ['معاون نيابة', 'مساعد نيابة', 'وكيل نيابة من الفئة الممتازة', 'رئيس نيابة ب', 'رئيس نيابة أ'];
                    const ministerRanks = ['وكيل عام', 'وكيل عام أول', 'نائب رئيس هيئة'];
                    
                    if (authority === 'رئيس الهيئة' && member && !headRanks.includes(member.rank)) {
                      alert('لا يمكن اختيار رئيس الهيئة لأن درجة العضو أعلى من رئيس نيابة أ');
                      return;
                    }
                    if (authority === 'وزير العدل' && member && !ministerRanks.includes(member.rank)) {
                      alert('وزير العدل يختص فقط بدرجات (وكيل عام، وكيل عام أول، نائب رئيس هيئة)');
                      return;
                    }
                    handleSaveStage('investigation', { referralAuthority: authority });
                  }}
                >
                  <option value="">اختر جهة الإحالة...</option>
                  <option value="رئيس الهيئة">رئيس الهيئة</option>
                  <option value="وزير العدل">وزير العدل</option>
                </Select>
                {currentCase.investigation?.referralAuthority === 'رئيس الهيئة' && (
                  <div className="md:col-span-2">
                    <Input 
                      label="تاريخ صدور قرار معالى المستشار رئيس الهيئة" 
                      type="date"
                      defaultValue={currentCase.investigation?.referralDetails?.decisionDate}
                      disabled={currentCase.investigation?.isClosed}
                      onBlur={(e) => handleSaveStage('investigation', { 
                        referralDetails: { 
                          ...(currentCase.investigation?.referralDetails || {}), 
                          decisionDate: e.target.value 
                        } 
                      })}
                    />
                  </div>
                )}
                {currentCase.investigation?.referralAuthority === 'وزير العدل' && (
                  <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Input 
                      label="رقم القرار" 
                      defaultValue={currentCase.investigation?.referralDetails?.decisionNumber}
                      disabled={currentCase.investigation?.isClosed}
                      onBlur={(e) => handleSaveStage('investigation', { 
                        referralDetails: { 
                          ...(currentCase.investigation?.referralDetails || {}), 
                          decisionNumber: e.target.value 
                        } 
                      })}
                    />
                    <Select 
                      label="سنة القرار"
                      value={currentCase.investigation?.referralDetails?.decisionYear || '2026'}
                      disabled={currentCase.investigation?.isClosed}
                      onChange={(e) => handleSaveStage('investigation', { 
                        referralDetails: { 
                          ...(currentCase.investigation?.referralDetails || {}), 
                          decisionYear: e.target.value 
                        } 
                      })}
                    >
                      {['2026', '2025', '2024'].map(y => <option key={y}>{y}</option>)}
                    </Select>
                    <Input 
                      label="تاريخ صدور قرار معالى وزير العدل" 
                      type="date"
                      defaultValue={currentCase.investigation?.referralDetails?.decisionDate}
                      disabled={currentCase.investigation?.isClosed}
                      onBlur={(e) => handleSaveStage('investigation', { 
                        referralDetails: { 
                          ...(currentCase.investigation?.referralDetails || {}), 
                          decisionDate: e.target.value 
                        } 
                      })}
                    />
                  </div>
                )}
                <div className="md:col-span-2">
                  <SearchableSelect 
                    label="العضو المحقق"
                    disabled={currentCase.investigation?.isClosed}
                    options={members.map(m => ({ id: m.id!, label: m.name, sublabel: m.rank }))}
                    value={currentCase.investigation?.investigatorId}
                    onChange={(id) => handleSaveStage('investigation', { investigatorId: id })}
                  />
                </div>
                <div className="md:col-span-2">
                  <Select 
                    label="نتيجة التحقيق"
                    disabled={currentCase.investigation?.isClosed}
                    value={currentCase.investigation?.result}
                    onChange={(e) => handleSaveStage('investigation', { result: e.target.value })}
                  >
                    <option value="">اختر النتيجة...</option>
                    <option value="حفظ">حفظ</option>
                    <option value="ملحوظة كتابية">ملحوظة كتابية</option>
                    <option value="ملحوظة شفوية">ملحوظة شفوية</option>
                    <option value="ضم">ضم</option>
                    <option value="تنبيه">تنبيه</option>
                    <option value="احالة الى مجلس التأديب بهيئته العادية">احالة الى مجلس التأديب بهيئته العادية</option>
                    <option value="احالة الى مجلس التأديب بهيئة صلاحية">احالة الى مجلس التأديب بهيئة صلاحية</option>
                  </Select>
                </div>

                {/* Investigation Result Details */}
                {currentCase.investigation?.result === 'حفظ' && (
                  <div className="md:col-span-2 p-4 bg-emerald-50/50 rounded-xl border border-emerald-100 space-y-4">
                    <h5 className="font-bold text-emerald-800 text-[10px] uppercase">بيانات قرار الحفظ (تحقيق)</h5>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="تاريخ قرار الحفظ" 
                        type="date"
                        defaultValue={currentCase.investigation?.saveNote?.date}
                        disabled={currentCase.investigation?.isClosed}
                        onBlur={(e) => handleSaveStage('investigation', { 
                          saveNote: { ...(currentCase.investigation?.saveNote || {}), date: e.target.value } 
                        })}
                      />
                      <Select 
                        label="نوع الحفظ"
                        value={currentCase.investigation?.saveNote?.type}
                        disabled={currentCase.investigation?.isClosed}
                        onChange={(e) => handleSaveStage('investigation', { 
                          saveNote: { ...(currentCase.investigation?.saveNote || {}), type: e.target.value } 
                        })}
                      >
                        <option value="">اختر نوع الحفظ...</option>
                        <option value="عدم اختصاص ولائي">عدم اختصاص ولائي</option>
                        <option value="عدم اختصاص نوعي">عدم اختصاص نوعي</option>
                        <option value="عدم المخالفة">عدم المخالفة</option>
                        <option value="عدم الصحة">عدم الصحة</option>
                        <option value="عدم كفاية الدليل">عدم كفاية الدليل</option>
                        <option value="سابقة الفصل">سابقة الفصل</option>
                        <option value="انقضاء الادعاء التأديبي بالوفاة">انقضاء الادعاء التأديبي بالوفاة</option>
                        <option value="انقضاء الادعاء التأديبي بترك الخدمة">انقضاء الادعاء التأديبي بترك الخدمة</option>
                        <option value="عدم الأهمية">عدم الأهمية</option>
                        <option value="امتناع المسئولية">امتناع المسئولية</option>
                        <option value="امتناع العقاب">امتناع العقاب</option>
                      </Select>
                      <div className="md:col-span-2">
                        <Input 
                          label="نص قرار الحفظ" 
                          defaultValue={currentCase.investigation?.saveNote?.text}
                          disabled={currentCase.investigation?.isClosed}
                          onBlur={(e) => handleSaveStage('investigation', { 
                            saveNote: { ...(currentCase.investigation?.saveNote || {}), text: e.target.value } 
                          })}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {currentCase.investigation?.result === 'ملحوظة كتابية' && (
                  <div className="md:col-span-2 p-4 bg-blue-50/50 rounded-xl border border-blue-100 space-y-4">
                    <h5 className="font-bold text-blue-800 text-[10px] uppercase">بيانات الملحوظة الكتابية (تحقيق)</h5>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="رقم الصادر" 
                        defaultValue={currentCase.investigation?.writtenNote?.outgoingNumber}
                        disabled={currentCase.investigation?.isClosed}
                        onBlur={(e) => handleSaveStage('investigation', { 
                          writtenNote: { ...(currentCase.investigation?.writtenNote || {}), outgoingNumber: e.target.value } 
                        })}
                      />
                      <Input 
                        label="تاريخ الصادر" 
                        type="date"
                        defaultValue={currentCase.investigation?.writtenNote?.outgoingDate}
                        disabled={currentCase.investigation?.isClosed}
                        onBlur={(e) => handleSaveStage('investigation', { 
                          writtenNote: { ...(currentCase.investigation?.writtenNote || {}), outgoingDate: e.target.value } 
                        })}
                      />
                      <Input 
                        label="تاريخ استلام العضو للملحوظة" 
                        type="date"
                        defaultValue={currentCase.investigation?.writtenNote?.receivedDate}
                        disabled={currentCase.investigation?.isClosed}
                        onBlur={(e) => handleSaveStage('investigation', { 
                          writtenNote: { ...(currentCase.investigation?.writtenNote || {}), receivedDate: e.target.value } 
                        })}
                      />
                      <div className="flex items-center gap-2 pt-6">
                        <input 
                          type="checkbox" 
                          id="inv-mgmt-written-objected"
                          checked={currentCase.investigation?.writtenNote?.objected}
                          disabled={currentCase.investigation?.isClosed}
                          onChange={e => handleSaveStage('investigation', { 
                            writtenNote: { ...(currentCase.investigation?.writtenNote || {}), objected: e.target.checked } 
                          })}
                          className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
                        />
                        <label htmlFor="inv-mgmt-written-objected" className="text-sm font-medium text-slate-700">هل اعترض العضو؟</label>
                      </div>
                      <div className="md:col-span-2">
                        <Input 
                          label="نص الملحوظة" 
                          defaultValue={currentCase.investigation?.writtenNote?.text}
                          disabled={currentCase.investigation?.isClosed}
                          onBlur={(e) => handleSaveStage('investigation', { 
                            writtenNote: { ...(currentCase.investigation?.writtenNote || {}), text: e.target.value } 
                          })}
                        />
                      </div>
                    </div>
                    {currentCase.investigation?.writtenNote?.objected && (
                      <div className="pt-4 border-t border-blue-100 space-y-4">
                        <h6 className="font-bold text-blue-700 text-[10px] uppercase tracking-wider">بيانات الاعتراض (تحقيق)</h6>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <Input 
                            label="رقم وارد الاعتراض" 
                            defaultValue={currentCase.investigation?.objection?.incomingNumber}
                            disabled={currentCase.investigation?.isClosed}
                            onBlur={(e) => handleSaveStage('investigation', { 
                              objection: { ...(currentCase.investigation?.objection || {}), incomingNumber: e.target.value } 
                            })}
                          />
                          <Input 
                            label="تاريخ الاعتراض" 
                            type="date"
                            defaultValue={currentCase.investigation?.objection?.date}
                            disabled={currentCase.investigation?.isClosed}
                            onBlur={(e) => handleSaveStage('investigation', { 
                              objection: { ...(currentCase.investigation?.objection || {}), date: e.target.value } 
                            })}
                          />
                          <Input 
                            label="رقم الاعتراض" 
                            defaultValue={currentCase.investigation?.objection?.number}
                            disabled={currentCase.investigation?.isClosed}
                            onBlur={(e) => handleSaveStage('investigation', { 
                              objection: { ...(currentCase.investigation?.objection || {}), number: e.target.value } 
                            })}
                          />
                          <div className="md:col-span-2 space-y-2">
                            <label className="text-xs font-bold text-slate-600">لجنة نظر الاعتراض (3 أعضاء)</label>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                              {[0, 1, 2].map(idx => (
                                <SearchableSelect 
                                  key={idx}
                                  placeholder={`عضو ${idx + 1}`}
                                  disabled={currentCase.investigation?.isClosed}
                                  options={members.map(m => ({ id: m.id!, label: m.name, sublabel: m.rank }))}
                                  value={currentCase.investigation?.objection?.committeeIds?.[idx]}
                                  onChange={id => {
                                    const currentIds = [...(currentCase.investigation?.objection?.committeeIds || [undefined, undefined, undefined])];
                                    currentIds[idx] = id;
                                    handleSaveStage('investigation', { 
                                      objection: { ...(currentCase.investigation?.objection || {}), committeeIds: currentIds } 
                                    });
                                  }}
                                />
                              ))}
                            </div>
                          </div>
                          <Select 
                            label="نتيجة الاعتراض"
                            value={currentCase.investigation?.objection?.result}
                            disabled={currentCase.investigation?.isClosed}
                            onChange={e => handleSaveStage('investigation', { 
                              objection: { ...(currentCase.investigation?.objection || {}), result: e.target.value } 
                            })}
                          >
                            <option value="">اختر النتيجة...</option>
                            <option value="قبول">قبول</option>
                            <option value="رفض">رفض</option>
                            <option value="تعديل">تعديل</option>
                          </Select>
                          {currentCase.investigation?.objection?.result && (
                            <div className="md:col-span-2">
                              <Input 
                                label="المنطوق" 
                                defaultValue={currentCase.investigation?.objection?.decisionText}
                                disabled={currentCase.investigation?.isClosed}
                                onBlur={(e) => handleSaveStage('investigation', { 
                                  objection: { ...(currentCase.investigation?.objection || {}), decisionText: e.target.value } 
                                })}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {currentCase.investigation?.result === 'ملحوظة شفوية' && (
                  <div className="md:col-span-2 p-4 bg-orange-50/50 rounded-xl border border-orange-100 space-y-4">
                    <h5 className="font-bold text-orange-800 text-[10px] uppercase">بيانات الملحوظة الشفوية (تحقيق)</h5>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="تاريخ الملحوظة" 
                        type="date"
                        defaultValue={currentCase.investigation?.oralNote?.date}
                        disabled={currentCase.investigation?.isClosed}
                        onBlur={(e) => handleSaveStage('investigation', { 
                          oralNote: { ...(currentCase.investigation?.oralNote || {}), date: e.target.value } 
                        })}
                      />
                      <Input 
                        label="تاريخ استلام العضو للملحوظة" 
                        type="date"
                        defaultValue={currentCase.investigation?.oralNote?.receivedDate}
                        disabled={currentCase.investigation?.isClosed}
                        onBlur={(e) => handleSaveStage('investigation', { 
                          oralNote: { ...(currentCase.investigation?.oralNote || {}), receivedDate: e.target.value } 
                        })}
                      />
                      <div className="flex items-center gap-2 pt-6">
                        <input 
                          type="checkbox" 
                          id="inv-mgmt-oral-objected"
                          checked={currentCase.investigation?.oralNote?.objected}
                          disabled={currentCase.investigation?.isClosed}
                          onChange={e => handleSaveStage('investigation', { 
                            oralNote: { ...(currentCase.investigation?.oralNote || {}), objected: e.target.checked } 
                          })}
                          className="w-4 h-4 text-orange-600 border-slate-300 rounded focus:ring-orange-500"
                        />
                        <label htmlFor="inv-mgmt-oral-objected" className="text-sm font-medium text-slate-700">هل اعترض العضو؟</label>
                      </div>
                      <div className="md:col-span-2">
                        <Input 
                          label="نص الملحوظة" 
                          defaultValue={currentCase.investigation?.oralNote?.text}
                          disabled={currentCase.investigation?.isClosed}
                          onBlur={(e) => handleSaveStage('investigation', { 
                            oralNote: { ...(currentCase.investigation?.oralNote || {}), text: e.target.value } 
                          })}
                        />
                      </div>
                    </div>
                    {currentCase.investigation?.oralNote?.objected && (
                      <div className="pt-4 border-t border-orange-100 space-y-4">
                        <h6 className="font-bold text-orange-700 text-[10px] uppercase tracking-wider">بيانات الاعتراض (تحقيق)</h6>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <Input 
                            label="رقم وارد الاعتراض" 
                            defaultValue={currentCase.investigation?.objection?.incomingNumber}
                            disabled={currentCase.investigation?.isClosed}
                            onBlur={(e) => handleSaveStage('investigation', { 
                              objection: { ...(currentCase.investigation?.objection || {}), incomingNumber: e.target.value } 
                            })}
                          />
                          <Input 
                            label="تاريخ الاعتراض" 
                            type="date"
                            defaultValue={currentCase.investigation?.objection?.date}
                            disabled={currentCase.investigation?.isClosed}
                            onBlur={(e) => handleSaveStage('investigation', { 
                              objection: { ...(currentCase.investigation?.objection || {}), date: e.target.value } 
                            })}
                          />
                          <Input 
                            label="رقم الاعتراض" 
                            defaultValue={currentCase.investigation?.objection?.number}
                            disabled={currentCase.investigation?.isClosed}
                            onBlur={(e) => handleSaveStage('investigation', { 
                              objection: { ...(currentCase.investigation?.objection || {}), number: e.target.value } 
                            })}
                          />
                          <div className="md:col-span-2 space-y-2">
                            <label className="text-xs font-bold text-slate-600">لجنة نظر الاعتراض (3 أعضاء)</label>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                              {[0, 1, 2].map(idx => (
                                <SearchableSelect 
                                  key={idx}
                                  placeholder={`عضو ${idx + 1}`}
                                  disabled={currentCase.investigation?.isClosed}
                                  options={members.map(m => ({ id: m.id!, label: m.name, sublabel: m.rank }))}
                                  value={currentCase.investigation?.objection?.committeeIds?.[idx]}
                                  onChange={id => {
                                    const currentIds = [...(currentCase.investigation?.objection?.committeeIds || [undefined, undefined, undefined])];
                                    currentIds[idx] = id;
                                    handleSaveStage('investigation', { 
                                      objection: { ...(currentCase.investigation?.objection || {}), committeeIds: currentIds } 
                                    });
                                  }}
                                />
                              ))}
                            </div>
                          </div>
                          <Select 
                            label="نتيجة الاعتراض"
                            value={currentCase.investigation?.objection?.result}
                            disabled={currentCase.investigation?.isClosed}
                            onChange={e => handleSaveStage('investigation', { 
                              objection: { ...(currentCase.investigation?.objection || {}), result: e.target.value } 
                            })}
                          >
                            <option value="">اختر النتيجة...</option>
                            <option value="قبول">قبول</option>
                            <option value="رفض">رفض</option>
                            <option value="تعديل">تعديل</option>
                          </Select>
                          {currentCase.investigation?.objection?.result && (
                            <div className="md:col-span-2">
                              <Input 
                                label="المنطوق" 
                                defaultValue={currentCase.investigation?.objection?.decisionText}
                                disabled={currentCase.investigation?.isClosed}
                                onBlur={(e) => handleSaveStage('investigation', { 
                                  objection: { ...(currentCase.investigation?.objection || {}), decisionText: e.target.value } 
                                })}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {currentCase.investigation?.result === 'ضم' && (
                  <div className="md:col-span-2 p-4 bg-slate-50/50 rounded-xl border border-slate-200 space-y-4">
                    <h5 className="font-bold text-slate-800 text-[10px] uppercase">بيانات الضم (تحقيق)</h5>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="رقم التحقيق المضموم إليه" 
                        defaultValue={currentCase.investigation?.merge?.targetNumber}
                        disabled={currentCase.investigation?.isClosed}
                        onBlur={(e) => handleSaveStage('investigation', { 
                          merge: { ...(currentCase.investigation?.merge || {}), targetNumber: e.target.value } 
                        })}
                      />
                      <Select 
                        label="سنة التحقيق المضموم إليه"
                        value={currentCase.investigation?.merge?.targetYear || '2026'}
                        disabled={currentCase.investigation?.isClosed}
                        onChange={(e) => handleSaveStage('investigation', { 
                          merge: { ...(currentCase.investigation?.merge || {targetYear: '2026'}), targetYear: e.target.value } 
                        })}
                      >
                        {['2026', '2025', '2024'].map(y => <option key={y}>{y}</option>)}
                      </Select>
                    </div>
                  </div>
                )}

                {currentCase.investigation?.result === 'تنبيه' && (
                  <div className="md:col-span-2 p-4 bg-yellow-50/50 rounded-xl border border-yellow-100 space-y-4">
                    <h5 className="font-bold text-yellow-800 text-[10px] uppercase">بيانات التنبيه (تحقيق)</h5>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="رقم صادر التنبيه للعضو" 
                        defaultValue={currentCase.investigation?.alert?.outgoingNumber}
                        disabled={currentCase.investigation?.isClosed}
                        onBlur={(e) => handleSaveStage('investigation', { 
                          alert: { ...(currentCase.investigation?.alert || {}), outgoingNumber: e.target.value } 
                        })}
                      />
                      <Input 
                        label="تاريخ صادر التنبيه" 
                        type="date"
                        defaultValue={currentCase.investigation?.alert?.outgoingDate}
                        disabled={currentCase.investigation?.isClosed}
                        onBlur={(e) => handleSaveStage('investigation', { 
                          alert: { ...(currentCase.investigation?.alert || {}), outgoingDate: e.target.value } 
                        })}
                      />
                      <Input 
                        label="تاريخ استلام العضو للتنبيه" 
                        type="date"
                        defaultValue={currentCase.investigation?.alert?.receivedDate}
                        disabled={currentCase.investigation?.isClosed}
                        onBlur={(e) => handleSaveStage('investigation', { 
                          alert: { ...(currentCase.investigation?.alert || {}), receivedDate: e.target.value } 
                        })}
                      />
                      <div className="flex items-center gap-2 pt-6">
                        <input 
                          type="checkbox" 
                          id="inv-mgmt-alert-objected"
                          checked={currentCase.investigation?.alert?.objected}
                          disabled={currentCase.investigation?.isClosed}
                          onChange={e => handleSaveStage('investigation', { 
                            alert: { ...(currentCase.investigation?.alert || {}), objected: e.target.checked } 
                          })}
                          className="w-4 h-4 text-yellow-600 border-slate-300 rounded focus:ring-yellow-500"
                        />
                        <label htmlFor="inv-mgmt-alert-objected" className="text-sm font-medium text-slate-700">هل اعترض العضو؟</label>
                      </div>
                    </div>
                    {currentCase.investigation?.alert?.objected && (
                      <div className="pt-4 border-t border-yellow-100 space-y-4">
                        <h6 className="font-bold text-yellow-700 text-[10px] uppercase tracking-wider">بيانات الاعتراض على التنبيه</h6>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <Input 
                            label="رقم الاعتراض" 
                            defaultValue={currentCase.investigation?.alert?.objectionNumber}
                            disabled={currentCase.investigation?.isClosed}
                            onBlur={(e) => handleSaveStage('investigation', { 
                              alert: { ...(currentCase.investigation?.alert || {}), objectionNumber: e.target.value } 
                            })}
                          />
                          <Input 
                            label="تاريخ الاعتراض" 
                            type="date"
                            defaultValue={currentCase.investigation?.alert?.objectionDate}
                            disabled={currentCase.investigation?.isClosed}
                            onBlur={(e) => handleSaveStage('investigation', { 
                              alert: { ...(currentCase.investigation?.alert || {}), objectionDate: e.target.value } 
                            })}
                          />
                          <Input 
                            label="تاريخ ارسال الاعتراض الى المجلس الاعلى" 
                            type="date"
                            defaultValue={currentCase.investigation?.alert?.sentToCouncilDate}
                            disabled={currentCase.investigation?.isClosed}
                            onBlur={(e) => handleSaveStage('investigation', { 
                              alert: { ...(currentCase.investigation?.alert || {}), sentToCouncilDate: e.target.value } 
                            })}
                          />
                          <Input 
                            label="تاريخ ورود قرار المجلس الاعلى" 
                            type="date"
                            defaultValue={currentCase.investigation?.alert?.councilDecisionDate}
                            disabled={currentCase.investigation?.isClosed}
                            onBlur={(e) => handleSaveStage('investigation', { 
                              alert: { ...(currentCase.investigation?.alert || {}), councilDecisionDate: e.target.value } 
                            })}
                          />
                          <Input 
                            label="تاريخ جلسة انعقاد المجلس" 
                            type="date"
                            defaultValue={currentCase.investigation?.alert?.councilSessionDate}
                            disabled={currentCase.investigation?.isClosed}
                            onBlur={(e) => handleSaveStage('investigation', { 
                              alert: { ...(currentCase.investigation?.alert || {}), councilSessionDate: e.target.value } 
                            })}
                          />
                          <Select 
                            label="نتيجة الاعتراض"
                            value={currentCase.investigation?.alert?.objectionResult}
                            disabled={currentCase.investigation?.isClosed}
                            onChange={e => handleSaveStage('investigation', { 
                              alert: { ...(currentCase.investigation?.alert || {}), objectionResult: e.target.value } 
                            })}
                          >
                            <option value="">اختر النتيجة...</option>
                            <option value="قبول">قبول</option>
                            <option value="رفض">رفض</option>
                            <option value="تعديل">تعديل</option>
                          </Select>
                          {currentCase.investigation?.alert?.objectionResult && (
                            <div className="md:col-span-2">
                              <Input 
                                label="المنطوق" 
                                defaultValue={currentCase.investigation?.alert?.decisionText}
                                disabled={currentCase.investigation?.isClosed}
                                onBlur={(e) => handleSaveStage('investigation', { 
                                  alert: { ...(currentCase.investigation?.alert || {}), decisionText: e.target.value } 
                                })}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {(currentCase.investigation?.result === 'احالة الى مجلس التأديب بهيئته العادية' || currentCase.investigation?.result === 'احالة الى مجلس التأديب بهيئة صلاحية') && (
                  <div className="md:col-span-2 p-4 bg-red-50/50 rounded-xl border border-red-100 space-y-4">
                    <h5 className="font-bold text-red-800 text-[10px] uppercase">بيانات مجلس التأديب ({currentCase.investigation?.result.includes('صلاحية') ? 'هيئة الصلاحية' : 'الهيئة العادية'})</h5>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="تاريخ الاحالة" 
                        type="date"
                        defaultValue={currentCase.investigation?.disciplinaryBoard?.referralDate}
                        disabled={currentCase.investigation?.isClosed}
                        onBlur={(e) => handleSaveStage('investigation', { 
                          disciplinaryBoard: { ...(currentCase.investigation?.disciplinaryBoard || {}), referralDate: e.target.value } 
                        })}
                      />
                      <Input 
                        label="رقم قرار وزير العدل بالاحالة" 
                        defaultValue={currentCase.investigation?.disciplinaryBoard?.ministerDecisionNumber}
                        disabled={currentCase.investigation?.isClosed}
                        onBlur={(e) => handleSaveStage('investigation', { 
                          disciplinaryBoard: { ...(currentCase.investigation?.disciplinaryBoard || {}), ministerDecisionNumber: e.target.value } 
                        })}
                      />
                      <Input 
                        label="تاريخ صدور قرار وزير العدل بالاحالة" 
                        type="date"
                        defaultValue={currentCase.investigation?.disciplinaryBoard?.ministerDecisionDate}
                        disabled={currentCase.investigation?.isClosed}
                        onBlur={(e) => handleSaveStage('investigation', { 
                          disciplinaryBoard: { ...(currentCase.investigation?.disciplinaryBoard || {}), ministerDecisionDate: e.target.value } 
                        })}
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <Input 
                          label="رقم الدعوى التأديبية" 
                          defaultValue={currentCase.investigation?.disciplinaryBoard?.caseNumber}
                          disabled={currentCase.investigation?.isClosed}
                          onBlur={(e) => handleSaveStage('investigation', { 
                            disciplinaryBoard: { ...(currentCase.investigation?.disciplinaryBoard || {}), caseNumber: e.target.value } 
                          })}
                        />
                        <Select 
                          label="السنة"
                          value={currentCase.investigation?.disciplinaryBoard?.caseYear || '2026'}
                          disabled={currentCase.investigation?.isClosed}
                          onChange={(e) => handleSaveStage('investigation', { 
                            disciplinaryBoard: { ...(currentCase.investigation?.disciplinaryBoard || {caseYear: '2026'}), caseYear: e.target.value } 
                          })}
                        >
                          {['2026', '2025', '2024'].map(y => <option key={y}>{y}</option>)}
                        </Select>
                      </div>
                      <Input 
                        label="تاريخ صدور الحكم فى الدعوى" 
                        type="date"
                        defaultValue={currentCase.investigation?.disciplinaryBoard?.verdictDate}
                        disabled={currentCase.investigation?.isClosed}
                        onBlur={(e) => handleSaveStage('investigation', { 
                          disciplinaryBoard: { ...(currentCase.investigation?.disciplinaryBoard || {}), verdictDate: e.target.value } 
                        })}
                      />
                      <Select 
                        label="الحكم الصادر"
                        value={currentCase.investigation?.disciplinaryBoard?.verdict}
                        disabled={currentCase.investigation?.isClosed}
                        onChange={e => handleSaveStage('investigation', { 
                          disciplinaryBoard: { ...(currentCase.investigation?.disciplinaryBoard || {}), verdict: e.target.value } 
                        })}
                      >
                        <option value="">اختر الحكم...</option>
                        {currentCase.investigation?.result === 'احالة الى مجلس التأديب بهيئته العادية' ? (
                          <>
                            <option value="براءة">براءة</option>
                            <option value="انذار">انذار</option>
                            <option value="لوم">لوم</option>
                            <option value="عزل">عزل</option>
                          </>
                        ) : (
                          <>
                            <option value="رفض دعوى الصلاحية">رفض دعوى الصلاحية</option>
                            <option value="رفض دعوى الصلاحية واعادة الدعوى لمجلس التأديب بهيئته العادية بتشكيل مغاير">رفض دعوى الصلاحية واعادة الدعوى لمجلس التأديب بهيئته العادية بتشكيل مغاير</option>
                            <option value="قبول دعوى الصلاحية واحالة العضو الى وظيفة غير قضائية">قبول دعوى الصلاحية واحالة العضو الى وظيفة غير قضائية</option>
                            <option value="قبول دعوى الصلاحية واحالة العضو الى المعاش">قبول دعوى الصلاحية واحالة العضو الى المعاش</option>
                          </>
                        )}
                      </Select>
                      {currentCase.investigation?.disciplinaryBoard?.verdict && (
                        <div className="md:col-span-2">
                          <Input 
                            label="المنطوق" 
                            defaultValue={currentCase.investigation?.disciplinaryBoard?.decisionText}
                            disabled={currentCase.investigation?.isClosed}
                            onBlur={(e) => handleSaveStage('investigation', { 
                              disciplinaryBoard: { ...(currentCase.investigation?.disciplinaryBoard || {}), decisionText: e.target.value } 
                            })}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}
                {!currentCase.investigation?.isClosed && (
                  <div className="md:col-span-2 flex justify-end gap-2 pt-2">
                    <Button variant="outline" size="sm" onClick={() => handleSaveStage('investigation', {})}>حفظ مسودة</Button>
                    <Button variant="primary" size="sm" onClick={() => handleCloseStage('investigation')}>حفظ وإغلاق المرحلة</Button>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-slate-400 italic">يجب إنهاء مرحلة الفحص أو اختيار الإحالة للتحقيق للبدء</p>
            )}
          </WorkflowSection>

          {currentCase.inspection?.result === 'حفظ' && (
            <WorkflowSection title="قرار الحفظ" status={currentCase.saveNote?.isClosed ? 'completed' : 'pending'}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input 
                  label="تاريخ قرار الحفظ" 
                  type="date"
                  defaultValue={currentCase.saveNote?.date}
                  disabled={currentCase.saveNote?.isClosed}
                  onBlur={(e) => handleSaveStage('saveNote', { date: e.target.value })}
                />
                <Select 
                  label="نوع الحفظ"
                  defaultValue={currentCase.saveNote?.type}
                  disabled={currentCase.saveNote?.isClosed}
                  onChange={(e) => handleSaveStage('saveNote', { type: e.target.value })}
                >
                  <option value="">اختر نوع الحفظ...</option>
                  <option value="عدم اختصاص ولائي">عدم اختصاص ولائي</option>
                  <option value="عدم اختصاص نوعي">عدم اختصاص نوعي</option>
                  <option value="عدم المخالفة">عدم المخالفة</option>
                  <option value="عدم الصحة">عدم الصحة</option>
                  <option value="عدم كفاية الدليل">عدم كفاية الدليل</option>
                  <option value="سابقة الفصل">سابقة الفصل</option>
                  <option value="انقضاء الادعاء التأديبي بالوفاة">انقضاء الادعاء التأديبي بالوفاة</option>
                  <option value="انقضاء الادعاء التأديبي بترك الخدمة">انقضاء الادعاء التأديبي بترك الخدمة</option>
                  <option value="عدم الأهمية">عدم الأهمية</option>
                  <option value="امتناع المسئولية">امتناع المسئولية</option>
                  <option value="امتناع العقاب">امتناع العقاب</option>
                </Select>
                <div className="md:col-span-2">
                  <Input 
                    label="نص قرار الحفظ" 
                    defaultValue={currentCase.saveNote?.text}
                    disabled={currentCase.saveNote?.isClosed}
                    onBlur={(e) => handleSaveStage('saveNote', { text: e.target.value })}
                  />
                </div>
                {!currentCase.saveNote?.isClosed && (
                  <div className="md:col-span-2 flex justify-end gap-2 pt-2">
                    <Button variant="primary" size="sm" onClick={() => handleCloseStage('saveNote')}>إغلاق قرار الحفظ</Button>
                  </div>
                )}
              </div>
            </WorkflowSection>
          )}

          {currentCase.inspection?.result === 'ملحوظة كتابية' && (
            <WorkflowSection title="ملحوظة كتابية" status={currentCase.writtenNote?.isClosed ? 'completed' : 'pending'}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input 
                  label="رقم الصادر" 
                  defaultValue={currentCase.writtenNote?.outgoingNumber}
                  disabled={currentCase.writtenNote?.isClosed}
                  onBlur={(e) => handleSaveStage('writtenNote', { outgoingNumber: e.target.value })}
                />
                <Input 
                  label="تاريخ الصادر" 
                  type="date"
                  defaultValue={currentCase.writtenNote?.outgoingDate}
                  disabled={currentCase.writtenNote?.isClosed}
                  onBlur={(e) => handleSaveStage('writtenNote', { outgoingDate: e.target.value })}
                />
                <Input 
                  label="تاريخ استلام العضو للملحوظة" 
                  type="date"
                  defaultValue={currentCase.writtenNote?.receivedDate}
                  disabled={currentCase.writtenNote?.isClosed}
                  onBlur={(e) => handleSaveStage('writtenNote', { receivedDate: e.target.value })}
                />
                <div className="flex items-center gap-2 pt-6">
                  <input 
                    type="checkbox" 
                    id="objected-mgmt"
                    checked={currentCase.writtenNote?.objected}
                    disabled={currentCase.writtenNote?.isClosed}
                    onChange={e => handleSaveStage('writtenNote', { objected: e.target.checked })}
                    className="w-4 h-4 text-blue-600 border-slate-300 rounded focus:ring-blue-500"
                  />
                  <label htmlFor="objected-mgmt" className="text-sm font-medium text-slate-700">هل اعترض العضو؟</label>
                </div>
                <div className="md:col-span-2">
                  <Input 
                    label="نص الملحوظة" 
                    defaultValue={currentCase.writtenNote?.text}
                    disabled={currentCase.writtenNote?.isClosed}
                    onBlur={(e) => handleSaveStage('writtenNote', { text: e.target.value })}
                  />
                </div>

                {currentCase.writtenNote?.objected && (
                  <div className="md:col-span-2 pt-4 border-t border-slate-100 space-y-4">
                    <h4 className="font-bold text-slate-800 text-xs">بيانات الاعتراض</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="رقم وارد الاعتراض" 
                        defaultValue={currentCase.objection?.incomingNumber}
                        disabled={currentCase.objection?.isClosed}
                        onBlur={(e) => handleSaveStage('objection', { incomingNumber: e.target.value })}
                      />
                      <Input 
                        label="تاريخ الاعتراض" 
                        type="date"
                        defaultValue={currentCase.objection?.date}
                        disabled={currentCase.objection?.isClosed}
                        onBlur={(e) => handleSaveStage('objection', { date: e.target.value })}
                      />
                      <Input 
                        label="رقم الاعتراض" 
                        defaultValue={currentCase.objection?.number}
                        disabled={currentCase.objection?.isClosed}
                        onBlur={(e) => handleSaveStage('objection', { number: e.target.value })}
                      />
                      <div className="md:col-span-2 space-y-2">
                        <label className="text-xs font-bold text-slate-600">لجنة نظر الاعتراض (3 أعضاء)</label>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                          {[0, 1, 2].map(idx => (
                            <SearchableSelect 
                              key={idx}
                              disabled={currentCase.objection?.isClosed}
                              placeholder={`عضو ${idx + 1}`}
                              options={members.map(m => ({ id: m.id!, label: m.name, sublabel: m.rank }))}
                              value={currentCase.objection?.committeeIds?.[idx]}
                              onChange={id => {
                                const currentIds = [...(currentCase.objection?.committeeIds || [undefined, undefined, undefined])];
                                currentIds[idx] = id;
                                handleSaveStage('objection', { committeeIds: currentIds });
                              }}
                            />
                          ))}
                        </div>
                      </div>
                      <Select 
                        label="نتيجة الاعتراض"
                        disabled={currentCase.objection?.isClosed}
                        value={currentCase.objection?.result}
                        onChange={e => handleSaveStage('objection', { result: e.target.value })}
                      >
                        <option value="">اختر النتيجة...</option>
                        <option value="قبول">قبول</option>
                        <option value="رفض">رفض</option>
                        <option value="تعديل">تعديل</option>
                      </Select>
                      {currentCase.objection?.result && (
                        <div className="md:col-span-2">
                          <Input 
                            label="المنطوق" 
                            defaultValue={currentCase.objection?.decisionText}
                            disabled={currentCase.objection?.isClosed}
                            onBlur={(e) => handleSaveStage('objection', { decisionText: e.target.value })}
                          />
                        </div>
                      )}
                      {!currentCase.objection?.isClosed && (
                        <div className="md:col-span-2 flex justify-end gap-2 pt-2">
                          <Button variant="primary" size="sm" onClick={() => handleCloseStage('objection')}>إغلاق الاعتراض</Button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {!currentCase.writtenNote?.isClosed && !currentCase.writtenNote?.objected && (
                  <div className="md:col-span-2 flex justify-end gap-2 pt-2">
                    <Button variant="primary" size="sm" onClick={() => handleCloseStage('writtenNote')}>إغلاق الملحوظة</Button>
                  </div>
                )}
              </div>
            </WorkflowSection>
          )}

          {currentCase.inspection?.result === 'ملحوظة شفوية' && (
            <WorkflowSection title="ملحوظة شفوية" status={currentCase.oralNote?.isClosed ? 'completed' : 'pending'}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input 
                  label="تاريخ الملحوظة" 
                  type="date"
                  defaultValue={currentCase.oralNote?.date}
                  disabled={currentCase.oralNote?.isClosed}
                  onBlur={(e) => handleSaveStage('oralNote', { date: e.target.value })}
                />
                <Input 
                  label="تاريخ استلام العضو للملحوظة" 
                  type="date"
                  defaultValue={currentCase.oralNote?.receivedDate}
                  disabled={currentCase.oralNote?.isClosed}
                  onBlur={(e) => handleSaveStage('oralNote', { receivedDate: e.target.value })}
                />
                <div className="flex items-center gap-2 pt-6">
                  <input 
                    type="checkbox" 
                    id="oral-objected-mgmt"
                    checked={currentCase.oralNote?.objected}
                    disabled={currentCase.oralNote?.isClosed}
                    onChange={e => handleSaveStage('oralNote', { objected: e.target.checked })}
                    className="w-4 h-4 text-orange-600 border-slate-300 rounded focus:ring-orange-500"
                  />
                  <label htmlFor="oral-objected-mgmt" className="text-sm font-medium text-slate-700">هل اعترض العضو؟</label>
                </div>
                <div className="md:col-span-2">
                  <Input 
                    label="نص الملحوظة" 
                    defaultValue={currentCase.oralNote?.text}
                    disabled={currentCase.oralNote?.isClosed}
                    onBlur={(e) => handleSaveStage('oralNote', { text: e.target.value })}
                  />
                </div>

                {currentCase.oralNote?.objected && (
                  <div className="md:col-span-2 pt-4 border-t border-slate-100 space-y-4">
                    <h4 className="font-bold text-slate-800 text-xs">بيانات الاعتراض</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <Input 
                        label="رقم وارد الاعتراض" 
                        defaultValue={currentCase.objection?.incomingNumber}
                        disabled={currentCase.objection?.isClosed}
                        onBlur={(e) => handleSaveStage('objection', { incomingNumber: e.target.value })}
                      />
                      <Input 
                        label="تاريخ الاعتراض" 
                        type="date"
                        defaultValue={currentCase.objection?.date}
                        disabled={currentCase.objection?.isClosed}
                        onBlur={(e) => handleSaveStage('objection', { date: e.target.value })}
                      />
                      <Input 
                        label="رقم الاعتراض" 
                        defaultValue={currentCase.objection?.number}
                        disabled={currentCase.objection?.isClosed}
                        onBlur={(e) => handleSaveStage('objection', { number: e.target.value })}
                      />
                      <div className="md:col-span-2 space-y-2">
                        <label className="text-xs font-bold text-slate-600">لجنة نظر الاعتراض (3 أعضاء)</label>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                          {[0, 1, 2].map(idx => (
                            <SearchableSelect 
                              key={idx}
                              disabled={currentCase.objection?.isClosed}
                              placeholder={`عضو ${idx + 1}`}
                              options={members.map(m => ({ id: m.id!, label: m.name, sublabel: m.rank }))}
                              value={currentCase.objection?.committeeIds?.[idx]}
                              onChange={id => {
                                const currentIds = [...(currentCase.objection?.committeeIds || [undefined, undefined, undefined])];
                                currentIds[idx] = id;
                                handleSaveStage('objection', { committeeIds: currentIds });
                              }}
                            />
                          ))}
                        </div>
                      </div>
                      <Select 
                        label="نتيجة الاعتراض"
                        disabled={currentCase.objection?.isClosed}
                        value={currentCase.objection?.result}
                        onChange={e => handleSaveStage('objection', { result: e.target.value })}
                      >
                        <option value="">اختر النتيجة...</option>
                        <option value="قبول">قبول</option>
                        <option value="رفض">رفض</option>
                        <option value="تعديل">تعديل</option>
                      </Select>
                      {currentCase.objection?.result && (
                        <div className="md:col-span-2">
                          <Input 
                            label="المنطوق" 
                            defaultValue={currentCase.objection?.decisionText}
                            disabled={currentCase.objection?.isClosed}
                            onBlur={(e) => handleSaveStage('objection', { decisionText: e.target.value })}
                          />
                        </div>
                      )}
                      {!currentCase.objection?.isClosed && (
                        <div className="md:col-span-2 flex justify-end gap-2 pt-2">
                          <Button variant="primary" size="sm" onClick={() => handleCloseStage('objection')}>إغلاق الاعتراض</Button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {!currentCase.oralNote?.isClosed && !currentCase.oralNote?.objected && (
                  <div className="md:col-span-2 flex justify-end gap-2 pt-2">
                    <Button variant="primary" size="sm" onClick={() => handleCloseStage('oralNote')}>إغلاق الملحوظة</Button>
                  </div>
                )}
              </div>
            </WorkflowSection>
          )}

          {currentCase.inspection?.result === 'ضم لفحص أخر' && (
            <WorkflowSection title="ضم لفحص أخر" status={currentCase.inspection?.isClosed ? 'completed' : 'pending'}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input 
                  label="رقم الفحص المضموم إليه" 
                  defaultValue={currentCase.mergedInspection?.targetNumber} 
                  disabled={currentCase.inspection?.isClosed}
                  onBlur={(e) => handleSaveStage('mergedInspection', { targetNumber: e.target.value })}
                />
                <Select 
                  label="سنة الفحص المضموم إليه" 
                  value={currentCase.mergedInspection?.targetYear || '2026'} 
                  disabled={currentCase.inspection?.isClosed}
                  onChange={(e) => handleSaveStage('mergedInspection', { targetYear: e.target.value })}
                >
                  {['2026', '2025', '2024'].map(y => <option key={y}>{y}</option>)}
                </Select>
              </div>
            </WorkflowSection>
          )}

          {currentCase.inspection?.result === 'ضم لتحقيق أخر' && (
            <WorkflowSection title="ضم لتحقيق أخر" status={currentCase.inspection?.isClosed ? 'completed' : 'pending'}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input 
                  label="رقم التحقيق المضموم إليه" 
                  defaultValue={currentCase.mergedInvestigation?.targetNumber} 
                  disabled={currentCase.inspection?.isClosed}
                  onBlur={(e) => handleSaveStage('mergedInvestigation', { targetNumber: e.target.value })}
                />
                <Select 
                  label="سنة التحقيق المضموم إليه" 
                  value={currentCase.mergedInvestigation?.targetYear || '2026'} 
                  disabled={currentCase.inspection?.isClosed}
                  onChange={(e) => handleSaveStage('mergedInvestigation', { targetYear: e.target.value })}
                >
                  {['2026', '2025', '2024'].map(y => <option key={y}>{y}</option>)}
                </Select>
              </div>
            </WorkflowSection>
          )}
        </div>
      </div>

      {/* Sidebar: Timeline & Logs */}
      <div className="space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6">
          <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
            <History className="w-5 h-5 text-indigo-500" />
            سجل العمليات (Audit Log)
          </h3>
          <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2">
            {logs.map((log) => (
              <div key={log.id} className="text-xs border-r-2 border-slate-100 pr-3 py-1">
                <div className="flex justify-between items-start">
                  <span className="font-bold text-slate-700">{log.action} {log.field || ''}</span>
                  <span className="text-[10px] text-slate-400">{new Date(log.timestamp).toLocaleString('ar-EG')}</span>
                </div>
                <p className="text-slate-500 mt-1">بواسطة: {log.userId}</p>
              </div>
            ))}
            {logs.length === 0 && <p className="text-center text-slate-400 py-4">لا توجد سجلات بعد</p>}
          </div>
        </div>
      </div>
    </div>
  );
}

function WorkflowSection({ title, children, status }: { title: string, children: React.ReactNode, status: 'completed' | 'pending' | 'locked' }) {
  return (
    <div className={cn(
      "bg-white rounded-xl border p-6 transition-all",
      status === 'locked' ? "opacity-50 grayscale border-slate-200" : "border-slate-200 shadow-sm"
    )}>
      <div className="flex items-center justify-between mb-4">
        <h3 className="font-bold text-slate-800">{title}</h3>
        {status === 'completed' && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
        {status === 'locked' && <Lock className="w-5 h-5 text-slate-400" />}
      </div>
      {children}
    </div>
  );
}

function TimelineItem({ title, date, description, isLast }: { title: string, date: Date, description: string, isLast?: boolean }) {
  return (
    <div className={cn("relative pr-6 pb-6", !isLast && "border-r-2 border-slate-100")}>
      <div className="absolute -right-[9px] top-0 w-4 h-4 rounded-full bg-indigo-500 border-4 border-white shadow-sm" />
      <p className="text-sm font-bold text-slate-800">{title}</p>
      <p className="text-[10px] text-slate-400 mb-1">{new Date(date).toLocaleString('ar-EG')}</p>
      <p className="text-xs text-slate-500">{description}</p>
    </div>
  );
}

// --- Prosecution Management ---
function ProsecutionManagement({ prosecutions }: { prosecutions: Prosecution[] }) {
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState('');

  const handleExportExcel = () => {
    try {
      const ws = XLSX.utils.json_to_sheet(prosecutions);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Prosecutions");
      XLSX.writeFile(wb, `prosecutions_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (err) {
      alert('حدث خطأ أثناء التصدير');
    }
  };

  const handleAdd = async () => {
    if (!newName) return;
    try {
      await db.prosecutions.add({ name: newName });
      setNewName('');
      setIsAdding(false);
    } catch (err) {
      alert('النيابة موجودة بالفعل');
    }
  };

  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const bstr = event.target?.result;
        const wb = XLSX.read(bstr, { type: 'binary' });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws) as any[];
        
        const newProsecutions = data.map(row => ({
          name: row['الاسم'] || row['Name'] || row['النيابة']
        })).filter(p => p.name);

        await db.prosecutions.bulkPut(newProsecutions);
        alert('تم استيراد النيابات بنجاح');
      } catch (err) {
        alert('خطأ في قراءة ملف الاكسل');
      }
    };
    reader.readAsBinaryString(file);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-800">إدارة النيابات</h2>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" icon={<Download className="w-4 h-4" />} onClick={handleExportExcel}>
            تصدير Excel
          </Button>
          <Button variant="outline" size="sm" icon={<Upload className="w-4 h-4" />} onClick={() => document.getElementById('excel-prosecutions')?.click()}>
            رفع Excel
          </Button>
          <input type="file" id="excel-prosecutions" className="hidden" accept=".xlsx, .xls" onChange={handleExcelUpload} />
          <Button variant="primary" size="sm" icon={<Plus className="w-4 h-4" />} onClick={() => setIsAdding(true)}>
            إضافة نيابة يدوياً
          </Button>
        </div>
      </div>

      {isAdding && (
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="bg-white p-4 rounded-xl border border-slate-200 flex gap-3 items-end">
          <Input label="اسم النيابة" value={newName} onChange={e => setNewName(e.target.value)} />
          <Button variant="primary" onClick={handleAdd}>حفظ</Button>
          <Button variant="ghost" onClick={() => setIsAdding(false)}>إلغاء</Button>
        </motion.div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-right">
          <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
            <tr>
              <th className="px-6 py-3 font-medium">اسم النيابة</th>
              <th className="px-6 py-3 font-medium">الإجراء</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {prosecutions.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-6 py-4 text-sm font-medium text-slate-900">{p.name}</td>
                <td className="px-6 py-4">
                  <Button variant="ghost" size="sm" onClick={() => db.prosecutions.delete(p.id!)}>حذف</Button>
                </td>
              </tr>
            ))}
            {prosecutions.length === 0 && (
              <tr>
                <td colSpan={2} className="px-6 py-12 text-center text-slate-400">لا توجد نيابات مسجلة</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// --- Member Management ---
function MemberManagement({ members }: { members: Member[] }) {
  const handleExportExcel = () => {
    try {
      const ws = XLSX.utils.json_to_sheet(members.map(m => ({
        'الاسم': m.name,
        'الدرجة': m.rank,
        'جهة العمل': m.workplace
      })));
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Members");
      XLSX.writeFile(wb, `members_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (err) {
      alert('حدث خطأ أثناء التصدير');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-800">أعضاء النيابة</h2>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" icon={<Download className="w-4 h-4" />} onClick={handleExportExcel}>تصدير Excel</Button>
          <Button variant="outline" size="sm" icon={<Upload className="w-4 h-4" />}>استيراد Excel</Button>
          <Button variant="primary" size="sm" icon={<Plus className="w-4 h-4" />}>إضافة عضو</Button>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <table className="w-full text-right">
          <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
            <tr>
              <th className="px-6 py-3 font-medium">الاسم</th>
              <th className="px-6 py-3 font-medium">الدرجة الحالية</th>
              <th className="px-6 py-3 font-medium">جهة العمل</th>
              <th className="px-6 py-3 font-medium">الإجراء</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {members.map((m) => (
              <tr key={m.id} className="hover:bg-slate-50 transition-colors">
                <td className="px-6 py-4 text-sm font-medium text-slate-900">{m.name}</td>
                <td className="px-6 py-4 text-sm text-slate-600">{m.rank}</td>
                <td className="px-6 py-4 text-sm text-slate-600">{m.workplace}</td>
                <td className="px-6 py-4">
                  <Button variant="ghost" size="sm">تعديل</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// --- Advanced Search ---
function AdvancedSearch({ cases, members }: { cases: Case[], members: Member[] }) {
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-6">
        <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
          <Filter className="w-5 h-5 text-indigo-500" />
          البحث المتقدم
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Input placeholder="رقم الوارد / الفحص / التحقيق" />
          <SearchableSelect 
            placeholder="اسم العضو"
            options={members.map(m => ({ id: m.id!, label: m.name }))}
            onChange={() => {}}
          />
          <Select>
            <option>جميع الحالات</option>
            {Object.values(CaseStatus).map(s => <option key={s}>{s}</option>)}
          </Select>
          <Input type="date" label="من تاريخ" />
          <Input type="date" label="إلى تاريخ" />
          <div className="flex items-end">
            <Button variant="primary" className="w-full" icon={<Search className="w-4 h-4" />}>بحث</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

// --- System Management ---
function SystemManagement({ onExport, onImport }: { onExport: () => void, onImport: (e: React.ChangeEvent<HTMLInputElement>) => void }) {
  const [password, setPassword] = useState('');
  const [isResetting, setIsResetting] = useState(false);

  const handleReset = async () => {
    if (password !== 'admin123') {
      alert('الرقم السري غير صحيح');
      return;
    }

    if (!confirm('هل أنت متأكد من تصفير قاعدة البيانات؟ سيتم حذف جميع البيانات نهائياً!')) {
      return;
    }

    setIsResetting(true);
    try {
      await db.cases.clear();
      await db.members.clear();
      await db.prosecutions.clear();
      await db.auditLogs.clear();
      alert('تم تصفير قاعدة البيانات بنجاح');
      window.location.reload();
    } catch (err) {
      console.error('Reset error:', err);
      alert('حدث خطأ أثناء تصفير البيانات');
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Backup & Restore */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <h3 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
            <Database className="w-5 h-5 text-indigo-500" />
            النسخ الاحتياطي والاستعادة
          </h3>
          <p className="text-sm text-slate-500 mb-6">يمكنك تصدير كافة بيانات النظام في ملف JSON للحتفاظ بنسخة احتياطية أو استيرادها لاحقاً.</p>
          
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" icon={<Download className="w-4 h-4" />} onClick={onExport}>
              تصدير البيانات (JSON)
            </Button>
            <Button variant="outline" icon={<Upload className="w-4 h-4" />} onClick={() => document.getElementById('system-import-json')?.click()}>
              استيراد البيانات (JSON)
            </Button>
            <input type="file" id="system-import-json" className="hidden" accept=".json" onChange={onImport} />
          </div>
        </div>

        {/* Database Reset */}
        <div className="bg-white rounded-xl border border-red-100 p-6 shadow-sm">
          <h3 className="text-lg font-bold text-red-800 mb-4 flex items-center gap-2">
            <Trash2 className="w-5 h-5 text-red-500" />
            تصفير قاعدة البيانات
          </h3>
          <p className="text-sm text-slate-500 mb-6">تحذير: هذا الإجراء سيقوم بحذف كافة الملفات والأعضاء والنيابات المسجلة. لا يمكن التراجع عن هذا الإجراء.</p>
          
          <div className="space-y-4">
            <Input 
              type="password" 
              label="رقم سري الأدمن" 
              placeholder="ادخل الرقم السري للتأكيد..." 
              value={password}
              onChange={e => setPassword(e.target.value)}
            />
            <Button 
              variant="danger" 
              className="w-full" 
              icon={<ShieldAlert className="w-4 h-4" />}
              onClick={handleReset}
              isLoading={isResetting}
            >
              تصفير كافة البيانات
            </Button>
            <p className="text-[10px] text-slate-400 text-center">الرقم السري الافتراضي هو admin123</p>
          </div>
        </div>
      </div>
    </div>
  );
}
