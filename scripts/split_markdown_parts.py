#!/usr/bin/env python3
from __future__ import annotations

import argparse
import re
import unicodedata
from dataclasses import dataclass
from pathlib import Path


DEFAULT_MAX_BYTES = 1_000_000


def slugify(text: str, max_length: int = 48) -> str:
    normalized = unicodedata.normalize("NFKD", text)
    ascii_text = "".join(ch for ch in normalized if not unicodedata.combining(ch))
    ascii_text = ascii_text.lower()
    ascii_text = re.sub(r"[^a-z0-9]+", "-", ascii_text)
    ascii_text = re.sub(r"-{2,}", "-", ascii_text).strip("-")
    return (ascii_text[:max_length].rstrip("-") or "parte")


def bytes_len(text: str) -> int:
    return len(text.encode("utf-8"))


def write_utf8_lf(path: Path, text: str) -> None:
    with path.open("w", encoding="utf-8", newline="\n") as handle:
        handle.write(text)


def join_segments(segments: list[str]) -> str:
    return "\n\n".join(segment.rstrip() for segment in segments if segment.rstrip()).rstrip() + "\n"


def segments_size(segment_bytes: list[int]) -> int:
    if not segment_bytes:
        return 0
    return sum(segment_bytes) + (2 * (len(segment_bytes) - 1)) + 1


def split_oversized_string(text: str, max_bytes: int) -> list[str]:
    chunks: list[str] = []
    current_chars: list[str] = []
    current_size = 0
    for char in text:
        char_size = bytes_len(char)
        if current_chars and current_size + char_size > max_bytes:
            chunks.append("".join(current_chars))
            current_chars = [char]
            current_size = char_size
        else:
            current_chars.append(char)
            current_size += char_size
    if current_chars:
        chunks.append("".join(current_chars))
    return chunks


def split_text_lines(text: str, max_bytes: int) -> list[str]:
    chunks: list[str] = []
    current_lines: list[str] = []
    current_size = 0
    for line in text.splitlines(keepends=True):
        line_size = bytes_len(line)
        if line_size > max_bytes:
            if current_lines:
                chunks.append("".join(current_lines))
                current_lines = []
                current_size = 0
            chunks.extend(split_oversized_string(line, max_bytes))
            continue
        if current_lines and current_size + line_size > max_bytes:
            chunks.append("".join(current_lines))
            current_lines = [line]
            current_size = line_size
        else:
            current_lines.append(line)
            current_size += line_size
    if current_lines:
        chunks.append("".join(current_lines))
    return chunks


@dataclass
class H2Block:
    title: str
    text: str


@dataclass
class H1Section:
    title: str
    heading_line: str
    preamble: str
    blocks: list[H2Block]


@dataclass
class PartUnit:
    label: str
    text: str


def parse_h1_sections(text: str) -> list[H1Section]:
    matches = list(re.finditer(r"^# (.+)$", text, flags=re.M))
    sections: list[H1Section] = []
    for index, match in enumerate(matches):
        start = match.start()
        end = matches[index + 1].start() if index + 1 < len(matches) else len(text)
        raw_section = text[start:end]
        lines = raw_section.splitlines(keepends=True)
        heading_line = lines[0]
        body = "".join(lines[1:])

        h2_matches = list(re.finditer(r"^## (.+)$", body, flags=re.M))
        blocks: list[H2Block] = []
        if h2_matches:
            preamble = body[: h2_matches[0].start()]
            for block_index, h2_match in enumerate(h2_matches):
                block_start = h2_match.start()
                block_end = h2_matches[block_index + 1].start() if block_index + 1 < len(h2_matches) else len(body)
                block_text = body[block_start:block_end]
                blocks.append(H2Block(title=h2_match.group(1).strip(), text=block_text))
        else:
            preamble = body

        sections.append(
            H1Section(
                title=match.group(1).strip(),
                heading_line=heading_line,
                preamble=preamble,
                blocks=blocks,
            )
        )
    return sections


