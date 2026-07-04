import './index.css';
import OperatorConsole from './components/OperatorConsole';

function App() {
  return (
    <div className="app-container">
      <header className="header">
        <div className="logo">BotVibe<span className="accent-text">.ai</span></div>
        <nav style={{ display: 'flex', gap: '1.5rem', color: 'var(--text-secondary)' }}>
          <span style={{ cursor: 'pointer', color: 'var(--text-primary)' }}>Operator Console</span>
          <span style={{ cursor: 'pointer' }}>Nodes</span>
          <span style={{ cursor: 'pointer' }}>Logs</span>
          <span style={{ cursor: 'pointer' }}>Settings</span>
        </nav>
      </header>
      <main style={{ padding: '3rem', flex: 1, display: 'flex' }}>
        <OperatorConsole />
      </main>
    </div>
  );
}

export default App;
