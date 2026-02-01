import { useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { format, parse, addMonths, subMonths } from 'date-fns';
import { useApp } from '@/contexts/AppContext';
import { cn } from '@/lib/utils';

export function MonthSelector() {
  const { selectedMonth, setSelectedMonth, availableMonths } = useApp();
  const [isOpen, setIsOpen] = useState(false);

  const currentDate = parse(selectedMonth, 'yyyy-MM', new Date());

  const handlePrevMonth = () => {
    const prevMonth = subMonths(currentDate, 1);
    setSelectedMonth(format(prevMonth, 'yyyy-MM'));
  };

  const handleNextMonth = () => {
    const nextMonth = addMonths(currentDate, 1);
    const now = new Date();
    const maxMonth = format(now, 'yyyy-MM');
    const nextMonthStr = format(nextMonth, 'yyyy-MM');
    
    if (nextMonthStr <= maxMonth) {
      setSelectedMonth(nextMonthStr);
    }
  };

  const isNextDisabled = () => {
    const now = new Date();
    const maxMonth = format(now, 'yyyy-MM');
    return selectedMonth >= maxMonth;
  };

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={handlePrevMonth}
        className="p-2 rounded-lg hover:bg-secondary transition-colors"
      >
        <ChevronLeft className="w-5 h-5" />
      </button>

      <div className="relative">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-secondary hover:bg-secondary/80 transition-colors font-medium"
        >
          {format(currentDate, 'MMMM yyyy')}
          <ChevronDown className={cn('w-4 h-4 transition-transform', isOpen && 'rotate-180')} />
        </button>

        {isOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
            <div className="absolute top-full left-1/2 -translate-x-1/2 mt-2 z-50 bg-popover border border-border rounded-xl shadow-xl p-2 min-w-[180px] max-h-[300px] overflow-y-auto">
              {availableMonths.length > 0 ? (
                availableMonths.map((month) => {
                  const monthDate = parse(month, 'yyyy-MM', new Date());
                  return (
                    <button
                      key={month}
                      onClick={() => {
                        setSelectedMonth(month);
                        setIsOpen(false);
                      }}
                      className={cn(
                        'w-full text-left px-3 py-2 rounded-lg transition-colors',
                        month === selectedMonth
                          ? 'bg-primary text-primary-foreground'
                          : 'hover:bg-secondary'
                      )}
                    >
                      {format(monthDate, 'MMMM yyyy')}
                    </button>
                  );
                })
              ) : (
                <p className="text-sm text-muted-foreground px-3 py-2">No data available</p>
              )}
            </div>
          </>
        )}
      </div>

      <button
        onClick={handleNextMonth}
        disabled={isNextDisabled()}
        className="p-2 rounded-lg hover:bg-secondary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <ChevronRight className="w-5 h-5" />
      </button>
    </div>
  );
}
