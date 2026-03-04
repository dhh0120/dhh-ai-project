import { useState, useRef, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import {
    getWeekRange, getMonthRange, toISODate,
    addWeeks, subWeeks, addMonths, subMonths,
} from '../../utils/dateUtils';
import { generateReportRows, rowsToTSV } from '../../utils/reportUtils';
import type { Task } from '../../types';
import './WorkTasks.css';

type Period = 'week' | 'month' | 'custom';

// ============================================================
// 在位编辑行
// ============================================================
interface InlineRowProps {
    task: Task;
    projectName: string;
    projectColor: string;
    onSave: (id: string, patch: Partial<Task>) => void;
    onDelete: (id: string) => void;
}

function InlineRow({ task, projectName, projectColor, onSave, onDelete }: InlineRowProps) {
    const [editing, setEditing] = useState<string | null>(null);
    const [draft, setDraft] = useState({
        name: task.name,
        description: task.description,
        estimatedHours: task.estimatedHours,
        actualHours: task.actualHours ?? task.estimatedHours,
        dueDate: task.dueDate,
    });

    useEffect(() => {
        setDraft({
            name: task.name,
            description: task.description,
            estimatedHours: task.estimatedHours,
            actualHours: task.actualHours ?? task.estimatedHours,
            dueDate: task.dueDate,
        });
    }, [task]);

    const commit = (field: string) => {
        const patch: Partial<Task> = {};
        if (field === 'name') patch.name = draft.name.trim() || task.name;
        if (field === 'description') patch.description = draft.description;
        if (field === 'estimatedHours') patch.estimatedHours = Number(draft.estimatedHours) || task.estimatedHours;
        if (field === 'actualHours') patch.actualHours = Number(draft.actualHours) || undefined;
        if (field === 'dueDate') patch.dueDate = draft.dueDate || task.dueDate;
        onSave(task.id, patch);
        setEditing(null);
    };

    const cell = (field: string, display: React.ReactNode, input: React.ReactNode) =>
        editing === field ? (
            <td className="wt-td wt-td--editing" onClick={e => e.stopPropagation()}>
                {input}
            </td>
        ) : (
            <td className="wt-td wt-td--click" title="点击编辑" onClick={() => setEditing(field)}>
                {display}
            </td>
        );

    return (
        <tr className={`wt-row${task.status === 'done' ? ' wt-row--done' : ''}`}>
            {cell('name',
                <span className="wt-name">{task.name}</span>,
                <input className="wt-input" autoFocus value={draft.name}
                    onChange={e => setDraft(d => ({ ...d, name: e.target.value }))}
                    onBlur={() => commit('name')}
                    onKeyDown={e => { if (e.key === 'Enter') commit('name'); if (e.key === 'Escape') setEditing(null); }} />,
            )}
            <td className="wt-td">
                <span className="wt-project" style={{ color: projectColor }}>{projectName}</span>
            </td>
            {cell('dueDate',
                <span className="wt-meta">{task.dueDate}</span>,
                <input type="date" className="wt-input" autoFocus value={draft.dueDate}
                    onChange={e => setDraft(d => ({ ...d, dueDate: e.target.value }))}
                    onBlur={() => commit('dueDate')}
                    onKeyDown={e => { if (e.key === 'Enter') commit('dueDate'); if (e.key === 'Escape') setEditing(null); }} />,
            )}
            {cell('estimatedHours',
                <span className="wt-hours">{task.estimatedHours}h</span>,
                <input type="number" className="wt-input wt-input--sm" autoFocus min={0.5} step={0.5} value={draft.estimatedHours}
                    onChange={e => setDraft(d => ({ ...d, estimatedHours: Number(e.target.value) }))}
                    onBlur={() => commit('estimatedHours')}
                    onKeyDown={e => { if (e.key === 'Enter') commit('estimatedHours'); if (e.key === 'Escape') setEditing(null); }} />,
            )}
            {cell('actualHours',
                <span className="wt-hours wt-hours--actual">{(task.actualHours ?? task.estimatedHours).toFixed(1)}h</span>,
                <input type="number" className="wt-input wt-input--sm" autoFocus min={0} step={0.5} value={draft.actualHours}
                    onChange={e => setDraft(d => ({ ...d, actualHours: Number(e.target.value) }))}
                    onBlur={() => commit('actualHours')}
                    onKeyDown={e => { if (e.key === 'Enter') commit('actualHours'); if (e.key === 'Escape') setEditing(null); }} />,
            )}
            <td className="wt-td wt-td--actions">
                <button className="wt-del-btn" title="删除"
                    onClick={() => { if (confirm(`确认删除「${task.name}」？`)) onDelete(task.id); }}>🗑</button>
            </td>
        </tr>
    );
}

// ============================================================
// 新增任务行
// ============================================================
interface NewRowProps {
    projects: { id: string; name: string; color: string }[];
    defaultDueDate: string;
    onAdd: (data: { projectId: string; name: string; dueDate: string; estimatedHours: number }) => void;
    onCancel: () => void;
}

function NewRow({ projects, defaultDueDate, onAdd, onCancel }: NewRowProps) {
    const [form, setForm] = useState({
        projectId: projects[0]?.id || '',
        name: '',
        dueDate: defaultDueDate,
        estimatedHours: 2,
    });
    const nameRef = useRef<HTMLInputElement>(null);
    useEffect(() => { nameRef.current?.focus(); }, []);

    const handleAdd = () => {
        if (!form.name.trim() || !form.projectId) return;
        onAdd(form);
    };

    return (
        <tr className="wt-row wt-row--new">
            <td className="wt-td">
                <input ref={nameRef} className="wt-input" placeholder="输入任务名称…" value={form.name}
                    onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                    onKeyDown={e => { if (e.key === 'Enter') handleAdd(); if (e.key === 'Escape') onCancel(); }} />
            </td>
            <td className="wt-td">
                <select className="wt-input" value={form.projectId}
                    onChange={e => setForm(f => ({ ...f, projectId: e.target.value }))}>
                    {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
            </td>
            <td className="wt-td">
                <input type="date" className="wt-input" value={form.dueDate}
                    onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))} />
            </td>
            <td className="wt-td">
                <input type="number" className="wt-input wt-input--sm" placeholder="预计" min={0.5} step={0.5}
                    value={form.estimatedHours}
                    onChange={e => setForm(f => ({ ...f, estimatedHours: Number(e.target.value) }))} />
            </td>
            <td className="wt-td">—</td>
            <td className="wt-td wt-td--actions">
                <button className="btn btn-primary btn-sm" onClick={handleAdd}>✓</button>
                <button className="btn btn-ghost btn-sm" onClick={onCancel}>✕</button>
            </td>
        </tr>
    );
}

