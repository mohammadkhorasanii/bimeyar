import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";

type LiveContentProps<T> = {
  load: () => Promise<T>;
  children: (data: T) => ReactNode;
};

/**
 * Content that is read when a visitor opens the page, so that building the
 * site does not need the backend and a failure only affects this part.
 */
export function LiveContent<T>(props: LiveContentProps<T>) {
  return (
    <Suspense fallback={<p role="status">در حال بارگذاری…</p>}>
      <Loaded {...props} />
    </Suspense>
  );
}

async function Loaded<T>({ load, children }: LiveContentProps<T>) {
  await connection();
  let data: T;
  try {
    data = await load();
  } catch (error) {
    console.error("Could not load site content", error);
    return (
      <p role="alert">
        این بخش فعلاً در دسترس نیست. کمی بعد صفحه را تازه کنید.
      </p>
    );
  }
  return children(data);
}
