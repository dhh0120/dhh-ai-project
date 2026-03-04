import { createContext, useContext, useCallback, type ReactNode } from 'react';
import useLocalStorage from '../hooks/useLocalStorage';
import type { Project, Task } from '../types';
import { toISODate } from '../utils/dateUtils';

// ==================== 类型 ====================

interface AppContextType {
    projects: Project[];
    tasks: Task[];
    // 项目操作
    addProject: (name: string, color: string) => Project;
    updateProject: (id: string, data: Partial<Omit<Project, 'id' | 'createdAt'>>) => void;
    deleteProject: (id: string) => void;
    // 任务操作
    addTask: (data: Omit<Task, 'id' | 'createdAt'>) => Task;
    updateTask: (id: string, data: Partial<Omit<Task, 'id' | 'createdAt'>>) => void;
    deleteTask: (id: string) => void;
    getProjectTasks: (projectId: string) => Task[];
}

const AppContext = createContext<AppContextType | null>(null);

// ==================== Provider ====================

export function AppProvider({ children }: { children: ReactNode }) {
    const [projects, setProjects] = useLocalStorage<Project[]>('pp_projects', []);
    const [tasks, setTasks] = useLocalStorage<Task[]>('pp_tasks', []);

    /** 生成简易唯一 ID */
    const genId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    // ---------- 项目 ----------

    const addProject = useCallback((name: string, color: string): Project => {
        const p: Project = { id: genId(), name, color, createdAt: new Date().toISOString() };
        setProjects(prev => [...prev, p]);
        return p;
    }, [setProjects]);

    const updateProject = useCallback((id: string, data: Partial<Omit<Project, 'id' | 'createdAt'>>) => {
        setProjects(prev => prev.map(p => (p.id === id ? { ...p, ...data } : p)));
    }, [setProjects]);

    const deleteProject = useCallback((id: string) => {
        setProjects(prev => prev.filter(p => p.id !== id));
        // 同步删除该项目下的所有任务
        setTasks(prev => prev.filter(t => t.projectId !== id));
    }, [setProjects, setTasks]);

    // ---------- 任务 ----------

    const addTask = useCallback((data: Omit<Task, 'id' | 'createdAt'>): Task => {
        const t: Task = { ...data, id: genId(), createdAt: new Date().toISOString() };
        setTasks(prev => [...prev, t]);
        return t;
    }, [setTasks]);

    const updateTask = useCallback((id: string, data: Partial<Omit<Task, 'id' | 'createdAt'>>) => {
        setTasks(prev => prev.map(t => {
            if (t.id !== id) return t;
            const updated = { ...t, ...data };
            // 标记完成时，若没有实际完成日期则自动填入今天
            if (data.status === 'done' && !updated.completedDate) {
                updated.completedDate = toISODate(new Date());
            }
            return updated;
        }));
    }, [setTasks]);

    const deleteTask = useCallback((id: string) => {
        setTasks(prev => prev.filter(t => t.id !== id));
    }, [setTasks]);

    const getProjectTasks = useCallback((projectId: string) => {
        return tasks.filter(t => t.projectId === projectId);
    }, [tasks]);

    return (
        <AppContext.Provider value={{
            projects, tasks,
            addProject, updateProject, deleteProject,
            addTask, updateTask, deleteTask,
            getProjectTasks,
        }}>
            {children}
        </AppContext.Provider>
    );
}

// ==================== Hook ====================

export function useApp() {
    const ctx = useContext(AppContext);
    if (!ctx) throw new Error('useApp 必须在 AppProvider 内使用');
    return ctx;
}