// ============================================================
// 导出报告弹窗
// ============================================================
interface ExportModalProps {
    rows: ReturnType<typeof generateReportRows>;
    label: string;
    onClose: () => void;
}

function ExportModal({ rows, label, onClose }: ExportModalProps) {
    const [copied, setCopied] = useState(false);
    const tsv = rowsToTSV(rows);
    const totalHours = rows.reduce((s, r) => s + r.hours, 0);

    const handleCopy = async () => {
        try { await navigator.clipboard.writeText(tsv); } catch {
            const el = document.createElement('textarea');
            el.value = tsv;
            document.body.appendChild(el);
            el.select();
            document.execCommand('copy');
            document.body.removeChild(el);
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal wt-export-modal" onClick={e => e.stopPropagation()}>
                <div className="modal-header">
                    <span className="modal-title">📋 导出工作报告</span>
                    <button className="modal-close" onClick={onClose}>×</button>
                </div>
                <div className="modal-body">
                    <div className="wt-export-meta">
                        <span>{label}</span>
                        <span>· 共 {rows.length} 条 · {totalHours.toFixed(1)}h</span>
                    </div>
                    {rows.length === 0 ? (
                        <div className="empty-state" style={{ padding: '32px 0' }}>
                            <span className="empty-state-icon">📭</span>
                            <span>该时间段内没有工作任务</span>
                        </div>
                    ) : (
                        <>
                            <div className="wt-export-table-wrap">
                                <table className="reports-table">
                                    <thead>
                                        <tr>
                                            <th>时间段</th><th>任务名称</th><th>耗时</th>
                                            <th>开始日期</th><th>结束日期</th><th>任务描述</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {rows.map((row, i) => (
                                            <tr key={i}>
                                                <td className="reports-td-muted">{row.period}</td>
                                                <td>{row.taskName}</td>
                                                <td className="reports-td-hours">{row.hours}h</td>
                                                <td className="reports-td-muted">{row.startDate}</td>
                                                <td className="reports-td-muted">{row.endDate}</td>
                                                <td className="reports-td-desc">{row.description}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                    <tfoot>
                                        <tr>
                                            <td colSpan={2} style={{ fontWeight: 600, padding: '8px 16px', borderTop: '2px solid var(--border)' }}>合计</td>
                                            <td style={{ fontWeight: 700, color: 'var(--primary)', padding: '8px 16px', borderTop: '2px solid var(--border)' }}>{totalHours.toFixed(1)}h</td>
                                            <td colSpan={3} style={{ borderTop: '2px solid var(--border)' }} />
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                            <div className="reports-tsv-preview">
                                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6, fontWeight: 500 }}>
                                    TSV 预览（可直接粘贴到 Excel）
                                </div>
                                <pre className="reports-tsv-code">{tsv}</pre>
                            </div>
                        </>
                    )}
                </div>
                <div className="modal-footer">
                    <button className="btn btn-ghost" onClick={onClose}>关闭</button>
                    <button className={`btn ${copied ? 'btn-ghost' : 'btn-primary'}`}
                        onClick={handleCopy} disabled={rows.length === 0}>
                        {copied ? '✅ 已复制！' : '📋 复制 TSV'}
                    </button>
                </div>
            </div>
        </div>
    );
}

// ============================================================
// 主页面
// ============================================================
export default function WorkTasks() {
    const { tasks, projects, addTask, updateTask, deleteTask } = useApp();

    // 时间维度
    const [period, setPeriod] = useState<Period>('week');
    const [refDate, setRefDate] = useState(new Date());          // 周/月游标
    const [customStart, setCustomStart] = useState(toISODate(new Date()));
    const [customEnd, setCustomEnd] = useState(toISODate(new Date()));

    const [showNewRow, setShowNewRow] = useState(false);
    const [showExport, setShowExport] = useState(false);

    // 计算当前时间范围
    const getRange = (): { start: Date; end: Date; label: string } => {
        if (period === 'week') return getWeekRange(refDate);
        if (period === 'month') return getMonthRange(refDate);
        return {
            start: new Date(customStart + 'T00:00:00'),
            end: new Date(customEnd + 'T23:59:59'),
            label: `${customStart} ~ ${customEnd}`,
        };
    };
    const range = getRange();
    const rangeStartStr = toISODate(range.start);
    const rangeEndStr = toISODate(range.end);

    // 当前范围的工作任务
    const periodWorkTasks = tasks.filter(t => {
        if (!t.isWorkTask) return false;
        const dateStr = t.completedDate ?? t.dueDate;
        return dateStr >= rangeStartStr && dateStr <= rangeEndStr;
    });

    const totalHours = periodWorkTasks.reduce((s, t) => s + (t.actualHours ?? t.estimatedHours ?? 0), 0);
    const exportRows = generateReportRows(tasks, projects, range.start, range.end);

    // 前一期 / 后一期
    const goPrev = () => {
        if (period === 'week') setRefDate(d => subWeeks(d, 1));
        if (period === 'month') setRefDate(d => subMonths(d, 1));
    };
    const goNext = () => {
        if (period === 'week') setRefDate(d => addWeeks(d, 1));
        if (period === 'month') setRefDate(d => addMonths(d, 1));
    };
    const goNow = () => setRefDate(new Date());

    // 期名称
    const prevLabel = period === 'week' ? '上周' : '上月';
    const nextLabel = period === 'week' ? '下周' : '下月';
    const nowLabel = period === 'week' ? '本周' : '本月';

    // 切换模式时重置游标
    const handlePeriodChange = (p: Period) => {
        setPeriod(p);
        setRefDate(new Date());
    };

    // 新增工作任务
    const handleAdd = (form: { projectId: string; name: string; dueDate: string; estimatedHours: number }) => {
        const today = toISODate(new Date());
        addTask({
            projectId: form.projectId,
            name: form.name.trim(),
            description: '',
            startDate: today,
            dueDate: form.dueDate,
            completedDate: today,
            estimatedHours: form.estimatedHours,
            importance: 3,
            urgency: 3,
            status: 'done',
            isWorkTask: true,
        });
        setShowNewRow(false);
    };

    return (
        <div className="worktasks-page">
            {/* 页面标题行 */}
            <div className="page-header">
                <div>
                    <h1 className="page-title">工作任务列表</h1>
                    <p className="page-subtitle">
                        {range.label} · {periodWorkTasks.length} 个任务 · {totalHours.toFixed(1)}h
                    </p>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-ghost" onClick={() => setShowExport(true)}>📊 导出报告</button>
                    <button className="btn btn-primary" onClick={() => setShowNewRow(true)}>+ 新增任务</button>
                </div>
            </div>

            {/* 时间维度切换 + 导航 */}
            <div className="wt-filter-bar">
                {/* Tab */}
                <div className="tab-bar">
                    {(['week', 'month', 'custom'] as Period[]).map(p => (
                        <button key={p} className={`tab${period === p ? ' active' : ''}`}
                            onClick={() => handlePeriodChange(p)}>
                            {p === 'week' ? '按周' : p === 'month' ? '按月' : '自定义'}
                        </button>
                    ))}
                </div>

                {/* 周/月导航 */}
                {period !== 'custom' && (
                    <div className="wt-week-nav">
                        <button className="btn btn-ghost btn-sm" onClick={goPrev}>← {prevLabel}</button>
                        <span className="wt-week-label">{range.label}</span>
                        <button className="btn btn-ghost btn-sm" onClick={goNext}>{nextLabel} →</button>
                        <button className="btn btn-ghost btn-sm" onClick={goNow}>{nowLabel}</button>
                    </div>
                )}

                {/* 自定义日期范围 */}
                {period === 'custom' && (
                    <div className="wt-custom-range">
                        <input type="date" className="form-input" value={customStart}
                            onChange={e => setCustomStart(e.target.value)} />
                        <span style={{ color: 'var(--text-muted)' }}>至</span>
                        <input type="date" className="form-input" value={customEnd}
                            onChange={e => setCustomEnd(e.target.value)} />
                    </div>
                )}
            </div>

            {/* 任务列表 */}
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <table className="wt-table">
                    <thead>
                        <tr>
                            <th className="wt-th">任务名称</th>
                            <th className="wt-th">所属项目</th>
                            <th className="wt-th">截止日期</th>
                            <th className="wt-th">预计工时</th>
                            <th className="wt-th">实际工时</th>
                            <th className="wt-th" style={{ width: 60 }}></th>
                        </tr>
                    </thead>
                    <tbody>
                        {showNewRow && (
                            <NewRow projects={projects} defaultDueDate={toISODate(new Date())}
                                onAdd={handleAdd} onCancel={() => setShowNewRow(false)} />
                        )}
                        {periodWorkTasks.length === 0 && !showNewRow ? (
                            <tr>
                                <td colSpan={6}>
                                    <div className="empty-state" style={{ padding: '36px 0' }}>
                                        <span className="empty-state-icon">📌</span>
                                        <span>该时间段内没有工作任务</span>
                                        <span style={{ fontSize: 12, color: 'var(--text-light)' }}>
                                            点击右上角「+ 新增任务」或在今日看板中转化
                                        </span>
                                    </div>
                                </td>
                            </tr>
                        ) : (
                            periodWorkTasks.map(task => {
                                const project = projects.find(p => p.id === task.projectId);
                                return (
                                    <InlineRow key={task.id} task={task}
                                        projectName={project?.name ?? '—'}
                                        projectColor={project?.color ?? 'var(--text-muted)'}
                                        onSave={(id, patch) => updateTask(id, patch)}
                                        onDelete={deleteTask} />
                                );
                            })
                        )}
                    </tbody>
                    {periodWorkTasks.length > 0 && (
                        <tfoot>
                            <tr className="wt-foot-row">
                                <td colSpan={3} className="wt-foot-label">合计</td>
                                <td className="wt-foot-hours">
                                    {periodWorkTasks.reduce((s, t) => s + t.estimatedHours, 0).toFixed(1)}h
                                </td>
                                <td className="wt-foot-hours">{totalHours.toFixed(1)}h</td>
                                <td />
                            </tr>
                        </tfoot>
                    )}
                </table>
            </div>

            {showExport && (
                <ExportModal rows={exportRows} label={range.label} onClose={() => setShowExport(false)} />
            )}
        </div>
    );
}
