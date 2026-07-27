import { useEffect, useState } from 'react';
import { api } from './api.js';

/** Shared "which bot am I looking at" selector state for bot-scoped tabs. */
export function useBots() {
  const [bots, setBots] = useState([]);
  const [selectedBotId, setSelectedBotId] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    api.getBots().then((list) => {
      setBots(list);
      setSelectedBotId((current) => current ?? list[0]?.id ?? null);
      setLoaded(true);
    });
  }, []);

  return { bots, selectedBotId, setSelectedBotId, loaded };
}
