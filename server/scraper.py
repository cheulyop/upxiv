import arxiv
import pandas as pd
from typing import List, Dict
import datetime

class ArxivScraper:
    def __init__(self):
        self.client = arxiv.Client()

    def fetch_papers(self, query: str, max_results: int = 100) -> List[Dict]:
        """
        Fetch papers from ArXiv based on a query.
        """
        search = arxiv.Search(
            query=query,
            max_results=max_results,
            sort_by=arxiv.SortCriterion.SubmittedDate,
            sort_order=arxiv.SortOrder.Descending
        )

        papers = []
        for result in self.client.results(search):
            papers.append({
                "id": result.get_short_id(),
                "title": result.title,
                "abstract": result.summary,
                "authors": [a.name for a in result.authors],
                "published_at": result.published,
                "updated_at": result.updated,
                "pdf_url": result.pdf_url,
                "category": result.primary_category,
                "categories": result.categories
            })
        
        return papers

if __name__ == "__main__":
    scraper = ArxivScraper()
    # Test fetch
    print("Fetching papers for cs.AI...")
    papers = scraper.fetch_papers("cat:cs.AI", max_results=5)
    for p in papers:
        print(f"[{p['id']}] {p['title']}")
