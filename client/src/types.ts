export interface Paper {
    id: string;
    title: string;
    abstract: string;
    authors: string[];
    published_at: string;
    updated_at: string;
    pdf_url: string;
    category: string;
    categories: string[];
    is_ingested?: boolean;
    full_text?: string;
}