def split_text_paragraphs(text: str, max_bytes: int) -> list[str]:
    paragraphs = re.split(r"(\n\n+)", text)
    chunks: list[str] = []
    current_parts: list[str] = []
    current_size = 0
    for part in paragraphs:
        part_size = bytes_len(part)
        if current_parts and current_size + part_size > max_bytes:
            chunks.append("".join(current_parts))
            current_parts = []
            current_size = 0
        if part_size > max_bytes:
            chunks.extend(split_text_lines(part, max_bytes))
            continue
        current_parts.append(part)
        current_size += part_size
    if current_parts:
        chunks.append("".join(current_parts))
    return [chunk for chunk in chunks if chunk.strip()]


def split_h2_block(block: H2Block, max_body_bytes: int) -> list[str]:
    if bytes_len(block.text) <= max_body_bytes:
        return [block.text]

    heading = f"## {block.title}\n\n"
    body = block.text[len(heading) :] if block.text.startswith(heading) else block.text
    body_chunks = split_text_paragraphs(body, max(1, max_body_bytes - bytes_len(heading)))
    return [heading + chunk.rstrip() + "\n" for chunk in body_chunks]


def build_part_text(section: H1Section, block_texts: list[str], include_preamble: bool) -> str:
    heading = section.heading_line.rstrip("\r\n")
    segments = [heading]
    if include_preamble and section.preamble.strip():
        segments.append(section.preamble.rstrip())
    segments.extend(block_text.rstrip() for block_text in block_texts if block_text.strip())
    return join_segments(segments)


def split_section(section: H1Section, max_bytes: int) -> list[PartUnit]:
    if not section.blocks:
        section_text = build_part_text(section, [], include_preamble=True)
        if bytes_len(section_text) <= max_bytes:
            return [PartUnit(label=section.title, text=section_text)]

        header_text = build_part_text(section, [], include_preamble=False)
        body_chunks = split_text_paragraphs(section.preamble, max(1, max_bytes - bytes_len(header_text)))
        return [
            PartUnit(label=f"{section.title} - parte {index}", text=header_text.rstrip() + "\n\n" + chunk.rstrip() + "\n")
            for index, chunk in enumerate(body_chunks, 1)
        ]

    base_with_preamble = build_part_text(section, [], include_preamble=True)
    preamble_bytes = bytes_len(base_with_preamble)
    base_without_preamble = build_part_text(section, [], include_preamble=False)
    base_without_preamble_bytes = bytes_len(base_without_preamble)

    split_blocks: list[list[str]] = []
    for block in section.blocks:
        allowed_first = max(1, max_bytes - preamble_bytes - 2)
        allowed_next = max(1, max_bytes - base_without_preamble_bytes - 2)
        first_parts = split_h2_block(block, allowed_first)
        if len(first_parts) == 1 and bytes_len(first_parts[0]) <= allowed_first:
            split_blocks.append(first_parts)
            continue

        expanded: list[str] = []
        for part in first_parts:
            if bytes_len(part) > allowed_next:
                expanded.extend(split_h2_block(H2Block(block.title, part), allowed_next))
            else:
                expanded.append(part)
        split_blocks.append(expanded)

    result_texts: list[str] = []
    current_blocks: list[str] = []
    current_include_preamble = True
    current_segments: list[str] = []
    current_segment_bytes: list[int] = []

    def flush() -> None:
        nonlocal current_blocks, current_include_preamble, current_segments, current_segment_bytes
        if not current_blocks:
            return
        result_texts.append(join_segments(current_segments))
        current_blocks = []
        current_include_preamble = False
        current_segments = []
        current_segment_bytes = []

    def reset_current(include_preamble: bool) -> None:
        nonlocal current_include_preamble, current_segments, current_segment_bytes
        current_include_preamble = include_preamble
        heading = section.heading_line.rstrip("\r\n")
        current_segments = [heading]
        current_segment_bytes = [bytes_len(heading)]
        if include_preamble and section.preamble.strip():
            preamble = section.preamble.rstrip()
            current_segments.append(preamble)
            current_segment_bytes.append(bytes_len(preamble))

    reset_current(include_preamble=True)

    for block, block_parts in zip(section.blocks, split_blocks):
        for part_index, block_text in enumerate(block_parts):
            normalized_block = block_text.rstrip()
            block_bytes = bytes_len(normalized_block)
            candidate_size = segments_size(current_segment_bytes + [block_bytes])
            if current_blocks and candidate_size > max_bytes:
                flush()
                reset_current(include_preamble=False)
            current_blocks.append(block_text)
            current_segments.append(normalized_block)
            current_segment_bytes.append(block_bytes)
            if part_index < len(block_parts) - 1:
                flush()
                reset_current(include_preamble=False)

    flush()
    if len(result_texts) == 1:
        return [PartUnit(label=section.title, text=result_texts[0])]
    return [PartUnit(label=f"{section.title} - parte {index}", text=text) for index, text in enumerate(result_texts, 1)]


