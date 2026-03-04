import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import TaskForm from '../../components/TaskForm';
import type { Task } from '../../types';
import './Quadrant.css';

// 四象限定义
const QUADRANTS = [
    { key: 'q1', label: '重要且紧急', desc: '立即做', color: 'var(--q1)', bg: '#fff5f5', importantHigh: true, urgentHigh: true },
    { key: 'q2', label: '不重要但紧急', desc: '委托', color: 'var(--q2)', bg: '#fffbeb', importantHigh: false, urgentHigh: true },
    { key: 'q3', label: '重要不紧急', desc: '计划做', color: 'var(--q3)', bg: '#eff6ff', importantHigh: true, urgentHigh: false },
    { key: 'q4', label: '不重要不紧急', desc: '可舍弃', color: 'var(--q4)', bg: '#f8fafc', importantHigh: false, urgentHigh: false },
] as const;

export default function Quadrant() {
    const { tasks, projects, updateTask, deleteTask } = useApp();
    const [showForm, setShowForm] = useState(false);
    const [editTask, setEditTask] = useState<Task | undefined>();
    const [detailTask, setDetailTask] = useState<Task | null>(null);

    // 只显示待完成任务
    const activeTasks = tasks.filter(t => t.status === 'todo');

    // 根据重要度/紧急度分配任务到象限
    const getQuadrantTasks = (importantHigh: boolean, urgentHigh: boolean) => {
        return activeTasks.filter(t => {
            const imp = importantHigh ? t.importance >= 3 : t.importance < 3;
            const urg = urgentHigh ? t.urgency >= 3 : t.urgency < 3;
            return imp && urg;
        });
    };

    const handleConvertToWork = (taskId: string) => {
        updateTask(taskId, {
            isWorkTask: true,
            status: 'done',
            completedDate: new Date().toISOString().slice(0, 10),
        });
        setDetailTask(null);
    };

    const handleToggleDone = (task: Task) => {
        updateTask(task.id, { status: 'done' });
        setDetailTask(null);
    };

    const handleEdit = (task: Task) => {
        setEditTask(task);
        setShowForm(true);
        setDetailTask(null);
    };

    return (
        <div className="quadrant-page">
            <div className="page-header">
                <div>
                    <h1 className="page-title">四象限视图</h1>
                    <p className="page-subtitle">按重要程度 × 紧急程度排列待完成任务</p>
                </div>
                <button className="btn btn-primary" onClick={() => setShowForm(true)}>+ 新建任务</button>
            </div>

            {/* 坐标轴标签 */}
            <div className="quadrant-wrapper">
                <div className="quadrant-axis-y">↑ 紧急程度</div>
                <div className="quadrant-content">
                    <div className="quadrant-grid">
                        {QUADRANTS.map(q => {
                            const qTasks = getQuadrantTasks(q.importantHigh, q.urgentHigh);
                            return (
                                <div
                                    key={q.key}
                                    className="quadrant-cell"
                                    style={{ background: q.bg, borderColor: q.color + '40' }}
                                >
                                    {/* 象限标题 */}
                                    <div className="quadrant-cell-header">
                                        <span className="quadrant-cell-label" style={{ color: q.color }}>{q.label}</span>
                                        <span className="quadrant-cell-desc" style={{ background: q.color + '20', color: q.color }}>
                                            {q.desc}
                                        </span>
                                        <span className="quadrant-cell-count">{qTasks.length}</span>
                                    </div>

                                    {/* 任务列表 */}
                                    <div className="quadrant-task-list">
                                        {qTasks.length === 0 ? (
                                            <div className="quadrant-empty">暂无任务</div>
                                        ) : (
                                            qTasks.map(task => {
                                                const project = projects.find(p => p.id === task.projectId);
                                                return (
                                                    <div
                                                        key={task.id}
                                                        className="quadrant-task-chip"
                                                        style={{ borderLeft: `3px solid ${project?.color || q.color}` }}
                                                        onClick={() => setDetailTask(task)}
                                                    >
                                                        <span className="quadrant-task-name">{task.name}</span>
                                                        {project && (
                                                            <span className="quadrant-task-project" style={{ color: project.color }}>
                                                                {project.name}
                                                            </span>
                                                        )}
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                    <div className="quadrant-axis-x">重要程度 →</div>
                </div>
            </div>

            {/* 任务详情弹窗 */}
            {detailTask && (
                <div className="modal-overlay" onClick={() => setDetailTask(null)}>
                    <div className="modal" style={{ maxWidth: 420 }} onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <span className="modal-title">任务详情</span>
                            <button className="modal-close" onClick={() => setDetailTask(null)}>×</button>
                        </div>
                        <div className="modal-body">
                            <div style={{ fontWeight: 600, fontSize: 16, marginBottom: 8 }}>{detailTask.name}</div>
                            {detailTask.description && (
                                <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 12 }}>{detailTask.description}</p>
                            )}
                            <div className="quadrant-detail-meta">
                                <div className="quadrant-detail-item">
                                    <span>所属项目</span>
                                    <span style={{ color: projects.find(p => p.id === detailTask.projectId)?.color }}>
                                        {projects.find(p => p.id === detailTask.projectId)?.name || '-'}
                                    </span>
                                </div>
                                <div className="quadrant-detail-item">
                                    <span>截止日期</span>
                                    <span>{detailTask.dueDate}</span>
                                </div>
                                <div className="quadrant-detail-item">
                                    <span>预计工时</span>
                                    <span>{detailTask.estimatedHours}h</span>
                                </div>
                                <div className="quadrant-detail-item">
                                    <span>重要程度</span>
                                    <span>{'★'.repeat(detailTask.importance)}{'☆'.repeat(5 - detailTask.importance)}</span>
                                </div>
                                <div className="quadrant-detail-item">
                                    <span>紧急程度</span>
                                    <span>{'★'.repeat(detailTask.urgency)}{'☆'.repeat(5 - detailTask.urgency)}</span>
                                </div>
                            </div>
                        </div>
                        <div className="modal-footer">
                            <button className="btn btn-danger btn-sm" onClick={() => { deleteTask(detailTask.id); setDetailTask(null); }}>删除</button>
                            <button className="btn btn-ghost btn-sm" onClick={() => handleEdit(detailTask)}>编辑</button>
                            {!detailTask.isWorkTask && (
                                <button className="btn btn-warning btn-sm" onClick={() => handleConvertToWork(detailTask.id)}>📌 转为工作任务</button>
                            )}
                            <button className="btn btn-primary btn-sm" onClick={() => handleToggleDone(detailTask)}>✅ 标记完成</button>
                        </div>
                    </div>
                </div>
            )}

            {showForm && (
                <TaskForm task={editTask} onClose={() => { setShowForm(false); setEditTask(undefined); }} />
            )}
        </div>
    );
}
