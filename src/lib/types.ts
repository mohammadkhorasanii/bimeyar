export type ConsultationMethodId = "online" | "phone" | "in_person";

export type ConsultationMethod = {
  id: ConsultationMethodId;
  title: string;
  description: string;
  steps: string[];
  /** Controlled by the administrator, independently for each method. */
  isEnabled: boolean;
};

export type Service = {
  id: string;
  title: string;
  description: string;
};

export type Faq = {
  id: string;
  question: string;
  answer: string;
};

export type Article = {
  slug: string;
  title: string;
  summary: string;
  /** ISO 8601 date. */
  updatedAt: string;
  /** Law, circular or regulation the article relies on. */
  legalSource: { title: string; url?: string } | null;
};

export type ContactInfo = {
  phone: string | null;
  email: string | null;
  address: string | null;
  hours: string | null;
};