def join_unit_texts(unit_texts: list[str]) -> str:
    return join_segments(unit_texts)


def split_markdown_file(source: Path, max_bytes: int = DEFAULT_MAX_BYTES) -> tuple[Path, list[Path]]:
    text = source.read_text(encoding="utf-8")
    sections = parse_h1_sections(text)
    if not sections:
        raise RuntimeError(f"Arquivo sem títulos H1: {source}")

    output_dir = source.with_suffix("")
    output_dir = output_dir.parent / f"{output_dir.name}_partes"
    output_dir.mkdir(parents=True, exist_ok=True)
    for existing in output_dir.glob("*.md"):
        existing.unlink()

    generated_files: list[Path] = []
    index_lines = [
        f"# Índice de Partes",
        "",
        f"Arquivo original: `{source.name}`",
        f"Tamanho máximo por parte: `{max_bytes}` bytes",
        "",
    ]

    units: list[PartUnit] = []
    for section in sections:
        units.extend(split_section(section, max_bytes))

    file_counter = 1
    current_units: list[PartUnit] = []
    current_unit_bytes: list[int] = []

    def flush_current() -> None:
        nonlocal file_counter, current_units, current_unit_bytes
        if not current_units:
            return
        first_label = current_units[0].label
        last_label = current_units[-1].label
        first_slug = slugify(first_label, 28)
        last_slug = slugify(last_label, 28)
        filename = f"{file_counter:03d}-{first_slug}"
        if first_slug != last_slug:
            filename += f"-a-{last_slug}"
        filename += ".md"
        target = output_dir / filename
        write_utf8_lf(target, join_unit_texts([unit.text for unit in current_units]))
        generated_files.append(target)
        description = first_label if first_label == last_label else f"{first_label} -> {last_label}"
        size_bytes = target.stat().st_size
        index_lines.append(f"- `{target.name}` - {description} - {size_bytes} bytes")
        file_counter += 1
        current_units = []
        current_unit_bytes = []

    for unit in units:
        unit_size = bytes_len(unit.text.rstrip())
        candidate_size = segments_size(current_unit_bytes + [unit_size])
        if current_units and candidate_size > max_bytes:
            flush_current()
            current_units = [unit]
            current_unit_bytes = [unit_size]
        else:
            current_units.append(unit)
            current_unit_bytes.append(unit_size)

    flush_current()

    index_path = output_dir / "indice.md"
    write_utf8_lf(index_path, "\n".join(index_lines).rstrip() + "\n")
    return index_path, generated_files


def main() -> None:
    parser = argparse.ArgumentParser(description="Divide um Markdown grande em partes menores, respeitando títulos.")
    parser.add_argument("files", nargs="+", help="Arquivos Markdown para dividir.")
    parser.add_argument("--max-bytes", type=int, default=DEFAULT_MAX_BYTES, help="Tamanho máximo de cada parte.")
    args = parser.parse_args()

    for raw_file in args.files:
        source = Path(raw_file)
        index_path, generated_files = split_markdown_file(source, max_bytes=args.max_bytes)
        print(f"{source} -> {index_path} ({len(generated_files)} partes)")


if __name__ == "__main__":
    main()
