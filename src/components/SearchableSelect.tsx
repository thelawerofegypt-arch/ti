import React, { useState, useMemo } from 'react';
import { Search, ChevronDown, X } from 'lucide-react';
import { cn } from '../utils/cn';

interface Option {
  id: number;
  label: string;
  sublabel?: string;
  details?: string;
}

interface SearchableSelectProps {
  options: Option[];
  value?: number;
  onChange: (id: number) => void;
  placeholder?: string;
  label?: string;
  error?: string;
  disabled?: boolean;
}

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  options,
  value,
  onChange,
  placeholder = 'اختر...',
  label,
  error,
  disabled
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');

  const selectedOption = useMemo(() => 
    options.find(opt => opt.id === value),
    [options, value]
  );

  const filteredOptions = useMemo(() => 
    options.filter(opt => 
      opt.label.toLowerCase().includes(search.toLowerCase()) ||
      opt.sublabel?.toLowerCase().includes(search.toLowerCase()) ||
      opt.details?.toLowerCase().includes(search.toLowerCase())
    ),
    [options, search]
  );

  return (
    <div className="relative w-full">
      {label && (
        <label className="block text-sm font-medium text-slate-700 mb-1">
          {label}
        </label>
      )}
      
      <div
        onClick={() => !disabled && setIsOpen(!isOpen)}
        className={cn(
          "flex items-center justify-between w-full px-4 py-2 bg-white border rounded-lg cursor-pointer transition-all",
          isOpen ? "border-indigo-500 ring-2 ring-indigo-100" : "border-slate-200",
          error ? "border-red-500" : "",
          disabled ? "bg-slate-50 cursor-not-allowed opacity-60" : "hover:border-slate-300"
        )}
      >
        <span className={cn("truncate", !selectedOption && "text-slate-400")}>
          {selectedOption ? selectedOption.label : placeholder}
        </span>
        <ChevronDown className={cn("w-4 h-4 text-slate-400 transition-transform", isOpen && "rotate-180")} />
      </div>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden animate-in fade-in zoom-in duration-150">
            <div className="p-2 border-bottom border-slate-100 bg-slate-50">
              <div className="relative">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  autoFocus
                  type="text"
                  className="w-full pr-9 pl-3 py-1.5 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  placeholder="بحث بالاسم أو الدرجة أو النيابة..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onClick={(e) => e.stopPropagation()}
                />
              </div>
            </div>
            
            <div className="max-h-60 overflow-auto py-1">
              {filteredOptions.length > 0 ? (
                filteredOptions.map((opt) => (
                  <div
                    key={opt.id}
                    className={cn(
                      "px-4 py-2 text-sm cursor-pointer hover:bg-indigo-50 transition-colors",
                      value === opt.id && "bg-indigo-50 text-indigo-700 font-medium"
                    )}
                    onClick={() => {
                      onChange(opt.id);
                      setIsOpen(false);
                      setSearch('');
                    }}
                  >
                    <div className="font-medium">{opt.label}</div>
                    {(opt.sublabel || opt.details) && (
                      <div className="text-xs text-slate-500 mt-0.5">
                        {opt.sublabel} {opt.details && `• ${opt.details}`}
                      </div>
                    )}
                  </div>
                ))
              ) : (
                <div className="px-4 py-6 text-center text-sm text-slate-500">
                  لا توجد نتائج مطابقة
                </div>
              )}
            </div>
          </div>
        </>
      )}
      
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  );
};
