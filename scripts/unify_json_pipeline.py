#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import re
import unicodedata
from collections import OrderedDict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable


LBL_IDENTIFICACAO = "Identificação"
LBL_TIPO_PRESCRICAO = "Tipo de Prescrição"
LBL_TITULO_PAGINA = "Título da Página"
LBL_CONTEUDOS_REL = "Conteúdos Relacionados"
LBL_PAGINA_REL = "Página Relacionada"
TXT_CONTEUDO = "Conteúdo"


def clean_text(text: Any) -> str:
    if text is None:
        return ""
    text = str(text)
    text = text.replace("\u200c", "")
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"\[cms-watermark\]", "", text, flags=re.IGNORECASE)
    text = re.sub(r"\n[ \t]+", "\n", text)
    text = re.sub(r"[ \t]+\n", "\n", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = text.strip()
    text = re.sub(r"^:\s*", "", text)
    if text in {"×", "x"}:
        return ""
    return text


def clean_title(text: Any) -> str:
    text = clean_text(text)
    text = text.strip(" :/|-")
    return re.sub(r"\s+", " ", text)


def heading_text(text: Any) -> str:
    text = clean_title(text)
    return text.upper() if text else text


def clean_top_level(name: str) -> str:
    return name[:-5] if name.endswith(" none") else name


def strip_accents(text: str) -> str:
    normalized = unicodedata.normalize("NFKD", text)
    return "".join(ch for ch in normalized if not unicodedata.combining(ch))


def slug_from_name(name: str) -> str:
    name = re.sub(r"^\d+\.\s*", "", name)
    name = re.sub(r"^\d+\s*", "", name)
    name = strip_accents(name)
    name = name.replace("&", " e ")
    name = re.sub(r"[^A-Za-z0-9]+", "_", name)
    name = re.sub(r"_+", "_", name).strip("_")
    return name.lower() or "dados"


def parent_display_name(folder_name: str) -> str:
    folder_name = re.sub(r"^\d+\.\s*", "", folder_name)
    folder_name = re.sub(r"^\d+\s*", "", folder_name)
    folder_name = folder_name.replace("_", " ")
    return clean_title(folder_name)


def sort_dict_recursively(value: Any) -> Any:
    if isinstance(value, dict):
        return {k: sort_dict_recursively(value[k]) for k in sorted(value)}
    if isinstance(value, list):
        return [sort_dict_recursively(v) for v in value]
    return value


def read_json(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def iter_json_files(root: Path, exclude: Path | None = None) -> list[Path]:
    files: list[Path] = []
    exclude_resolved = exclude.resolve() if exclude else None
    for path in root.rglob("*"):
        if not path.is_file():
            continue
        if path.suffix.lower() != ".json":
            continue
        if exclude_resolved and path.resolve() == exclude_resolved:
            continue
        files.append(path)
    return sorted(files)


def build_unified_json(root: Path) -> Path:
    output = root / f"{slug_from_name(root.name)}_unificado_organizado.json"
    files = iter_json_files(root, exclude=output)
    if not files:
        raise RuntimeError(f"Nenhum arquivo JSON encontrado em {root}")

    all_simple = all(len(path.relative_to(root).parts) == 3 for path in files)
    estrutura: dict[str, Any] = {}
    contagem_por_topo: dict[str, int] = {}

    for path in files:
        rel = path.relative_to(root)
        parts = list(rel.parts)
        data = json.loads(path.read_text(encoding="utf-8-sig"))

        if all_simple:
            categoria = clean_top_level(parts[0])
            item = parts[1]
            estrutura.setdefault(categoria, {})
            if item in estrutura[categoria]:
                raise ValueError(f"Item duplicado em {root}: {categoria} / {item}")
            estrutura[categoria][item] = data
            contagem_por_topo[categoria] = contagem_por_topo.get(categoria, 0) + 1
        else:
            node = estrutura
            for idx, part in enumerate(parts[:-1]):
                key = clean_top_level(part) if idx == 0 else part
                node = node.setdefault(key, {})
            file_key = Path(parts[-1]).stem
            if file_key in node:
                raise ValueError(f"Arquivo JSON duplicado no mesmo nó: {rel}")
            node[file_key] = data
            topo = clean_top_level(parts[0]) if parts else "_raiz"
            contagem_por_topo[topo] = contagem_por_topo.get(topo, 0) + 1

    estrutura = sort_dict_recursively(estrutura)
    final_data = {
        "_meta": {
            "geradoEm": datetime.now(timezone.utc).isoformat(),
            "pastaRaiz": str(root),
            "nomeDaPasta": root.name,
            "totalArquivosJson": len(files),
            "totalGruposTopo": len(contagem_por_topo),
            "modoOrganizacao": "categoria -> item -> conteúdo" if all_simple else "pastas -> subpastas -> arquivo",
            "contagemPorGrupoTopo": {k: contagem_por_topo[k] for k in sorted(contagem_por_topo)},
        },
        "estrutura": estrutura,
    }
    output.write_text(json.dumps(final_data, ensure_ascii=False, indent=2), encoding="utf-8")
    return output


def is_module_item(obj: Any) -> bool:
    return isinstance(obj, dict) and "secoes" in obj and "module" in obj and "itemName" in obj


def is_pagina_item(obj: Any) -> bool:
    return isinstance(obj, dict) and "identificacao" in obj and "paginaPrincipal" in obj


def is_conteudo_item(obj: Any) -> bool:
    return isinstance(obj, dict) and "conteudo" in obj and "identificacao" in obj


def write_heading(handle: Any, level: int, title: Any) -> None:
    title = clean_title(title)
    if title:
        handle.write("#" * min(level, 6) + f" {title}\n\n")


def write_bold_title(handle: Any, title: Any) -> None:
    title = clean_title(title)
    if title:
        handle.write(f"**{title}**\n\n")


def write_label_value(handle: Any, label: Any, value: Any) -> None:
    label = clean_title(label)
    value = clean_text(value)
    if label and value:
        handle.write(f"**{label}:** {value}\n\n")


def render_links(handle: Any, links: Iterable[Any], label: str = LBL_CONTEUDOS_REL) -> None:
    titles: list[str] = []
    for link in links or []:
        title = clean_title(link.get("titulo") if isinstance(link, dict) else str(link))
        if title:
            titles.append(title)
    if not titles:
        return
    write_bold_title(handle, label)
    for title in titles:
        handle.write(f"- {title}\n")
    handle.write("\n")


def render_module_item(handle: Any, item: dict[str, Any]) -> None:
    module_name = clean_title(item.get("module"))
    page_title = clean_title(item.get("title") or item.get("tituloInterno"))
    item_name = clean_title(item.get("itemName"))
    if page_title and page_title.lower() != item_name.lower():
        label = LBL_TIPO_PRESCRICAO if "Prescri" in module_name else LBL_TITULO_PAGINA
        write_label_value(handle, label, page_title)

    emitted = False
    for bloco in item.get("blocosLivres") or []:
        bloco_titulo = clean_title(bloco.get("titulo") if isinstance(bloco, dict) else "")
        bloco_texto = clean_text(bloco.get("texto") if isinstance(bloco, dict) else "")
        if bloco_texto:
            if bloco_titulo:
                write_bold_title(handle, bloco_titulo)
            handle.write(bloco_texto + "\n\n")
            emitted = True

    for secao in sorted(item.get("secoes") or [], key=lambda s: s.get("ordem", 0) if isinstance(s, dict) else 0):
        if not isinstance(secao, dict):
            continue
        secao_titulo = clean_title(secao.get("titulo"))
        secao_texto = clean_text(secao.get("texto"))
        if secao_texto:
            if secao_titulo:
                write_bold_title(handle, secao_titulo)
            handle.write(secao_texto + "\n\n")
            emitted = True

    render_links(handle, item.get("linksRelacionados"))
    if not emitted:
        fallback = clean_text(item.get("text"))
        if fallback:
            handle.write(fallback + "\n\n")


def render_pagina_blocks_and_sections(handle: Any, page: dict[str, Any]) -> bool:
    emitted = False
    for bloco in page.get("blocosLivres") or []:
        if not isinstance(bloco, dict):
            continue
        bloco_titulo = clean_title(bloco.get("titulo"))
        bloco_texto = clean_text(bloco.get("texto"))
        if bloco_texto:
            if bloco_titulo:
                write_bold_title(handle, bloco_titulo)
            handle.write(bloco_texto + "\n\n")
            emitted = True

    for secao in sorted(page.get("secoes") or [], key=lambda s: s.get("ordem", 0) if isinstance(s, dict) else 0):
        if not isinstance(secao, dict):
            continue
        secao_titulo = clean_title(secao.get("titulo"))
        secao_texto = clean_text(secao.get("texto"))
        if secao_texto:
            if secao_titulo:
                write_bold_title(handle, secao_titulo)
            handle.write(secao_texto + "\n\n")
            emitted = True

    render_links(handle, page.get("linksRelacionados"))
    return emitted


def render_pagina_item(handle: Any, item: dict[str, Any]) -> None:
    ident = item.get("identificacao") or {}
    page = item.get("paginaPrincipal") or {}
    item_name = clean_title(ident.get("doencaDaLista") or ident.get("doencaNaPagina"))
    page_title = clean_title(page.get("tituloInterno") or page.get("tituloNaPagina"))
    if page_title and page_title.lower() != item_name.lower():
        write_label_value(handle, LBL_TITULO_PAGINA, page_title)

    emitted = render_pagina_blocks_and_sections(handle, page)

    for rel in item.get("paginasRelacionadas") or []:
        if not isinstance(rel, dict):
            continue
        rel_title = clean_title(rel.get("tituloInterno") or rel.get("tituloNaPagina") or rel.get("contexto") or LBL_PAGINA_REL)
        rel_text = clean_text(rel.get("textoCompleto"))
        if rel_text:
            if rel_title:
                write_bold_title(handle, rel_title)
            handle.write(rel_text + "\n\n")
            emitted = True
        else:
            emitted = render_pagina_blocks_and_sections(handle, rel) or emitted

    if not emitted:
        fallback = clean_text(page.get("textoCompleto"))
        if fallback:
            handle.write(fallback + "\n\n")


def render_conteudo_item(handle: Any, item: dict[str, Any]) -> None:
    ident = item.get("identificacao") or {}
    nome_original = clean_text(ident.get("nomeOriginal"))
    lines = [clean_title(line) for line in nome_original.split("\n") if clean_title(line)]
    extra_lines = lines[1:] if len(lines) > 1 else []
    if extra_lines:
        write_bold_title(handle, LBL_IDENTIFICACAO)
        handle.write("\n".join(extra_lines) + "\n\n")

    conteudo = item.get("conteudo") or {}
    for key, value in conteudo.items():
        key = clean_title(key)
        value = clean_text(value)
        if key and value:
            write_bold_title(handle, key)
            handle.write(value + "\n\n")


def scalar_text(value: Any) -> str:
    if value is None:
        return ""
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float, str)):
        return clean_text(value)
    return ""


