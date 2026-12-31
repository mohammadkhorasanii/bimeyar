/** Look of the HTML of an article, on its page and in the editor. */
export const articleBodyClassName = [
  "break-words",
  "[&>*+*]:mt-4 [&_p:empty]:hidden",
  "[&_h2]:text-2xl [&_h2]:font-bold [&_h2]:text-navy-950",
  "[&_h3]:text-xl [&_h3]:font-bold [&_h3]:text-navy-950",
  "[&_h4]:font-bold [&_h4]:text-navy-950",
  "[&_a]:text-navy-700 [&_a]:underline",
  "[&_ul]:list-disc [&_ul]:pr-6 [&_ol]:list-[persian] [&_ol]:pr-6",
  "[&_blockquote]:border-r-4 [&_blockquote]:border-navy-200 [&_blockquote]:pr-4",
  "[&_table]:block [&_table]:overflow-x-auto",
  "[&_td]:border [&_td]:border-line [&_td]:p-2",
  "[&_th]:border [&_th]:border-line [&_th]:bg-navy-50 [&_th]:p-2",
].join(" ");
