import { useState, useRef, useEffect, useCallback } from 'react';
import { PROVIDERS, getProvider } from './providers';
import { useConversations, groupConversationsByDate } from './useConversations';
import type { Message, ModelOption } from './providers';
import './AIChat.css';

const AIChat = () => {
    // ===== 会话历史 =====
    const {
        conversations,
        activeId,
        setActiveId,
        createConversation,
        updateMessages,
        updateProvider,
        deleteConversation,
    } = useConversations();

    // ===== Provider / 模型状态（始终以 PROVIDERS[0] 为默认）=====
    const [providerId, setProviderId] = useState(PROVIDERS[0].id);
    const [modelId, setModelId] = useState(PROVIDERS[0].models[0].id);
    const [dynamicModels, setDynamicModels] = useState<ModelOption[] | null>(null);
    const [modelsLoading, setModelsLoading] = useState(false);
    const [modelsError, setModelsError] = useState('');
    const [sidebarOpen, setSidebarOpen] = useState(true);

    // ===== 对话状态 =====
    const [messages, setMessages] = useState<Message[]>([]);

    // 首次挂载：加载 PROVIDERS[0] 对应的最近一条历史对话
    const initDoneRef = useRef(false);
    useEffect(() => {
        if (initDoneRef.current) return;
        initDoneRef.current = true;
        const defaultProvider = PROVIDERS[0];
        const last = conversations
            .filter(c => c.providerId === defaultProvider.id)
            .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0];
        if (last) {
            setActiveId(last.id);
            setMessages(last.messages);
            setModelId(last.modelId);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [streamText, setStreamText] = useState('');
    const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
    const abortRef = useRef<AbortController | null>(null);
    const bottomRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLTextAreaElement>(null);

    const provider = getProvider(providerId)!;

    const getApiKey = useCallback(
        () => (import.meta.env as Record<string, string>)[provider.envKey] ?? '',
        [provider.envKey]
    );

    const availableModels = dynamicModels ?? provider.models;

    // 竞态防护：每次新请求递增，过时的回调忽略结果
    const fetchIdRef = useRef(0);

    // ===== 切换会话 =====
    const switchConversation = useCallback((id: string) => {
        const conv = conversations.find(c => c.id === id);
        if (!conv) return;
        // 使任何在途的 listModels 请求失效，防止其覆盖本次切换的 modelId
        fetchIdRef.current++;
        setActiveId(id);
        setMessages(conv.messages);
        setProviderId(conv.providerId);
        setModelId(conv.modelId);
        setStreamText('');
        setDynamicModels(null);
        setModelsError('');
        setModelsLoading(false);
        inputRef.current?.focus();
    }, [conversations, setActiveId]);

    // ===== 新建对话 =====
    const handleNew = useCallback(() => {
        const id = createConversation(providerId, modelId);
        setMessages([]);
        setStreamText('');
        inputRef.current?.focus();
        return id;
    }, [createConversation, providerId, modelId]);

    // ===== 动态拉取模型列表 =====
    const fetchModels = useCallback(async () => {
        if (!provider.listModels) return;
        const apiKey = getApiKey();
        if (!apiKey) return;

        // 生成本次请求的版本号，用于检测是否已过时
        const myFetchId = ++fetchIdRef.current;

        setModelsLoading(true);
        setModelsError('');
        setDynamicModels(null);
        try {
            const models = await provider.listModels(apiKey);
            // 若在等待期间 provider 已切换，则丢弃本次结果
            if (myFetchId !== fetchIdRef.current) return;
            if (models.length === 0) {
                setModelsError('未找到可用模型，请检查 API Key 权限');
            } else {
                setDynamicModels(models);
                setModelId(prev =>
                    models.find(m => m.id === prev) ? prev : models[0].id
                );
            }
        } catch (err) {
            if (myFetchId !== fetchIdRef.current) return; // 同样忽略过时的错误
            setModelsError(`获取模型列表失败：${(err as Error).message}`);
        } finally {
            if (myFetchId === fetchIdRef.current) setModelsLoading(false);
        }
    }, [provider, getApiKey]);

    const handleProviderChange = (id: string) => {
        const p = getProvider(id)!;
        // 使任何在途的 listModels 请求失效（版本号递增）
        fetchIdRef.current++;
        setProviderId(id);
        setDynamicModels(null);
        setModelsError('');
        setModelsLoading(false);
        setStreamText('');

        // 切换到该 provider 最近一条对话，而不是修改当前对话
        const last = conversations
            .filter(c => c.providerId === id)
            .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0];

        if (last) {
            setActiveId(last.id);
            setMessages(last.messages);
            setModelId(last.modelId);
        } else {
            setActiveId(null);
            setMessages([]);
            setModelId(p.models[0].id);
        }
    };

    useEffect(() => { fetchModels(); }, [fetchModels]);

    // 自动滚动
    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages, streamText]);

    // ===== 发送消息 =====
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const userText = input.trim();
        if (!userText || loading) return;

        // 确保有活跃会话（首次发送时自动创建）
        let currentId = activeId;
        if (!currentId) {
            currentId = createConversation(providerId, modelId);
        }

        const userMsg: Message = { role: 'user', content: userText };
        const newMessages = [...messages, userMsg];
        setMessages(newMessages);
        setInput('');
        setLoading(true);
        setStreamText('');

        const apiKey = getApiKey();
        if (!apiKey) {
            const errMsg: Message = {
                role: 'assistant',
                content: `⚠️ 未找到 ${provider.envKey}，请在 .env.local 中配置。`,
            };
            const final = [...newMessages, errMsg];
            setMessages(final);
            updateMessages(currentId, final);
            setLoading(false);
            return;
        }

        abortRef.current = new AbortController();
        let accumulated = '';

        try {
            await provider.streamRequest({
                model: modelId,
                messages: newMessages,
                apiKey,
                signal: abortRef.current.signal,
                onChunk: (text) => {
                    accumulated += text;
                    setStreamText(accumulated);
                },
            });
            const final = [...newMessages, { role: 'assistant' as const, content: accumulated }];
            setMessages(final);
            updateMessages(currentId, final);
        } catch (err) {
            if ((err as Error).name !== 'AbortError') {
                const final = [
                    ...newMessages,
                    { role: 'assistant' as const, content: `⚠️ 请求失败：${(err as Error).message}` }
                ];
                setMessages(final);
                updateMessages(currentId, final);
            } else if (accumulated) {
                const final = [
                    ...newMessages,
                    { role: 'assistant' as const, content: accumulated + '\n\n[已停止]' }
                ];
                setMessages(final);
                updateMessages(currentId, final);
            }
        } finally {
            setStreamText('');
            setLoading(false);
            abortRef.current = null;
        }
    };

    const handleStop = () => abortRef.current?.abort();

    // 只展示当前 provider 的历史会话
    const providerConversations = conversations.filter(c => c.providerId === providerId);
    const groups = groupConversationsByDate(providerConversations);

    return (
        <div className="aichat-root">
            {/* 左侧历史面板 */}
            <aside className={`aichat-history${sidebarOpen ? '' : ' aichat-history--collapsed'}`}>
                <div className="aichat-history-header">
                    <button className="btn btn-primary btn-sm aichat-new-btn" onClick={handleNew}>
                        ✏️ 新对话
                    </button>
                    <button
                        className="btn btn-ghost btn-sm aichat-collapse-btn"
                        onClick={() => setSidebarOpen(o => !o)}
                        title={sidebarOpen ? '收起' : '展开历史'}
                    >
                        {sidebarOpen ? '◀' : '▶'}
                    </button>
                </div>

                {sidebarOpen && (
                    <div className="aichat-history-list">
                        {conversations.length === 0 ? (
                            <p className="aichat-history-empty">暂无历史对话</p>
                        ) : (
                            groups.map(group => (
                                <div key={group.label} className="aichat-history-group">
                                    <div className="aichat-history-group-label">{group.label}</div>
                                    {group.items.map(conv => (
                                        <div
                                            key={conv.id}
                                            className={`aichat-history-item${conv.id === activeId ? ' active' : ''}`}
                                            onClick={() => switchConversation(conv.id)}
                                        >
                                            <span className="aichat-history-item-icon">
                                                {getProvider(conv.providerId)?.logo ?? '💬'}
                                            </span>
                                            <span className="aichat-history-item-title">{conv.title}</span>
                                            <button
                                                className="aichat-history-item-del"
                                                onClick={e => { e.stopPropagation(); deleteConversation(conv.id); }}
                                                title="删除"
                                            >✕</button>
                                        </div>
                                    ))}
                                </div>
                            ))
                        )}
                    </div>
                )}
            </aside>

            {/* 右侧主聊天区 */}
            <div className="aichat-main">
                {/* 顶部操作栏 */}
                <div className="page-header aichat-topbar">
                    <div className="aichat-provider-tabs">
                        {PROVIDERS.map(p => (
                            <button
                                key={p.id}
                                className={`aichat-provider-tab${providerId === p.id ? ' active' : ''}`}
                                onClick={() => handleProviderChange(p.id)}
                                disabled={loading}
                            >
                                <span>{p.logo}</span>
                                <span>{p.name}</span>
                            </button>
                        ))}
                    </div>
                    <div className="aichat-model-select-wrap">
                        <select
                            className="form-select aichat-model-select"
                            value={modelId}
                            onChange={e => {
                                setModelId(e.target.value);
                                if (activeId) updateProvider(activeId, providerId, e.target.value);
                            }}
                            disabled={loading || modelsLoading}
                        >
                            {modelsLoading
                                ? <option>加载中...</option>
                                : availableModels.map(m => (
                                    <option key={m.id} value={m.id}>{m.label}</option>
                                ))
                            }
                        </select>
                        {provider.listModels && (
                            <button
                                className="btn btn-ghost btn-sm aichat-refresh-btn"
                                onClick={fetchModels}
                                disabled={modelsLoading || loading}
                                title="刷新模型列表"
                            >{modelsLoading ? '⟳' : '↻'}</button>
                        )}
                    </div>
                </div>

                {modelsError && (
                    <div className="alert-banner alert-banner--warning">⚠️ {modelsError}</div>
                )}

                {/* 消息列表 */}
                <div className="card aichat-card">
                    <div className="aichat-messages">
                        {messages.length === 0 && !loading && (
                            <div className="aichat-welcome">
                                <div className="aichat-welcome-icon">{provider.logo}</div>
                                <div className="aichat-welcome-text">
                                    你好！我是 <strong>{provider.name}</strong>，有什么可以帮你？
                                </div>
                            </div>
                        )}

                        {messages.map((msg, i) => (
                            <div key={i} className={`aichat-bubble aichat-bubble--${msg.role}`}>
                                <div className="aichat-bubble-meta">
                                    {msg.role === 'user' ? '👤 你' : `${provider.logo} ${provider.name}`}
                                    <button
                                        className="aichat-copy-btn"
                                        title="复制"
                                        onClick={() => {
                                            navigator.clipboard.writeText(msg.content);
                                            setCopiedIdx(i);
                                            setTimeout(() => setCopiedIdx(null), 2000);
                                        }}
                                    >
                                        {copiedIdx === i ? '✓ 已复制' : '⎘ 复制'}
                                    </button>
                                </div>
                                <div className="aichat-bubble-content">{msg.content}</div>
                            </div>
                        ))}

                        {loading && (
                            <div className="aichat-bubble aichat-bubble--assistant">
                                <div className="aichat-bubble-meta">{provider.logo} {provider.name}</div>
                                <div className="aichat-bubble-content">
                                    {streamText || <span className="aichat-thinking">🤔 思考中...</span>}
                                    <span className="aichat-cursor" />
                                </div>
                            </div>
                        )}
                        <div ref={bottomRef} />
                    </div>

                    {/* 输入区 */}
                    <div className="aichat-input-area">
                        <form className="aichat-form" onSubmit={handleSubmit}>
                            <textarea
                                ref={inputRef}
                                className="form-textarea aichat-input"
                                value={input}
                                onChange={e => setInput(e.target.value)}
                                onKeyDown={e => {
                                    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                                        e.preventDefault();
                                        handleSubmit(e as unknown as React.FormEvent);
                                    }
                                }}
                                placeholder={`向 ${provider.name} 提问... (Ctrl+Enter 发送)`}
                                rows={3}
                                disabled={loading}
                            />
                            <div className="aichat-actions">
                                {loading ? (
                                    <button type="button" className="btn btn-danger btn-sm" onClick={handleStop}>
                                        ⏹ 停止
                                    </button>
                                ) : (
                                    <button
                                        type="submit"
                                        className="btn btn-primary aichat-send-btn"
                                        disabled={!input.trim() || modelsLoading}
                                    >
                                        发送 ↑
                                    </button>
                                )}
                            </div>
                        </form>
                        <p className="aichat-hint">
                            在 <code>.env.local</code> 中配置 <code>{provider.envKey}</code>
                            {dynamicModels && <span>　· 已加载 {dynamicModels.length} 个模型</span>}
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AIChat;
