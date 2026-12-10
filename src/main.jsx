import React, { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('Application render error:', error, info);
  }

  handleResetSession = () => {
    try {
      localStorage.removeItem('insecure_token');
      localStorage.removeItem('insecure_user');
      localStorage.removeItem('insecure_agency_id');
      localStorage.removeItem('insecure_agency');
    } catch (e) {}
    window.location.href = '/login';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px', fontFamily: 'system-ui, sans-serif', background: '#f8fafc' }}>
          <div style={{ maxWidth: '420px', width: '100%', background: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '28px', textAlign: 'center', boxShadow: '0 4px 12px rgba(0,0,0,0.06)' }}>
            <h2 style={{ fontSize: '18px', fontWeight: 700, marginBottom: '8px', color: '#0f172a' }}>Something went wrong loading INSecure</h2>
            <p style={{ fontSize: '13px', color: '#64748b', marginBottom: '18px' }}>
              {this.state.error?.message || 'A cached session or stale bundle caused a render error.'}
            </p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
              <button onClick={() => window.location.reload()} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', fontWeight: 600 }}>
                Reload
              </button>
              <button onClick={this.handleResetSession} style={{ padding: '8px 14px', borderRadius: '8px', border: 'none', background: '#2563eb', color: '#fff', cursor: 'pointer', fontWeight: 600 }}>
                Reset Session & Sign In
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>,
)
