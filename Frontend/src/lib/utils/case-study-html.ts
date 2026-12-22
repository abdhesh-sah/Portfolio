import DOMPurify from "dompurify";

const ALLOWED_TAGS = ["br", "p", "b", "strong", "i", "em", "ul", "ol", "li", "code", "pre", "h2", "h3", "a"];

/** Turns saved case-study text into HTML that is safe to insert into the page. */
export function renderCaseStudyHtml(content: string): string {
    return DOMPurify.sanitize(content.replace(/\n/g, "<br/>"), {
        ALLOWED_TAGS,
        ALLOWED_ATTR: ["href"],
    });
}
