import React from 'react';

// One per zone: if a view ever fails, the palette and the rest of the app stay up.
export default class Boundary extends React.Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidUpdate(prev) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="notice notice--error" role="alert">
        <div>
          <strong>{this.props.name} could not be drawn.</strong>
          <p className="mono">{String(this.state.error?.message || this.state.error)}</p>
          <button className="btn" onClick={() => this.setState({ error: null })}>Try again</button>
        </div>
      </div>
    );
  }
}
