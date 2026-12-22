import { render } from 'preact';
import { App } from './App';
import { NoticeProvider } from './components/NoticeProvider';
import '../styles/fonts.css';
import '../shared/tokens.css';
import './styles/base.css';
import './styles/controls.css';
import './styles/app.css';
import './styles/page.css';
import './styles/moods.css';

const root = document.getElementById('app');
if (root) {
  render(
    <NoticeProvider>
      <App />
    </NoticeProvider>,
    root
  );
}

