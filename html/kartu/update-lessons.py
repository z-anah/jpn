#!/usr/bin/env python3
import csv
import re
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parent
DATA = ROOT / "data"
LESSONS = DATA / "lessons.csv"
FIELDS = ["id", "code", "title", "csvFile"]


def read_lessons():
    if not LESSONS.exists():
        return []
    with LESSONS.open(encoding="utf-8-sig", newline="") as file:
        reader = csv.DictReader(file)
        if reader.fieldnames != FIELDS:
            raise ValueError(f"{LESSONS}: header harus {','.join(FIELDS)}")
        lessons = list(reader)
    if any(None in lesson or any(not lesson[field] for field in FIELDS) for lesson in lessons):
        raise ValueError(f"{LESSONS}: ada baris yang tidak lengkap atau memiliki kolom berlebih")
    if len({lesson["id"] for lesson in lessons}) != len(lessons):
        raise ValueError(f"{LESSONS}: ada ID lesson yang duplikat")
    if len({lesson["csvFile"] for lesson in lessons}) != len(lessons):
        raise ValueError(f"{LESSONS}: ada path CSV yang duplikat")
    return lessons


def preview_for(path):
    with path.open(encoding="utf-8-sig", newline="") as file:
        reader = csv.DictReader(file)
        if not reader.fieldnames or "Jepang" not in reader.fieldnames:
            raise ValueError(f"{path}: kolom Jepang tidak ditemukan")
        for row in reader:
            if (row.get("Jepang") or "").strip():
                return row["Jepang"].strip()
    raise ValueError(f"{path}: tidak ada nilai Jepang untuk preview")


def main():
    existing = read_lessons()
    paths = sorted(path for path in DATA.rglob("*.csv") if path != LESSONS)
    available = {path.relative_to(ROOT).as_posix() for path in paths}
    lessons = [lesson for lesson in existing if lesson["csvFile"] in available]
    known_paths = {lesson["csvFile"] for lesson in lessons}
    known_ids = {lesson["id"] for lesson in lessons}
    codes = [
        int(match.group(1))
        for lesson in existing
        if (match := re.fullmatch(r"MOD-(\d+)", lesson["code"]))
    ]
    next_code = max(codes, default=0) + 1

    for path in paths:
        csv_file = path.relative_to(ROOT).as_posix()
        if csv_file in known_paths:
            continue
        # ID dari path relatif ke data/ agar file dengan nama sama di subfolder berbeda tidak bentrok
        lesson_id = "-".join(path.relative_to(DATA).with_suffix("").parts)
        if lesson_id in known_ids:
            raise ValueError(f"{path}: ID {lesson_id!r} sudah digunakan")
        lessons.append({
            "id": lesson_id,
            "code": f"MOD-{next_code:02d}",
            "title": path.stem.replace("-", " ").replace("_", " ").title(),
            "csvFile": csv_file,
        })
        known_ids.add(path.stem)
        next_code += 1

    with LESSONS.open("w", encoding="utf-8", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=FIELDS, lineterminator="\n")
        writer.writeheader()
        writer.writerows(lessons)
    print(f"Daftar lesson diperbarui: {len(lessons)} lesson.")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, csv.Error) as error:
        print(f"Gagal memperbarui lessons.csv: {error}", file=sys.stderr)
        sys.exit(1)
