"use client";

import { useCallback, useEffect, useState } from "react";
import { setSession } from "../session";
import { ApiError } from "./client";

/** Returns the error unless it ends the session. */
function handleFailure(error: unknown): ApiError | null {
  if (!(error instanceof ApiError)) throw error;
  if (error.code !== "not_authenticated") return error;
  // The page then sends the visitor to the login form.
  setSession({ status: "anonymous" });
  return null;
}

type State<T> = { data: T | null; error: ApiError | null };

const EMPTY = { data: null, error: null };

/**
 * Loads private data when the page is shown. `load` must keep its identity
 * between renders. Hidden routes stay mounted, so the data is dropped when the
 * page is left and loaded again on return.
 */
export function useApiData<T>(load: () => Promise<T>) {
  const [state, setState] = useState<State<T>>(EMPTY);

  useEffect(() => {
    let isCurrent = true;
    load().then(
      (data) => {
        if (isCurrent) setState({ data, error: null });
      },
      (error: unknown) => {
        const failure = handleFailure(error);
        if (failure && isCurrent) setState({ data: null, error: failure });
      },
    );
    return () => {
      isCurrent = false;
      setState(EMPTY);
    };
  }, [load]);

  const setData = (data: T) => setState({ data, error: null });

  /** Reads again after a change, showing the old data in the meantime. */
  const reload = useCallback(async () => {
    try {
      const data = await load();
      setState({ data, error: null });
    } catch (error) {
      setState({ data: null, error: handleFailure(error) });
    }
  }, [load]);

  return { ...state, setData, reload };
}
