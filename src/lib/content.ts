import type {
  Article,
  ConsultationMethod,
  ContactInfo,
  Faq,
  Service,
} from "./types";

/*
 * Single access point for public site content. The values below are local
 * defaults; once the Django API exists only the bodies of these functions
 * change. Pages must never import the content any other way.
 */

export async function getConsultationMethods(): Promise<ConsultationMethod[]> {
  return [
    {
      id: "online",
      title: "مشاوره آنلاین",
      description:
        "گفت‌وگوی متنی با مشاور در حساب کاربری شما، با امکان ارسال مدارک و دسترسی به سابقه پیام‌ها.",
      steps: ["ثبت درخواست", "بررسی و اعلام هزینه", "پرداخت", "شروع گفت‌وگو"],
      isEnabled: true,
    },
    {
      id: "phone",
      title: "مشاوره تلفنی",
      description:
        "روز و ساعت مناسب را از تقویم انتخاب می‌کنید و مشاور در همان زمان با شما تماس می‌گیرد.",
      steps: [
        "ثبت درخواست",
        "بررسی و اعلام هزینه",
        "انتخاب زمان و پرداخت",
        "تماس مشاور",
      ],
      isEnabled: true,
    },
    {
      id: "in_person",
      title: "مشاوره حضوری",
      description:
        "جلسه رودررو برای پرونده‌هایی که بررسی مدارک آن‌ها به گفت‌وگوی حضوری نیاز دارد.",
      steps: [
        "ثبت درخواست",
        "بررسی و اعلام هزینه",
        "انتخاب زمان و پرداخت",
        "جلسه حضوری",
      ],
      isEnabled: true,
    },
  ];
}

export async function getServices(): Promise<Service[]> {
  return [
    {
      id: "employer-premiums",
      title: "حق بیمه کارفرمایان و کارگاه‌ها",
      description:
        "پرسش‌های مربوط به لیست بیمه، نحوه محاسبه حق بیمه و تعهدات کارفرما.",
    },
    {
      id: "contracts",
      title: "بیمه قراردادها و مفاصاحساب",
      description:
        "بررسی وضعیت بیمه‌ای پیمان‌ها و مدارک لازم برای درخواست مفاصاحساب.",
    },
    {
      id: "debts",
      title: "بدهی و اعتراض به مطالبات",
      description:
        "بررسی اعلامیه‌های بدهی و راهنمایی درباره مسیر رسمی اعتراض.",
    },
    {
      id: "records",
      title: "سوابق بیمه‌ای",
      description:
        "راهنمایی برای پیگیری سابقه ثبت‌نشده، ناقص یا دارای مغایرت.",
    },
    {
      id: "retirement",
      title: "بازنشستگی و مستمری",
      description:
        "بررسی شرایط پرونده و مدارک لازم پیش از ثبت درخواست بازنشستگی یا مستمری.",
    },
    {
      id: "self-insured",
      title: "بیمه اختیاری و مشاغل آزاد",
      description:
        "آشنایی با انواع بیمه‌پردازی فردی و انتخاب گزینه مناسب شرایط شما.",
    },
  ];
}

export async function getFaqs(): Promise<Faq[]> {
  return [
    {
      id: "start",
      question: "برای دریافت مشاوره از کجا شروع کنم؟",
      answer:
        "روش مشاوره را انتخاب می‌کنید و موضوع و شرح کوتاهی از مسئله را می‌نویسید. مشاور درخواست را بررسی می‌کند و نتیجه را به شما اطلاع می‌دهد.",
    },
    {
      id: "price",
      question: "هزینه مشاوره چگونه تعیین می‌شود؟",
      answer:
        "مشاور پس از بررسی و پذیرش درخواست، هزینه را متناسب با موضوع اعلام می‌کند. پیش از اعلام هزینه پرداختی انجام نمی‌شود.",
    },
    {
      id: "rejection",
      question: "آیا ممکن است درخواست من پذیرفته نشود؟",
      answer:
        "بله. اگر موضوع در حوزه تخصص مشاور نباشد یا امکان ارائه مشاوره وجود نداشته باشد، درخواست همراه با توضیح رد می‌شود.",
    },
    {
      id: "method",
      question: "کدام روش مشاوره برای من مناسب‌تر است؟",
      answer:
        "اگر مدارک زیادی دارید یا می‌خواهید پاسخ مکتوب داشته باشید، مشاوره آنلاین مناسب‌تر است. برای گفت‌وگوی مستقیم، مشاوره تلفنی و برای بررسی حضوری مدارک، مشاوره حضوری را انتخاب کنید.",
    },
    {
      id: "affiliation",
      question: "آیا این وب‌سایت به سازمان تأمین اجتماعی وابسته است؟",
      answer:
        "خیر. خدمات این وب‌سایت مشاوره خصوصی است و جایگزین تصمیم یا پاسخ رسمی سازمان تأمین اجتماعی نیست.",
    },
  ];
}

/** Empty until articles with a verified legal source are published. */
export async function getArticles(): Promise<Article[]> {
  return [];
}

/** Null fields have not been provided by the business yet. */
export async function getContactInfo(): Promise<ContactInfo> {
  return { phone: null, email: null, address: null, hours: null };
}
