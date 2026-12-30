"use client";

import { useEffect, useState } from "react";
import { setSession } from "../session";
import { ApiError } from "./client";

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
        if (!(error instanceof ApiError)) throw error;
        // The page then sends the visitor to the login form.
        if (error.code === "not_authenticated") {
          setSession({ status: "anonymous" });
        } else if (isCurrent) {
          setState({ data: null, error });
        }
      },
    );
    return () => {
      isCurrent = false;
      setState(EMPTY);
    };
  }, [load]);

  const setData = (data: T) => setState({ data, error: null });
  return { ...state, setData };
}
