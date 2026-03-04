import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
    generateReportRows, rowsToTSV, getDayHours,
} from '../../utils/reportUtils';
import {
    getWeekRange, getMonthRange, toISODate,
    startOfWeek, endOfWeek, startOfMonth, endOfMonth,
} from '../../utils/dateUtils';
import './Reports.css';

type Period = 'week' | 'month' | 'custom';

export default function Reports() {
    const { tasks, projects } = useApp();

    const [period, setPeriod] = useState<Period>('week');
    const [customStart, setCustomStart] = useState(toISODate(new Date()));
    const [customEnd, setCustomEnd] = useState(toISODate(new Date()));
    const [copied, setCopied] = useState(false);

    // 计算时间范围
    const getRange = (): { start: Date; end: Date; label: string } => {
        const now = new Date();
        if (period === 'week') return getWeekRange(now);
        if (period === 'month') return getMonthRange(now);
        // custom
        return {
            start: new Date(customStart + 'T00:00:00'),
            end: new Date(customEnd + 'T23:59:59'),
            label: `${customStart} ~ ${customEnd}`,
        };
    };

    const range = getRange();
    const rows = generateReportRows(tasks, projects, range.start, range.end);
    const totalHours = rows.reduce((s, r) => s + r.hours, 0);

    const handleCopy = async () => {
        const tsv = rowsToTSV(rows);
        try {
            await navigator.clipboard.writeText(tsv);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // 降级：创建临时文本域
            const el = document.createElement('textarea');
            el.value = tsv;
            document.body.appendChild(el);
            el.select();
            document.execCommand('copy');
            document.body.removeChild(el);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    };

    return (
        <div className="reports-page">
            <div className="page-header">
                <div>
                    <h1 className="page-title">工作报告</h1>
                    <p className="page-subtitle">{range.label} · 共 {rows.length} 条 · {totalHours}h</p>
                </div>
                <button
                    className={`btn ${copied ? 'btn-ghost' : 'btn-primary'}`}
                    onClick={handleCopy}
                    disabled={rows.length === 0}
                >
                    {copied ? '✅ 已复制！' : '📋 复制到剪贴板（TSV）'}
                </button>
            </div>

            {/* 时间范围选择 */}
            <div className="card reports-filter">
                <div className="tab-bar" style={{ marginBottom: 0 }}>
                    {(['week', 'month', 'custom'] as Period[]).map(p => (
                        <button
                            key={p}
                            className={`tab${period === p ? ' active' : ''}`}
                            onClick={() => setPeriod(p)}
                        >
                            {p === 'week' ? '本周' : p === 'month' ? '本月' : '自定义'}
                        </button>
                    ))}
                </div>

                {period === 'custom' && (
                    <div className="reports-custom-range">
                        <input
                            type="date"
                            className="form-input"
                            value={customStart}
                            onChange={e => setCustomStart(e.target.value)}
                        />
                        <span style={{ color: 'var(--text-muted)' }}>至</span>
                        <input
                            type="date"
                            className="form-input"
                            value={customEnd}
                            onChange={e => setCustomEnd(e.target.value)}
                        />
                    </div>
                )}
            </div>

            {/* 报告预览表格 */}
            {rows.length === 0 ? (
                <div className="card">
                    <div className="empty-state">
                        <span className="empty-state-icon">📄</span>
                        <span>该时间段内没有已完成的任务</span>
                        <span style={{ fontSize: 12, color: 'var(--text-light)' }}>
                            只有状态为「已完成」的任务才会出现在报告中
                        </span>
                    </div>
                </div>
            ) : (
                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                    <div className="reports-table-wrap">
                        <table className="reports-table">
                            <thead>
                                <tr>
                                    <th>时间段</th>
                                    <th>任务名称</th>
                                    <th>耗时</th>
                                    <th>开始日期</th>
                                    <th>结束日期</th>
                                    <th>任务描述</th>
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
                                    <td colSpan={2} style={{ fontWeight: 600, padding: '10px 16px', borderTop: '2px solid var(--border)' }}>
                                        合计
                                    </td>
                                    <td style={{ fontWeight: 700, color: 'var(--primary)', padding: '10px 16px', borderTop: '2px solid var(--border)' }}>
                                        {totalHours}h
                                    </td>
                                    <td colSpan={3} style={{ borderTop: '2px solid var(--border)' }} />
                                </tr>
                            </tfoot>
                        </table>
                    </div>

                    {/* TSV 预览 */}
                    <div className="reports-tsv-preview">
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6, fontWeight: 500 }}>
                            📋 TSV 预览（可直接粘贴到 Excel）
                        </div>
                        <pre className="reports-tsv-code">{rowsToTSV(rows)}</pre>
                    </div>
                </div>
            )}
        </div>
    );
}
