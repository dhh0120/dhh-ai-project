// AI 会话历史管理 Hook
// 使用 localStorage 持久化存储所有历史对话

import { useState, useCallback } from 'react';
import type { Message } from './providers';

// ===== 数据模型 =====
export interface Conversation {
    id: string;
    title: string;         // 自动截取首条用户消息
    providerId: string;
    modelId: string;
    messages: Message[];
    createdAt: string;     // ISO 时间
    updatedAt: string;
}

const STORAGE_KEY = 'pp_ai_conversations';

function loadConversations(): Conversation[] {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    } catch {
        return [];
    }
}

function saveConversations(list: Conversation[]) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

function genId() {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function makeTitle(messages: Message[]): string {
    const first = messages.find(m => m.role === 'user')?.content ?? '新对话';
    return first.length > 30 ? first.slice(0, 30) + '…' : first;
}

// ===== Hook =====
export function useConversations() {
    const [conversations, setConversations] = useState<Conversation[]>(loadConversations);
    const [activeId, setActiveId] = useState<string | null>(null);

    /**
     * 内部写入：用函数式更新确保始终操作最新状态，避免闭包过期问题
     */
    const persistUpdate = useCallback(
        (updater: (prev: Conversation[]) => Conversation[]) => {
            setConversations(prev => {
                const next = updater(prev);
                saveConversations(next);
                return next;
            });
        },
        []
    );

    /** 新建对话，返回新 id */
    const createConversation = useCallback((providerId: string, modelId: string): string => {
        const conv: Conversation = {
            id: genId(),
            title: '新对话',
            providerId,
            modelId,
            messages: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
        };
        persistUpdate(prev => [conv, ...prev]);
        setActiveId(conv.id);
        return conv.id;
    }, [persistUpdate]);

    /** 更新指定会话的消息列表（自动更新标题和时间） */
    const updateMessages = useCallback((id: string, messages: Message[]) => {
        persistUpdate(prev => prev.map(c =>
            c.id === id
                ? { ...c, messages, title: makeTitle(messages), updatedAt: new Date().toISOString() }
                : c
        ));
    }, [persistUpdate]);

    /** 更新对话使用的 provider / model */
    const updateProvider = useCallback((id: string, providerId: string, modelId: string) => {
        persistUpdate(prev => prev.map(c =>
            c.id === id ? { ...c, providerId, modelId } : c
        ));
    }, [persistUpdate]);

    /** 删除对话 */
    const deleteConversation = useCallback((id: string) => {
        persistUpdate(prev => prev.filter(c => c.id !== id));
        setActiveId(prev => {
            if (prev !== id) return prev;
            // 切换到剩余对话的第一条
            const remaining = loadConversations().filter(c => c.id !== id);
            return remaining[0]?.id ?? null;
        });
    }, [persistUpdate]);

    /** 清空所有对话 */
    const clearAll = useCallback(() => {
        persistUpdate(() => []);
        setActiveId(null);
    }, [persistUpdate]);

    const activeConversation = conversations.find(c => c.id === activeId) ?? null;

    return {
        conversations,
        activeId,
        activeConversation,
        setActiveId,
        createConversation,
        updateMessages,
        updateProvider,
        deleteConversation,
        clearAll,
    };
}

// ===== 日期分组工具 =====
export function groupConversationsByDate(list: Conversation[]) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const week = new Date(today);
    week.setDate(week.getDate() - 7);

    const groups: { label: string; items: Conversation[] }[] = [
        { label: '今天', items: [] },
        { label: '昨天', items: [] },
        { label: '近 7 天', items: [] },
        { label: '更早', items: [] },
    ];

    for (const c of list) {
        const d = new Date(c.updatedAt);
        d.setHours(0, 0, 0, 0);
        if (d >= today) groups[0].items.push(c);
        else if (d >= yesterday) groups[1].items.push(c);
        else if (d >= week) groups[2].items.push(c);
        else groups[3].items.push(c);
    }

    return groups.filter(g => g.items.length > 0);
}
