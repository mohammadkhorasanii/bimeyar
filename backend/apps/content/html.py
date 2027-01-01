"""Clean the HTML of articles, which the site renders as is."""

import nh3

_TAGS = {
    *("h2", "h3", "h4", "p", "br", "hr", "blockquote"),
    *("strong", "b", "em", "i", "u", "sub", "sup", "a"),
    *("ul", "ol", "li"),
    *("table", "caption", "thead", "tbody", "tr", "th", "td"),
}
_ATTRIBUTES = {"a": {"href"}, "th": {"colspan", "rowspan"}, "td": {"colspan", "rowspan"}}


def sanitize(html):
    return nh3.clean(
        html,
        tags=_TAGS,
        attributes=_ATTRIBUTES,
        url_schemes={"http", "https", "mailto", "tel"},
    ).strip()


def has_text(html):
    return bool(nh3.clean(html, tags=set()).replace("&nbsp;", " ").strip())
