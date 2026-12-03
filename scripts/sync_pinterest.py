#!/usr/bin/env python3
"""Sync public Pinterest RSS pins into index.html (spatial pinboard) and sitemap.xml."""

from __future__ import annotations

import email.utils
import html
import json
import re
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

FEED_URL = "https://in.pinterest.com/eleshvaishnavv/feed.rss"
ROOT = Path(__file__).resolve().parent.parent
INDEX_PATH = ROOT / "index.html"
SITEMAP_PATH = ROOT / "sitemap.xml"

PINS_START = "<!-- PINTEREST_PINS_START -->"
PINS_END = "<!-- PINTEREST_PINS_END -->"
PRELOADER_START = "<!-- PINTEREST_PRELOADER_START -->"
PRELOADER_END = "<!-- PINTEREST_PRELOADER_END -->"
SCHEMA_START = "<!-- PINTEREST_SCHEMA_START -->"
SCHEMA_END = "<!-- PINTEREST_SCHEMA_END -->"
SITEMAP_START = "<!-- PINTEREST_SITEMAP_START -->"
SITEMAP_END = "<!-- PINTEREST_SITEMAP_END -->"

IMG_SRC_RE = re.compile(r'<img[^>]+src="([^"]+)"', re.IGNORECASE)
WHITESPACE_RE = re.compile(r"\s+")

# Curated spatial coordinates around the Right Quadrant (*pinterest | @eleshvaishnavv)
# and Bottom Quadrant (*mood & cores) on the 3072x3072 board.
PIN_SLOTS = [
    {"left": 2030, "top": 1240, "rot": -5, "w": 215, "aspect": "4 / 5"},
    {"left": 2285, "top": 1190, "rot": 4, "w": 230, "aspect": "4 / 5"},
    {"left": 2555, "top": 1265, "rot": -4, "w": 210, "aspect": "3 / 4"},
    {"left": 2060, "top": 1575, "rot": 3, "w": 225, "aspect": "4 / 5"},
    {"left": 2330, "top": 1550, "rot": -6, "w": 220, "aspect": "1 / 1"},
    {"left": 2590, "top": 1605, "rot": 5, "w": 215, "aspect": "4 / 5"},
    {"left": 1220, "top": 2350, "rot": -4, "w": 170, "aspect": "1 / 1"},
    {"left": 1435, "top": 2335, "rot": 5, "w": 170, "aspect": "1 / 1"},
    {"left": 1650, "top": 2360, "rot": -3, "w": 170, "aspect": "1 / 1"},
    {"left": 1865, "top": 2340, "rot": 4, "w": 170, "aspect": "1 / 1"},
]


def fetch_feed(url: str = FEED_URL) -> str:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (compatible; PinboardSync/1.0; +https://eleshvaishnav.github.io/Eleshvaishnav/)"
        },
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        return resp.read().decode("utf-8", errors="replace")


def format_date(pub_date: str) -> str:
    if not pub_date:
        return ""
    try:
        dt = email.utils.parsedate_to_datetime(pub_date)
        return dt.astimezone(timezone.utc).strftime("%Y-%m-%d")
    except (TypeError, ValueError):
        return ""


def parse_pins(xml_text: str) -> list[dict[str, str]]:
    root = ET.fromstring(xml_text)
    channel = root.find("channel")
    if channel is None:
        return []

    seen_images: set[str] = set()
    pins: list[dict[str, str]] = []

    for item in channel.findall("item"):
        raw_title = WHITESPACE_RE.sub(" ", (item.findtext("title") or "")).strip()
        link = (item.findtext("link") or "").strip()
        description = item.findtext("description") or ""
        pub_date = format_date((item.findtext("pubDate") or "").strip())

        img_match = IMG_SRC_RE.search(description)
        if not img_match or not link:
            continue

        image = img_match.group(1).replace("/236x/", "/736x/")
        if image in seen_images:
            continue
        seen_images.add(image)

        title = raw_title if raw_title else "Pinterest Pin by Elesh Vaishnav (eleshvaishnavv)"
        alt = title[:160]

        pins.append(
            {
                "title": title,
                "alt": alt,
                "link": link,
                "image": image,
                "pubDate": pub_date,
            }
        )

    return pins


