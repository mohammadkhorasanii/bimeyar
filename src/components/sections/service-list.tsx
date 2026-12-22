import { getServices } from "@/lib/content";

export async function ServiceList() {
  const services = await getServices();

  return (
    <ul className="grid gap-x-12 sm:grid-cols-2">
      {services.map((service) => (
        <li key={service.id} className="border-t border-line py-6">
          <h3 className="text-lg font-bold text-navy-950">{service.title}</h3>
          <p className="mt-1 text-muted">{service.description}</p>
        </li>
      ))}
    </ul>
  );
}