def render_generic_value(handle: Any, value: Any) -> None:
    if isinstance(value, list):
        if not value:
            return
        if all(not isinstance(item, (dict, list)) for item in value):
            wrote = False
            for item in value:
                text = scalar_text(item)
                if text:
                    handle.write(f"- {text}\n")
                    wrote = True
            if wrote:
                handle.write("\n")
            return
        if all(isinstance(item, dict) for item in value):
            wrote_any = False
            for idx, row in enumerate(value, 1):
                simple_parts: list[str] = []
                complex_parts: list[tuple[str, Any]] = []
                for key, entry in row.items():
                    text = scalar_text(entry)
                    if text:
                        simple_parts.append(f"{clean_title(key)}: {text}")
                    else:
                        complex_parts.append((key, entry))
                if simple_parts and not complex_parts:
                    handle.write("- " + " | ".join(simple_parts) + "\n")
                    wrote_any = True
                else:
                    write_bold_title(handle, f"Registro {idx}")
                    if simple_parts:
                        for part in simple_parts:
                            handle.write(part + "\n")
                        handle.write("\n")
                        wrote_any = True
                    for key, entry in complex_parts:
                        write_bold_title(handle, key)
                        render_generic_value(handle, entry)
                        wrote_any = True
            if wrote_any:
                handle.write("\n")
            return
        for idx, item in enumerate(value, 1):
            write_bold_title(handle, f"Item {idx}")
            render_generic_value(handle, item)
        return

    if isinstance(value, dict):
        for key, entry in value.items():
            text = scalar_text(entry)
            if text:
                write_label_value(handle, key, text)
            else:
                write_bold_title(handle, key)
                render_generic_value(handle, entry)
        return

    text = scalar_text(value)
    if text:
        handle.write(text + "\n\n")


