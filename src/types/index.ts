// 应用全局类型定义

export interface Project {
  id: string;
  name: string;
  color: string; // 项目标识色
  createdAt: string;
}

export type TaskStatus = 'todo' | 'done';

export interface Task {
  id: string;
  projectId: string;
  name: string;
  description: string;
  startDate: string;        // YYYY-MM-DD 开始日期
  dueDate: string;          // YYYY-MM-DD 截止日期
  completedDate?: string;   // YYYY-MM-DD 实际完成日期
  estimatedHours: number;   // 预计耗时（小时）
  actualHours?: number;     // 实际耗时（手动填写）
  importance: number;       // 1-5 重要程度（四象限X轴）
  urgency: number;          // 1-5 紧急程度（四象限Y轴）
  status: TaskStatus;
  isWorkTask?: boolean;     // 是否已转化为工作任务
  createdAt: string;
}

export type ViewMode = 'week' | 'month';

export type ReportPeriod = 'week' | 'month' | 'custom';

export interface ReportRow {
  period: string;       // 时间段
  taskName: string;     // 任务名称
  hours: number;        // 耗时
  startDate: string;    // 开始日期
  endDate: string;      // 结束日期
  description: string;  // 任务描述
}
