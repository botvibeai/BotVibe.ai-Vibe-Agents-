import React, { useState, useEffect } from 'react';
import './OperatorConsole.css';

interface NodeStatus {
  id: string;
  name: string;
  status: 'online' | 'offline' | 'syncing';
  latency: number;
}

const INITIAL_NODES: NodeStatus[] = [
  { id: 'orca', name: 'Orca Cognitive Engine', status: 'online', latency: 42 },
  { id: 'linea', name: 'Linea-1 Assembly', status: 'online', latency: 15 },
  { id: 'humem', name: 'HuMem (Memory)', status: 'online', latency: 22 },
  { id: 'botspeak', name: 'BotSpeak Gateway', status: 'online', latency: 8 },
  { id: 'costimplode', name: 'CostImplodeAI', status: 'online', latency: 64 },
  { id: 'tokentax0', name: 'TokenTax0 Proxy', status: 'syncing', latency: 120 },
];

export default function OperatorConsole() {
  const [nodes, setNodes] = useState<NodeStatus[]>(INITIAL_NODES);
  const [command, setCommand] = useState('');
  const [logs, setLogs] = useState<{ id: number; text: string; type: 'cmd' | 'sys' | 'success' | 'error' }[]>([
    { id: 1, text: 'BotVibe.ai Operator Console v2.0 initialized.', type: 'sys' },
    { id: 2, text: 'Connecting to Cloudflare Edge Network...', type: 'sys' },
    { id: 3, text: 'Connection established. Swarm is active.', type: 'success' },
  ]);

  // Simulate dynamic latency updates
  useEffect(() => {
    const interval = setInterval(() => {
      setNodes((prev) =>
        prev.map((n) => ({
          ...n,
          latency: n.status === 'online' ? Math.max(5, n.latency + Math.floor(Math.random() * 11) - 5) : n.latency,
        }))
      );
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  const handleCommand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!command.trim()) return;

    const newLogId = Date.now();
    setLogs((prev) => [...prev, { id: newLogId, text: `> ${command}`, type: 'cmd' }]);

    // Simulate basic command parsing
    setTimeout(() => {
      let response = '';
      let type: 'sys' | 'success' | 'error' = 'sys';

      const cmd = command.toLowerCase().trim();
      if (cmd === 'status') {
        response = 'All critical systems operational.';
        type = 'success';
      } else if (cmd === 'clear') {
        setLogs([]);
        setCommand('');
        return;
      } else if (cmd.startsWith('deploy')) {
        response = 'Deployment initiated via Linea-1. Awaiting human gate approval...';
        type = 'sys';
      } else {
        response = `Command not recognized. Try 'status', 'deploy', or 'clear'.`;
        type = 'error';
      }

      setLogs((prev) => [...prev, { id: newLogId + 1, text: response, type }]);
    }, 600);

    setCommand('');
  };

  return (
    <div className="operator-console animate-fade-in">
      <div className="console-header">
        <h2>Swarm Status Overview</h2>
        <div className="network-status">
          <div className="status-indicator online"></div>
          <span>Edge Network Connected</span>
        </div>
      </div>

      <div className="console-grid">
        {/* Nodes Panel */}
        <div className="glass-panel nodes-panel">
          <h3>Active Nodes</h3>
          <ul className="node-list">
            {nodes.map((node) => (
              <li key={node.id} className={`node-item ${node.status}`}>
                <div className="node-info">
                  <span className={`status-dot ${node.status}`}></span>
                  <span className="node-name">{node.name}</span>
                </div>
                <div className="node-metrics">
                  <span className="latency">{node.latency}ms</span>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Terminal Panel */}
        <div className="terminal-console">
          <div className="terminal-header">
            <div className="terminal-dot dot-red"></div>
            <div className="terminal-dot dot-yellow"></div>
            <div className="terminal-dot dot-green"></div>
            <span style={{ marginLeft: '1rem', color: '#888', fontSize: '0.8rem' }}>michael@botvibe.ai ~ swarm-cli</span>
          </div>
          <div className="terminal-body" id="terminal-output">
            {logs.map((log) => (
              <div key={log.id} className={`terminal-line ${log.type === 'cmd' ? '' : `terminal-${log.type}`}`}>
                {log.text}
              </div>
            ))}
          </div>
          <form className="terminal-input-container" onSubmit={handleCommand}>
            <span className="terminal-prompt"></span>
            <input
              type="text"
              className="terminal-input"
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              placeholder="Enter command..."
              autoFocus
            />
          </form>
        </div>
      </div>
    </div>
  );
}
