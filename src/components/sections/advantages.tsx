const advantages = [
  {
    title: "شناخت دقیق‌تر مسئله",
    description:
      "پیش از هر اقدام، روشن می‌شود که پرونده شما دقیقاً به چه موضوعی مربوط است.",
  },
  {
    title: "آمادگی پیش از مراجعه",
    description:
      "می‌دانید چه مدارکی لازم است و باید به کدام بخش مراجعه کنید.",
  },
  {
    title: "توجه به مهلت‌ها",
    description:
      "بعضی پیگیری‌ها مهلت مشخصی دارند. مشاوره به‌موقع کمک می‌کند آن‌ها را از دست ندهید.",
  },
];

export function Advantages() {
  return (
    <ul className="grid gap-8 md:grid-cols-3">
      {advantages.map((item) => (
        <li key={item.title} className="border-r-2 border-navy-600 pr-5">
          <h3 className="text-lg font-bold text-navy-950">{item.title}</h3>
          <p className="mt-1 text-muted">{item.description}</p>
        </li>
      ))}
    </ul>
  );
}
