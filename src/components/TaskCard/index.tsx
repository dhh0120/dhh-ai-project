import { useState } from 'react';
import type { Task, Project } from '../../types';
import './TaskCard.css';

interface TaskCardProps {
    task: Task;
    project?: Project;
    onEdit?: (task: Task) => void;
    onDelete?: (taskId: string) => void;
    onToggle?: (taskId: string, current: Task) => void;
    /** 转化为工作任务回调 */
    onConvertToWork?: (taskId: string) => void;
    /** 是否紧凑模式（用于日历侧栏等场景） */
    compact?: boolean;
}

export default function TaskCard({ task, project, onEdit, onDelete, onToggle, onConvertToWork, compact = false }: TaskCardProps) {
    const [showActions, setShowActions] = useState(false);
    const isDone = task.status === 'done';
    const isWorkTask = !!task.isWorkTask;

    return (
        <div
            className={`task-card${isDone ? ' task-card--done' : ''}${compact ? ' task-card--compact' : ''}`}
            onMouseEnter={() => setShowActions(true)}
            onMouseLeave={() => setShowActions(false)}
            style={{ borderLeft: project ? `3px solid ${project.color}` : undefined }}
        >
            {/* 复选框 + 名称 */}
            <div className="task-card-main">
                <button
                    className={`task-checkbox${isDone ? ' task-checkbox--done' : ''}`}
                    onClick={() => onToggle?.(task.id, task)}
                    title={isDone ? '标记为待完成' : '标记为完成'}
                >
                    {isDone ? '✓' : ''}
                </button>

                <div className="task-card-info">
                    <div className="task-card-name-row">
                        <span className={`task-card-name${isDone ? ' task-card-name--done' : ''}`}>
                            {task.name}
                        </span>
                        {/* 工作任务角标 */}
                        {isWorkTask && (
                            <span className="task-work-badge">📌 工作任务</span>
                        )}
                    </div>
                    {!compact && (
                        <div className="task-card-meta">
                            {project && (
                                <span className="task-card-project" style={{ color: project.color }}>
                                    {project.name}
                                </span>
                            )}
                            <span className="task-card-hours">
                                ⏱ {task.actualHours ?? task.estimatedHours}h
                            </span>
                            <span className="task-card-date">
                                截止 {task.dueDate}
                            </span>
                        </div>
                    )}
                </div>

                {/* 操作按钮 */}
                {showActions && (
                    <div className="task-card-actions">
                        {/* 转为工作任务（仅未转化时显示） */}
                        {!isWorkTask && onConvertToWork && (
                            <button
                                className="task-action-btn task-action-btn--work"
                                onClick={() => onConvertToWork(task.id)}
                                title="转为工作任务（自动标记完成并计入工时）"
                            >
                                📌
                            </button>
                        )}
                        {onEdit && (
                            <button
                                className="task-action-btn"
                                onClick={() => onEdit(task)}
                                title="编辑任务"
                            >
                                ✏️
                            </button>
                        )}
                        {onDelete && (
                            <button
                                className="task-action-btn task-action-btn--danger"
                                onClick={() => onDelete(task.id)}
                                title="删除任务"
                            >
                                🗑
                            </button>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}
