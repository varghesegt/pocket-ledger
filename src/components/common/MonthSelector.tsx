import { useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { format, addMonths, subMonths } from 'date-fns';
import { useApp } from '@/contexts/AppContext';
import { cn } from '@/lib/utils';
import { getCurrentMonthKey, parseMonthKey } from '@/lib/format';

export function MonthSelector() {
  const { selectedMonth, setSelectedMonth, availableMonths } = useApp();
  const [isOpen, setIsOpen] = useState(false);

  const currentDate = parseMonthKey(selectedMonth);
  const currentMonthKey = getCurrentMonthKey();
  const maxFutureMonth = format(addMonths(parseMonthKey(currentMonthKey), 12), 'yyyy-MM');

  const handlePrevMonth = () => {
    const prevMonth = subMonths(currentDate, 1);
    setSelectedMonth(format(prevMonth, 'yyyy-MM'));
  };

  const handleNextMonth = () => {
    const nextMonthStr = format(addMonths(currentDate, 1), 'yyyy-MM');
    if (nextMonthStr <= maxFutureMonth) {
      setSelectedMonth(nextMonthStr);
    }
  };

  const isNextDisabled = selectedMonth >= maxFutureMonth;
  const isNotCurrentMonth = selectedMonth !== currentMonthKey;

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      {isNotCurrentMonth && (
        <button
          type="button"
          onClick={() => setSelectedMonth(currentMonthKey)}
          className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-primary/10 text-primary hover:bg-primary/20 transition-colors text-xs font-medium min-h-[40px]"
          title="Jump to current month"
        >
          <Calendar className="w-3.5 h-3.5" />
          Today
        </button>
      )}

      <div className="flex items-center gap-1 bg-secondary/70 rounded-xl p-1">
        <button
          type="button"
          onClick={handlePrevMonth}
          aria-label="Previous month"
          className="p-2 rounded-lg hover:bg-background/80 transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="relative">
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-background/80 transition-colors font-medium text-sm whitespace-nowrap min-h-[36px]"
          >
            {format(currentDate, 'MMM yyyy')}
            <ChevronDown className={cn('w-3.5 h-3.5 transition-transform', isOpen && 'rotate-180')} />
          </button>

          {isOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
              <div className="absolute top-full right-0 md:left-1/2 md:-translate-x-1/2 mt-2 z-50 bg-popover border border-border rounded-xl shadow-xl p-1.5 min-w-[180px] max-h-[280px] overflow-y-auto">
                {availableMonths.map((month) => {
                  const monthDate = parseMonthKey(month);
                  return (
                    <button
                      key={month}
                      type="button"
                      onClick={() => {
                        setSelectedMonth(month);
                        setIsOpen(false);
                      }}
                      className={cn(
                        'w-full text-left px-3 py-2 rounded-lg text-sm transition-colors flex items-center justify-between',
                        month === selectedMonth
                          ? 'bg-primary text-primary-foreground font-medium'
                          : 'hover:bg-secondary'
                      )}
                    >
                      <span>{format(monthDate, 'MMMM yyyy')}</span>
                      {month === currentMonthKey && month !== selectedMonth && (
                        <span className="text-[10px] uppercase tracking-wide text-primary font-semibold">Now</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={handleNextMonth}
          disabled={isNextDisabled}
          aria-label="Next month"
          className="p-2 rounded-lg hover:bg-background/80 transition-colors disabled:opacity-40 disabled:cursor-not-allowed min-h-[36px] min-w-[36px] flex items-center justify-center"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
