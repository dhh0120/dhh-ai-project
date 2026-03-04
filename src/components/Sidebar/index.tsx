import { NavLink, useLocation } from 'react-router-dom';
import { getGroupByPath } from '../TopNav';
import './Sidebar.css';

// =============================================
// 「项目管理」Tab 下的分组配置
// =============================================
const PROJECT_GROUPS = [
    {
        title: '概览',
        items: [
            { path: '/calendar', icon: '📅', label: '日历视图' },
        ],
    },
    {
        title: '项目管理',
        items: [
            { path: '/projects', icon: '📁', label: '项目管理' },
        ],
    },
    {
        title: '待办事项',
        items: [
            { path: '/', icon: '☀️', label: '今日看板' },
            { path: '/quadrant', icon: '⊞', label: '四象限' },
        ],
    },
    {
        title: '工作任务',
        items: [
            { path: '/work-tasks', icon: '📋', label: '工作任务列表' },
            { path: '/reports', icon: '📊', label: '工作报告' },
        ],
    },
];

// AI 大模型 Tab 下的菜单（无分组）
const AI_ITEMS = [
    { path: '/ai-chat', icon: '🤖', label: 'AI 助手' },
    { path: '/qa-engine', icon: '🔎', label: 'QA 问答' },
];

export default function Sidebar() {
    const location = useLocation();
    const activeGroup = getGroupByPath(location.pathname);

    return (
        <aside className="sidebar">
            {/* 顶部分组标题（显示当前一级 Tab 名称） */}
            <div className="sidebar-group-title">
                <span>{activeGroup.icon}</span>
                <span>{activeGroup.label}</span>
            </div>

            {/* 「项目管理」Tab：带两个子分组 */}
            {activeGroup.id === 'project' ? (
                <nav className="sidebar-nav">
                    {PROJECT_GROUPS.map(group => (
                        <div key={group.title} className="sidebar-section">
                            {/* 子分组标题 */}
                            <div className="sidebar-section-title">{group.title}</div>
                            {group.items.map(item => (
                                <NavLink
                                    key={item.path}
                                    to={item.path}
                                    end={item.path === '/'}
                                    className={({ isActive }) =>
                                        `sidebar-item${isActive ? ' sidebar-item--active' : ''}`
                                    }
                                >
                                    <span className="sidebar-item-icon">{item.icon}</span>
                                    <span className="sidebar-item-label">{item.label}</span>
                                </NavLink>
                            ))}
                        </div>
                    ))}
                </nav>
            ) : (
                /* 「AI 大模型」Tab：无子分组，平铺显示 */
                <nav className="sidebar-nav">
                    {AI_ITEMS.map(item => (
                        <NavLink
                            key={item.path}
                            to={item.path}
                            end={item.path === '/'}
                            className={({ isActive }) =>
                                `sidebar-item${isActive ? ' sidebar-item--active' : ''}`
                            }
                        >
                            <span className="sidebar-item-icon">{item.icon}</span>
                            <span className="sidebar-item-label">{item.label}</span>
                        </NavLink>
                    ))}
                </nav>
            )}
        </aside>
    );
}
