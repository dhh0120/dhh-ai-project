import { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import type { Task, TaskStatus } from '../../types';
import { toISODate } from '../../utils/dateUtils';

interface TaskFormProps {
    /** 传入则为编辑模式，不传则为新建模式 */
    task?: Task;
    /** 预设项目 ID（新建时） */
    defaultProjectId?: string;
    onClose: () => void;
}

// 表单字段初始值
const DEFAULT_FORM = {
    projectId: '',
    name: '',
    description: '',
    startDate: toISODate(new Date()),
    dueDate: toISODate(new Date()),
    completedDate: '',
    estimatedHours: 2,
    actualHours: '' as number | '',
    importance: 3,
    urgency: 3,
    status: 'todo' as TaskStatus,
};

export default function TaskForm({ task, defaultProjectId, onClose }: TaskFormProps) {
    const { projects, addTask, updateTask } = useApp();
    const isEdit = !!task;

    const [form, setForm] = useState({
        ...DEFAULT_FORM,
        projectId: defaultProjectId || projects[0]?.id || '',
    });

    // 编辑时填充初始值
    useEffect(() => {
        if (task) {
            setForm({
                projectId: task.projectId,
                name: task.name,
                description: task.description,
                startDate: task.startDate,
                dueDate: task.dueDate,
                completedDate: task.completedDate || '',
                estimatedHours: task.estimatedHours,
                actualHours: task.actualHours ?? '',
                importance: task.importance,
                urgency: task.urgency,
                status: task.status,
            });
        }
    }, [task]);

    const handleChange = (key: keyof typeof form, value: string | number) => {
        setForm(prev => ({ ...prev, [key]: value }));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.name.trim()) return;

        const data = {
            projectId: form.projectId,
            name: form.name.trim(),
            description: form.description.trim(),
            startDate: form.startDate,
            dueDate: form.dueDate,
            completedDate: form.completedDate || undefined,
            estimatedHours: Number(form.estimatedHours),
            actualHours: form.actualHours !== '' ? Number(form.actualHours) : undefined,
            importance: Number(form.importance),
            urgency: Number(form.urgency),
            status: form.status,
        };

        if (isEdit) {
            updateTask(task.id, data);
        } else {
            addTask(data);
        }
        onClose();
    };

    // 星级评分组件（重要度/紧急度）
    const StarRating = ({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) => (
        <div className="form-group">
            <label className="form-label">{label}</label>
            <div style={{ display: 'flex', gap: 4 }}>
                {[1, 2, 3, 4, 5].map(n => (
                    <button
                        key={n}
                        type="button"
                        onClick={() => onChange(n)}
                        style={{
                            width: 32, height: 32,
                            borderRadius: 6,
                            border: `1px solid ${n <= value ? 'var(--primary)' : 'var(--border)'}`,
                            background: n <= value ? 'var(--primary-light)' : 'transparent',
                            color: n <= value ? 'var(--primary)' : 'var(--text-light)',
                            cursor: 'pointer',
                            fontWeight: 600,
                            fontSize: 13,
                            transition: 'all var(--transition)',
                        }}
                    >
                        {n}
                    </button>
                ))}
            </div>
        </div>
    );

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <span className="modal-title">{isEdit ? '编辑任务' : '新建任务'}</span>
                    <button className="modal-close" onClick={onClose}>×</button>
                </div>
                <form onSubmit={handleSubmit}>
                    <div className="modal-body">
                        {/* 所属项目 */}
                        <div className="form-group">
                            <label className="form-label">所属项目 *</label>
                            <select
                                className="form-select"
                                value={form.projectId}
                                onChange={e => handleChange('projectId', e.target.value)}
                                required
                            >
                                {projects.length === 0 && <option value="">请先创建项目</option>}
                                {projects.map(p => (
                                    <option key={p.id} value={p.id}>{p.name}</option>
                                ))}
                            </select>
                        </div>

                        {/* 任务名称 */}
                        <div className="form-group">
                            <label className="form-label">任务名称 *</label>
                            <input
                                className="form-input"
                                placeholder="输入任务名称"
                                value={form.name}
                                onChange={e => handleChange('name', e.target.value)}
                                required
                            />
                        </div>

                        {/* 任务描述 */}
                        <div className="form-group">
                            <label className="form-label">任务描述</label>
                            <textarea
                                className="form-textarea"
                                placeholder="简要描述任务内容或完成情况"
                                value={form.description}
                                onChange={e => handleChange('description', e.target.value)}
                            />
                        </div>

                        {/* 日期 */}
                        <div className="form-row">
                            <div className="form-group">
                                <label className="form-label">开始日期</label>
                                <input
                                    type="date"
                                    className="form-input"
                                    value={form.startDate}
                                    onChange={e => handleChange('startDate', e.target.value)}
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label">截止日期</label>
                                <input
                                    type="date"
                                    className="form-input"
                                    value={form.dueDate}
                                    onChange={e => handleChange('dueDate', e.target.value)}
                                />
                            </div>
                        </div>

                        {/* 工时 */}
                        <div className="form-row">
                            <div className="form-group">
                                <label className="form-label">预计工时（小时）</label>
                                <input
                                    type="number"
                                    className="form-input"
                                    min={0.5}
                                    step={0.5}
                                    value={form.estimatedHours}
                                    onChange={e => handleChange('estimatedHours', e.target.value)}
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label">实际工时（小时）</label>
                                <input
                                    type="number"
                                    className="form-input"
                                    min={0}
                                    step={0.5}
                                    placeholder="留空则用预计工时"
                                    value={form.actualHours}
                                    onChange={e => handleChange('actualHours', e.target.value)}
                                />
                            </div>
                        </div>

                        {/* 重要度 / 紧急度 */}
                        <div className="form-row">
                            <StarRating label="重要程度" value={form.importance} onChange={v => handleChange('importance', v)} />
                            <StarRating label="紧急程度" value={form.urgency} onChange={v => handleChange('urgency', v)} />
                        </div>

                        {/* 状态 */}
                        <div className="form-group">
                            <label className="form-label" style={{ marginBottom: 8 }}>任务状态</label>
                            <div style={{ display: 'flex', gap: 8 }}>
                                {(['todo', 'done'] as TaskStatus[]).map(s => (
                                    <button
                                        key={s}
                                        type="button"
                                        onClick={() => handleChange('status', s)}
                                        style={{
                                            flex: 1,
                                            padding: '8px',
                                            borderRadius: 'var(--radius)',
                                            border: `1px solid ${form.status === s ? 'var(--primary)' : 'var(--border)'}`,
                                            background: form.status === s ? 'var(--primary-light)' : 'transparent',
                                            color: form.status === s ? 'var(--primary)' : 'var(--text-muted)',
                                            cursor: 'pointer',
                                            fontWeight: 500,
                                            fontSize: 14,
                                            transition: 'all var(--transition)',
                                        }}
                                    >
                                        {s === 'todo' ? '📋 待完成' : '✅ 已完成'}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* 实际完成日期（状态为 done 时显示） */}
                        {form.status === 'done' && (
                            <div className="form-group">
                                <label className="form-label">实际完成日期</label>
                                <input
                                    type="date"
                                    className="form-input"
                                    value={form.completedDate}
                                    onChange={e => handleChange('completedDate', e.target.value)}
                                />
                            </div>
                        )}
                    </div>

                    <div className="modal-footer">
                        <button type="button" className="btn btn-ghost" onClick={onClose}>取消</button>
                        <button type="submit" className="btn btn-primary" disabled={projects.length === 0}>
                            {isEdit ? '保存修改' : '创建任务'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
