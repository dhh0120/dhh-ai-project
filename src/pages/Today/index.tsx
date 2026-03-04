import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { toISODate } from '../../utils/dateUtils';
import TaskCard from '../../components/TaskCard';
import TaskForm from '../../components/TaskForm';
import { getDayHours } from '../../utils/reportUtils';
import type { Task } from '../../types';
import './Today.css';

export default function Today() {
    const { tasks, projects, addTask, updateTask, deleteTask } = useApp();
    const [showForm, setShowForm] = useState(false);
    const [editTask, setEditTask] = useState<Task | undefined>();
    const [quickTaskName, setQuickTaskName] = useState('');

    const todayStr = toISODate(new Date());

    // 转化为工作任务
    const handleConvertToWork = (taskId: string) => {
        updateTask(taskId, {
            isWorkTask: true,
            status: 'done',
            completedDate: todayStr,
        });
    };

    // 今日任务：截止日期为今天 或 开始日期 <= 今天 <= 截止日期
    const todayTasks = tasks.filter(t => {
        if (t.dueDate === todayStr) return true;
        if (t.startDate <= todayStr && t.dueDate >= todayStr) return true;
        return false;
    });

    const todoTasks = todayTasks.filter(t => t.status === 'todo');
    const doneTasks = todayTasks.filter(t => t.status === 'done');

    // 今日已记录工时
    const todayHours = getDayHours(tasks, todayStr);
    const TARGET_HOURS = 8;
    const progressPct = Math.min((todayHours / TARGET_HOURS) * 100, 100);
    const under8h = todayHours < TARGET_HOURS;

    const handleToggle = (taskId: string, task: Task) => {
        updateTask(taskId, {
            status: task.status === 'done' ? 'todo' : 'done',
        });
    };

    const handleQuickAdd = (e: React.FormEvent) => {
        e.preventDefault();
        if (!quickTaskName.trim()) return;
        if (projects.length === 0) {
            alert('需先创建一个项目，方可记录待办');
            return;
        }

        addTask({
            projectId: projects[0].id,
            name: quickTaskName.trim(),
            description: '',
            startDate: todayStr,
            dueDate: todayStr,
            estimatedHours: 1, // 默认 1 小时
            importance: 3,
            urgency: 3,
            status: 'todo',
        });
        setQuickTaskName('');
    };

    const handleEdit = (task: Task) => {
        setEditTask(task);
        setShowForm(true);
    };

    const handleCloseForm = () => {
        setShowForm(false);
        setEditTask(undefined);
    };

    // 获取最近一个工作日（用于昨日通知）
    const checkYesterdayHours = () => {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        return getDayHours(tasks, toISODate(yesterday));
    };

    const yesterdayHours = checkYesterdayHours();

    return (
        <div className="today-page">
            {/* 8h 提醒横幅 */}
            {under8h && (
                <div className="alert-banner alert-banner-warning">
                    ⚠️ 今日记录工时 {todayHours.toFixed(1)}h，距目标 8h 还差 {(TARGET_HOURS - todayHours).toFixed(1)}h
                </div>
            )}
            {yesterdayHours < TARGET_HOURS && yesterdayHours > 0 && (
                <div className="alert-banner alert-banner-warning" style={{ marginBottom: 8 }}>
                    💡 昨日工时不足 8h（已记录 {yesterdayHours.toFixed(1)}h），请注意补充记录
                </div>
            )}

            {/* 页面标题 */}
            <div className="page-header">
                <div>
                    <h1 className="page-title">今日看板</h1>
                    <p className="page-subtitle">
                        {new Date().toLocaleDateString('zh-CN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                    </p>
                </div>
                <button className="btn btn-primary" onClick={() => setShowForm(true)}>
                    + 新建任务
                </button>
            </div>

            {/* 工时进度 */}
            <div className="card today-hours-card">
                <div className="today-hours-header">
                    <span className="section-title">今日工时进度</span>
                    <span className="today-hours-label" style={{ color: under8h ? 'var(--warning)' : 'var(--success)' }}>
                        {todayHours.toFixed(1)} / {TARGET_HOURS}h
                    </span>
                </div>
                <div className="progress-bar-wrap">
                    <div
                        className="progress-bar-fill"
                        style={{
                            width: `${progressPct}%`,
                            background: under8h
                                ? 'linear-gradient(90deg, var(--warning), #f59e0b)'
                                : 'linear-gradient(90deg, var(--success), #059669)',
                        }}
                    />
                </div>
                <div className="today-task-count">
                    {todoTasks.length} 个待完成 · {doneTasks.length} 个已完成
                </div>
            </div>

            {/* 待完成任务 */}
            <div className="today-section">
                <div className="section-title">待完成 ({todoTasks.length})</div>
                
                <form onSubmit={handleQuickAdd} className="quick-add-form" style={{ marginBottom: 16 }}>
                    <div style={{ position: 'relative' }}>
                        <input
                            type="text"
                            className="form-input"
                            placeholder="+ 快捷添加今日待办（按回车键保存）..."
                            value={quickTaskName}
                            onChange={(e) => setQuickTaskName(e.target.value)}
                            style={{ 
                                paddingRight: 50, 
                                boxSizing: 'border-box',
                                width: '100%',
                                transition: 'all var(--transition)'
                            }}
                        />
                        {quickTaskName.trim() && (
                            <button
                                type="submit"
                                style={{
                                    position: 'absolute',
                                    right: 6,
                                    top: '50%',
                                    transform: 'translateY(-50%)',
                                    background: 'var(--primary)',
                                    color: 'white',
                                    border: 'none',
                                    borderRadius: 'var(--radius)',
                                    padding: '4px 8px',
                                    fontSize: 12,
                                    fontWeight: 500,
                                    cursor: 'pointer',
                                    opacity: 0.9,
                                }}
                            >
                                回车
                            </button>
                        )}
                    </div>
                </form>

                <div className="task-list">
                    {todoTasks.length === 0 ? (
                        <div className="empty-state">
                            <span className="empty-state-icon">🎉</span>
                            <span>今日任务全部完成！</span>
                        </div>
                    ) : (
                        todoTasks.map(t => (
                            <TaskCard
                                key={t.id}
                                task={t}
                                project={projects.find(p => p.id === t.projectId)}
                                onEdit={handleEdit}
                                onDelete={deleteTask}
                                onToggle={handleToggle}
                                onConvertToWork={handleConvertToWork}
                            />
                        ))
                    )}
                </div>
            </div>

            {/* 已完成任务 */}
            {doneTasks.length > 0 && (
                <div className="today-section">
                    <div className="section-title">已完成 ({doneTasks.length})</div>
                    <div className="task-list">
                        {doneTasks.map(t => (
                            <TaskCard
                                key={t.id}
                                task={t}
                                project={projects.find(p => p.id === t.projectId)}
                                onEdit={handleEdit}
                                onDelete={deleteTask}
                                onToggle={handleToggle}
                            />
                        ))}
                    </div>
                </div>
            )}

            {/* 任务表单 */}
            {showForm && (
                <TaskForm
                    task={editTask}
                    onClose={handleCloseForm}
                />
            )}
        </div>
    );
}
