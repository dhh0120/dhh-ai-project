import { useState, useRef, useEffect } from 'react';
import './QAEngine.css';

// =============================================
// 类型定义
// =============================================
interface ThoughtStep {
    id: number;
    title: string;
    text: string;
    toolType: string; // 'llm' | 'web_search'
    sources?: string[] | null;
    completionTitle?: string | null;
    done: boolean;
}

interface QARecord {
    id: string;
    question: string;
    thoughts: ThoughtStep[];
    answer: string;
    timestamp: Date;
    status: 'thinking' | 'replying' | 'done' | 'error';
}

const TOOL_ICON: Record<string, string> = {
    llm: '🧠',
    web_search: '🔍',
};

// =============================================
// 模拟 QA Engine WebSocket 消息流
// =============================================
async function simulateQAEngine(
    question: string,
    onThought: (step: ThoughtStep) => void,
    onChunk: (text: string) => void,
    signal: AbortSignal
) {
    const delay = (ms: number) => new Promise<void>((res, rej) => {
        const t = setTimeout(res, ms);
        signal.addEventListener('abort', () => { clearTimeout(t); rej(new DOMException('AbortError', 'AbortError')); }, { once: true });
    });

    // 模拟思考步骤（参考真实 WebSocket 消息格式）
    const steps: Omit<ThoughtStep, 'id' | 'done'>[] = [
        {
            title: '用户意图识别',
            text: '识别到用户的问题可能需要联网搜索，启用网页搜索工具',
            toolType: 'llm',
            sources: null,
            completionTitle: null,
        },
        {
            title: '正在搜索网页...',
            text: `候选网页内容仅提及部分相关信息，与问题「${question}」核心主题不完全符合，过滤不相关结果。`,
            toolType: 'web_search',
            sources: [
                `${question} - 资讯焦点 - 企业博客`,
                `${question}行业分析报告 - 知乎`,
            ],
            completionTitle: '已完成搜索',
        },
        {
            title: '正在搜索网页...',
            text: '网页内容围绕相关产业发展规划展开，涉及政策背景与企业布局，与问题主题相关，能提供背景信息。',
            toolType: 'web_search',
            sources: [
                `深度解析：${question} - 新浪新闻`,
                `关于「${question}」的权威数据 - 政府门户`,
            ],
            completionTitle: '已完成搜索',
        },
        {
            title: '正在搜索网页...',
            text: '找到包含关键企业信息和产业规划的网页，内容与问题主题一致，包含相关关键信息。',
            toolType: 'web_search',
            sources: [`${question}领域企业排名 - 百科`],
            completionTitle: '已完成搜索',
        },
        {
            title: '信息综合分析',
            text: '整合多个来源的信息，验证内容一致性，剔除冗余，准备生成最终回复。',
            toolType: 'llm',
            sources: null,
            completionTitle: null,
        },
    ];

    for (let i = 0; i < steps.length; i++) {
        onThought({ id: i, ...steps[i], done: false });
        await delay(steps[i].toolType === 'web_search' ? 1200 + Math.random() * 600 : 700 + Math.random() * 300);
        onThought({ id: i, ...steps[i], done: true });
        await delay(120);
    }

    // 流式回复
    const replyText =
        `根据对「${question}」的分析，综合多个来源后的回答如下：\n\n` +
        `**核心要点**\n` +
        `通过联网搜索，检索到与您问题相关的权威资料，已完成信息筛选与整合。\n\n` +
        `**分析过程**\n` +
        `1. 对您的问题进行意图识别，判断需要联网检索补充信息\n` +
        `2. 执行多轮搜索，筛选最相关的信息来源\n` +
        `3. 综合分析各来源内容，去除重复与无关信息\n` +
        `4. 基于整合结果生成本次回复\n\n` +
        `**提示**\n` +
        `当前运行在**模拟模式**。如需连接真实 QA Engine 服务，请在 \`.env.local\` 中配置 \`VITE_QA_ENGINE_URL\`（WebSocket 地址）。`;

    const chunkSize = 4;
    for (let i = 0; i < replyText.length; i += chunkSize) {
        onChunk(replyText.slice(i, i + chunkSize));
        await delay(22);
    }
}