def render_pins_html(pins: list[dict[str, str]]) -> str:
    cards: list[str] = []
    for idx, pin in enumerate(pins):
        slot = PIN_SLOTS[idx % len(PIN_SLOTS)]
        row_offset = (idx // len(PIN_SLOTS)) * 310
        left = slot["left"]
        top = slot["top"] + row_offset
        rot = slot["rot"]
        width = slot["w"]

        esc_link = html.escape(pin["link"], quote=True)
        esc_image = html.escape(pin["image"], quote=True)
        esc_alt = html.escape(pin["alt"], quote=True)
        esc_title = html.escape(pin["title"])
        esc_date = html.escape(pin["pubDate"], quote=True)

        cards.append(
            f'      <figure class="board-card pin-card draggable-card" data-border="true"\n'
            f'              data-pin-url="{esc_link}" data-pin-title="{html.escape(pin["title"], quote=True)}"\n'
            f'              data-pin-image="{esc_image}" data-pin-date="{esc_date}"\n'
            f'              style="left: {left}px; top: {top}px; width: {width}px; --rot: {rot}deg;">\n'
            f'        <span class="pushpin-dot" aria-hidden="true"></span>\n'
            f'        <a href="{esc_link}" target="_blank" rel="noopener noreferrer" class="pin-img-link" style="aspect-ratio: {slot["aspect"]};">\n'
            f'          <img src="{esc_image}" alt="{esc_alt}" loading="lazy" decoding="async" draggable="false" />\n'
            f'        </a>\n'
            f'        <figcaption class="pin-caption">\n'
            f'          <span class="pin-caption-text">{esc_title}</span>\n'
            f'          <span class="pin-open-hint">inspect ↗</span>\n'
            f'        </figcaption>\n'
            f'      </figure>'
        )
    return "\n".join(cards)


def render_preloader_html(pins: list[dict[str, str]]) -> str:
    positions = [
        ("14%", "20%", -12),
        ("74%", "18%", 9),
        ("10%", "66%", 7),
        ("78%", "62%", -9),
        ("46%", "12%", 5),
    ]
    items: list[str] = []
    for idx, pos in enumerate(positions):
        if not pins:
            break
        pin = pins[idx % len(pins)]
        left, top, rot = pos
        esc_image = html.escape(pin["image"], quote=True)
        esc_alt = html.escape(pin["alt"], quote=True)
        items.append(
            f'      <div class="preloader-card" style="left: {left}; top: {top}; --rot: {rot}deg; --delay: {idx * 0.05:.2f}s;">\n'
            f'        <img src="{esc_image}" alt="{esc_alt}" />\n'
            f'      </div>'
        )
    return "\n".join(items)


def render_schema_html(pins: list[dict[str, str]]) -> str:
    schema = {
        "@context": "https://schema.org",
        "@type": "ItemList",
        "name": "Elesh Vaishnav (eleshvaishnavv) Pinterest Pins",
        "url": "https://eleshvaishnav.github.io/Eleshvaishnav/",
        "numberOfItems": len(pins),
        "itemListElement": [
            {
                "@type": "ListItem",
                "position": idx,
                "item": {
                    "@type": "ImageObject",
                    "name": pin["title"],
                    "contentUrl": pin["image"],
                    "url": pin["link"],
                    "creator": {
                        "@type": "Person",
                        "name": "Elesh Vaishnav",
                        "alternateName": "eleshvaishnavv",
                    },
                },
            }
            for idx, pin in enumerate(pins, start=1)
        ],
    }
    return f'<script type="application/ld+json">\n{json.dumps(schema, indent=2, ensure_ascii=False)}\n</script>'


def render_sitemap_images(pins: list[dict[str, str]]) -> str:
    entries: list[str] = []
    for pin in pins:
        esc_image = html.escape(pin["image"], quote=True)
        esc_title = html.escape(pin["title"])
        entries.append(
            f"    <image:image>\n"
            f"      <image:loc>{esc_image}</image:loc>\n"
            f"      <image:title>{esc_title}</image:title>\n"
            f"    </image:image>"
        )
    return "\n".join(entries)


def replace_between(content: str, start_marker: str, end_marker: str, replacement: str) -> str:
    pattern = re.compile(
        rf"({re.escape(start_marker)})[\s\S]*?({re.escape(end_marker)})",
        re.MULTILINE,
    )
    if not pattern.search(content):
        raise ValueError(f"Markers {start_marker} / {end_marker} not found")
    return pattern.sub(rf"\1\n{replacement}\n    \2", content, count=1)


def main() -> None:
    xml_text = fetch_feed()
    pins = parse_pins(xml_text)
    if not pins:
        raise RuntimeError("No pins parsed from Pinterest RSS feed")

    index_html = INDEX_PATH.read_text(encoding="utf-8")
    index_html = replace_between(index_html, PINS_START, PINS_END, render_pins_html(pins))
    index_html = replace_between(index_html, PRELOADER_START, PRELOADER_END, render_preloader_html(pins))
    index_html = replace_between(index_html, SCHEMA_START, SCHEMA_END, render_schema_html(pins))
    INDEX_PATH.write_text(index_html, encoding="utf-8")

    sitemap_xml = SITEMAP_PATH.read_text(encoding="utf-8")
    sitemap_xml = replace_between(sitemap_xml, SITEMAP_START, SITEMAP_END, render_sitemap_images(pins))
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    sitemap_xml = re.sub(
        r"(<loc>https://eleshvaishnav\.github\.io/Eleshvaishnav/</loc>\s*<lastmod>)[^<]+(</lastmod>)",
        rf"\g<1>{today}\g<2>",
        sitemap_xml,
        count=1,
    )
    SITEMAP_PATH.write_text(sitemap_xml, encoding="utf-8")
    print(f"Synced {len(pins)} Pinterest pins into spatial pinboard and sitemap.xml")


if __name__ == "__main__":
    main()
