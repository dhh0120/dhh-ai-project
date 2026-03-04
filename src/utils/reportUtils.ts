import type { Task, Project, ReportRow } from '../types';
import { formatDisplayDate, formatDate, parseISO } from './dateUtils';

/**
 * 生成报告行列表
 * 耗时 > 4h 时自动拆分为多行（每行最多4h）
 */
export const generateReportRows = (
    tasks: Task[],
    projects: Project[],
    startDate: Date,
    endDate: Date
): ReportRow[] => {
    const periodStr = `${formatDisplayDate(startDate)}-${formatDisplayDate(endDate)}`;

    // 只统计已转化为工作任务（isWorkTask）且已完成的任务
    const doneTasks = tasks.filter(t => {
        if (!t.isWorkTask || t.status !== 'done') return false;
        const dateStr = t.completedDate || t.dueDate;
        const d = parseISO(dateStr);
        return d >= startDate && d <= endDate;
    });

    const rows: ReportRow[] = [];

    doneTasks.forEach(task => {
        const project = projects.find(p => p.id === task.projectId);
        const taskName = project ? `${project.name}-${task.name}` : task.name;
        const totalHours = task.actualHours ?? task.estimatedHours;

        if (totalHours <= 4) {
            rows.push(buildRow(periodStr, taskName, totalHours, task));
        } else {
            // 拆分：整块4h + 余数
            const fullChunks = Math.floor(totalHours / 4);
            const remainder = totalHours % 4;
            const total = remainder > 0 ? fullChunks + 1 : fullChunks;

            for (let i = 0; i < fullChunks; i++) {
                rows.push(buildRow(periodStr, `${taskName}（${i + 1}/${total}）`, 4, task));
            }
            if (remainder > 0) {
                rows.push(buildRow(periodStr, `${taskName}（${total}/${total}）`, remainder, task));
            }
        }
    });

    return rows;
};

function buildRow(period: string, taskName: string, hours: number, task: Task): ReportRow {
    return {
        period,
        taskName,
        hours,
        startDate: formatDate(task.startDate, 'yyyy/M/d'),
        endDate: formatDate(task.dueDate, 'yyyy/M/d'),
        description: task.description || `完成${task.name}`,
    };
}

/**
 * 将报告行转换为 TSV 格式（可直接粘贴到 Excel）
 */
export const rowsToTSV = (rows: ReportRow[]): string => {
    const header = '时间段\t任务名称\t耗时\t开始日期\t结束日期\t任务描述';
    const dataRows = rows.map(
        r => `${r.period}\t${r.taskName}\t${r.hours}\t${r.startDate}\t${r.endDate}\t${r.description}`
    );
    return [header, ...dataRows].join('\n');
};

/**
 * 计算某天已完成任务的总工时
 */
export const getDayHours = (tasks: Task[], dateStr: string): number => {
    // 只统计已转化为工作任务的工时，按 completedDate 或 dueDate 归属日期
    return tasks
        .filter(t => t.isWorkTask === true && (t.completedDate === dateStr || (!t.completedDate && t.dueDate === dateStr)))
        .reduce((sum, t) => sum + (t.actualHours ?? t.estimatedHours ?? 0), 0);
};
