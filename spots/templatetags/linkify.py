import re

from django import template
from django.utils.html import conditional_escape, format_html
from django.utils.safestring import mark_safe

register = template.Library()

URL_PATTERN = re.compile(r"https?://[^\s<>]+", re.IGNORECASE)
TRAILING_PUNCTUATION = ".,;:!?，。；：！？、）】》」』”’"


@register.filter
def external_urlize(value):
    text = str(value)
    parts = []
    last = 0
    for match in URL_PATTERN.finditer(text):
        url = match.group().rstrip(TRAILING_PUNCTUATION)
        if not url:
            continue
        punctuation = match.group()[len(url):]
        parts.append(conditional_escape(text[last:match.start()]))
        parts.append(
            format_html(
                '<a href="{}" target="_blank" rel="noopener noreferrer">{}</a>',
                url,
                url,
            )
        )
        parts.append(conditional_escape(punctuation))
        last = match.end()
    parts.append(conditional_escape(text[last:]))
    return mark_safe("".join(str(part) for part in parts))