// =============================================
// ThoughtsPanel 组件
// =============================================
function ThoughtsPanel({ steps, isLive }: { steps: ThoughtStep[]; isLive?: boolean }) {
    const [open, setOpen] = useState(true);
    const doneCount = steps.filter(s => s.done).length;

    return (
        <div className="qa-thoughts">
            <button className="qa-thoughts-header" onClick={() => setOpen(o => !o)}>
                <span>💭 思考过程</span>
                {isLive
                    ? <span className="qa-badge qa-badge--live">进行中</span>
                    : <span className="qa-badge">{doneCount}/{steps.length} 步</span>
                }
                <span className="qa-thoughts-toggle">{open ? '▲' : '▼'}</span>
            </button>
            {open && (
                <div className="qa-thoughts-body">
                    {steps.map(step => (
                        <div key={step.id} className={`qa-step${step.done ? ' done' : ' running'}`}>
                            <div className="qa-step-status">
                                {step.done
                                    ? <span className="qa-check">✓</span>
                                    : <span className={`qa-spinner${isLive ? ' spin' : ''}`}>⟳</span>
                                }
                            </div>
                            <div className="qa-step-body">
                                <div className="qa-step-title">
                                    <span>{TOOL_ICON[step.toolType] ?? '⚙️'}</span>
                                    <span>{step.done && step.completionTitle ? step.completionTitle : step.title}</span>
                                </div>
                                {step.text && (
                                    <div className="qa-step-text">{step.text}</div>
                                )}
                                {step.done && step.sources && step.sources.length > 0 && (
                                    <div className="qa-sources">
                                        {step.sources.map((src, i) => (
                                            <span key={i} className="qa-source-tag">{src}</span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

// =============================================
// 主页面组件
// =============================================
export default function QAEngine() {
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [records, setRecords] = useState<QARecord[]>([]);
    const abortRef = useRef<AbortController | null>(null);
    const bottomRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [records]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const question = input.trim();
        if (!question || loading) return;

        const id = Date.now().toString();
        const record: QARecord = {
            id,
            question,
            thoughts: [],
            answer: '',
            timestamp: new Date(),
            status: 'thinking',
        };
        setRecords(prev => [...prev, record]);
        setInput('');
        setLoading(true);

        abortRef.current = new AbortController();
        const thoughtsRef: ThoughtStep[] = [];
        // 用 ref 累积回复文本，避免 onChunk 闭包中的 stale state
        let answerAcc = '';

        // 更新单条 record 的辅助函数
        const updateRecord = (patch: Partial<QARecord>) =>
            setRecords(prev => prev.map(r => r.id === id ? { ...r, ...patch } : r));

        try {
            await simulateQAEngine(
                question,
                (step) => {
                    // 合并思考步骤（按 id）
                    const idx = thoughtsRef.findIndex(s => s.id === step.id);
                    if (idx >= 0) thoughtsRef[idx] = step;
                    else thoughtsRef.push(step);
                    updateRecord({ thoughts: [...thoughtsRef], status: 'thinking' });
                },
                (chunk) => {
                    answerAcc += chunk;
                    updateRecord({ answer: answerAcc, status: 'replying' });
                },
                abortRef.current.signal,
            );
            updateRecord({ status: 'done' });
        } catch (err) {
            if ((err as Error).name === 'AbortError') {
                updateRecord({ status: 'done', answer: answerAcc + '\n\n[已停止]' });
            } else {
                updateRecord({ status: 'error', answer: `⚠️ 请求失败：${(err as Error).message}` });
            }
        } finally {
            setLoading(false);
            abortRef.current = null;
        }
    };

    const handleStop = () => abortRef.current?.abort();

    return (
        <div className="qa-root">
            {/* 顶部标题栏 */}
            <div className="page-header qa-topbar">
                <div className="qa-topbar-left">
                    <span className="qa-topbar-icon">🔎</span>
                    <div>
                        <h1 className="qa-topbar-title">QA 问答引擎</h1>
                        <p className="qa-topbar-sub">内部 AI 引擎模拟 · 意图识别 → 联网搜索 → 综合分析</p>
                    </div>
                </div>
                <span className="qa-badge qa-badge--sim">模拟模式</span>
            </div>

            {/* 问答记录区 */}
            <div className="qa-records">
                {records.length === 0 && (
                    <div className="qa-empty">
                        <div className="qa-empty-icon">🔎</div>
                        <div className="qa-empty-text">输入问题，QA Engine 将展示完整的思考与搜索过程</div>
                    </div>
                )}
                {records.map(rec => (
                    <div key={rec.id} className="qa-record">
                        {/* 问题 */}
                        <div className="qa-question">
                            <span className="qa-question-icon">👤</span>
                            <div className="qa-question-text">{rec.question}</div>
                        </div>

                        {/* 回答区（含思考面板） */}
                        <div className="qa-answer-wrap">
                            <div className="qa-answer-meta">
                                <span>🔎 QA Engine</span>
                                <span className={`qa-status-dot qa-status-dot--${rec.status}`} />
                                <span className="qa-status-label">
                                    {rec.status === 'thinking' && '思考中...'}
                                    {rec.status === 'replying' && '回复中...'}
                                    {rec.status === 'done' && '已完成'}
                                    {rec.status === 'error' && '出错'}
                                </span>
                            </div>

                            {/* 思考过程 */}
                            {rec.thoughts.length > 0 && (
                                <ThoughtsPanel
                                    steps={rec.thoughts}
                                    isLive={rec.status === 'thinking'}
                                />
                            )}

                            {/* 回复文本 */}
                            {(rec.answer || rec.status === 'thinking') && (
                                <div className="qa-answer-content">
                                    {rec.answer || <span className="qa-thinking">🤔 思考中...</span>}
                                    {(rec.status === 'thinking' || rec.status === 'replying') && (
                                        <span className="qa-cursor" />
                                    )}
                                </div>
                            )}
                        </div>
                    </div>
                ))}
                <div ref={bottomRef} />
            </div>

            {/* 输入区 */}
            <div className="qa-input-area">
                <form className="qa-form" onSubmit={handleSubmit}>
                    <textarea
                        ref={inputRef}
                        className="form-textarea qa-input"
                        value={input}
                        onChange={e => setInput(e.target.value)}
                        onKeyDown={e => {
                            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                                e.preventDefault();
                                handleSubmit(e as unknown as React.FormEvent);
                            }
                        }}
                        placeholder="输入问题... (Ctrl+Enter 发送)"
                        rows={2}
                        disabled={loading}
                    />
                    <div className="qa-actions">
                        {loading ? (
                            <button type="button" className="btn btn-danger btn-sm" onClick={handleStop}>
                                ⏹ 停止
                            </button>
                        ) : (
                            <button
                                type="submit"
                                className="btn btn-primary"
                                disabled={!input.trim()}
                            >
                                发送 ↑
                            </button>
                        )}
                    </div>
                </form>
                <p className="qa-hint">
                    配置 <code>VITE_QA_ENGINE_URL</code> 可接入真实 WebSocket 服务
                </p>
            </div>
        </div>
    );
}
