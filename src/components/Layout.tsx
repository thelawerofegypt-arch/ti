import React from 'react';
import { 
  LayoutDashboard, 
  FileText, 
  Users, 
  Search, 
  History, 
  PlusCircle,
  Menu,
  X,
  Bell,
  User,
  Upload,
  Download,
  Building,
  ShieldAlert
} from 'lucide-react';
import { cn } from '../utils/cn';

interface LayoutProps {
  children: React.ReactNode;
  activeTab: string;
  onTabChange: (tab: any) => void;
  onAddCase: () => void;
  onExport: () => void;
  onImport: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const Layout: React.FC<LayoutProps> = ({ children, activeTab, onTabChange, onAddCase, onExport, onImport }) => {
  const [isSidebarOpen, setIsSidebarOpen] = React.useState(true);

  const navItems = [
    { id: 'dashboard', label: 'لوحة التحكم', icon: LayoutDashboard },
    { id: 'active_incoming', label: 'واردات متداولة', icon: FileText },
    { id: 'finished_incoming', label: 'الواردات المنتهية', icon: History },
    { id: 'members', label: 'أعضاء النيابة', icon: Users },
    { id: 'prosecutions', label: 'إدارة النيابات', icon: Building },
    { id: 'search', label: 'البحث المتقدم', icon: Search },
    { id: 'audit', label: 'سجل العمليات', icon: History },
    { id: 'system', label: 'إدارة النظام', icon: ShieldAlert },
  ];

  return (
    <div className="min-h-screen flex bg-slate-50 font-sans">
      {/* Sidebar */}
      <aside className={cn(
        "fixed inset-y-0 right-0 z-50 w-64 bg-slate-900 text-white transition-transform duration-300 lg:translate-x-0 lg:static",
        !isSidebarOpen && "translate-x-full"
      )}>
        <div className="h-full flex flex-col">
          <div className="p-6 flex items-center gap-3 border-b border-slate-800">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-bold text-sm leading-tight">التفتيش القضائي</h1>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider">النيابة الإدارية</p>
            </div>
          </div>

          <div className="p-4">
            <button 
              onClick={onAddCase}
              className="w-full flex items-center justify-center gap-2 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold transition-all shadow-lg shadow-indigo-500/20 active:scale-[0.98]"
            >
              <PlusCircle className="w-5 h-5" />
              قيد وارد جديد
            </button>
          </div>

          <nav className="flex-1 px-4 space-y-1 overflow-y-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all group",
                  activeTab === item.id 
                    ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/10" 
                    : "text-slate-400 hover:bg-slate-800 hover:text-white"
                )}
              >
                <item.icon className={cn("w-5 h-5", activeTab === item.id ? "text-white" : "text-slate-500 group-hover:text-indigo-400")} />
                <span className="font-medium">{item.label}</span>
              </button>
            ))}
          </nav>

          <div className="p-4 border-t border-slate-800 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => (document.getElementById('import-json') as HTMLInputElement).click()} className="flex items-center justify-center gap-1 py-1.5 bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 rounded-lg transition-all">
                <Upload className="w-3 h-3" /> استيراد
              </button>
              <button onClick={onExport} className="flex items-center justify-center gap-1 py-1.5 bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 rounded-lg transition-all">
                <Download className="w-3 h-3" /> تصدير
              </button>
              <input type="file" id="import-json" className="hidden" accept=".json" onChange={onImport} />
            </div>
            <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-slate-800/50">
              <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center">
                <User className="w-4 h-4 text-slate-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold truncate">مدير النظام</p>
                <p className="text-[10px] text-slate-500 truncate">admin@inspection.gov</p>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 sticky top-0 z-40">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-2 hover:bg-slate-100 rounded-lg lg:hidden"
            >
              <Menu className="w-6 h-6 text-slate-600" />
            </button>
            <h2 className="font-bold text-slate-800 hidden sm:block">
              {navItems.find(i => i.id === activeTab)?.label}
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <button className="p-2 hover:bg-slate-100 rounded-lg relative">
              <Bell className="w-5 h-5 text-slate-600" />
              <span className="absolute top-2 right-2 w-2 h-2 bg-red-500 rounded-full border-2 border-white" />
            </button>
            <div className="h-8 w-[1px] bg-slate-200 mx-2" />
            <div className="flex items-center gap-2">
              <div className="text-left hidden md:block">
                <p className="text-xs font-bold text-slate-800">21 فبراير 2026</p>
                <p className="text-[10px] text-slate-500">07:13 م</p>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};
