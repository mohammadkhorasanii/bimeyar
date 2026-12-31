/** Announces a saved change of the site content. */
export function SavedMessage({ isSaved }: { isSaved: boolean }) {
  return (
    <p role="status" className="font-medium text-navy-900 empty:hidden">
      {isSaved &&
        "ذخیره شد. تغییر معمولاً تا یکی دو دقیقه بعد در سایت دیده می‌شود."}
    </p>
  );
}
