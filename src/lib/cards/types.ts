export type ExtraLink = { label: string; url: string };

export type Card = {
  id: string;
  slug: string;
  full_name: string;
  job_title: string | null;
  company: string | null;
  bio: string | null;
  address: string | null;
  email: string | null;
  work_email: string | null;
  phone: string | null;
  work_phone: string | null;
  website: string | null;
  linkedin: string | null;
  photo_url: string | null;
  accent: string;
  banner: string | null;
  banner_url: string | null;
  links: ExtraLink[];
  published: boolean;
  created_at: string;
  updated_at: string;
};

export type CardInput = Omit<Card, "id" | "created_at" | "updated_at">;
