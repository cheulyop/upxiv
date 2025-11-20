export interface Paper {
  id: string;
  title: string;
  abstract: string | null;
  authors: string[] | null;
  published_at: string | null;
  updated_at: string | null;
  pdf_url: string | null;
  category: string | null;
}
