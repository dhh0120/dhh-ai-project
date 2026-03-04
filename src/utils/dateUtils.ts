import {
    format,
    startOfWeek,
    endOfWeek,
    startOfMonth,
    endOfMonth,
    eachDayOfInterval,
    isSameDay,
    isToday,
    parseISO,
    addDays,
    addWeeks,
    addMonths,
    subWeeks,
    subMonths,
    isSameMonth,
} from 'date-fns';
import { zhCN } from 'date-fns/locale';

/** 格式化日期 */
export const formatDate = (date: Date | string, fmt = 'yyyy/M/d'): string => {
    const d = typeof date === 'string' ? parseISO(date) : date;
    return format(d, fmt, { locale: zhCN });
};

/** 格式化为 M月d日 */
export const formatDisplayDate = (date: Date | string): string => {
    const d = typeof date === 'string' ? parseISO(date) : date;
    return format(d, 'M月d日', { locale: zhCN });
};

/** 格式化为 YYYY-MM-DD */
export const toISODate = (date: Date): string => format(date, 'yyyy-MM-dd');

/** 获取周的所有天（周一到周日） */
export const getWeekDays = (date: Date): Date[] => {
    const start = startOfWeek(date, { weekStartsOn: 1 });
    const end = endOfWeek(date, { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
};

/** 获取月视图的所有天（含前后补全） */
export const getCalendarMonthDays = (date: Date): Date[] => {
    const monthStart = startOfMonth(date);
    const monthEnd = endOfMonth(date);
    const calStart = startOfWeek(monthStart, { weekStartsOn: 1 });
    const calEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
    return eachDayOfInterval({ start: calStart, end: calEnd });
};

/** 获取月的所有天 */
export const getMonthDays = (date: Date): Date[] => {
    return eachDayOfInterval({ start: startOfMonth(date), end: endOfMonth(date) });
};

/** 获取周范围文字描述 */
export const getWeekRange = (date: Date): { start: Date; end: Date; label: string } => {
    const start = startOfWeek(date, { weekStartsOn: 1 });
    const end = endOfWeek(date, { weekStartsOn: 1 });
    const label = `${formatDisplayDate(start)} - ${formatDisplayDate(end)}`;
    return { start, end, label };
};

/** 获取月范围 */
export const getMonthRange = (date: Date): { start: Date; end: Date; label: string } => {
    const start = startOfMonth(date);
    const end = endOfMonth(date);
    const label = format(date, 'yyyy年M月', { locale: zhCN });
    return { start, end, label };
};

export {
    isSameDay,
    isToday,
    parseISO,
    format,
    startOfWeek,
    endOfWeek,
    startOfMonth,
    endOfMonth,
    addDays,
    addWeeks,
    addMonths,
    subWeeks,
    subMonths,
    isSameMonth,
};
