import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import Sidebar from './components/Sidebar';
import Today from './pages/Today';
import Calendar from './pages/Calendar';
import Quadrant from './pages/Quadrant';
import Reports from './pages/Reports';
import Projects from './pages/Projects';
import WorkTasks from './pages/WorkTasks';
import AIChat from './pages/AIChat';
import QAEngine from './pages/QAEngine';
import TopNav from './components/TopNav';
import './index.css';

// AI 大模型页面路径（无 padding，自行管理高度）
const AI_PATHS = ['/ai-chat', '/qa-engine'];

/** 需要读取路由的内容区，必须写在 BrowserRouter 子组件内 */
function AppContent() {
  const { pathname } = useLocation();
  const isAI = AI_PATHS.includes(pathname);

  return (
    <div className="app-layout">
      <TopNav />
      <div className="app-body">
        <Sidebar />
        <main className={`app-main${isAI ? ' app-main--ai' : ''}`}>
          <Routes>
            <Route path="/" element={<Today />} />
            <Route path="/calendar" element={<Calendar />} />
            <Route path="/quadrant" element={<Quadrant />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/work-tasks" element={<WorkTasks />} />
            <Route path="/ai-chat" element={<AIChat />} />
            <Route path="/qa-engine" element={<QAEngine />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <AppContent />
      </BrowserRouter>
    </AppProvider>
  );
}
