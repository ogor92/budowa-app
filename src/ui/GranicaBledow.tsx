import { Component, type ReactNode } from 'react';

/** Błąd w trakcie rysowania ekranu: zamiast białej strony – komunikat i wyjście na Pulpit. Dane w bazie zostają. */
export class GranicaBledow extends Component<{ children: ReactNode }, { blad: Error | null }> {
  state = { blad: null as Error | null };
  static getDerivedStateFromError(blad: Error) { return { blad }; }
  componentDidCatch(blad: Error) { console.error('Błąd ekranu', blad); }
  render() {
    if (!this.state.blad) return this.props.children;
    return (
      <div className="empty" style={{ minHeight: '100%', justifyContent: 'center' }}>
        <h1>Coś poszło nie tak na tym ekranie</h1>
        <p className="lead">Twoje dane są zapisane w programie – nic nie zginęło. Wróć na Pulpit; jeśli błąd wraca, zrób zrzut ekranu i prześlij go.</p>
        <p className="mono muted" style={{ fontSize: 12 }}>{this.state.blad.message}</p>
        <button type="button" className="btn primary" onClick={() => { window.location.hash = '/pulpit'; window.location.reload(); }}>Wróć na Pulpit</button>
      </div>
    );
  }
}
