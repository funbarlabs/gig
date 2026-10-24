import { useCallback, useEffect, useRef, useState } from 'react';

import { searchProfiles, type SearchProfile } from './searchProfiles';

const PREVIEW_SIZE = 8;
const PAGE_SIZE = 20;

export function useProfileSearch() {
  const [query, setQuery] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [results, setResults] = useState<SearchProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [revision, setRevision] = useState(0);
  const request = useRef({ version: 0, busy: false, controller: new AbortController() });
  const term = query.trim().replace(/^@/, '').trim();

  const invalidate = useCallback(() => {
    request.current.controller.abort();
    request.current = { version: request.current.version + 1, busy: false, controller: new AbortController() };
  }, []);

  const fetchPage = useCallback(async (searchTerm: string, fullResults: boolean, offset: number) => {
    if (request.current.busy) return;
    const current = request.current;
    current.busy = true;
    setLoading(true);
    setError(false);
    const pageSize = fullResults ? PAGE_SIZE : PREVIEW_SIZE;

    try {
      // One extra row tells us whether another page exists.
      const rows = await searchProfiles(searchTerm, pageSize + 1, offset, current.controller.signal);
      if (current.version !== request.current.version) return;
      const page = rows.slice(0, pageSize);
      setResults((previous) => offset === 0 ? page : [...previous, ...page]);
      setHasMore(rows.length > pageSize);
    } catch {
      if (current.version === request.current.version) setError(true);
    } finally {
      if (current.version === request.current.version) {
        current.busy = false;
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    invalidate();
    setResults([]);
    setHasMore(false);
    setError(false);
    setLoading(Boolean(term));
    const timer = term
      ? setTimeout(() => void fetchPage(term, submitted, 0), submitted ? 0 : 250)
      : undefined;

    return () => {
      clearTimeout(timer);
      invalidate();
    };
  }, [term, submitted, revision, fetchPage, invalidate]);

  const changeQuery = (value: string) => {
    // Invalidate immediately, including the interval before the effect runs.
    invalidate();
    setQuery(value);
    setSubmitted(false);
    setResults([]);
    setHasMore(false);
    setError(false);
    setLoading(Boolean(value.trim().replace(/^@/, '').trim()));
    setRevision((value) => value + 1);
  };

  const submit = () => {
    invalidate();
    setSubmitted(true);
    setRevision((value) => value + 1);
  };

  const loadMore = () => {
    if (submitted && hasMore && !loading && !error) void fetchPage(term, true, results.length);
  };

  const retry = () => {
    if (results.length > 0) void fetchPage(term, submitted, results.length);
    else setRevision((value) => value + 1);
  };

  return { query, term, submitted, results, loading, error, hasMore, changeQuery, submit, loadMore, retry };
}
