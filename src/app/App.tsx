import { useEffect, useState } from 'react';
import { connectEvents } from './api';
import { Home } from './Home';
import { Library } from './Library';
import { LessonView } from './LessonView';
import { Present } from './Present';
import { Site } from './Site';

function useHashRoute() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return hash.replace(/^#\/?/, '').split('/').filter(Boolean);
}

export function navigate(path: string) {
  location.hash = '#/' + path.replace(/^\//, '');
}

export function App() {
  const route = useHashRoute();
  useEffect(() => connectEvents(), []);
  const page = route[0] ?? '';
  useEffect(() => {
    if (!route[1]) window.scrollTo(0, 0); // a new page starts at the top (#/library/<topic> scrolls itself)
  }, [page, route[1]]);

  if (route[0] === 'lesson' && route[1]) return <LessonView key={route[1]} lessonId={route[1]} startAt={Number(route[2] ?? 0)} />;
  if (route[0] === 'present' && route[1]) return <Present key={route[1]} lessonId={route[1]} startAt={Number(route[2] ?? 0)} />;
  if (route[0] === 'scene' && route[1]) return <Present key={route[1]} sceneId={route[1]} startAt={0} />;
  if (route[0] === 'learn' && route[1]) return <Present key={route[1]} topicId={route[1]} startAt={Number(route[2] ?? 0)} />;
  return page === 'library' ? (
    <Site page="library">
      <Library topicId={route[1]} />
    </Site>
  ) : (
    <Site page="home">
      <Home />
    </Site>
  );
}
