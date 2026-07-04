import { useState, useEffect } from 'react';

const terminalSteps = [
  { text: "RUN boot_setup_test", type: "prompt", delay: 500 },
  { text: "harvesting scopes...", type: "info", delay: 1500 },
  { text: "policy validated [100%]", type: "success", delay: 2500 },
  { text: "cfat_ token stored securely", type: "success", delay: 3500 },
  { text: "shredding global key... done", type: "dim", delay: 4500 }
];

export default function Terminal() {
  const [lines, setLines] = useState<{text: string, type: string}[]>([]);

  useEffect(() => {
    const timeouts = terminalSteps.map((step) => 
      setTimeout(() => {
        setLines(prev => [...prev, step]);
      }, step.delay)
    );

    return () => timeouts.forEach(clearTimeout);
  }, []);

  return (
    <div className="terminal-console animate-fade-in" style={{ animationDelay: '0.4s' }}>
      <div className="terminal-header">
        <div className="terminal-dot dot-red"></div>
        <div className="terminal-dot dot-yellow"></div>
        <div className="terminal-dot dot-green"></div>
        <span style={{ marginLeft: '1rem', color: '#888', fontSize: '0.8rem' }}>Live Console</span>
      </div>
      <div className="terminal-body">
        {lines.map((line) => (
          <div 
            key={line.text} 
            className={`terminal-line ${line.type === 'prompt' ? 'terminal-prompt' : ''} ${line.type === 'success' ? 'terminal-success' : ''} ${line.type === 'dim' ? 'terminal-dim' : ''}`}
          >
            {line.text}
          </div>
        ))}
        <div className="terminal-line terminal-prompt" style={{ animationDelay: '5s', opacity: 0 }}>
          <span className="cursor" style={{ animation: 'blink 1s step-end infinite' }}>_</span>
        </div>
      </div>
    </div>
  );
}
