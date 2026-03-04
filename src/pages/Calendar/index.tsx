import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import TaskCard from '../../components/TaskCard';
import TaskForm from '../../components/TaskForm';
import {
    getWeekDays, getCalendarMonthDays,
    getWeekRange, getMonthRange,
    addWeeks, subWeeks, addMonths, subMonths,
    isSameDay, isToday, isSameMonth, toISODate, formatDisplayDate,
} from '../../utils/dateUtils';
import { getDayHours } from '../../utils/reportUtils';
import type { Task } from '../../types';
import './Calendar.css';

/** 判断是否是周日（0 = 周日） */
const isSunday = (date: Date) => date.getDay() === 0;

/** 判断是否是今天或过去 */
const isTodayOrPast = (date: Date) => {
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    return date <= today;
};

type ViewMode = 'week' | 'month';

export default function Calendar() {
    const { tasks, projects, updateTask, deleteTask } = useApp();

    const [viewMode, setViewMode] = useState<ViewMode>('week');
    const [currentDate, setCurrentDate] = useState(new Date());
    const [selectedDay, setSelectedDay] = useState<Date | null>(null);
    const [showForm, setShowForm] = useState(false);
    const [editTask, setEditTask] = useState<Task | undefined>();

    // 当前周/月的天列表
    const days = viewMode === 'week'
        ? getWeekDays(currentDate)
        : getCalendarMonthDays(currentDate);

    // 当前周/月标签
    const rangeInfo = viewMode === 'week'
        ? getWeekRange(currentDate)
        : getMonthRange(currentDate);

    // 导航
    const goBack = () => setCurrentDate(d => viewMode === 'week' ? subWeeks(d, 1) : subMonths(d, 1));
    const goForward = () => setCurrentDate(d => viewMode === 'week' ? addWeeks(d, 1) : addMonths(d, 1));
    const goToday = () => { setCurrentDate(new Date()); setSelectedDay(new Date()); };

    // 获取某天的任务
    const getDayTasks = (day: Date) => {
        const dayStr = toISODate(day);
        return tasks.filter(t => {
            if (t.dueDate === dayStr) return true;
            if (t.startDate <= dayStr && t.dueDate >= dayStr) return true;
            return false;
        });
    };

    // 侧栏选中当天的任务
    const selectedDayStr = selectedDay ? toISODate(selectedDay) : null;
    const selectedTasks = selectedDay ? getDayTasks(selectedDay) : [];
    const selectedTodo = selectedTasks.filter(t => t.status === 'todo');
    const selectedDone = selectedTasks.filter(t => t.status === 'done');

    const handleToggle = (taskId: string, task: Task) => {
        updateTask(taskId, { status: task.status === 'done' ? 'todo' : 'done' });
    };

    const handleEdit = (task: Task) => {
        setEditTask(task);
        setShowForm(true);
    };

    // 星期标题（按周模式直接从 days 推断，月模式固定）
    const WEEKDAY_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

    return (
        <div className="calendar-page">
            {/* 页面标题 + 操作 */}
            <div className="page-header">
                <div>
                    <h1 className="page-title">日历视图</h1>
                    <p className="page-subtitle">{rangeInfo.label}</p>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-ghost btn-sm" onClick={goToday}>今天</button>
                    <div className="tab-bar">
                        <button className={`tab${viewMode === 'week' ? ' active' : ''}`} onClick={() => setViewMode('week')}>按周</button>
                        <button className={`tab${viewMode === 'month' ? ' active' : ''}`} onClick={() => setViewMode('month')}>按月</button>
                    </div>
                </div>
            </div>

            {/* 导航行 */}
            <div className="calendar-nav">
                <button className="btn btn-ghost btn-sm" onClick={goBack}>← 上{viewMode === 'week' ? '周' : '月'}</button>
                <button className="btn btn-ghost btn-sm" onClick={goForward}>下{viewMode === 'week' ? '周' : '月'} →</button>
            </div>

            {/* 日历网格 */}
            <div className="card" style={{ padding: 0, overflow: 'hidden', marginBottom: 0 }}>
                {/* 星期表头 */}
                <div className="calendar-weekdays">
                    {WEEKDAY_LABELS.map(l => (
                        <div key={l} className="calendar-weekday">{l}</div>
                    ))}
                </div>

                {/* 日期格 */}
                <div className={`calendar-grid calendar-grid--${viewMode}`}>
                    {days.map(day => {
                        const dayTasks = getDayTasks(day);
                        const doneCnt = dayTasks.filter(t => t.status === 'done').length;
                        const todoCnt = dayTasks.length - doneCnt;
                        const hours = getDayHours(tasks, toISODate(day));
                        const isSelected = selectedDay ? isSameDay(day, selectedDay) : false;
                        const isCurrent = isToday(day);
                        const isOtherMonth = viewMode === 'month' && !isSameMonth(day, currentDate);

                        // 仅对「周一至周六 + 今天或过去」的日期判断工时是否不足 8h
                        const needsHourWarn = !isSunday(day) && isTodayOrPast(day) && hours < 8;

                        return (
                            <div
                                key={day.toISOString()}
                                className={[
                                    'calendar-cell',
                                    isCurrent ? 'calendar-cell--today' : '',
                                    isSelected ? 'calendar-cell--selected' : '',
                                    isOtherMonth ? 'calendar-cell--other-month' : '',
                                    needsHourWarn ? 'calendar-cell--warn' : '',
                                ].join(' ')}
                                onClick={() => setSelectedDay(day)}
                            >
                                <div className="calendar-cell-date">{day.getDate()}</div>
                                {dayTasks.length > 0 && (
                                    <div className="calendar-cell-info">
                                        {todoCnt > 0 && <span className="cal-badge cal-badge--todo">{todoCnt}</span>}
                                        {doneCnt > 0 && <span className="cal-badge cal-badge--done">{doneCnt}✓</span>}
                                    </div>
                                )}
                                {hours > 0 && (
                                    <div className="calendar-cell-hours">{hours}h</div>
                                )}
                                {/* 工时不足 8h 提醒 */}
                                {needsHourWarn && (
                                    <div className="calendar-cell-warn" title={`工时不足 8h（已记录 ${hours.toFixed(1)}h）`}>
                                        ⚠️ 待完成
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* 选中日抽屉 */}
            {selectedDay && (
                <>
                    <div className="drawer-overlay" onClick={() => setSelectedDay(null)} />
                    <div className="drawer">
                        <div className="drawer-header">
                            <div>
                                <div style={{ fontWeight: 600, fontSize: 16 }}>
                                    {formatDisplayDate(selectedDay)}
                                    {isToday(selectedDay) && <span style={{ marginLeft: 6, color: 'var(--primary)', fontSize: 12 }}>今天</span>}
                                </div>
                                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                                    共 {selectedTasks.length} 个任务 · {getDayHours(tasks, selectedDayStr!).toFixed(1)}h
                                </div>
                            </div>
                            <div style={{ display: 'flex', gap: 6 }}>
                                <button className="btn btn-primary btn-sm" onClick={() => setShowForm(true)}>+</button>
                                <button className="modal-close" onClick={() => setSelectedDay(null)}>×</button>
                            </div>
                        </div>
                        <div className="drawer-body">
                            {selectedTasks.length === 0 ? (
                                <div className="empty-state">
                                    <span className="empty-state-icon">📭</span>
                                    <span>当天没有任务</span>
                                </div>
                            ) : (
                                <>
                                    {selectedTodo.length > 0 && (
                                        <div style={{ marginBottom: 16 }}>
                                            <div className="section-title" style={{ marginBottom: 8 }}>待完成</div>
                                            <div className="task-list">
                                                {selectedTodo.map(t => (
                                                    <TaskCard key={t.id} task={t} project={projects.find(p => p.id === t.projectId)}
                                                        onEdit={handleEdit} onDelete={deleteTask} onToggle={handleToggle} compact />
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                    {selectedDone.length > 0 && (
                                        <div>
                                            <div className="section-title" style={{ marginBottom: 8 }}>已完成</div>
                                            <div className="task-list">
                                                {selectedDone.map(t => (
                                                    <TaskCard key={t.id} task={t} project={projects.find(p => p.id === t.projectId)}
                                                        onEdit={handleEdit} onDelete={deleteTask} onToggle={handleToggle} compact />
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </>
            )}

            {/* 任务表单 */}
            {showForm && (
                <TaskForm task={editTask} onClose={() => { setShowForm(false); setEditTask(undefined); }} />
            )}
        </div>
    );
}
