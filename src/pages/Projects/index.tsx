import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import TaskCard from '../../components/TaskCard';
import TaskForm from '../../components/TaskForm';
import type { Task } from '../../types';
import './Projects.css';

// 可选项目颜色
const PROJECT_COLORS = [
    '#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b',
    '#10b981', '#ef4444', '#06b6d4', '#f97316',
    '#6366f1', '#84cc16',
];

interface ProjectFormData {
    name: string;
    color: string;
}

export default function Projects() {
    const { projects, tasks, addProject, updateProject, deleteProject, updateTask, deleteTask } = useApp();

    // 选中的项目
    const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
        projects.length > 0 ? projects[0].id : null
    );

    // 任务表单
    const [showTaskForm, setShowTaskForm] = useState(false);
    const [editTask, setEditTask] = useState<Task | undefined>();

    // 项目表单
    const [showProjectForm, setShowProjectForm] = useState(false);
    const [editProjectId, setEditProjectId] = useState<string | null>(null);
    const [projectForm, setProjectForm] = useState<ProjectFormData>({ name: '', color: PROJECT_COLORS[0] });

    const selectedProject = projects.find(p => p.id === selectedProjectId);
    const projectTasks = tasks.filter(t => t.projectId === selectedProjectId);
    const todoTasks = projectTasks.filter(t => t.status === 'todo');
    const doneTasks = projectTasks.filter(t => t.status === 'done');

    const openAddProject = () => {
        setEditProjectId(null);
        setProjectForm({ name: '', color: PROJECT_COLORS[0] });
        setShowProjectForm(true);
    };

    const openEditProject = (id: string) => {
        const p = projects.find(x => x.id === id);
        if (!p) return;
        setEditProjectId(id);
        setProjectForm({ name: p.name, color: p.color });
        setShowProjectForm(true);
    };

    const handleProjectSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!projectForm.name.trim()) return;
        if (editProjectId) {
            updateProject(editProjectId, { name: projectForm.name.trim(), color: projectForm.color });
        } else {
            const p = addProject(projectForm.name.trim(), projectForm.color);
            setSelectedProjectId(p.id);
        }
        setShowProjectForm(false);
    };

    const handleDeleteProject = (id: string) => {
        if (!confirm('确认删除该项目？项目下的所有任务也会被删除。')) return;
        deleteProject(id);
        if (selectedProjectId === id) {
            setSelectedProjectId(projects.find(p => p.id !== id)?.id || null);
        }
    };

    const handleToggle = (taskId: string, task: Task) => {
        updateTask(taskId, { status: task.status === 'done' ? 'todo' : 'done' });
    };

    const handleEdit = (task: Task) => {
        setEditTask(task);
        setShowTaskForm(true);
    };

    const handleConvertToWork = (taskId: string) => {
        updateTask(taskId, {
            isWorkTask: true,
            status: 'done',
            completedDate: new Date().toISOString().slice(0, 10),
        });
    };

    return (
        <div className="projects-page">
            {/* 左侧：项目列表 */}
            <div className="projects-sidebar">
                <div className="projects-sidebar-header">
                    <span className="section-title">项目列表</span>
                    <button className="btn btn-primary btn-sm" onClick={openAddProject}>+ 新建</button>
                </div>

                <div className="projects-list">
                    {projects.length === 0 ? (
                        <div className="empty-state" style={{ padding: '24px 12px' }}>
                            <span className="empty-state-icon">📁</span>
                            <span style={{ fontSize: 13 }}>还没有项目</span>
                        </div>
                    ) : (
                        projects.map(p => {
                            const cnt = tasks.filter(t => t.projectId === p.id).length;
                            const doneCnt = tasks.filter(t => t.projectId === p.id && t.status === 'done').length;
                            return (
                                <div
                                    key={p.id}
                                    className={`project-item${selectedProjectId === p.id ? ' project-item--active' : ''}`}
                                    onClick={() => setSelectedProjectId(p.id)}
                                    style={{ borderLeft: `3px solid ${p.color}` }}
                                >
                                    <div className="project-item-name">{p.name}</div>
                                    <div className="project-item-meta">
                                        <span style={{ color: p.color }}>{doneCnt}/{cnt}</span>
                                        <div className="project-item-actions">
                                            <button onClick={e => { e.stopPropagation(); openEditProject(p.id); }} title="编辑项目">✏️</button>
                                            <button onClick={e => { e.stopPropagation(); handleDeleteProject(p.id); }} title="删除项目">🗑</button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>
            </div>

            {/* 右侧：任务列表 */}
            <div className="projects-content">
                {!selectedProject ? (
                    <div className="empty-state" style={{ marginTop: 60 }}>
                        <span className="empty-state-icon">👈</span>
                        <span>请在左侧选择或创建一个项目</span>
                    </div>
                ) : (
                    <>
                        <div className="page-header">
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                <span
                                    style={{
                                        width: 14, height: 14, borderRadius: '50%',
                                        background: selectedProject.color, flexShrink: 0,
                                    }}
                                />
                                <div>
                                    <h1 className="page-title">{selectedProject.name}</h1>
                                    <p className="page-subtitle">{projectTasks.length} 个任务 · {doneTasks.length} 个已完成</p>
                                </div>
                            </div>
                            <button className="btn btn-primary" onClick={() => setShowTaskForm(true)}>+ 新建任务</button>
                        </div>

                        {/* 待完成 */}
                        <div className="today-section">
                            <div className="section-title">待完成 ({todoTasks.length})</div>
                            <div className="task-list">
                                {todoTasks.length === 0 ? (
                                    <div className="empty-state" style={{ padding: 24 }}>
                                        <span className="empty-state-icon">✅</span>
                                        <span>该项目没有待完成任务</span>
                                    </div>
                                ) : (
                                    todoTasks.map(t => (
                                        <TaskCard
                                            key={t.id} task={t}
                                            project={selectedProject}
                                            onEdit={handleEdit}
                                            onDelete={deleteTask}
                                            onToggle={handleToggle}
                                            onConvertToWork={handleConvertToWork}
                                        />
                                    ))
                                )}
                            </div>
                        </div>

                        {/* 已完成 */}
                        {doneTasks.length > 0 && (
                            <div className="today-section">
                                <div className="section-title">已完成 ({doneTasks.length})</div>
                                <div className="task-list">
                                    {doneTasks.map(t => (
                                        <TaskCard
                                            key={t.id} task={t}
                                            project={selectedProject}
                                            onEdit={handleEdit}
                                            onDelete={deleteTask}
                                            onToggle={handleToggle}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>

            {/* 项目表单 */}
            {showProjectForm && (
                <div className="modal-overlay" onClick={() => setShowProjectForm(false)}>
                    <div className="modal" style={{ maxWidth: 400 }} onClick={e => e.stopPropagation()}>
                        <div className="modal-header">
                            <span className="modal-title">{editProjectId ? '编辑项目' : '新建项目'}</span>
                            <button className="modal-close" onClick={() => setShowProjectForm(false)}>×</button>
                        </div>
                        <form onSubmit={handleProjectSubmit}>
                            <div className="modal-body">
                                <div className="form-group">
                                    <label className="form-label">项目名称 *</label>
                                    <input
                                        className="form-input"
                                        placeholder="输入项目名称"
                                        value={projectForm.name}
                                        onChange={e => setProjectForm(f => ({ ...f, name: e.target.value }))}
                                        required
                                        autoFocus
                                    />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">项目颜色</label>
                                    <div className="color-picker">
                                        {PROJECT_COLORS.map(c => (
                                            <button
                                                key={c}
                                                type="button"
                                                className={`color-dot${projectForm.color === c ? ' color-dot--active' : ''}`}
                                                style={{ background: c }}
                                                onClick={() => setProjectForm(f => ({ ...f, color: c }))}
                                            />
                                        ))}
                                    </div>
                                </div>
                            </div>
                            <div className="modal-footer">
                                <button type="button" className="btn btn-ghost" onClick={() => setShowProjectForm(false)}>取消</button>
                                <button type="submit" className="btn btn-primary">{editProjectId ? '保存' : '创建'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* 任务表单 */}
            {showTaskForm && (
                <TaskForm
                    task={editTask}
                    defaultProjectId={selectedProjectId || undefined}
                    onClose={() => { setShowTaskForm(false); setEditTask(undefined); }}
                />
            )}
        </div>
    );
}
