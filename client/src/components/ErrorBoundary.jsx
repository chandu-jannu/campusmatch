import { Component } from 'react';

/** Shows a friendly screen instead of a blank page if something unexpected crashes the UI. */
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error('UI crashed:', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="crash">
        <span>😵</span>
        <h2>Something went wrong</h2>
        <p className="muted">The page hit an unexpected problem. Your data is safe.</p>
        <button className="btn btn-primary" onClick={() => window.location.assign('/')}>
          Reload the app
        </button>
      </div>
    );
  }
}
