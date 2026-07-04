import Terminal from './Terminal';

export default function Hero() {
  return (
    <main className="hero-section">
      <div className="value-statement animate-fade-in">
        <div className="glass-panel">
          <h1 className="gradient-text">Durable AI Swarms</h1>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem', fontWeight: 500 }}>For Global Cloud Infrastructure</h2>
          <p>
            Manage edge services using natural language. BotVibe.ai combines 
            multi-agent workflows with zero-trust token generation to secure and scale your cloud operations.
          </p>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <button className="action-btn primary">Get Started</button>
            <button className="action-btn">Documentation</button>
          </div>
        </div>
      </div>
      
      <div className="terminal-wrapper">
        <Terminal />
      </div>
    </main>
  );
}
