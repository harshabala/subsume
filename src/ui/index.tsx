import { render } from 'preact';
import { App } from './App';
import { NoticeProvider } from './components/NoticeProvider';
import '../styles/fonts.css';
import '../shared/tokens.css';
import './styles/base.css';
import './styles/controls.css';
import './styles/shelf.css';
import './styles/detail.css';
import './styles/tray.css';

render(
  <NoticeProvider>
    <App />
  </NoticeProvider>,
  document.getElementById('app')!,
);
