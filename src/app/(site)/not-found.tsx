import { NotFoundMessage } from "@/components/layout/not-found-message";

/** For pages that call `notFound()`; the layout adds the header and footer. */
export default function NotFound() {
  return <NotFoundMessage />;
}