def leaf_title_from_path(path_parts: list[str], fallback: str = TXT_CONTEUDO) -> str:
    parts = [clean_title(part.replace("_", " ")) for part in path_parts if clean_title(part.replace("_", " "))]
    if parts and parts[-1].lower() in {"dados", "dados completos", "dados_completos"} and len(parts) >= 2:
        parts = parts[:-1]
    return clean_title(" / ".join(parts) or fallback)


def is_generic_leaf_dict(obj: Any) -> bool:
    if not isinstance(obj, dict):
        return False
    if is_module_item(obj) or is_pagina_item(obj) or is_conteudo_item(obj):
        return True
    if not obj:
        return True
    for value in obj.values():
        if isinstance(value, dict):
            return False
    return True


def collect_leaf_records(node: Any, path_parts: list[str], records: list[tuple[str, str, str, Any, list[str]]], default_category: str) -> None:
    if is_module_item(node):
        category = clean_title(node.get("division") or default_category or (path_parts[0] if path_parts else TXT_CONTEUDO))
        title = clean_title(node.get("itemName") or leaf_title_from_path(path_parts, TXT_CONTEUDO))
        records.append((category, title, "module", node, list(path_parts)))
        return
    if is_pagina_item(node):
        ident = node.get("identificacao") or {}
        category = clean_title(ident.get("divisaoDaLista") or default_category or (path_parts[0] if path_parts else TXT_CONTEUDO))
        title = clean_title(ident.get("doencaDaLista") or ident.get("doencaNaPagina") or leaf_title_from_path(path_parts, TXT_CONTEUDO))
        records.append((category, title, "pagina", node, list(path_parts)))
        return
    if is_conteudo_item(node):
        ident = node.get("identificacao") or {}
        name_lines = [clean_title(line) for line in clean_text(ident.get("nomeOriginal")).split("\n") if clean_title(line)]
        title = clean_title(name_lines[0] if name_lines else leaf_title_from_path(path_parts, TXT_CONTEUDO))
        records.append((clean_title(default_category or TXT_CONTEUDO), title, "conteudo", node, list(path_parts)))
        return
    if isinstance(node, dict):
        if is_generic_leaf_dict(node):
            title = leaf_title_from_path(path_parts[1:] if len(path_parts) > 1 else path_parts, default_category)
            category = clean_title(default_category or (path_parts[0] if path_parts else TXT_CONTEUDO))
            records.append((category, title, "generic", node, list(path_parts)))
            return
        for key, value in node.items():
            collect_leaf_records(value, path_parts + [key], records, default_category)
        return
    title = leaf_title_from_path(path_parts[1:] if len(path_parts) > 1 else path_parts, default_category)
    category = clean_title(default_category or (path_parts[0] if path_parts else TXT_CONTEUDO))
    records.append((category, title, "generic", node, list(path_parts)))


