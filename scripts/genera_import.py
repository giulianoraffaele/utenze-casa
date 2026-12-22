"""Genera supabase/dati_personali/02_import_dati.sql dal file Excel esportato da HomeAPP.

Uso: python3 scripts/genera_import.py percorso/HomeAPP.xlsx
"""
import datetime
import sys
from pathlib import Path

import openpyxl


def lit(v):
    if v is None:
        return "null"
    if isinstance(v, str):
        v = v.strip()
        if v == "":
            return "null"
        return "'" + v.replace("'", "''") + "'"
    if isinstance(v, bool):
        return "true" if v else "false"
    if isinstance(v, (datetime.datetime, datetime.date)):
        return "'" + v.strftime("%Y-%m-%d") + "'"
    if isinstance(v, (int, float)):
        return repr(round(float(v), 2))
    raise TypeError(f"valore non gestito: {v!r}")


def percorso(v):
    """Percorso del file nell'archivio: come in AppSheet, ma senza spazi."""
    if not isinstance(v, str) or not v.strip():
        return "null"
    return lit(v.strip().replace(" ", "_"))


def data(v):
    """Date: accetta datetime o testo gg/mm/aaaa."""
    if isinstance(v, str) and v.strip():
        g, m, a = v.strip().split("/")
        return lit(datetime.date(int(a), int(m), int(g)))
    return lit(v)


def righe(ws):
    rows = list(ws.iter_rows(values_only=True))
    head = [h.strip() if isinstance(h, str) else h for h in rows[0]]
    for r in rows[1:]:
        if any(c not in (None, "") for c in r):
            yield dict(zip(head, r))


def insert(tab, cols, values):
    out = [f"insert into public.{tab} ({', '.join(cols)}) values"]
    out.append(",\n".join("  (" + ", ".join(v) + ")" for v in values) + ";")
    return "\n".join(out)


def main(path):
    wb = openpyxl.load_workbook(path, data_only=True)
    tipi = [[lit(r["Id"]), lit(r["Tipo utenza"]), lit(r["Note"])] for r in righe(wb["Tipo utenza"])]
    forn = [
        [lit(r["Id"]), lit(r["Fornitore"]), lit(r["Descrizione"]), lit(r["IdTipoUtenza"]),
         data(r["Da"]), data(r["A"]), lit(r["Note"])]
        for r in righe(wb["Fornitore utenza"])
    ]
    fatt = [
        [lit(r["Id"]), lit(r["Id_tipo_utenza"]), lit(r["IdFornitore"]), data(r["Data emissione"]),
         data(r["Data addebito_accredito"]), lit(r["Descrizione"]), lit(r["Importo"]),
         lit(bool(r["Addebitato"])), lit(r["Note"]), percorso(r["Fattura"]), percorso(r["Allegato"])]
        for r in righe(wb["Utenze"])
    ]
    docs = [
        [lit(r["Id"]), lit(r["IdFornitore"]), data(r["Data"]), lit(r["Descrizione"]), percorso(r["Documento"])]
        for r in righe(wb["Documenti utenza"])
    ]
    sql = [
        "-- Importazione dei dati di HomeAPP. Da eseguire UNA volta, dopo 01_schema.sql.",
        "begin;",
        insert("tipi_utenza", ["id", "nome", "note"], tipi),
        insert("fornitori", ["id", "fornitore", "descrizione", "tipo_utenza_id", "dal", "al", "note"], forn),
        insert("fatture", ["id", "tipo_utenza_id", "fornitore_id", "data_emissione", "data_addebito",
                           "descrizione", "importo", "addebitato", "note", "fattura_path", "allegato_path"], fatt),
        insert("documenti", ["id", "fornitore_id", "data", "descrizione", "documento_path"], docs),
        "commit;",
    ]
    out = Path(__file__).resolve().parent.parent / "supabase" / "dati_personali" / "02_import_dati.sql"
    out.write_text("\n\n".join(sql) + "\n", encoding="utf-8")
    print(f"{out}: {len(tipi)} tipi, {len(forn)} fornitori, {len(fatt)} fatture, {len(docs)} documenti")


if __name__ == "__main__":
    main(sys.argv[1])
