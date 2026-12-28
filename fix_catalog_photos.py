"""Докачка заглушек каталога «Авто Дизель» из Google-таблицы.

Читает строки 2..150, столбец AS, берёт первую рабочую ссылку elmiles.com
для позиций с заглушкой и сохраняет фото в img/catalog/<id>.webp.
"""

from __future__ import annotations

import csv
import io
import json
import time
from pathlib import Path
from urllib.parse import urldefrag

import requests
from PIL import Image

SHEET_ID = "1xqvbgqvHMkWOgaFnMZhokm4U8dKun53iFDTFYxmqPl0"
EXPORT_URL = f"https://docs.google.com/spreadsheets/d/{SHEET_ID}/export?format=csv&gid=0"
USER_AGENT = "Mozilla/5.0"
DELAY_SECONDS = 0.7
PLACEHOLDER = "img/catalog/placeholder.svg"

SITE_DIR = Path(__file__).resolve().parent
DATA_FILE = SITE_DIR / "data" / "catalog.json"
IMG_DIR = SITE_DIR / "img" / "catalog"

session = requests.Session()
session.headers["User-Agent"] = USER_AGENT
last_request = 0.0


def get(url: str) -> requests.Response:
    """GET с паузой не меньше 0.7 секунды между запросами."""
    global last_request
    pause = DELAY_SECONDS - (time.monotonic() - last_request)
    if last_request and pause > 0:
        time.sleep(pause)
    last_request = time.monotonic()
    return session.get(url, timeout=60)


def photo_links(cell: str) -> list[str]:
    links = []
    for token in cell.split():
        url = urldefrag(token.strip())[0]
        if url.startswith("https://elmiles.com/"):
            links.append(url)
    return links


def is_placeholder(item: dict) -> bool:
    image = str(item.get("image") or "")
    path = SITE_DIR / image
    return (
        image == PLACEHOLDER
        or path.suffix.lower() == ".svg"
        or not path.is_file()
        or path.stat().st_size == 0
    )


def download(links: list[str], target: Path) -> str | None:
    for link in links:
        try:
            response = get(link)
        except requests.RequestException as error:
            print(f"  {link[:90]}: {error}")
            continue
        if response.status_code != 200 or not response.headers.get(
            "Content-Type", ""
        ).startswith("image/"):
            print(f"  {link[:90]}: HTTP {response.status_code}")
            continue
        try:
            image = Image.open(io.BytesIO(response.content))
            image = image.convert("RGB") if image.mode not in ("RGB", "L") else image
            image.thumbnail((900, 900), Image.Resampling.LANCZOS)
            target.parent.mkdir(parents=True, exist_ok=True)
            image.save(target, "WEBP", quality=82, method=4)
            return link
        except Exception as error:  # noqa: BLE001 - проверяем следующую ссылку
            print(f"  {link[:90]}: {type(error).__name__}: {error}")
    return None


def main() -> None:
    response = session.get(EXPORT_URL, timeout=60)
    response.raise_for_status()
    rows = list(csv.reader(io.StringIO(response.content.decode("utf-8-sig"))))
    if len(rows) < 151 or len(rows[0]) <= 44:
        raise SystemExit(f"Таблица неожиданного размера: {len(rows)} строк")

    sheet = {
        row[0]: photo_links(row[44] if len(row) > 44 else "")
        for row in rows[1:150]
        if row
    }
    items = json.loads(DATA_FILE.read_text(encoding="utf-8"))
    targets = [item for item in items if is_placeholder(item)]
    print(f"Заглушек: {len(targets)}")

    changed = 0
    for item in targets:
        links = sheet.get(item["id"], [])
        if not links:
            print(f"{item['id']}: нет ссылок в столбце AS")
            continue
        target = IMG_DIR / f"{item['id']}.webp"
        link = download(links, target)
        if not link:
            print(f"{item['id']}: рабочая ссылка не найдена")
            continue
        item["image"] = f"img/catalog/{target.name}"
        item["sourceUrl"] = link
        item["gallery"] = [url for url in item.get("gallery", []) if url != link]
        changed += 1
        print(f"{item['id']}: {link[:90]}")

    if changed:
        DATA_FILE.write_text(json.dumps(items, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Готово: {changed} из {len(targets)}")


if __name__ == "__main__":
    main()