def write_category_records(handle: Any, category: str, entries: list[tuple[str, str, Any, list[str]]]) -> None:
    write_heading(handle, 1, heading_text(category))
    used: set[str] = set()
    for title, kind, value, path_parts in entries:
        item_title = clean_title(title or TXT_CONTEUDO)
        if item_title in used:
            suffix = leaf_title_from_path(path_parts, item_title)
            candidate = clean_title(f"{item_title} ({suffix})")
            if candidate in used:
                n = 2
                while f"{candidate} [{n}]" in used:
                    n += 1
                candidate = f"{candidate} [{n}]"
            item_title = candidate
        used.add(item_title)
        write_heading(handle, 2, item_title)
        if kind == "module":
            render_module_item(handle, value)
        elif kind == "pagina":
            render_pagina_item(handle, value)
        elif kind == "conteudo":
            render_conteudo_item(handle, value)
        else:
            render_generic_value(handle, value)


def convert_unified_json_to_md(source: Path) -> Path:
    output = source.with_suffix(".md")
    default_category = parent_display_name(source.parent.name)
    data = read_json(source)

    with output.open("w", encoding="utf-8") as handle:
        if isinstance(data, dict) and "_meta" in data and "estrutura" in data:
            mode = clean_text(data.get("_meta", {}).get("modoOrganizacao"))
            estrutura = data.get("estrutura") or {}
            if "categoria" in mode.lower():
                for category, items in estrutura.items():
                    write_heading(handle, 1, heading_text(category))
                    used: set[str] = set()
                    for item_key, item in items.items():
                        title = clean_title(item_key)
                        if title in used:
                            n = 2
                            while f"{title} [{n}]" in used:
                                n += 1
                            title = f"{title} [{n}]"
                        used.add(title)
                        write_heading(handle, 2, title)
                        if is_module_item(item):
                            render_module_item(handle, item)
                        elif is_pagina_item(item):
                            render_pagina_item(handle, item)
                        elif is_conteudo_item(item):
                            render_conteudo_item(handle, item)
                        else:
                            render_generic_value(handle, item)
            else:
                records: list[tuple[str, str, str, Any, list[str]]] = []
                collect_leaf_records(estrutura, [], records, default_category)
                grouped: OrderedDict[str, list[tuple[str, str, Any, list[str]]]] = OrderedDict()
                for category, title, kind, value, path_parts in records:
                    grouped.setdefault(category or default_category or TXT_CONTEUDO, []).append((title, kind, value, path_parts))
                for category, entries in grouped.items():
                    write_category_records(handle, category, entries)
        elif isinstance(data, list):
            grouped: OrderedDict[str, list[tuple[str, str, Any, list[str]]]] = OrderedDict()
            for idx, item in enumerate(data, 1):
                if is_pagina_item(item):
                    ident = item.get("identificacao") or {}
                    category = clean_title(ident.get("divisaoDaLista") or default_category or TXT_CONTEUDO)
                    title = clean_title(ident.get("doencaDaLista") or ident.get("doencaNaPagina") or f"Item {idx}")
                    grouped.setdefault(category, []).append((title, "pagina", item, [title]))
                elif is_module_item(item):
                    category = clean_title(item.get("division") or default_category or TXT_CONTEUDO)
                    title = clean_title(item.get("itemName") or f"Item {idx}")
                    grouped.setdefault(category, []).append((title, "module", item, [title]))
                elif is_conteudo_item(item):
                    ident = item.get("identificacao") or {}
                    name_lines = [clean_title(line) for line in clean_text(ident.get("nomeOriginal")).split("\n") if clean_title(line)]
                    title = clean_title(name_lines[0] if name_lines else f"Item {idx}")
                    grouped.setdefault(default_category or TXT_CONTEUDO, []).append((title, "conteudo", item, [title]))
                else:
                    grouped.setdefault(default_category or TXT_CONTEUDO, []).append((f"Item {idx}", "generic", item, [f"Item {idx}"]))
            for category, entries in grouped.items():
                write_category_records(handle, category, entries)
        else:
            write_heading(handle, 1, heading_text(default_category or source.stem))
            render_generic_value(handle, data)

    return output


def expand_input(path: Path, first_subdirs: int | None) -> list[Path]:
    if path.is_file():
        return [path]
    if first_subdirs is not None:
        subdirs = [entry for entry in sorted(path.iterdir()) if entry.is_dir()][:first_subdirs]
        return subdirs
    return [path]


def process_path(path: Path) -> tuple[Path, Path]:
    if path.is_file():
        json_path = path
    else:
        json_path = build_unified_json(path)
    md_path = convert_unified_json_to_md(json_path)
    return json_path, md_path


def main() -> None:
    parser = argparse.ArgumentParser(description="Gera JSON unificado organizado e Markdown correspondente.")
    parser.add_argument("paths", nargs="+", help="Pastas para unificar ou arquivos JSON unificados para converter.")
    parser.add_argument("--first-subdirs", type=int, default=None, help="Quando aplicado a uma pasta pai, processa apenas as N primeiras subpastas.")
    args = parser.parse_args()

    targets: list[Path] = []
    for raw_path in args.paths:
        expanded = expand_input(Path(raw_path), args.first_subdirs)
        targets.extend(expanded)

    for target in targets:
        json_path, md_path = process_path(target)
        print(json.dumps({"json": str(json_path), "md": str(md_path)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
