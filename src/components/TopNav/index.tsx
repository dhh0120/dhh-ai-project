import { useNavigate, useLocation } from 'react-router-dom';
import './TopNav.css';

// =============================================
// 导航分组配置
// =============================================
export const NAV_GROUPS = [
    {
        id: 'project',
        label: '项目管理',
        icon: '📁',
        defaultPath: '/calendar',
        paths: ['/', '/calendar', '/quadrant', '/reports', '/projects', '/work-tasks'],
    },
    {
        id: 'ai',
        label: 'AI 大模型',
        icon: '🤖',
        defaultPath: '/ai-chat',
        paths: ['/ai-chat', '/qa-engine'],
    },
];

/** 根据当前路由找到所属分组 */
export function getGroupByPath(pathname: string) {
    return (
        NAV_GROUPS.find(g => g.paths.includes(pathname)) ?? NAV_GROUPS[0]
    );
}

export default function TopNav() {
    const navigate = useNavigate();
    const location = useLocation();
    const activeGroup = getGroupByPath(location.pathname);

    return (
        <header className="topnav">
            {/* Logo */}
            <div className="topnav-logo">
                <span className="topnav-logo-icon">🚀</span>
                <span className="topnav-logo-text">进度规划</span>
            </div>

            {/* 一级 Tab */}
            <nav className="topnav-tabs">
                {NAV_GROUPS.map(group => (
                    <button
                        key={group.id}
                        className={`topnav-tab${activeGroup.id === group.id ? ' topnav-tab--active' : ''}`}
                        onClick={() => {
                            // 如果当前已在该分组，不重复跳转
                            if (activeGroup.id !== group.id) {
                                navigate(group.defaultPath);
                            }
                        }}
                    >
                        <span>{group.icon}</span>
                        <span>{group.label}</span>
                    </button>
                ))}
            </nav>
        </header>
    );
}
