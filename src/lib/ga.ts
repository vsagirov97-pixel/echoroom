/**
 * Google Analytics 4 measurement ID ("G-…"). Built into the pages: set it BEFORE the build.
 * Empty = the site has no analytics at all: no script, no cookie banner, no analytics cookies.
 */
const id = process.env.NEXT_PUBLIC_GA_ID?.trim() ?? "";
export const GA_ID = /^G-[A-Z0-9]{4,20}$/.test(id) ? id : "";
