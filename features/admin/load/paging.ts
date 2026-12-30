/** Rows of a long list on one page. */
export const PAGE_ROWS = 50

export interface Paged<Row> {
  rows: Row[]
  /** how many fit the search and the filter, and how many there are */
  total: number
  all: number
  page: number
  pages: number
}

/** A page that exists: an old link to page 9 of a list that has three shows the third. */
export function pageOf(asked: number, total: number, size = PAGE_ROWS): { page: number; pages: number; skip: number } {
  const pages = Math.max(1, Math.ceil(total / size))
  const page = Math.min(Math.max(1, asked), pages)
  return { page, pages, skip: (page - 1) * size }
}
