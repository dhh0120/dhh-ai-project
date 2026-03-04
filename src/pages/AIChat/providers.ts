// =============================================
// AI Provider 配置与请求逻辑
// 扩展新 provider：在 PROVIDERS 中新增一项，实现 streamRequest 方法即可
// =============================================

export interface Message {
    role: 'user' | 'assistant';
    content: string;
}

export interface ModelOption {
    id: string;
    label: string;
}

export interface Provider {
    id: string;
    name: string;
    logo: string;
    envKey: string;
    /** 静态默认模型列表（用于初始显示，未获取到动态列表时的 fallback） */
    models: ModelOption[];
    /**
     * 可选：动态获取该 Key 实际可用的模型列表。
     * 若未实现，则使用静态 models。
     */
    listModels?(apiKey: string): Promise<ModelOption[]>;
    /** 发起流式请求，逐步调用 onChunk，完成后 resolve */
    streamRequest(params: {
        model: string;
        messages: Message[];
        apiKey: string;
        onChunk: (text: string) => void;
        signal?: AbortSignal;
    }): Promise<void>;
}

// =============================================
// DeepSeek — OpenAI 兼容格式 SSE
// =============================================
const deepseekProvider: Provider = {
    id: 'deepseek',
    name: 'DeepSeek',
    logo: '🐋',
    envKey: 'VITE_DEEPSEEK_API_KEY',
    models: [
        { id: 'deepseek-chat', label: 'DeepSeek Chat V3（推荐）' },
        { id: 'deepseek-reasoner', label: 'DeepSeek Reasoner R1（按需收费）' },
    ],
    async streamRequest({ model, messages, apiKey, onChunk, signal }) {
        const res = await fetch('/api-deepseek/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`,
            },
            body: JSON.stringify({ model, messages, stream: true }),
            signal,
        });

        if (!res.ok) {
            const errText = await res.text();
            // 解析 DeepSeek 错误 JSON，提取可读消息
            let readableMsg = errText;
            try {
                const errJson = JSON.parse(errText);
                readableMsg = errJson?.error?.message ?? errText;
            } catch { /* 保留原始文本 */ }
            throw new Error(`DeepSeek 请求失败 (${res.status}): ${readableMsg}`);
        }

        const reader = res.body!.getReader();
        const decoder = new TextDecoder();

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const chunk = decoder.decode(value);
            for (const line of chunk.split('\n')) {
                if (line.startsWith('data: ') && line !== 'data: [DONE]') {
                    try {
                        const json = JSON.parse(line.slice(6));
                        const text = json.choices?.[0]?.delta?.content ?? '';
                        if (text) onChunk(text);
                    } catch { /* 忽略片段解析错误 */ }
                }
            }
        }
    },
};

// =============================================
// Gemini — 动态获取模型列表 + SSE 流式格式
// =============================================
const geminiProvider: Provider = {
    id: 'gemini',
    name: 'Gemini',
    logo: '✨',
    envKey: 'VITE_GEMINI_API_KEY',
    // 仅作 fallback，实际列表由 listModels 动态拉取
    models: [
        { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
        { id: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash' },
    ],

    /** 调用 ListModels API，过滤出支持 generateContent 的模型 */
    async listModels(apiKey: string): Promise<ModelOption[]> {
        const res = await fetch(
            `/api-gemini/v1beta/models?key=${apiKey}&pageSize=50`
        );
        if (!res.ok) {
            throw new Error(`获取模型列表失败 (${res.status})`);
        }
        const data = await res.json() as {
            models: { name: string; displayName: string; supportedGenerationMethods?: string[] }[]
        };

        return (data.models ?? [])
            // 只保留支持 generateContent 的模型
            .filter(m => m.supportedGenerationMethods?.includes('generateContent'))
            .map(m => ({
                // name 格式为 "models/gemini-1.5-flash"，提取 ID 部分
                id: m.name.replace('models/', ''),
                label: m.displayName,
            }));
    },

    async streamRequest({ model, messages, apiKey, onChunk, signal }) {
        const modelName = model.replace('models/', '');
        const contents = messages.map(m => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: m.content }],
        }));

        const res = await fetch(
            `/api-gemini/v1beta/models/${modelName}:streamGenerateContent?alt=sse&key=${apiKey}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents,
                    safetySettings: [
                        { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
                        { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
                    ],
                }),
                signal,
            }
        );

        if (!res.ok) {
            const errText = await res.text();
            if (res.status === 429) {
                let retryMsg = '请稍后重试';
                try {
                    const errJson = JSON.parse(errText);
                    const retryInfo = errJson?.error?.details?.find(
                        (d: { '@type': string }) => d['@type']?.includes('RetryInfo')
                    );
                    if (retryInfo?.retryDelay) {
                        const seconds = retryInfo.retryDelay.replace('s', '');
                        retryMsg = `请 ${seconds} 秒后重试`;
                    }
                } catch { /* 忽略 */ }
                throw new Error(
                    `Gemini 配额已用尽（当前模型免费额度为 0）。\n` +
                    `建议切换为列表中有 generateContent 支持的免费模型。\n${retryMsg}`
                );
            }
            throw new Error(`Gemini 请求失败 (${res.status}): ${errText}`);
        }

        const reader = res.body!.getReader();
        const decoder = new TextDecoder();

        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const chunk = decoder.decode(value, { stream: true });
            for (const line of chunk.split('\n')) {
                if (line.startsWith('data: ')) {
                    const data = line.slice(6);
                    if (data === '[DONE]') continue;
                    try {
                        const json = JSON.parse(data);
                        const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
                        if (text) onChunk(text);
                    } catch { /* 忽略解析错误 */ }
                }
            }
        }
    },
};

// =============================================
// 导出 Provider 注册表
// =============================================
export const PROVIDERS: Provider[] = [
    deepseekProvider,
    geminiProvider,
];

export const getProvider = (id: string): Provider | undefined =>
    PROVIDERS.find(p => p.id === id);
